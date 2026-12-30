import { fail, redirect } from '@sveltejs/kit';

// Where an invited member lands after clicking the link in the email.
// The link goes through /auth/confirm, which logs them in; they have an
// account but no password yet. (Being inside the (app) group, this page
// already requires a logged-in user.)

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals }) => {
		const formdata = await request.formData();
		const password = formdata.get('password');
		const confirm = formdata.get('confirm');

		if (typeof password !== 'string' || password.length < 8) {
			return fail(400, { message: 'Skohe un kontraseña di por lo ménos 8 karakter' });
		}
		if (password !== confirm) {
			return fail(400, { message: 'E dos kontraseñanan no ta meskos' });
		}

		// updateUser changes the account of whoever is logged in
		const { error: updateError } = await locals.supabase.auth.updateUser({ password });

		if (updateError) {
			return fail(400, { message: updateError.message });
		}

		redirect(303, '/profile?welcome=1');
	}
};
