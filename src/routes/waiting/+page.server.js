import { redirect } from '@sveltejs/kit';

// Where an account lands that nobody has approved yet. Not in the (app)
// group: that layout sends people here.

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { user } = await parent();
	if (!user) {
		redirect(303, '/login');
	}

	const { data: profile } = await locals.supabase
		.from('profiles')
		.select('full_name, is_approved')
		.eq('id', user.id)
		.maybeSingle();

	if (profile?.is_approved) {
		redirect(303, '/');
	}

	return { hasName: Boolean(profile?.full_name) };
};
