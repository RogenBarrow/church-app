import { redirect } from '@sveltejs/kit';

// Every link in an email from Supabase ends here: confirm your address, an
// invitation, a new password. The login can arrive in three ways:
//
//   ?token_hash=…&type=…    from our own email templates
//   ?code=…                 a password reset, asked for in this same browser
//   #access_token=…&type=…  from Supabase's standard templates. A browser never
//                           sends the part after # to a server, so the page
//                           reads it and posts it back (action "session").
//
// The first and the last one wait for a click on a button. Mail programs often
// open every link in an email to scan it; without the button, the scanner
// would use up the link (it works once) before the person gets to it.

const FAILED = '/login?confirm_error=1';

/**
 * Where to go afterwards. Only a page of this app: "//evil.com" and
 * "/\evil.com" would lead to another website.
 * @param {string | null} next
 * @param {string | null} type
 */
function safeNext(next, type) {
	if (next && /^\/(?![/\\])/.test(next)) return next;
	return type === 'invite' || type === 'recovery' ? '/set-password' : '/';
}

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ url, locals, parent }) => {
	const type = url.searchParams.get('type');
	const next = safeNext(url.searchParams.get('next'), type);

	const code = url.searchParams.get('code');
	if (code) {
		const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
		redirect(303, error ? FAILED : next);
	}

	const { user } = await parent();

	return {
		token_hash: url.searchParams.get('token_hash'),
		type,
		// Empty when the address doesn't say: then the type after the # decides
		next: url.searchParams.has('next') ? next : '',
		// Somebody is logged in in this browser already
		currentEmail: user?.email ?? null
	};
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	// ?token_hash=…&type=…
	token: async ({ request, locals }) => {
		const formdata = await request.formData();
		const token_hash = String(formdata.get('token_hash') ?? '');
		const type = String(formdata.get('type') ?? '');

		const { error } = await locals.supabase.auth.verifyOtp({
			token_hash,
			type: /** @type {import('@supabase/supabase-js').EmailOtpType} */ (type)
		});

		// Whoever was logged in here is replaced by the account of the link
		redirect(303, error ? FAILED : safeNext(String(formdata.get('next') ?? ''), type));
	},

	// #access_token=…&refresh_token=…&type=…
	session: async ({ request, locals }) => {
		const formdata = await request.formData();
		const type = String(formdata.get('type') ?? '');

		// setSession checks the tokens with Supabase before it accepts them
		const { error } = await locals.supabase.auth.setSession({
			access_token: String(formdata.get('access_token') ?? ''),
			refresh_token: String(formdata.get('refresh_token') ?? '')
		});

		redirect(303, error ? FAILED : safeNext(String(formdata.get('next') ?? ''), type));
	}
};
