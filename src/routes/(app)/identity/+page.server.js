import { error, fail } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { profile, ledTeamIds } = await parent();

	const [identityResult, timesResult] = await Promise.all([
		// The table has exactly one row
		locals.supabase
			.from('church_identity')
			.select('vision, mission_short, mission, core_values, pastors, email, whatsapp')
			.single(),
		locals.supabase
			.from('service_times')
			.select('id, name, weekdays, starts_at, ends_at, in_calendar, has_program')
			.order('position')
	]);

	const queryError = identityResult.error ?? timesResult.error;
	if (queryError || !identityResult.data) {
		error(500, { message: queryError?.message ?? 'No por a karga e identidat' });
	}

	return {
		identity: identityResult.data,
		times: timesResult.data ?? [],
		// Pastors and department leaders (RLS enforces the same)
		canEdit: profile?.role === 'pastor' || ledTeamIds.length > 0
	};
};

const onlyLeaders = 'Solamente pastor i lider por editá esaki';

/**
 * 42501 = refused by RLS
 * @param {{ code: string, message: string }} dbError
 */
const explain = ({ code, message }) => (code === '42501' ? onlyLeaders : message);

/** @satisfies {import('./$types').Actions} */
export const actions = {
	// The texts
	update: async ({ request, locals }) => {
		const formdata = await request.formData();
		const text = (/** @type {string} */ name) => String(formdata.get(name) ?? '').trim();

		const values = {
			vision: text('vision'),
			mission_short: text('mission_short'),
			mission: text('mission'),
			pastors: text('pastors'),
			email: text('email'),
			whatsapp: text('whatsapp'),
			// One value per line; empty lines and doubles are dropped
			core_values: [
				...new Set(
					text('core_values')
						.split('\n')
						.map((line) => line.trim())
						.filter(Boolean)
				)
			]
		};

		if (Object.values(values).some((value) => value.length === 0)) {
			return fail(400, { message: 'Yena tur kampo' });
		}

		const { data: updated, error: updateError } = await locals.supabase
			.from('church_identity')
			.update(values)
			.eq('id', true)
			.select('id');

		if (updateError) {
			return fail(400, { message: explain(updateError) });
		}
		// RLS filtered the row away: no error, but nothing was updated
		if (updated.length === 0) {
			return fail(403, { message: onlyLeaders });
		}
		return { success: true };
	},

	// A service time: with an id it is changed, without one it is added
	saveTime: async ({ request, locals }) => {
		const formdata = await request.formData();
		const id = String(formdata.get('id') ?? '');
		const name = String(formdata.get('name') ?? '').trim();
		const starts_at = String(formdata.get('starts_at') ?? '');
		const ends_at = String(formdata.get('ends_at') ?? '');
		// Seven tick boxes with the same name: getAll gives every ticked one
		const weekdays = formdata.getAll('weekday').map(Number);

		if (!name || !starts_at) {
			return fail(400, { message: 'Yena un nòmber i un ora' });
		}
		if (weekdays.length === 0 || weekdays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
			return fail(400, { message: 'Skohe por lo ménos un dia' });
		}

		// "HH:MM" strings compare correctly as text
		if (ends_at && ends_at <= starts_at) {
			return fail(400, { message: 'E ora di kaba mester ta despues di e ora di kuminsá' });
		}

		const values = {
			name,
			weekdays,
			starts_at,
			ends_at: ends_at || null,
			in_calendar: formdata.get('in_calendar') === 'on',
			has_program: formdata.get('has_program') === 'on'
		};

		if (id) {
			const { data: updated, error: updateError } = await locals.supabase
				.from('service_times')
				.update(values)
				.eq('id', id)
				.select('id');

			if (updateError) return fail(400, { message: explain(updateError) });
			if (updated.length === 0) return fail(403, { message: onlyLeaders });
			return { success: true };
		}

		// At the end of the list
		const { data: last } = await locals.supabase
			.from('service_times')
			.select('position')
			.order('position', { ascending: false })
			.limit(1)
			.maybeSingle();

		const { error: insertError } = await locals.supabase
			.from('service_times')
			.insert({ ...values, position: (last?.position ?? 0) + 1 });

		if (insertError) return fail(400, { message: explain(insertError) });
		return { success: true };
	},

	deleteTime: async ({ request, locals }) => {
		const id = String((await request.formData()).get('id') ?? '');

		const { data: deleted, error: deleteError } = await locals.supabase
			.from('service_times')
			.delete()
			.eq('id', id)
			.select('id');

		if (deleteError) return fail(400, { message: explain(deleteError) });
		if (deleted.length === 0) return fail(403, { message: onlyLeaders });
		return { success: true };
	}
};
