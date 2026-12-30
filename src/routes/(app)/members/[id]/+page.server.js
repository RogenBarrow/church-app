import { error, fail, redirect } from '@sveltejs/kit';
import { roleLabels } from '$lib/labels';
import { canManageMembers } from '$lib/roles';
import { canInvite, deleteAccount, inviteMember, requireMemberManager } from '$lib/server/invite';
import { today } from '$lib/dates';
import { looksLikeEmail, memberColumns, memberFields, readMemberFields } from '$lib/memberFields';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, params, parent }) => {
	const { profile, ledTeamIds } = await parent();
	const isPastor = profile?.role === 'pastor';
	const canManage = canManageMembers(profile);

	if (!canManage && ledTeamIds.length === 0) {
		error(403, { message: 'Only pastors, administrators and team leaders can see members' });
	}

	const from = today();

	// Everything about one person, from five tables, in one round of queries.
	// RLS narrows each of them for leaders (only their own team's people).
	const [memberResult, assignmentsResult, blocksResult, rsvpsResult] = await Promise.all([
		// The profile with its teams: profile → memberships → team
		locals.supabase
			.from('profiles')
			.select(
				`id, role, has_account, created_at, ${memberColumns}, team_members ( is_leader, teams ( id, name ) )`
			)
			.eq('id', params.id)
			.maybeSingle(),
		// Upcoming assignments. !inner + a filter on the embedded table:
		// keep only assignments whose service is today or later.
		locals.supabase
			.from('service_assignments')
			.select('id, role_name, status, services!inner ( id, service_date, theme, title )')
			.eq('profile_id', params.id)
			.eq('services.is_template', false)
			.gte('services.service_date', from),
		locals.supabase
			.from('availability_blocks')
			.select('id, starts_on, ends_on, note')
			.eq('profile_id', params.id)
			.gte('ends_on', from)
			.order('starts_on'),
		// RSVPs for upcoming events (pastors only: leaders can't read these)
		isPastor
			? locals.supabase
					.from('event_rsvps')
					.select('status, guests, events!inner ( id, title, starts_at )')
					.eq('profile_id', params.id)
					.gte('events.starts_at', new Date().toISOString())
			: Promise.resolve({ data: [], error: null })
	]);

	// For a leader, someone outside their teams simply doesn't exist: RLS returns no row
	if (memberResult.error || !memberResult.data) {
		error(404, { message: 'Member not found' });
	}

	const queryError = assignmentsResult.error ?? blocksResult.error ?? rsvpsResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	const member = /** @type {any} */ (memberResult.data);

	return {
		// Can this server send invitations, and delete login accounts, at all?
		// (both need the secret key in .env)
		canInvite: canManage && canInvite(),
		member: {
			id: /** @type {string} */ (member.id),
			role: /** @type {string} */ (member.role),
			created_at: /** @type {string} */ (member.created_at),
			full_name: /** @type {string | null} */ (member.full_name),
			has_account: /** @type {boolean} */ (member.has_account),
			// The membership columns, by name: { last_name: …, first_name: …, … }
			details: /** @type {Record<string, string | null>} */ (
				Object.fromEntries(memberFields.map((field) => [field.name, member[field.name] ?? null]))
			)
		},
		teams: member.team_members
			.map((/** @type {any} */ tm) => ({
				id: tm.teams?.id,
				name: tm.teams?.name,
				is_leader: tm.is_leader
			}))
			.filter((/** @type {any} */ t) => t.id),
		// Embedded tables can't be sorted from the parent query, so sort here
		assignments: /** @type {any[]} */ (assignmentsResult.data ?? [])
			.map((a) => ({
				id: a.id,
				role_name: a.role_name,
				status: a.status,
				service: a.services
			}))
			.sort((a, b) => a.service.service_date.localeCompare(b.service.service_date)),
		blocks: blocksResult.data ?? [],
		rsvps: /** @type {any[]} */ (rsvpsResult.data ?? [])
			.map((r) => ({ status: r.status, guests: r.guests, event: r.events }))
			.sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at))
	};
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	// A pastor edits someone's membership details
	updateDetails: async ({ request, locals, params }) => {
		const values = readMemberFields(await request.formData());

		if (values.email && !looksLikeEmail(values.email)) {
			return fail(400, { message: 'That email address does not look right' });
		}

		const { data: updated, error: updateError } = await locals.supabase
			.from('profiles')
			.update(values)
			.eq('id', params.id)
			.select('id');

		if (updateError) {
			return fail(400, {
				// 23505 = unique_violation: another record already has this email
				message:
					updateError.code === '23505'
						? 'Another member already has this email address'
						: updateError.message
			});
		}

		// RLS: only pastors, administrators (and the person themself) may update this row
		if (updated.length === 0) {
			return fail(403, { message: 'Only pastors and administrators can edit a member' });
		}

		return { success: true, saved: 'details' };
	},

	// Give a record-only member a login: send them an invitation email
	invite: async ({ locals, params }) => {
		// The invitation uses the secret key, which skips RLS: check the caller here
		if (!(await requireMemberManager(locals.supabase))) {
			return fail(403, { message: 'Only pastors and administrators can invite members' });
		}

		const { data: member } = await locals.supabase
			.from('profiles')
			.select('email, has_account')
			.eq('id', params.id)
			.maybeSingle();

		if (!member) {
			return fail(404, { message: 'Member not found' });
		}
		if (member.has_account) {
			return fail(400, { message: 'This member already has an account' });
		}
		if (!member.email) {
			return fail(400, { message: 'Add an email address first (Edit details)' });
		}

		const { userId, error: inviteError } = await inviteMember(member.email);

		if (inviteError || !userId) {
			return fail(400, { message: `The invitation could not be sent: ${inviteError}` });
		}

		// The record was merged into the new account, which has another id
		redirect(303, `/members/${userId}?invited=1`);
	},

	// Pastors and administrators remove a member.
	//
	//   without a login  → the profile row is deleted. RLS allows that.
	//   with a login     → first the login account is deleted (secret key),
	//                      which turns the profile into a record without a
	//                      login (trigger handle_user_deleted); then that
	//                      record is deleted like any other.
	//
	// With the profile go their team memberships, blockout dates and event
	// answers (on delete cascade). Their positions on services stay, without
	// a person (on delete set null).
	remove: async ({ locals, params }) => {
		// The secret key skips RLS, so everything is checked here first, with
		// answers from the database (never from the form or the page data)
		if (!(await requireMemberManager(locals.supabase))) {
			return fail(403, { message: 'Only pastors and administrators can remove members' });
		}

		const { user } = await locals.safeGetSession();

		const [{ data: target }, { data: me }] = await Promise.all([
			locals.supabase
				.from('profiles')
				.select('id, role, has_account')
				.eq('id', params.id)
				.maybeSingle(),
			locals.supabase.from('profiles').select('role').eq('id', user?.id).maybeSingle()
		]);

		if (!target) {
			return fail(404, { message: 'Member not found' });
		}

		if (target.has_account) {
			// Removing your own account would log you out for good, and could
			// leave the church without a pastor
			if (target.id === user?.id) {
				return fail(400, { message: "You can't remove yourself" });
			}

			// An administrator manages the members, but may not remove a pastor
			// or another administrator: that would be a way around "only pastors
			// decide who has which role"
			if (target.role !== 'member' && me?.role !== 'pastor') {
				return fail(403, {
					message: 'Only a pastor can remove a pastor or an administrator'
				});
			}

			const { error: accountError } = await deleteAccount(target.id);

			if (accountError) {
				return fail(400, { message: `The login account could not be removed: ${accountError}` });
			}
		}

		const { data: deleted, error: deleteError } = await locals.supabase
			.from('profiles')
			.delete()
			.eq('id', params.id)
			.select('id');

		if (deleteError) {
			return fail(400, { message: deleteError.message });
		}

		if (deleted.length === 0) {
			return fail(400, {
				message: target.has_account
					? 'The login account is removed, but the member is still on the list. Try "Remove member" again.'
					: 'The member could not be removed'
			});
		}

		redirect(303, '/members?removed=1');
	},

	setRole: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const role = formdata.get('role');

		if (typeof role !== 'string' || !(role in roleLabels)) {
			return fail(400, { message: 'Pick a valid role' });
		}

		// Nobody may update profiles.role directly; the database function
		// checks that the caller is a pastor and does the update itself.
		const { error: roleError } = await locals.supabase.rpc('set_member_role', {
			target_profile_id: params.id,
			new_role: role
		});

		if (roleError) {
			return fail(400, { message: roleError.message });
		}

		return { success: true, saved: 'role' };
	}
};
