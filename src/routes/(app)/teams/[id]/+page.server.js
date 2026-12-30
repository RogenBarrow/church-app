import { error, fail, redirect } from '@sveltejs/kit';
import { today } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, params, parent }) => {
	const { profile, ledTeamIds } = await parent();
	const isPastor = profile?.role === 'pastor';

	if (!isPastor && !ledTeamIds.includes(params.id)) {
		error(403, { message: 'Only pastors and the leaders of this team can open it' });
	}

	// The team with its members. team_members sits between teams and profiles
	// (many-to-many), so the embed goes two levels deep: team → membership → person.
	const { data: team, error: teamError } = await locals.supabase
		.from('teams')
		.select(
			`
			id, name, description,
			team_members ( profile_id, is_leader, profiles ( full_name, phone ) )
		`
		)
		.eq('id', params.id)
		.maybeSingle();

	if (teamError || !team) {
		error(404, { message: 'Team not found' });
	}

	const members = team.team_members
		.map((/** @type {any} */ tm) => ({
			id: tm.profile_id,
			is_leader: tm.is_leader,
			full_name: tm.profiles?.full_name ?? null,
			phone: tm.profiles?.phone ?? null
		}))
		.sort((/** @type {any} */ a, /** @type {any} */ b) =>
			(a.full_name ?? '').localeCompare(b.full_name ?? '')
		);

	const memberIds = members.map((/** @type {any} */ m) => m.id);
	const from = today();

	const [servicesResult, blocksResult, profilesResult] = await Promise.all([
		// The next few services: the columns of the availability table
		locals.supabase
			.from('services')
			.select('id, service_date, theme, title')
			.eq('is_template', false)
			.gte('service_date', from)
			.order('service_date')
			.limit(6),
		// Every blockout of these members that isn't over yet
		locals.supabase
			.from('availability_blocks')
			.select('id, profile_id, starts_on, ends_on, note')
			.in('profile_id', memberIds)
			.gte('ends_on', from)
			.order('starts_on'),
		// Pastors pick new members from everyone
		isPastor
			? locals.supabase.from('profiles').select('id, full_name').order('full_name')
			: Promise.resolve({ data: [], error: null })
	]);

	const queryError = servicesResult.error ?? blocksResult.error ?? profilesResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	return {
		team: { id: team.id, name: team.name, description: team.description },
		members,
		services: servicesResult.data ?? [],
		blocks: blocksResult.data ?? [],
		// People who aren't in the team yet
		candidates: (profilesResult.data ?? []).filter((p) => !memberIds.includes(p.id))
	};
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	addMember: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		// The pop-up has one tick box per person, all with name="profile_id".
		// getAll returns every ticked one (get would return only the first).
		const profileIds = /** @type {string[]} */ (
			formdata.getAll('profile_id').filter((value) => typeof value === 'string' && value)
		);

		if (profileIds.length === 0) {
			return fail(400, { message: 'Pick at least one member to add' });
		}

		// insert() with a list adds all the rows in one go: either they all
		// succeed, or (on an error) none of them is added
		const { error: insertError } = await locals.supabase
			.from('team_members')
			.insert(profileIds.map((profile_id) => ({ team_id: params.id, profile_id })));

		if (insertError) {
			return fail(400, {
				message:
					insertError.code === '23505'
						? 'One of these people is already in the team'
						: insertError.message
			});
		}

		// added: how many, for the green message on the page
		return { success: true, added: profileIds.length };
	},

	removeMember: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const profile_id = formdata.get('profile_id');

		if (typeof profile_id !== 'string' || !profile_id) {
			return fail(400, { message: 'Member ID is missing' });
		}

		// Composite key: a membership is identified by BOTH columns
		const { data: deleted, error: deleteError } = await locals.supabase
			.from('team_members')
			.delete()
			.eq('team_id', params.id)
			.eq('profile_id', profile_id)
			.select('profile_id');

		if (deleteError) {
			return fail(400, { message: deleteError.message });
		}

		if (deleted.length === 0) {
			return fail(403, { message: 'Only pastors can remove team members' });
		}

		return { success: true };
	},

	toggleLeader: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const profile_id = formdata.get('profile_id');
		const is_leader = formdata.get('is_leader') === 'true';

		if (typeof profile_id !== 'string' || !profile_id) {
			return fail(400, { message: 'Member ID is missing' });
		}

		const { data: updated, error: updateError } = await locals.supabase
			.from('team_members')
			.update({ is_leader })
			.eq('team_id', params.id)
			.eq('profile_id', profile_id)
			.select('profile_id');

		if (updateError) {
			return fail(400, { message: updateError.message });
		}

		if (updated.length === 0) {
			return fail(403, { message: 'Only pastors can change team leaders' });
		}

		return { success: true };
	},

	updateTeam: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const name = formdata.get('name');
		const description = formdata.get('description');

		if (typeof name !== 'string' || !name.trim()) {
			return fail(400, { message: 'Give the team a name' });
		}

		const { data: updated, error: updateError } = await locals.supabase
			.from('teams')
			.update({ name: name.trim(), description: description || null })
			.eq('id', params.id)
			.select('id');

		if (updateError) {
			return fail(400, {
				message:
					updateError.code === '23505'
						? 'There is already a team with that name'
						: updateError.message
			});
		}

		if (updated.length === 0) {
			return fail(403, { message: 'Only pastors can edit a team' });
		}

		return { success: true };
	},

	deleteTeam: async ({ locals, params }) => {
		const { data: deleted, error: deleteError } = await locals.supabase
			.from('teams')
			.delete()
			.eq('id', params.id)
			.select('id');

		if (deleteError) {
			return fail(400, { message: deleteError.message });
		}

		if (deleted.length === 0) {
			return fail(403, { message: 'Only pastors can delete a team' });
		}

		redirect(303, '/teams?deleted=1');
	}
};
