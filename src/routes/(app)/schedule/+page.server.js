import { error, fail } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals }) => {
	const today = new Date().toISOString().slice(0, 10);
	const { user } = await locals.safeGetSession();

	const { data: services, error: queryError } = await locals.supabase
		.from('services')
		.select('id, title, theme, service_date, service_assignments!inner ( id, role_name, status )')
		.eq('service_assignments.profile_id', user?.id)
		.eq('status', 'approved')
		.gte('service_date', today)
		.order('service_date');

	if (queryError) {
		error(500, { message: queryError.message });
	}

	return { services };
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
