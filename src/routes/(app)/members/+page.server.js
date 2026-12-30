import { error } from '@sveltejs/kit';
import { roleLabels } from '$lib/labels';
import { canManageMembers } from '$lib/roles';
import { memberColumns, memberFields } from '$lib/memberFields';
import { canInvite } from '$lib/server/invite';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, url, parent }) => {
	const { profile, ledTeamIds } = await parent();
	// Pastors and administrators see everyone; leaders see their own teams
	const canManage = canManageMembers(profile);

	// Layer 1: the page guard. (Layer 2 is RLS: even without this check a
	// plain member would only ever get their own profile back.)
	if (!canManage && ledTeamIds.length === 0) {
		error(403, { message: 'Only pastors, administrators and team leaders can see the members' });
	}

	// The filters live in the URL (?q=ana&role=member&team=…), not in component
	// state: the page can be bookmarked, shared, and the back button works.
	const q = (url.searchParams.get('q') ?? '').trim();
	const role = url.searchParams.get('role') ?? '';
	const team = url.searchParams.get('team') ?? '';

	// Filtering on a team means "only profiles that HAVE a membership in it":
	// that's an inner join. Without the filter we want everyone, team or not.
	let query = locals.supabase
		.from('profiles')
		.select(
			team
				? `id, role, has_account, ${memberColumns}, team_members!inner ( team_id )`
				: `id, role, has_account, ${memberColumns}`
		)
		// By last name, then first name (like the membership sheet)
		.order('last_name', { nullsFirst: false })
		.order('first_name');

	if (q) {
		// ilike = case-insensitive LIKE; % matches anything.
		// A % or _ typed by the user must be taken literally, so escape them.
		// full_name is "first_name last_name", so this finds either one.
		query = query.ilike('full_name', `%${q.replace(/[\\%_]/g, '\\$&')}%`);
	}
	if (role in roleLabels) {
		query = query.eq('role', role);
	}
	if (team) {
		query = query.eq('team_members.team_id', team);
	}

	const [membersResult, teamsResult, membershipsResult] = await Promise.all([
		query,
		locals.supabase.from('teams').select('id, name').order('name'),
		// Who is in which team, to show the team names in the table
		locals.supabase.from('team_members').select('team_id, profile_id, is_leader')
	]);

	const queryError = membersResult.error ?? teamsResult.error ?? membershipsResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	// Leaders only choose between the teams they lead
	const teams = (teamsResult.data ?? []).filter((t) => canManage || ledTeamIds.includes(t.id));

	/** @type {Record<string, string>} */
	const teamNames = {};
	for (const t of teamsResult.data ?? []) teamNames[t.id] = t.name;

	const members = /** @type {any[]} */ (membersResult.data ?? []).map((member) => ({
		id: /** @type {string} */ (member.id),
		role: /** @type {string} */ (member.role),
		full_name: /** @type {string | null} */ (member.full_name),
		has_account: /** @type {boolean} */ (member.has_account),
		// The membership columns, by name: { last_name: …, first_name: …, … }
		details: /** @type {Record<string, string | null>} */ (
			Object.fromEntries(memberFields.map((field) => [field.name, member[field.name] ?? null]))
		),
		teams: (membershipsResult.data ?? [])
			.filter((tm) => tm.profile_id === member.id)
			.map((tm) => ({
				id: /** @type {string} */ (tm.team_id),
				name: teamNames[tm.team_id] ?? '',
				is_leader: /** @type {boolean} */ (tm.is_leader)
			}))
	}));

	return {
		members,
		teams,
		filters: { q, role, team },
		// For the "Add member" pop-up: show the "send an invitation" tick box
		// only if this server can send one (and only to someone who may add members)
		canInvite: canManage && canInvite()
	};
};
