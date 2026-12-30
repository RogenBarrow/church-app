import { error, fail } from '@sveltejs/kit';
import { today } from '$lib/dates';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals }) => {
	const { user } = await locals.safeGetSession();

	const { data: blocks, error: queryError } = await locals.supabase
		.from('availability_blocks')
		.select('id, starts_on, ends_on, note')
		.eq('profile_id', user?.id)
		.gte('ends_on', today())
		.order('starts_on');

	if (queryError) {
		return error(500, { message: queryError.message });
	}

	return { blocks };
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	add: async ({ request, locals }) => {
		const formdata = await request.formData();
		const starts_on = formdata.get('starts_on');
		const ends_on = formdata.get('ends_on');
		const note = formdata.get('note');

		if (typeof starts_on !== 'string' || typeof ends_on !== 'string' || !starts_on || !ends_on) {
			return fail(400, {
				message: 'Skohe un fecha pa kuminsá i un pa kaba'
			});
		}

		if (ends_on < starts_on) {
			return fail(400, { message: 'E último dia no por ta promé ku e promé dia' });
		}

		if (ends_on < today()) {
			return fail(400, { message: 'E fecha aki a pasa kaba' });
		}

		const { user } = await locals.safeGetSession();
		const { data: same } = await locals.supabase
			.from('availability_blocks')
			.select('id')
			.eq('profile_id', user?.id)
			.eq('starts_on', starts_on)
			.eq('ends_on', ends_on)
			.limit(1);

		if (same && same.length > 0) {
			return fail(400, { message: 'Bo a bloke e fecha aki kaba' });
		}

		const { error: insertError } = await locals.supabase
			.from('availability_blocks')
			.insert({ starts_on, ends_on, note: note || null });

		if (insertError) {
			return fail(400, { message: insertError.message });
		}

		// Already scheduled on one of these days? Blocking the date doesn't answer
		// that, so the page reminds them to do it.
		const { data: mine } = await locals.supabase.rpc('my_assignments', { from_date: starts_on });
		const conflicts = (mine ?? []).filter(
			(/** @type {any} */ a) => a.service_date <= ends_on && a.status !== 'declined'
		).length;

		return { success: true, conflicts };
	},

	delete: async ({ request, locals }) => {
		const formdata = await request.formData();
		const block_id = formdata.get('block_id');

		if (typeof block_id !== 'string' || !block_id) {
			return fail(400, {
				message: 'No a haña e fecha'
			});
		}

		const { data: deleted, error: deleteError } = await locals.supabase
			.from('availability_blocks')
			.delete()
			.eq('id', block_id)
			.select('id');

		if (deleteError) {
			return fail(400, { message: deleteError.message });
		}
		if (deleted.length === 0) {
			return fail(404, { message: 'No a haña e fecha. Karga e página di nobo.' });
		}

		return { success: true };
	}
};
