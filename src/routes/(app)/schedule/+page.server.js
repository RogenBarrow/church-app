import { error, fail } from '@sveltejs/kit';
import { today } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals }) => {
	// People are asked while the program is still a draft, and members can't
	// read drafts. This database function gives them just their own positions,
	// with the date and name of the service.
	const { data, error: queryError } = await locals.supabase.rpc('my_assignments', {
		from_date: today()
	});

	if (queryError) {
		error(500, { message: queryError.message });
	}

	/** @typedef {{ id: string, role_name: string, status: string }} Assignment */
	/** @typedef {{ id: string, title: string, theme: string | null, service_date: string, program_starts_at: string, status: string, assignments: Assignment[] }} Service */

	// One row per position → one entry per service with its positions
	/** @type {Map<string, Service>} */
	const services = new Map();
	for (const row of data ?? []) {
		if (!services.has(row.service_id)) {
			services.set(row.service_id, {
				id: row.service_id,
				title: row.service_title,
				theme: row.service_theme,
				service_date: row.service_date,
				program_starts_at: row.program_starts_at,
				status: row.service_status,
				assignments: []
			});
		}
		services
			.get(row.service_id)
			?.assignments.push({ id: row.id, role_name: row.role_name, status: row.status });
	}

	return { services: [...services.values()] };
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	respond: async ({ request, locals }) => {
		const formdata = await request.formData();
		const assignment_id = formdata.get('assignment_id');
		const response = formdata.get('response');

		if (
			typeof assignment_id !== 'string' ||
			!assignment_id ||
			(response !== 'accepted' && response !== 'declined')
		) {
			return fail(400, { message: 'E kontesta no ta bálido' });
		}

		const { data: updated, error: updateError } = await locals.supabase
			.from('service_assignments')
			.update({ status: response })
			.eq('id', assignment_id)
			.select('id');

		if (updateError) {
			return fail(400, { message: updateError.message });
		}

		if (updated.length === 0) {
			return fail(403, { message: 'Bo por kontestá solamente riba bo propio puesto' });
		}

		return { success: true };
	}
};
