import { error, fail, redirect } from '@sveltejs/kit';
import { memberFieldsProblem, readMemberFields } from '$lib/memberFields';
import { canManageMembers, isPastor } from '$lib/roles';
import { readAccess, saveAccess } from '$lib/server/access';
import { canInvite, inviteMember, requireMemberManager } from '$lib/server/invite';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { profile } = await parent();
	if (!canManageMembers(profile)) {
		error(403, { message: 'Solamente pastor i atministradó por agregá hende' });
	}

	// Pastors also choose a role and departments
	const { data: teams } = isPastor(profile)
		? await locals.supabase.from('teams').select('id, name').order('name')
		: { data: [] };

	// Show the "send an invitation" tick box only if this server can send one
	return { canInvite: canInvite(), teams: teams ?? [] };
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals, url }) => {
		const formdata = await request.formData();
		const values = readMemberFields(formdata);
		const wantsInvite = formdata.get('invite') === 'on';

		// On every error the typed values go back, so the form isn't emptied
		if (!values.first_name && !values.last_name) {
			return fail(400, { values, message: 'Yena por lo ménos un nòmber òf un fam' });
		}
		const problem = memberFieldsProblem(values);
		if (problem) {
			return fail(400, { values, message: problem });
		}
		if (wantsInvite && !values.email) {
			return fail(400, { values, message: 'Pa un invitashon mester un adrès di email' });
		}

		// The invitation uses the secret key, which skips RLS, so the caller is
		// checked here. (The insert below is protected by RLS on its own.)
		if (wantsInvite && !(await requireMemberManager(locals.supabase))) {
			return fail(403, { values, message: 'Solamente pastor i atministradó por invitá hende' });
		}

		// Is this person in the list already? Emails are stored in lower case,
		// so an exact match is enough.
		if (values.email) {
			const { data: existing } = await locals.supabase
				.from('profiles')
				.select('id')
				.eq('email', values.email)
				.limit(1);

			if (existing && existing.length > 0) {
				return fail(400, { values, message: 'Tin un persona ku e adrès di email aki kaba' });
			}
		}

		// A record without a login: has_account stays false (its default) and
		// the database makes up the id. RLS only lets pastors and administrators do this.
		const { data: member, error: insertError } = await locals.supabase
			.from('profiles')
			.insert(values)
			.select('id')
			.single();

		if (insertError) {
			return fail(400, {
				values,
				message:
					insertError.code === '23505'
						? 'Tin un persona ku e adrès di email aki kaba'
						: insertError.message
			});
		}

		// Role and departments, BEFORE the invitation: the new account takes them
		// over from this record. Only a pastor has these fields, and the database
		// refuses anyone else. If it fails the person is on the list already, so
		// their page tells what is missing.
		const accessProblem = await saveAccess(locals.supabase, member.id, readAccess(formdata));
		if (accessProblem) {
			redirect(303, `/members/${member.id}?added=1&access_failed=1`);
		}

		if (wantsInvite && values.email) {
			const { userId, error: inviteError } = await inviteMember(values.email, url.origin);

			if (inviteError || !userId) {
				// The member exists; only the email failed. Say so on their page.
				redirect(303, `/members/${member.id}?added=1&invite_failed=1`);
			}

			// The new account took over the record, and has its own id
			redirect(303, `/members/${userId}?added=1&invited=1`);
		}

		redirect(303, `/members/${member.id}?added=1`);
	}
};
