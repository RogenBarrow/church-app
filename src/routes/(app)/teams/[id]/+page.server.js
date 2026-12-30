import { error, fail, redirect } from '@sveltejs/kit';
import { today } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, params, parent }) => {
	const { profile, ledTeamIds } = await parent();
	const isPastor = profile?.role === 'pastor';

	if (!isPastor && !ledTeamIds.includes(params.id)) {
		error(403, { message: 'Solamente pastor i e lidernan di e departamento aki por habri esaki' });
	}

	// The team with its members. team_members sits between teams and profiles
	// (many-to-many), so the embed goes two levels deep: team → membership → person.
	const { data: team, error: teamError } = await locals.supabase
		.from('teams')
		.select(
			`
			id, name, description,
			team_members ( profile_id, is_leader, profiles ( full_name, phone ) ),
			team_roles ( id, name )
		`
		)
		.eq('id', params.id)
		.order('position', { referencedTable: 'team_roles' })
		.maybeSingle();

	if (teamError || !team) {
		error(404, { message: 'No a haña e departamento' });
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
		roles: /** @type {{ id: string, name: string }[]} */ (team.team_roles),
		services: servicesResult.data ?? [],
		blocks: blocksResult.data ?? [],
		// People who aren't in the team yet
		candidates: (profilesResult.data ?? []).filter((p) => !memberIds.includes(p.id))
	};
};

const onlyLeaders = 'Solamente pastor i lider di e departamento por kambia e puestonan';

/**
 * What to say when a role can't be saved.
 * @param {{ code: string, message: string }} dbError
 */
function roleMessage({ code, message }) {
	if (code === '23505') return 'E puesto aki ta riba e lista kaba'; // the name exists
	if (code === '42501') return onlyLeaders; // refused by RLS
	return message;
}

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
			return fail(400, { message: 'Skohe por lo ménos un persona' });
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
						? 'Un di e personanan aki ta den e departamento kaba'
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
			return fail(400, { message: 'Skohe un persona' });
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
			return fail(403, { message: 'Solamente un pastor por kita un miembro' });
		}

		return { success: true };
	},

	toggleLeader: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const profile_id = formdata.get('profile_id');
		const is_leader = formdata.get('is_leader') === 'true';

		if (typeof profile_id !== 'string' || !profile_id) {
			return fail(400, { message: 'Skohe un persona' });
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
			return fail(403, { message: 'Solamente un pastor por kambia e lider' });
		}

		return { success: true };
	},

	// ── The roles of the department (pastor, or a leader of this department) ──
	addRole: async ({ request, locals, params }) => {
		const name = (await request.formData()).get('name');

		if (typeof name !== 'string' || !name.trim()) {
			return fail(400, { message: 'Duna e puesto un nòmber' });
		}

		// At the end of the list
		const { data: last } = await locals.supabase
			.from('team_roles')
			.select('position')
			.eq('team_id', params.id)
			.order('position', { ascending: false })
			.limit(1)
			.maybeSingle();

		const { error: insertError } = await locals.supabase
			.from('team_roles')
			.insert({ team_id: params.id, name: name.trim(), position: (last?.position ?? 0) + 1 });

		if (insertError) {
			return fail(400, { message: roleMessage(insertError) });
		}
		return { success: true };
	},

	renameRole: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const role_id = formdata.get('role_id');
		const name = formdata.get('name');

		if (typeof role_id !== 'string' || typeof name !== 'string' || !name.trim()) {
			return fail(400, { message: 'Duna e puesto un nòmber' });
		}

		const { data: updated, error: updateError } = await locals.supabase
			.from('team_roles')
			.update({ name: name.trim() })
			.eq('id', role_id)
			.eq('team_id', params.id)
			.select('id');

		if (updateError) {
			return fail(400, { message: roleMessage(updateError) });
		}
		// RLS filtered the row away: no error, but nothing was updated
		if (updated.length === 0) {
			return fail(403, { message: onlyLeaders });
		}
		return { success: true };
	},

	deleteRole: async ({ request, locals, params }) => {
		const role_id = (await request.formData()).get('role_id');

		const { data: deleted, error: deleteError } = await locals.supabase
			.from('team_roles')
			.delete()
			.eq('id', String(role_id))
			.eq('team_id', params.id)
			.select('id');

		if (deleteError) {
			return fail(400, { message: roleMessage(deleteError) });
		}
		if (deleted.length === 0) {
			return fail(403, { message: onlyLeaders });
		}
		return { success: true };
	},

	updateTeam: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const name = formdata.get('name');
		const description = formdata.get('description');

		if (typeof name !== 'string' || !name.trim()) {
			return fail(400, { message: 'Duna e departamento un nòmber' });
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
						? 'Tin un departamento ku e nòmber aki kaba'
						: updateError.message
			});
		}

		if (updated.length === 0) {
			return fail(403, { message: 'Solamente un pastor por editá un departamento' });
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
			return fail(403, { message: 'Solamente un pastor por kita un departamento' });
		}

		redirect(303, '/teams?deleted=1');
	}
};
