import { fail } from '@sveltejs/kit';
import { looksLikeEmail } from '$lib/memberFields';

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals, url }) => {
		const email = String((await request.formData()).get('email') ?? '').trim();

		if (!looksLikeEmail(email)) {
			return fail(400, { email, message: 'Yena bo adrès di email' });
		}

		// Supabase sends the email. Its link goes through /auth/confirm, which
		// logs the person in, and then to the page to choose a new password.
		const { error } = await locals.supabase.auth.resetPasswordForEmail(email, {
			redirectTo: `${url.origin}/auth/confirm?next=/set-password`
		});

		if (error?.status === 429) {
			return fail(429, { email, message: 'Warda un ratu i purba di nobo' });
		}
		if (error) {
			console.error('[password reset]', error.message);
			return fail(400, { email, message: 'No por a manda e email. Purba di nobo despues.' });
		}

		// The same answer whether the address has an account or not. Otherwise
		// anyone could use this page to find out who is a member.
		return { success: true, email };
	}
};
