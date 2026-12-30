import { error } from '@sveltejs/kit';
import { fail, redirect } from '@sveltejs/kit';
import { canSendEmail } from '$lib/server/email';
import { notifyAssigned, notifyProgram } from '$lib/server/notifications';

/**
 * The two columns that say WHO is assigned: the member (profile_id) and the
 * name to show (person_label). No member picked → both empty.
 * @param {App.Locals['supabase']} supabase
 * @param {FormDataEntryValue | null} profile_id
 * @returns {Promise<{ profile_id: string | null, person_label: string | null }>}
 */
async function findPerson(supabase, profile_id) {
	if (typeof profile_id !== 'string' || !profile_id) {
		return { profile_id: null, person_label: null };
	}

	const { data: member } = await supabase
		.from('profiles')
		.select('full_name')
		.eq('id', profile_id)
		.maybeSingle();

	return { profile_id, person_label: member?.full_name ?? null };
}

// Shown when RLS refused a change. The usual reason: a leader had the page
// open while the pastor approved the program.
const notSaved =
	'E kambio no ta wardá: bo no por kambia e programa aki (mas). Karga e página di nobo; kisas e ta aprobá kaba.';

/**
 * What to say about a database error. 42501 = refused by RLS (for an insert;
 * a refused update or delete gives no error, it just changes no rows).
 * @param {{ code: string, message: string }} dbError
 */
const explain = ({ code, message }) => (code === '42501' ? notSaved : message);

/**
 * The text of a field without spaces around it; '' when it isn't there.
 * @param {FormData} formdata
 * @param {string} name
 */
function text(formdata, name) {
	const value = formdata.get(name);
	return typeof value === 'string' ? value.trim() : '';
}

/**
 * The "minutes" field: empty → null, otherwise a whole number from 0 to 600.
 * @param {FormData} formdata
 * @returns {{ minutes: number | null, valid: boolean }}
 */
function readMinutes(formdata) {
	const value = text(formdata, 'duration_min');
	if (!value) return { minutes: null, valid: true };
	const minutes = Number(value);
	return { minutes, valid: Number.isInteger(minutes) && minutes >= 0 && minutes <= 600 };
}

const badMinutes = 'E minütnan mester ta un number entre 0 i 600';

/**
 * Which departments get the program by email: what was ticked in the pop-up,
 * minus what this user may not email. A pastor may email every department and
 * the key people, a leader only the departments they lead. Asked from the
 * database, never taken from the form.
 * @param {App.Locals} locals
 * @param {FormData} formdata
 * @returns {Promise<{ groups: string[], wholeTeams: boolean }>}
 */
async function readMailChoice(locals, formdata) {
	const ticked = formdata.getAll('group').map(String);
	const wholeTeams = formdata.get('whole_teams') === 'on';

	const { user } = await locals.safeGetSession();
	const [{ data: me }, { data: led }] = await Promise.all([
		locals.supabase.from('profiles').select('role').eq('id', user?.id).maybeSingle(),
		locals.supabase
			.from('team_members')
			.select('team_id')
			.eq('profile_id', user?.id)
			.eq('is_leader', true)
	]);

	if (me?.role === 'pastor') return { groups: ticked, wholeTeams };

	const mine = (led ?? []).map((t) => t.team_id);
	return { groups: ticked.filter((group) => mine.includes(group)), wholeTeams };
}

/** @satisfies {import('./$types').Actions} */
export const actions = {
	addSection: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const title = text(formdata, 'title');
		const leader_label = text(formdata, 'leader_label');

		if (!title) {
			return fail(400, {
				title,
				message: 'Yena un título'
			});
		}

		const { data: last } = await locals.supabase
			.from('service_sections')
			.select('position')
			.eq('service_id', params.id)
			.order('position', { ascending: false })
			.limit(1)
			.maybeSingle();

		const position = (last?.position ?? 0) + 1;

		const { error: insertError } = await locals.supabase
			.from('service_sections')
			.insert({ service_id: params.id, title, leader_label: leader_label || null, position });
		if (insertError) {
			return fail(400, { message: explain(insertError) });
		}

		return { success: true };
	},

	addItem: async ({ request, locals }) => {
		const formdata = await request.formData();
		const section_id = formdata.get('section_id');
		const action = text(formdata, 'action');
		const { minutes, valid } = readMinutes(formdata);
		const fixed_start = formdata.get('fixed_start');

		if (typeof section_id !== 'string' || !section_id || !action) {
			return fail(400, { message: 'Yena un akshon' });
		}
		if (!valid) {
			return fail(400, { message: badMinutes });
		}

		const { data: last } = await locals.supabase
			.from('service_items')
			.select('position')
			.order('position', { ascending: false })
			.eq('section_id', section_id)
			.limit(1)
			.maybeSingle();

		const position = (last?.position ?? 0) + 1;

		const { error: insertError } = await locals.supabase.from('service_items').insert({
			section_id,
			action,
			position,
			who: formdata.get('who') || null,
			sound: formdata.get('sound') || null,
			screen: formdata.get('screen') || null,
			fixed_start: fixed_start || null,
			duration_min: minutes
		});

		if (insertError) {
			return fail(400, { message: explain(insertError) });
		}

		return { success: true };
	},

	deleteItem: async ({ request, locals }) => {
		const formData = await request.formData();
		const item_id = formData.get('item_id');

		if (typeof item_id !== 'string' || !item_id) {
			return fail(400, { message: 'No a haña e punto' });
		}

		const { data: deleted, error: deleteError } = await locals.supabase
			.from('service_items')
			.delete()
			.eq('id', item_id)
			.select('id');

		if (deleteError) {
			return fail(400, { message: deleteError.message });
		}
		if (deleted.length === 0) {
			return fail(403, { message: notSaved });
		}

		return { success: true };
	},

	moveItem: async ({ request, locals }) => {
		const formData = await request.formData();
		const item_id = formData.get('item_id');
		const direction = formData.get('direction');

		if (typeof item_id !== 'string' || !item_id || (direction !== 'up' && direction !== 'down')) {
			return fail(400, { message: 'No por a move e punto' });
		}

		const { data: item } = await locals.supabase
			.from('service_items')
			.select('id, section_id, position')
			.eq('id', item_id)
			.single();

		if (!item) {
			return fail(404, { message: 'No a haña e punto' });
		}

		let neighborQuery = locals.supabase
			.from('service_items')
			.select('id, position')
			.eq('section_id', item.section_id);

		if (direction === 'up') {
			neighborQuery = neighborQuery
				.lt('position', item.position)
				.order('position', { ascending: false });
		} else {
			neighborQuery = neighborQuery
				.gt('position', item.position)
				.order('position', { ascending: true });
		}

		const { data: neighbour } = await neighborQuery.limit(1).maybeSingle();

		if (!neighbour) {
			return { success: true };
		}

		const { data: moved, error: firstError } = await locals.supabase
			.from('service_items')
			.update({ position: neighbour.position })
			.eq('id', item.id)
			.select('id');

		if (!firstError && moved.length === 0) {
			return fail(403, { message: notSaved });
		}

		const { error: secondError } = await locals.supabase
			.from('service_items')
			.update({ position: item.position })
			.eq('id', neighbour.id);

		const updateError = firstError ?? secondError;
		if (updateError) {
			return fail(400, { message: updateError.message });
		}

		return { success: true };
	},

	deleteSection: async ({ request, locals }) => {
		const formData = await request.formData();
		const section_id = formData.get('section_id');

		if (typeof section_id !== 'string' || !section_id) {
			return fail(400, { message: 'No a haña e parti' });
		}

		const { data: deleted, error: deleteSectionError } = await locals.supabase
			.from('service_sections')
			.delete()
			.eq('id', section_id)
			.select('id');

		if (deleteSectionError) {
			return fail(400, { message: deleteSectionError.message });
		}
		if (deleted.length === 0) {
			return fail(403, { message: notSaved });
		}

		return { success: true };
	},

	updateSection: async ({ request, locals }) => {
		const formdata = await request.formData();
		const section_id = text(formdata, 'section_id');
		const title = text(formdata, 'title');

		if (!section_id || !title) {
			return fail(400, { message: 'Yena un título' });
		}

		const { data: updated, error: updateError } = await locals.supabase
			.from('service_sections')
			.update({ title, leader_label: text(formdata, 'leader_label') || null })
			.eq('id', section_id)
			.select('id');

		if (updateError) {
			return fail(400, { message: updateError.message });
		}
		if (updated.length === 0) {
			return fail(403, { message: notSaved });
		}
		return { success: true };
	},

	// Swap a section with the one above or below it
	moveSection: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const section_id = text(formdata, 'section_id');
		const step = { up: -1, down: 1 }[text(formdata, 'direction')];

		const { data: sections } = await locals.supabase
			.from('service_sections')
			.select('id')
			.eq('service_id', params.id)
			.order('position');

		const from = (sections ?? []).findIndex((section) => section.id === section_id);
		if (!sections || from === -1 || step === undefined) {
			return fail(400, { message: 'No a haña e parti' });
		}

		const to = from + step;
		if (to < 0 || to >= sections.length) {
			return { success: true }; // already the first or the last one
		}

		// The new order, and every section gets the number of its place in it.
		// (Safer than swapping two numbers: old programs can have doubles.)
		const order = sections.map((section) => section.id);
		[order[from], order[to]] = [order[to], order[from]];

		const results = await Promise.all(
			order.map((id, i) =>
				locals.supabase
					.from('service_sections')
					.update({ position: i + 1 })
					.eq('id', id)
					.select('id')
			)
		);

		const failed = results.find((result) => result.error);
		if (failed?.error) {
			return fail(400, { message: failed.error.message });
		}
		if (results.some((result) => result.data?.length === 0)) {
			return fail(403, { message: notSaved });
		}
		return { success: true };
	},

	updateItem: async ({ request, locals }) => {
		const formdata = await request.formData();
		const item_id = formdata.get('item_id');
		const action = text(formdata, 'action');
		const { minutes, valid } = readMinutes(formdata);
		const fixed_start = formdata.get('fixed_start');

		if (typeof item_id !== 'string' || !item_id || !action) {
			return fail(400, { message: 'Yena un akshon' });
		}
		if (!valid) {
			return fail(400, { message: badMinutes });
		}

		// .select(): get back what was really changed. RLS doesn't give an error
		// for a row you may not change; it just changes nothing.
		const { data: updated, error: updateError } = await locals.supabase
			.from('service_items')
			.update({
				action,
				duration_min: minutes,
				fixed_start: fixed_start || null,
				who: formdata.get('who') || null,
				sound: formdata.get('sound') || null,
				screen: formdata.get('screen') || null
			})
			.eq('id', item_id)
			.select('id');

		if (updateError) {
			return fail(400, { message: updateError.message });
		}
		if (updated.length === 0) {
			return fail(403, { message: notSaved });
		}

		return { success: true };
	},

	copy: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const new_date = formdata.get('new_date');

		if (typeof new_date !== 'string' || !new_date) {
			return fail(400, { message: 'Skohe un fecha' });
		}

		const { data: newId, error: copyError } = await locals.supabase.rpc('copy_service', {
			source_id: params.id,
			new_date,
			as_template: false
		});

		if (copyError) {
			return fail(400, { message: copyError.message });
		}

		return redirect(303, `/services/${newId}?copied=1`);
	},

	deleteService: async ({ locals, params }) => {
		const { data: deleted, error: deleteError } = await locals.supabase
			.from('services')
			.delete()
			.eq('id', params.id)
			.select('id');

		if (deleteError) {
			return fail(400, { message: deleteError.message });
		}

		if (deleted.length === 0) {
			return fail(403, { message: 'Solamente un pastor por kita un programa' });
		}

		return redirect(303, '/services?deleted=1');
	},

	saveTemplate: async ({ request, locals, params }) => {
		const formdata = await request.formData();
		const title = text(formdata, 'title');

		if (!title) {
			return fail(400, { message: 'Duna e modelo un nòmber' });
		}

		const { data: newId, error: copyError } = await locals.supabase.rpc('copy_service', {
			source_id: params.id,
			new_date: null,
			as_template: true,
			new_title: title
		});

		if (copyError) {
			return fail(400, { message: copyError.message });
		}

		return redirect(303, `/services/${newId}?template=1`);
	},

	updateDetails: async ({ request, locals, params, url }) => {
		const formdata = await request.formData();
		const title = text(formdata, 'title');
		const theme = text(formdata, 'theme');
		const service_date = formdata.get('service_date');
		const program_starts_at = formdata.get('program_starts_at');

		if (!title || typeof program_starts_at !== 'string' || !program_starts_at) {
			return fail(400, { message: 'Yena un título i un ora' });
		}

		const { data: saved, error: queryError } = await locals.supabase
			.from('services')
			.update({
				title,
				theme: theme || null,
				service_date: service_date || null,
				program_starts_at
			})
			.eq('id', params.id)
			.select('id');

		if (queryError) {
			return fail(400, { message: queryError.message });
		}
		// Nothing saved → stop here: nobody may get an email about it either
		if (saved.length === 0) {
			return fail(403, { message: notSaved });
		}

		const ids = formdata.getAll('assignment_id');
		const profileIds = formdata.getAll('profile_id').map(String);
		const labels = formdata.getAll('person_label');

		const chosen = profileIds.filter((id) => id);
		const { data: chosenMembers } = await locals.supabase
			.from('profiles')
			.select('id, full_name')
			.in('id', chosen);

		/** @type {Record<string, string>} */
		const nameById = {};
		for (const m of chosenMembers ?? []) nameById[m.id] = m.full_name ?? '';

		// Who has each position NOW, before saving. This form saves all key
		// people every time, also the ones that didn't change; only someone who
		// is NEW on a position should get an email.
		const { data: before } = await locals.supabase
			.from('service_assignments')
			.select('id, profile_id, role_name')
			.in('id', ids.map(String));

		/** @type {{ profile_id: string, role_name: string }[]} */
		const newPicks = [];

		for (let i = 0; i < ids.length; i++) {
			const profile_id = profileIds[i] || null;

			const { data: changed, error: assignmentsError } = await locals.supabase
				.from('service_assignments')
				.update({
					profile_id,
					person_label: profile_id ? nameById[profile_id] : String(labels[i] ?? '').trim() || null
				})
				.eq('id', ids[i])
				.select('id');

			if (assignmentsError) {
				return fail(400, { message: assignmentsError.message });
			}
			if (changed.length === 0) {
				return fail(403, { message: notSaved });
			}

			const old = before?.find((a) => a.id === ids[i]);
			if (old && profile_id && profile_id !== old.profile_id) {
				newPicks.push({ profile_id, role_name: old.role_name });
			}
		}

		const { user } = await locals.safeGetSession();
		const notice = await notifyAssigned(locals.supabase, url.origin, {
			serviceId: params.id,
			assignments: newPicks,
			actorId: user?.id
		});

		return { success: true, notice };
	},

	approve: async ({ request, locals, params, url }) => {
		const choice = await readMailChoice(locals, await request.formData());

		const { data: updated, error: approveError } = await locals.supabase
			.from('services')
			.update({ status: 'approved' })
			.eq('id', params.id)
			.select('id');

		if (approveError) {
			return fail(400, { message: approveError.message });
		}

		if (updated.length === 0) {
			return fail(403, { message: 'Solamente un pastor por aprobá un programa' });
		}

		// The program is final: the chosen departments get an email.
		// (A failed email never undoes the approval; `notice` says how it went.)
		const notice = await notifyProgram(locals.supabase, url.origin, {
			serviceId: params.id,
			...choice
		});

		return { success: true, notice };
	},

	// Email a program that is approved already: a leader to their own
	// departments, or the pastor (again)
	notify: async ({ request, locals, params, url }) => {
		const choice = await readMailChoice(locals, await request.formData());

		if (choice.groups.length === 0) {
			return fail(400, { message: 'Skohe por lo ménos un departamento' });
		}

		const { data: service } = await locals.supabase
			.from('services')
			.select('status')
			.eq('id', params.id)
			.maybeSingle();

		if (service?.status !== 'approved') {
			return fail(400, { message: 'E programa mester ta aprobá promé' });
		}

		if (!canSendEmail()) {
			return fail(400, { message: 'Email no ta konfigurá riba e server aki' });
		}

		const notice = await notifyProgram(locals.supabase, url.origin, {
			serviceId: params.id,
			...choice
		});

		if (!notice) {
			return fail(400, {
				message: 'No tin niun hende ku un adrès di email, òf e sirbishi a pasa kaba'
			});
		}

		return { success: true, notice };
	},

	// draft → submitted (leaders and pastors). The database function checks who may.
	submit: async ({ locals, params }) => {
		const { error: submitError } = await locals.supabase.rpc('submit_service', {
			target_service_id: params.id
		});

		if (submitError) {
			return fail(400, { message: submitError.message });
		}

		return { success: true };
	},

	// A position in a team, e.g. "Keys" in Worship, optionally with a member already picked
	addAssignment: async ({ request, locals, params, url }) => {
		const formdata = await request.formData();
		const team_id = formdata.get('team_id');
		const role_name = formdata.get('role_name');
		const profile_id = formdata.get('profile_id');

		if (
			typeof team_id !== 'string' ||
			!team_id ||
			typeof role_name !== 'string' ||
			!role_name.trim()
		) {
			return fail(400, { message: 'Duna e puesto un nòmber, p.e. Tekladista' });
		}

		const person = await findPerson(locals.supabase, profile_id);

		const { data: last } = await locals.supabase
			.from('service_assignments')
			.select('position')
			.eq('service_id', params.id)
			.order('position', { ascending: false })
			.limit(1)
			.maybeSingle();

		const { error: insertError } = await locals.supabase.from('service_assignments').insert({
			service_id: params.id,
			team_id,
			role_name: role_name.trim(),
			...person,
			position: (last?.position ?? 0) + 1
		});

		if (insertError) {
			return fail(400, { message: explain(insertError) });
		}

		// A member was picked right away: tell them
		const { user } = await locals.safeGetSession();
		const notice = await notifyAssigned(locals.supabase, url.origin, {
			serviceId: params.id,
			assignments: [{ profile_id: person.profile_id, role_name: role_name.trim() }],
			actorId: user?.id
		});

		return { success: true, notice };
	},

	// Pick (or clear) the member for one team position
	assignMember: async ({ request, locals, params, url }) => {
		const formdata = await request.formData();
		const assignment_id = formdata.get('assignment_id');

		if (typeof assignment_id !== 'string' || !assignment_id) {
			return fail(400, { message: 'Skohe un puesto' });
		}

		const person = await findPerson(locals.supabase, formdata.get('profile_id'));

		// Who had this position until now? (To email only someone who is new on it.)
		const { data: before } = await locals.supabase
			.from('service_assignments')
			.select('profile_id')
			.eq('id', assignment_id)
			.maybeSingle();

		const { data: updated, error: updateError } = await locals.supabase
			.from('service_assignments')
			.update(person)
			.eq('id', assignment_id)
			.select('id, role_name');

		if (updateError) {
			return fail(400, { message: updateError.message });
		}

		// RLS filtered the row away: no error, but nothing was updated
		if (updated.length === 0) {
			return fail(403, {
				message:
					'Bo por asigná solamente bo propio departamento, i solamente ora e programa ta konsepto'
			});
		}

		// Someone else than before was picked: tell them
		let notice = '';
		if (person.profile_id && person.profile_id !== before?.profile_id) {
			const { user } = await locals.safeGetSession();
			notice = await notifyAssigned(locals.supabase, url.origin, {
				serviceId: params.id,
				assignments: [{ profile_id: person.profile_id, role_name: updated[0].role_name }],
				actorId: user?.id
			});
		}

		return { success: true, notice };
	},

	deleteAssignment: async ({ request, locals }) => {
		const formdata = await request.formData();
		const assignment_id = formdata.get('assignment_id');

		if (typeof assignment_id !== 'string' || !assignment_id) {
			return fail(400, { message: 'Skohe un puesto' });
		}

		const { data: deleted, error: deleteError } = await locals.supabase
			.from('service_assignments')
			.delete()
			.eq('id', assignment_id)
			.select('id');

		if (deleteError) {
			return fail(400, { message: deleteError.message });
		}

		if (deleted.length === 0) {
			return fail(403, {
				message:
					'Bo por asigná solamente bo propio departamento, i solamente ora e programa ta konsepto'
			});
		}

		return { success: true };
	},

	unapprove: async ({ locals, params }) => {
		const { data: updated, error: approveError } = await locals.supabase
			.from('services')
			.update({ status: 'draft' })
			.eq('id', params.id)
			.select('id');

		if (approveError) {
			return fail(400, { message: approveError.message });
		}

		if (updated.length === 0) {
			return fail(403, { message: 'Solamente un pastor por pone un programa bèk na konsepto' });
		}

		return { success: true };
	}
};

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { service, profile, ledTeamIds } = await parent();

	const isPastor = profile?.role === 'pastor';
	const isLeader = ledTeamIds.length > 0;

	// Members only see the program, so they don't need any of this
	if (!isPastor && !isLeader) {
		return { members: [], unavailableIds: [], teamMembers: [] };
	}

	// RLS decides how much each query returns:
	// a pastor gets everyone, a leader only the people in the teams they lead.
	const [membersResult, teamMembersResult, blocksResult] = await Promise.all([
		locals.supabase.from('profiles').select('id, full_name').order('full_name'),
		locals.supabase.from('team_members').select('team_id, profile_id'),
		service.service_date
			? locals.supabase
					.from('availability_blocks')
					.select('profile_id')
					.lte('starts_on', service.service_date)
					.gte('ends_on', service.service_date)
			: Promise.resolve({ data: [], error: null })
	]);

	const queryError = membersResult.error ?? teamMembersResult.error ?? blocksResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	return {
		members: membersResult.data ?? [],
		teamMembers: teamMembersResult.data ?? [],
		unavailableIds: (blocksResult.data ?? []).map((b) => b.profile_id)
	};
};
