import { fail } from '@sveltejs/kit';
import { memberFieldsProblem, readMemberFields } from '$lib/memberFields';

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals }) => {
		// Every editable membership field, empty ones as null
		const values = readMemberFields(await request.formData());

		if (!values.first_name) {
			return fail(400, { message: 'Yena bo nòmber' });
		}

		const problem = memberFieldsProblem(values);
		if (problem) {
			return fail(400, { message: problem });
		}

		const { user } = await locals.safeGetSession();
		if (!user) {
			return fail(401, { message: 'Drenta di nobo' });
		}
		const { error } = await locals.supabase.from('profiles').update(values).eq('id', user.id);
		if (error) {
			return fail(400, { message: error.message });
		}
		return { success: true };
	}
};
