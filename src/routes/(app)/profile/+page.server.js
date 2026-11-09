import { fail } from '@sveltejs/kit';
import { readMemberFields } from '$lib/memberFields';

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals }) => {
		// Every editable membership field, empty ones as null
		const values = readMemberFields(await request.formData());

		if (!values.first_name) {
			return fail(400, { message: 'Please fill in your first name' });
		}

		const { user } = await locals.safeGetSession();
		if (!user) {
			return fail(401, { message: 'user is not present' });
		}
		const { error } = await locals.supabase.from('profiles').update(values).eq('id', user.id);
		if (error) {
			return fail(400, { message: error.message });
		}
		return { success: true };
	}
};
