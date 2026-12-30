import { error } from '@sveltejs/kit';
import { addDays, dateParam, startOfWeek, today } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, url, parent }) => {
	const { profile, ledTeamIds } = await parent();
	const canSchedule = profile?.role === 'pastor' || ledTeamIds.length > 0;

	// ?dia=2026-11-15 → the week that day is in. In the URL, so a week can be
	// bookmarked or sent to someone, and the back button works.
	const monday = startOfWeek(dateParam(url.searchParams.get('dia')));
	const sunday = addDays(monday, 6);

	const nothing = Promise.resolve({ data: [], error: null });

	// RLS decides what comes back: members get approved services only; a leader
	// gets the people and blockout dates of their own teams, a pastor everyone's.
	const [servicesResult, teamsResult, peopleResult, teamMembersResult, blocksResult] =
		await Promise.all([
			locals.supabase
				.from('services')
				.select(
					'id, title, theme, service_date, program_starts_at, status, service_assignments ( id, role_name, person_label, profile_id, status, team_id )'
				)
				.eq('is_template', false)
				.gte('service_date', monday)
				.lte('service_date', sunday)
				.order('service_date')
				.order('program_starts_at')
				.order('position', { referencedTable: 'service_assignments' }),
			locals.supabase.from('teams').select('id, name').order('name'),
			// The rest is for the "assign someone" pop-up
			canSchedule
				? locals.supabase.from('profiles').select('id, full_name').order('full_name')
				: nothing,
			canSchedule ? locals.supabase.from('team_members').select('team_id, profile_id') : nothing,
			canSchedule
				? locals.supabase
						.from('availability_blocks')
						.select('profile_id, starts_on, ends_on')
						.lte('starts_on', sunday)
						.gte('ends_on', monday)
				: nothing
		]);

	const queryError =
		servicesResult.error ??
		teamsResult.error ??
		peopleResult.error ??
		teamMembersResult.error ??
		blocksResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	return {
		monday,
		sunday,
		thisWeek: startOfWeek(today()),
		services: servicesResult.data ?? [],
		teams: teamsResult.data ?? [],
		people: peopleResult.data ?? [],
		teamMembers: teamMembersResult.data ?? [],
		blocks: blocksResult.data ?? []
	};
};
