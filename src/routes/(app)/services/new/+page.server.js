import { redirect, fail, error } from '@sveltejs/kit';
import { today } from '$lib/dates';
import { newServiceRoles } from '$lib/labels';
import { notifyAssigned } from '$lib/server/notifications';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { profile } = await parent();
	if (profile?.role !== 'pastor') {
		error(403, { message: 'Solamente un pastor por krea un programa' });
	}

	const [membersResult, blocksResult] = await Promise.all([
		locals.supabase.from('profiles').select('id, full_name').order('full_name'),
		// To mark who can't on the chosen date
		locals.supabase
			.from('availability_blocks')
			.select('profile_id, starts_on, ends_on')
			.gte('ends_on', today())
	]);

	const queryError = membersResult.error ?? blocksResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	return { members: membersResult.data ?? [], blocks: blocksResult.data ?? [] };
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals, url }) => {
		const formdata = await request.formData();

		const service_date = String(formdata.get('service_date') ?? '');
		const theme = String(formdata.get('theme') ?? '').trim();
		const program_starts_at = String(formdata.get('program_starts_at') ?? '');

		if (!service_date || !program_starts_at) {
			return fail(400, { message: 'Yena un fecha i un ora' });
		}

		// One select and one text field per key person, in the order of
		// newServiceRoles: a member from the list, or a guest's name
		const profileIds = formdata.getAll('profile_id').map(String);
		const labels = formdata.getAll('person_label').map((label) => String(label).trim());

		const { data: members } = await locals.supabase
			.from('profiles')
			.select('id, full_name')
			.in('id', profileIds.filter(Boolean));

		const { data: service, error: serviceError } = await locals.supabase
			.from('services')
			.insert({ service_date, theme: theme || null, program_starts_at })
			.select('id')
			.single();

		if (serviceError) {
			return fail(400, { message: serviceError.message });
		}

		const assignments = newServiceRoles.map((role_name, i) => {
			const member = members?.find((m) => m.id === profileIds[i]);
			return {
				service_id: service.id,
				role_name,
				profile_id: member?.id ?? null,
				person_label: member ? member.full_name : labels[i] || null,
				position: i + 1
			};
		});

		const { error: assignmentsError } = await locals.supabase
			.from('service_assignments')
			.insert(assignments);

		if (assignmentsError) {
			return fail(400, { message: 'No por a agregá e hendenan klave' });
		}

		// The members who were picked get the usual email
		const { user } = await locals.safeGetSession();
		await notifyAssigned(locals.supabase, url.origin, {
			serviceId: service.id,
			assignments,
			actorId: user?.id
		});

		// Straight to the new program, to fill it
		redirect(303, `/services/${service.id}`);
	}
};
