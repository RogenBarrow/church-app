import { error } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, url, parent }) => {
	const { user } = await parent();
	const past = url.searchParams.has('past');
	const now = new Date().toISOString();

	let eventsQuery = locals.supabase.from('events').select('id, title, location, starts_at');

	if (past) {
		eventsQuery = eventsQuery.lt('starts_at', now).order('starts_at', { ascending: false });
	} else {
		eventsQuery = eventsQuery.gte('starts_at', now).order('starts_at');
	}

	const [eventsResult, myRsvpsResult, countsResult] = await Promise.all([
		eventsQuery,
		// My own answers (RLS would only give me mine anyway; pastors get all, so filter)
		locals.supabase.from('event_rsvps').select('event_id, status').eq('profile_id', user?.id),
		// Totals per event, from the database function
		locals.supabase.rpc('event_rsvp_counts')
	]);

	const queryError = eventsResult.error ?? myRsvpsResult.error ?? countsResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	// Turn the two lists into lookups by event id
	/** @type {Record<string, string>} */
	const myStatus = {};
	for (const rsvp of myRsvpsResult.data ?? []) myStatus[rsvp.event_id] = rsvp.status;

	/** @type {Record<string, { going: number, maybe: number, not_going: number }>} */
	const counts = {};
	for (const row of countsResult.data ?? []) counts[row.event_id] = row;

	return {
		past,
		events: (eventsResult.data ?? []).map((event) => ({
			...event,
			myStatus: myStatus[event.id] ?? null,
			going: counts[event.id]?.going ?? 0,
			maybe: counts[event.id]?.maybe ?? 0
		}))
	};
};
