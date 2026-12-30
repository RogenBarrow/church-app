import { error, fail, redirect } from '@sveltejs/kit';
import { departmentOf } from '$lib/departments';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { profile, ledTeamIds } = await parent();
	const isPastor = profile?.role === 'pastor';

	if (!isPastor && ledTeamIds.length === 0) {
		error(403, { message: 'Solamente pastor i lider por mira e departamentonan' });
	}

	// Two levels deep: team → membership → person. The cards show who leads
	// and who is in it.
	let query = locals.supabase
		.from('teams')
		.select(
			'id, name, description, team_members ( profile_id, is_leader, profiles ( full_name ) ), team_roles ( name )'
		)
		.order('name')
		.order('position', { referencedTable: 'team_roles' });

	// Leaders only get the teams they lead
	if (!isPastor) {
		query = query.in('id', ledTeamIds);
	}

	const [{ data: teams, error: teamsError }, { data: people, error: peopleError }] =
		await Promise.all([
			query,
			// Everyone, for the "Agregá miembro" pop-up (only pastors have it)
			isPastor
				? locals.supabase.from('profiles').select('id, full_name').order('full_name')
				: Promise.resolve({ data: [], error: null })
		]);

	const queryError = teamsError ?? peopleError;

	if (queryError) {
		error(500, { message: queryError.message });
	}

	return {
		teams: (teams ?? []).map((team) => ({
			id: team.id,
			name: team.name,
			description: team.description,
			roles: team.team_roles.map((r) => /** @type {string} */ (r.name)),
			members: team.team_members
				.map((/** @type {any} */ tm) => ({
					id: /** @type {string} */ (tm.profile_id),
					is_leader: /** @type {boolean} */ (tm.is_leader),
					full_name: /** @type {string | null} */ (tm.profiles?.full_name ?? null)
				}))
				.sort((a, b) => (a.full_name ?? '').localeCompare(b.full_name ?? ''))
		})),
		people: people ?? []
	};
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	create: async ({ request, locals }) => {
		const formdata = await request.formData();
		const name = formdata.get('name');
		const description = formdata.get('description');

		if (typeof name !== 'string' || !name.trim()) {
			return fail(400, { message: 'Duna e departamento un nòmber' });
		}

		const { data: team, error: insertError } = await locals.supabase
			.from('teams')
			.insert({ name: name.trim(), description: description || null })
			.select('id')
			.single();

		if (insertError) {
			// 23505 = unique_violation: the name is already taken
			return fail(400, {
				message:
					insertError.code === '23505'
						? 'Tin un departamento ku e nòmber aki kaba'
						: insertError.message
			});
		}

		// A department we know starts with its usual roles; the leader can change
		// them. Not worth failing over: without roles the department works too.
		const roles = departmentOf(name).roles;
		if (roles.length > 0) {
			await locals.supabase
				.from('team_roles')
				.insert(roles.map((role, i) => ({ team_id: team.id, name: role, position: i + 1 })));
		}

		redirect(303, `/teams/${team.id}`);
	}
};
