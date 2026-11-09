import { error } from '@sveltejs/kit';
import { today } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { user, profile, ledTeamIds } = await parent();
	const isPastor = profile?.role === 'pastor';
	const isLeader = ledTeamIds.length > 0;
	const from = today();

	// ── Needed right away: awaited together with Promise.all ──
	// (three round trips at the same time instead of one after the other)
	const [nextServiceResult, myPendingResult, eventsResult] = await Promise.all([
		// The next service this user may see (members: approved only, thanks to RLS)
		locals.supabase
			.from('services')
			.select(
				'id, title, theme, service_date, status, service_assignments ( id, role_name, person_label, profile_id, status, team_id )'
			)
			.eq('is_template', false)
			.gte('service_date', from)
			.order('service_date')
			.order('position', { referencedTable: 'service_assignments' })
			.limit(1)
			.maybeSingle(),
		// My assignments that still need an answer
		locals.supabase
			.from('service_assignments')
			.select('id, role_name, services!inner ( id, service_date, status )')
			.eq('profile_id', user?.id)
			.eq('status', 'pending')
			.eq('services.status', 'approved')
			.gte('services.service_date', from),
		locals.supabase
			.from('events')
			.select('id, title, location, starts_at')
			.gte('starts_at', new Date().toISOString())
			.order('starts_at')
			.limit(5)
	]);

	const queryError = nextServiceResult.error ?? myPendingResult.error ?? eventsResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	// ── Nice to have: NOT awaited. The page is sent without them and
	// SvelteKit streams each one to the browser when it's ready ({#await} in the page).
	// `.then(...)` turns the Supabase query into a real Promise and unwraps the data.
	const rsvpCounts = locals.supabase
		.rpc('event_rsvp_counts')
		.then(
			({ data }) => /** @type {{ event_id: string, going: number, maybe: number }[]} */ (data ?? [])
		);

	const teamSizes =
		isPastor || isLeader
			? locals.supabase
					.from('teams')
					.select('id, name, team_members ( count )')
					.order('name')
					.then(({ data }) =>
						(data ?? [])
							// Leaders can only count their own teams
							.filter((team) => isPastor || ledTeamIds.includes(team.id))
							.map((team) => ({
								id: /** @type {string} */ (team.id),
								name: /** @type {string} */ (team.name),
								size: /** @type {number} */ (team.team_members[0]?.count ?? 0)
							}))
					)
			: Promise.resolve([]);

	// What still needs attention on the next service: open or declined positions
	const nextService = nextServiceResult.data;
	const attention = (nextService?.service_assignments ?? []).filter(
		(/** @type {any} */ a) => (!a.profile_id && !a.person_label) || a.status === 'declined'
	);

	return {
		nextService: nextService
			? {
					id: nextService.id,
					title: nextService.title,
					theme: nextService.theme,
					service_date: nextService.service_date,
					status: nextService.status,
					positions: nextService.service_assignments.length
				}
			: null,
		attention,
		myPending: myPendingResult.data ?? [],
		events: eventsResult.data ?? [],
		rsvpCounts,
		teamSizes
	};
};
