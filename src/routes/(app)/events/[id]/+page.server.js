import { error, fail, redirect } from '@sveltejs/kit';
import { localInputToTimestamp } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, params, parent }) => {
	const { user, profile } = await parent();
	const isPastor = profile?.role === 'pastor';

	const [eventResult, myRsvpResult, countsResult, attendeesResult] = await Promise.all([
		locals.supabase
			.from('events')
			.select('id, title, description, location, starts_at')
			.eq('id', params.id)
			.maybeSingle(),
		locals.supabase
			.from('event_rsvps')
			.select('status, guests')
			.eq('event_id', params.id)
			.eq('profile_id', user?.id)
			.maybeSingle(),
		locals.supabase.rpc('event_rsvp_counts'),
		// The attendee list is for pastors (RLS: members can't read other people's RSVPs)
		isPastor
			? locals.supabase
					.from('event_rsvps')
					.select('profile_id, status, guests, profiles ( full_name )')
					.eq('event_id', params.id)
			: Promise.resolve({ data: [], error: null })
	]);

	if (eventResult.error || !eventResult.data) {
		error(404, { message: 'No a haña e evento' });
	}

	const counts = (countsResult.data ?? []).find(
		(/** @type {any} */ row) => row.event_id === params.id
	);

	return {
		event: eventResult.data,
		myRsvp: myRsvpResult.data,
		counts: {
			going: counts?.going ?? 0,
			maybe: counts?.maybe ?? 0,
			not_going: counts?.not_going ?? 0
		},
		attendees: (attendeesResult.data ?? [])
			.map((/** @type {any} */ rsvp) => ({
				profile_id: rsvp.profile_id,
				status: rsvp.status,
				guests: rsvp.guests,
				full_name: rsvp.profiles?.full_name ?? null
			}))
			.sort((/** @type {any} */ a, /** @type {any} */ b) =>
				(a.full_name ?? '').localeCompare(b.full_name ?? '')
			)
	};
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	rsvp: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const status = formdata.get('status');
		const guests = Number(formdata.get('guests') ?? 0);

		if (status !== 'going' && status !== 'maybe' && status !== 'not_going') {
			return fail(400, { message: 'Skohe un kontesta' });
		}

		if (!Number.isInteger(guests) || guests < 0 || guests > 20) {
			return fail(400, { message: 'E kantidat di bishita mester ta entre 0 i 20' });
		}

		// upsert = insert, or update if a row with this key already exists.
		// The key is the primary key (event_id, profile_id); profile_id is
		// filled in by the database (default auth.uid()), never by the form.
		const { error: upsertError } = await locals.supabase.from('event_rsvps').upsert(
			{
				event_id: params.id,
				status,
				// Guests only make sense when you're coming
				guests: status === 'going' ? guests : 0
			},
			{ onConflict: 'event_id,profile_id' }
		);

		if (upsertError) {
			return fail(400, { message: upsertError.message });
		}

		return { success: true };
	},

	update: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const title = formdata.get('title');
		const starts_at = localInputToTimestamp(formdata.get('starts_at'));

		if (typeof title !== 'string' || !title.trim() || !starts_at) {
			return fail(400, { message: 'Yena un título, un fecha i un ora' });
		}

		const { data: updated, error: updateError } = await locals.supabase
			.from('events')
			.update({
				title: title.trim(),
				description: formdata.get('description') || null,
				location: formdata.get('location') || null,
				starts_at
			})
			.eq('id', params.id)
			.select('id');

		if (updateError) {
			return fail(400, { message: updateError.message });
		}

		if (updated.length === 0) {
			return fail(403, { message: 'Solamente un pastor por editá un evento' });
		}

		return { success: true };
	},

	delete: async ({ locals, params }) => {
		const { data: deleted, error: deleteError } = await locals.supabase
			.from('events')
			.delete()
			.eq('id', params.id)
			.select('id');

		if (deleteError) {
			return fail(400, { message: deleteError.message });
		}

		if (deleted.length === 0) {
			return fail(403, { message: 'Solamente un pastor por kita un evento' });
		}

		redirect(303, '/events?deleted=1');
	}
};
