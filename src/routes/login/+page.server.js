import { fail, redirect } from '@sveltejs/kit';

/** @satisfies {import('./$types').Actions} */
export const actions = {
	login: async ({ request, locals }) => {
		const formdata = await request.formData();
		const email = formdata.get('email');
		const password = formdata.get('password');

		if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
			return fail(400, {
				email: typeof email === 'string' ? email : '',
				message: 'Yena bo email i bo kontraseña'
			});
		}

		const { error } = await locals.supabase.auth.signInWithPassword({ email, password });
		if (error) {
			// Supabase answers in English; these two are the ones people see
			const messages = /** @type {Record<string, string>} */ ({
				invalid_credentials: 'E email òf e kontraseña no ta korekto',
				email_not_confirmed: 'Promé konfirmá bo kuenta ku e link den bo email'
			});
			return fail(400, { email, message: messages[error.code ?? ''] ?? error.message });
		}
		redirect(303, '/');
	},

	signup: async ({ request, locals, url }) => {
		const formdata = await request.formData();
		const email = formdata.get('email');
		const password = formdata.get('password');

		if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
			return fail(400, {
				email: typeof email === 'string' ? email : '',
				message: 'Yena bo email i bo kontraseña'
			});
		}

		const { error } = await locals.supabase.auth.signUp({
			email,
			password,
			options: { emailRedirectTo: `${url.origin}/auth/confirm` }
		});
		if (error) {
			return fail(400, { email, message: error.message });
		}
		return {
			email,
			success: true,
			message:
				'Kontrolá bo email i primi riba e link pa konfirmá bo kuenta. Despues un pastor òf atministradó ta habri bo akseso.'
		};
	}
};
