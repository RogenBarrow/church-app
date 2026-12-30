import { error } from '@sveltejs/kit';
import { addDays, startOfWeek, today } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { user, profile, ledTeamIds } = await parent();
	const isPastor = profile?.role === 'pastor';
	const isLeader = ledTeamIds.length > 0;
	const from = today();
	const monday = startOfWeek(from);

	// ── Needed right away: awaited together with Promise.all ──
	// (five round trips at the same time instead of one after the other)
	const [servicesResult, myPendingResult, eventsResult, teamsResult, identityResult] =
		await Promise.all([
			// This week's services (Monday to Sunday), and the first ones after it.
			// Members get approved services only, thanks to RLS.
			locals.supabase
				.from('services')
				.select(
					'id, title, theme, service_date, program_starts_at, status, service_assignments ( id, role_name, person_label, profile_id, status, team_id )'
				)
				.eq('is_template', false)
				.gte('service_date', monday)
				.order('service_date')
				.order('position', { referencedTable: 'service_assignments' })
				.limit(8),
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
				.limit(5),
			// The names of the departments, to group the positions
			locals.supabase.from('teams').select('id, name').order('name'),
			// The mission, for the welcome card
			locals.supabase.from('church_identity').select('mission_short, pastors').maybeSingle()
		]);

	const queryError = servicesResult.error ?? myPendingResult.error ?? eventsResult.error;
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

	// This week's services. A week without one shows the next service instead,
	// so the home screen always has something useful.
	const upcoming = servicesResult.data ?? [];
	const inThisWeek = upcoming.filter((s) => s.service_date <= addDays(monday, 6));
	const next = upcoming.find((s) => s.service_date >= from);
	const services = inThisWeek.length > 0 ? inThisWeek : next ? [next] : [];

	// The three numbers at the top
	const positions = services.flatMap((s) => s.service_assignments);

	return {
		services,
		teams: teamsResult.data ?? [],
		identity: identityResult.data,
		isThisWeek: inThisWeek.length > 0,
		counts: {
			// How many different people serve (someone can have two positions)
			serving: new Set(positions.map((a) => a.profile_id ?? a.person_label).filter(Boolean)).size,
			confirmed: positions.filter((a) => a.profile_id && a.status === 'accepted').length,
			// Nobody yet, or the person said no
			open: positions.filter((a) => (!a.profile_id && !a.person_label) || a.status === 'declined')
				.length
		},
		myPending: myPendingResult.data ?? [],
		events: eventsResult.data ?? [],
		rsvpCounts,
		teamSizes
	};
};
