import { error } from '@sveltejs/kit';
import { addDays, startOfWeek, today } from '$lib/dates';
import { canManageMembers } from '$lib/roles';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { user, profile, ledTeamIds } = await parent();
	const isPastor = profile?.role === 'pastor';
	const isLeader = ledTeamIds.length > 0;
	const from = today();
	const monday = startOfWeek(from);

	// ── Needed right away: awaited together with Promise.all ──
	// (five round trips at the same time instead of one after the other)
	const [
		servicesResult,
		myPendingResult,
		eventsResult,
		teamsResult,
		identityResult,
		blocksResult,
		waitingResult
	] = await Promise.all([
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
			.limit(12),
		// My positions (also on programs that aren't approved yet)
		locals.supabase.rpc('my_assignments', { from_date: from }),
		locals.supabase
			.from('events')
			.select('id, title, location, starts_at')
			.gte('starts_at', new Date().toISOString())
			.order('starts_at')
			.limit(5),
		// The names of the departments, to group the positions
		locals.supabase.from('teams').select('id, name').order('name'),
		// The mission, for the welcome card
		locals.supabase.from('church_identity').select('mission_short, pastors').maybeSingle(),
		// Who is away? RLS: a pastor gets everyone, a leader their own departments
		isPastor || isLeader
			? locals.supabase
					.from('availability_blocks')
					.select('profile_id, starts_on, ends_on')
					.gte('ends_on', from)
			: Promise.resolve({ data: [], error: null }),
		// How many new accounts wait for approval (head: only count, no rows)
		canManageMembers(profile)
			? locals.supabase
					.from('profiles')
					.select('id', { count: 'exact', head: true })
					.eq('has_account', true)
					.eq('is_approved', false)
			: Promise.resolve({ count: 0 })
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

	// ── Late changes ── someone said no, or blocked a date they are scheduled
	// for. For the people who schedule: a pastor sees all of them, a leader those
	// of their own departments.
	const blocks = blocksResult.data ?? [];
	const attention = upcoming
		.filter((s) => s.service_date >= from)
		.flatMap((service) =>
			service.service_assignments
				.filter(
					(a) =>
						a.profile_id && (isPastor || (a.team_id !== null && ledTeamIds.includes(a.team_id)))
				)
				.map((a) => ({
					id: a.id,
					role_name: a.role_name,
					person: a.person_label,
					service_date: service.service_date,
					problem:
						a.status === 'declined'
							? 'declined'
							: blocks.some(
										(b) =>
											b.profile_id === a.profile_id &&
											b.starts_on <= service.service_date &&
											b.ends_on >= service.service_date
								  )
								? 'away'
								: null
				}))
		)
		.filter((item) => item.problem !== null);

	// The three numbers at the top
	const positions = services.flatMap((s) => s.service_assignments);

	return {
		services,
		teams: teamsResult.data ?? [],
		identity: identityResult.data,
		attention,
		waitingCount: waitingResult.count ?? 0,
		isThisWeek: inThisWeek.length > 0,
		counts: {
			// How many different people serve (someone can have two positions)
			serving: new Set(positions.map((a) => a.profile_id ?? a.person_label).filter(Boolean)).size,
			confirmed: positions.filter((a) => a.profile_id && a.status === 'accepted').length,
			// Nobody yet, or the person said no
			open: positions.filter((a) => (!a.profile_id && !a.person_label) || a.status === 'declined')
				.length
		},
		// Only the ones that still need an answer
		myPending: (myPendingResult.data ?? []).filter(
			(/** @type {any} */ a) => a.status === 'pending'
		),
		events: eventsResult.data ?? [],
		rsvpCounts,
		teamSizes
	};
};
