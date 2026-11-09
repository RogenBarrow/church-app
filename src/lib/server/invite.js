// Inviting someone = creating a login account for them. No logged-in user
// may do that through the normal API, so this uses the Supabase SECRET key,
// which skips every RLS rule.
//
// That is why this file lives in $lib/server: SvelteKit refuses to bundle
// anything from there into browser code, so the key can never leak to a
// visitor. And it is why every caller must first check that the person
// asking may manage members (see `requireMemberManager` below): the database won't.

import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

/**
 * Is the secret key configured? Without it the app works, minus invitations.
 * ($env/dynamic/private is read when the server runs, so a missing key
 * doesn't break the build.)
 */
export function canInvite() {
	return Boolean(env.SUPABASE_SECRET_KEY);
}

/**
 * May the logged-in user manage members (pastor or administrator)? Asked from
 * the database (the can_manage_members() function), never taken from the
 * form or from page data.
 * @param {App.Locals['supabase']} supabase   the logged-in user's client
 * @returns {Promise<boolean>}
 */
export async function requireMemberManager(supabase) {
	const { data } = await supabase.rpc('can_manage_members');
	return data === true;
}

/**
 * Sends an invitation email. The person clicks the link, lands on
 * /set-password and chooses a password.
 *
 * In the database, the new account immediately takes over the member record
 * with the same email (trigger handle_new_user → claim_member_record), so
 * the member keeps their details, teams and positions, under a NEW id:
 * the account's id, which is returned here.
 *
 * @param {string} email
 * @returns {Promise<{ userId: string | null, error: string | null }>}
 */
export async function inviteMember(email) {
	if (!env.SUPABASE_SECRET_KEY) {
		return {
			userId: null,
			error: 'Invitations are not set up yet: SUPABASE_SECRET_KEY is missing in .env'
		};
	}

	// A separate client just for this call: no cookies, no session to keep
	const admin = createClient(PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
		auth: { persistSession: false, autoRefreshToken: false }
	});

	const { data, error } = await admin.auth.admin.inviteUserByEmail(email);

	if (error) {
		return { userId: null, error: error.message };
	}

	return { userId: data.user.id, error: null };
}
