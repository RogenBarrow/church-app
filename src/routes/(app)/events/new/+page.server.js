import { error, fail, redirect } from '@sveltejs/kit';
import { localInputToTimestamp } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ parent }) => {
	const { profile } = await parent();
	if (profile?.role !== 'pastor') {
		error(403, { message: 'Only pastors can create events' });
	}
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals }) => {
		const formdata = await request.formData();
		const title = formdata.get('title');
		const description = formdata.get('description');
		const location = formdata.get('location');
		const starts_at_input = formdata.get('starts_at');
		const starts_at = localInputToTimestamp(starts_at_input);

		// What was typed, to send back with an error so the form doesn't come back empty
		const typed = {
			title: typeof title === 'string' ? title : '',
			description: typeof description === 'string' ? description : '',
			location: typeof location === 'string' ? location : '',
			starts_at: typeof starts_at_input === 'string' ? starts_at_input : ''
		};

		if (typeof title !== 'string' || !title.trim() || !starts_at) {
			return fail(400, { ...typed, message: 'A title and a start date and time are required' });
		}

		const { data: event, error: insertError } = await locals.supabase
			.from('events')
			.insert({
				title: title.trim(),
				description: description || null,
				location: location || null,
				starts_at
			})
			.select('id')
			.single();

		if (insertError) {
			return fail(400, { ...typed, message: insertError.message });
		}

		redirect(303, `/events/${event.id}`);
	}
};
