import { redirect } from '@sveltejs/kit';
import { memberColumns } from '$lib/memberFields';

/** @type {import('./$types').LayoutServerLoad} */
export const load = async ({ locals, parent, url }) => {
	const { user } = await parent();

	if (!user) {
		return redirect(303, '/login');
	}

	// Two independent queries → run them at the same time
	const [{ data: profile }, { data: ledTeams }] = await Promise.all([
		locals.supabase
			.from('profiles')
			.select(`role, is_approved, ${memberColumns}`)
			.eq('id', user.id)
			.single(),
		locals.supabase
			.from('team_members')
			.select('team_id')
			.eq('profile_id', user.id)
			.eq('is_leader', true)
	]);

	// A new account waits until a pastor or administrator approves it. Until then
	// the database gives it nothing but its own profile (the policy "Only
	// approved accounts"), so only the profile and the password page make sense.
	const isApproved = /** @type {any} */ (profile)?.is_approved === true;
	if (!isApproved && !['/profile', '/set-password'].includes(url.pathname)) {
		return redirect(303, '/waiting');
	}

	return {
		isApproved,
		// The select string is built at runtime, so the Supabase types can't
		// work out the shape of the row. We describe it ourselves.
		profile: /** @type {(Record<string, string | null> & { role: string }) | null} */ (
			/** @type {unknown} */ (profile)
		),
		// The teams this user leads. Empty for most people.
		// Every page gets this (layout data flows down), so pages can show or
		// hide leader features. The real protection is still RLS in the database.
		ledTeamIds: /** @type {string[]} */ ((ledTeams ?? []).map((t) => t.team_id))
	};
};
