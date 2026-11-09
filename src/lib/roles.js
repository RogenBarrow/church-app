// Who may do what, in one place.
//
//   pastor         everything
//   administrator  manages the members (list, details, add, invite, remove)
//   leader         not a role in `profiles`: a flag per team (team_members.is_leader).
//                  Pages get it as `ledTeamIds` from the (app) layout.
//   member         approved programs, own schedule, own availability
//
// These helpers only decide what the PAGES show and which loads are allowed.
// The database enforces the same rules again with RLS (is_pastor(),
// can_manage_members(), is_team_leader()), so hiding a button is never the
// only protection.

/** @typedef {{ role?: string | null } | null | undefined} WithRole */

/** @param {WithRole} profile */
export function isPastor(profile) {
	return profile?.role === 'pastor';
}

/**
 * Pastors and administrators keep the membership list.
 * @param {WithRole} profile
 */
export function canManageMembers(profile) {
	return profile?.role === 'pastor' || profile?.role === 'administrator';
}
