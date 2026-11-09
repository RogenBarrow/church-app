import { error, fail, redirect } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { profile, ledTeamIds } = await parent();
	const isPastor = profile?.role === 'pastor';

	if (!isPastor && ledTeamIds.length === 0) {
		error(403, { message: 'Only pastors and team leaders can see the teams' });
	}

	// team_members(count): an aggregate. Instead of the rows we get
	// [{ count: 5 }] per team, counted by the database.
	let query = locals.supabase
		.from('teams')
		.select('id, name, description, team_members ( count )')
		.order('name');

	// Leaders only get the teams they lead
	if (!isPastor) {
		query = query.in('id', ledTeamIds);
	}

	const { data: teams, error: queryError } = await query;

	if (queryError) {
		error(500, { message: queryError.message });
	}

	return {
		teams: (teams ?? []).map((team) => ({
			id: team.id,
			name: team.name,
			description: team.description,
			size: team.team_members[0]?.count ?? 0
		}))
	};
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	create: async ({ request, locals }) => {
		const formdata = await request.formData();
		const name = formdata.get('name');
		const description = formdata.get('description');

		if (typeof name !== 'string' || !name.trim()) {
			return fail(400, { message: 'Give the team a name' });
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
						? 'There is already a team with that name'
						: insertError.message
			});
		}

		redirect(303, `/teams/${team.id}`);
	}
};
