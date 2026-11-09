import { error, fail, redirect } from '@sveltejs/kit';
import { looksLikeEmail, readMemberFields } from '$lib/memberFields';
import { canManageMembers } from '$lib/roles';
import { canInvite, inviteMember, requireMemberManager } from '$lib/server/invite';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ parent }) => {
	const { profile } = await parent();
	if (!canManageMembers(profile)) {
		error(403, { message: 'Only pastors and administrators can add members' });
	}

	// Show the "send an invitation" tick box only if this server can send one
	return { canInvite: canInvite() };
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals }) => {
		const formdata = await request.formData();
		const values = readMemberFields(formdata);
		const wantsInvite = formdata.get('invite') === 'on';

		// On every error the typed values go back, so the form isn't emptied
		if (!values.first_name && !values.last_name) {
			return fail(400, { values, message: 'Fill in at least a first or a last name' });
		}
		if (values.email && !looksLikeEmail(values.email)) {
			return fail(400, { values, message: 'That email address does not look right' });
		}
		if (wantsInvite && !values.email) {
			return fail(400, { values, message: 'An invitation needs an email address' });
		}

		// The invitation uses the secret key, which skips RLS, so the caller is
		// checked here. (The insert below is protected by RLS on its own.)
		if (wantsInvite && !(await requireMemberManager(locals.supabase))) {
			return fail(403, { values, message: 'Only pastors and administrators can invite members' });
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
				return fail(400, { values, message: 'There is already a member with this email address' });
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
						? 'There is already a member with this email address'
						: insertError.message
			});
		}

		if (wantsInvite && values.email) {
			const { userId, error: inviteError } = await inviteMember(values.email);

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
