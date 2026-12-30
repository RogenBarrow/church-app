// What someone may do: their role in the app, and per department whether they
// are a member or the leader. A pastor sets it, while adding a person or on
// that person's page. The form is $lib/components/AccessFields.svelte.
//
// Nothing here needs the secret key: the database checks that the caller is a
// pastor (set_member_role, and the policies on team_members).

import { roleLabels } from '$lib/labels';

/** @typedef {{ role: string | null, teams: Map<string, 'none' | 'member' | 'leader'> }} Access */

/**
 * Reads the fields: `role`, and one `team:<id>` per department.
 * A field that isn't in the form (or holds nonsense) is left alone.
 * @param {FormData} formdata
 * @returns {Access}
 */
export function readAccess(formdata) {
	const role = formdata.get('role');
	/** @type {Access['teams']} */
	const teams = new Map();

	for (const [name, value] of formdata) {
		if (!name.startsWith('team:')) continue;
		if (value === 'none' || value === 'member' || value === 'leader') {
			teams.set(name.slice('team:'.length), value);
		}
	}

	return { role: typeof role === 'string' && Object.hasOwn(roleLabels, role) ? role : null, teams };
}

/**
 * Saves what is different from now.
 * @param {App.Locals['supabase']} supabase   the logged-in pastor's client
 * @param {string} profileId
 * @param {Access} access
 * @returns {Promise<string | null>}   what went wrong, or null
 */
export async function saveAccess(supabase, profileId, access) {
	const [{ data: person }, { data: memberships }] = await Promise.all([
		supabase.from('profiles').select('role').eq('id', profileId).maybeSingle(),
		supabase.from('team_members').select('team_id, is_leader').eq('profile_id', profileId)
	]);

	if (!person) return 'No a haña e persona';

	if (access.role && access.role !== person.role) {
		const { error } = await supabase.rpc('set_member_role', {
			target_profile_id: profileId,
			new_role: access.role
		});
		if (error) return 'Solamente un pastor por duna un ròl';
	}

	for (const [team_id, wanted] of access.teams) {
		const now = memberships?.find((m) => m.team_id === team_id);
		const is_leader = wanted === 'leader';
		const key = { team_id, profile_id: profileId };

		// .select(): RLS doesn't report a refused update or delete, it just
		// changes no rows
		let result = null;
		if (wanted === 'none' && now) {
			result = await supabase.from('team_members').delete().match(key).select('team_id');
		} else if (wanted !== 'none' && !now) {
			result = await supabase
				.from('team_members')
				.insert({ ...key, is_leader })
				.select('team_id');
		} else if (wanted !== 'none' && now && now.is_leader !== is_leader) {
			result = await supabase
				.from('team_members')
				.update({ is_leader })
				.match(key)
				.select('team_id');
		}

		if (result && (result.error || result.data.length === 0)) {
			return 'No por a warda e departamentonan';
		}
	}

	return null;
}
