import { error } from '@sveltejs/kit';
import { today } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, url }) => {
	const past = url.searchParams.has('past');

	let query = locals.supabase
		.from('services')
		.select('id, title, service_date, theme, status')
		.eq('is_template', false);

	if (past) {
		query = query.lt('service_date', today()).order('service_date', { ascending: false });
	} else {
		query = query.gte('service_date', today()).order('service_date');
	}

	const { data: services, error: queryError } = await query;

	if (queryError) {
		error(500, { message: 'No por a karga e programanan' });
	}

	return { services, past };
};
