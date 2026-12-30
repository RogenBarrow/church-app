import { error, fail } from '@sveltejs/kit';
import {
	decodeCsv,
	importFields,
	markExisting,
	MAX_FILE_BYTES,
	readMembersCsv
} from '$lib/memberImport';
import { canManageMembers } from '$lib/roles';
import { requireMemberManager } from '$lib/server/invite';

/**
 * The names and email addresses that are on the list already, to tell which
 * rows of a file are new.
 * @param {App.Locals['supabase']} supabase
 */
async function loadExisting(supabase) {
	const { data, error: queryError } = await supabase
		.from('profiles')
		.select('first_name, last_name, email');

	return { existing: data ?? [], queryError };
}

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, parent }) => {
	const { profile } = await parent();
	if (!canManageMembers(profile)) {
		error(403, { message: 'Only pastors and administrators can import members' });
	}

	// Sent to the page so the preview can already say "on the list already"
	// before anything is uploaded. (Pastors and administrators may read all
	// members anyway.)
	const { existing, queryError } = await loadExisting(locals.supabase);
	if (queryError) {
		error(500, { message: queryError.message });
	}

	return { existing };
};

/** @satisfies {import('./$types').Actions} */
export const actions = {
	default: async ({ request, locals }) => {
		// RLS refuses the insert for anyone else too; this only gives a clearer message
		if (!(await requireMemberManager(locals.supabase))) {
			return fail(403, { message: 'Only pastors and administrators can import members' });
		}

		const file = (await request.formData()).get('file');

		// An <input type="file"> arrives as a File object
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { message: 'Choose a CSV file first' });
		}
		if (file.size > MAX_FILE_BYTES) {
			return fail(400, {
				message: 'This file is too big. Split it into smaller files and upload them one by one.'
			});
		}

		// The page showed a preview, but that was worked out in the browser.
		// The server reads the file again, from scratch, with the same code.
		const { text, error: decodeError } = decodeCsv(await file.arrayBuffer());
		if (decodeError) {
			return fail(400, { message: decodeError });
		}

		const result = readMembersCsv(text);
		if (result.error) {
			return fail(400, { message: result.error });
		}

		const { existing, queryError } = await loadExisting(locals.supabase);
		if (queryError) {
			return fail(500, { message: queryError.message });
		}

		const rows = markExisting(result.rows, existing);
		const fresh = rows.filter((row) => !row.problem && !row.existing);

		if (fresh.length > 0) {
			// One insert with a list of rows: either all of them are added, or
			// (on an error) none. Records without a login: has_account stays
			// false (its default) and the database makes up the ids.
			const { error: insertError } = await locals.supabase.from('profiles').insert(
				// Only the fields we know, never whatever else a row might hold
				fresh.map((row) => Object.fromEntries(importFields.map((f) => [f, row.values[f]])))
			);

			if (insertError) {
				return fail(400, {
					message:
						insertError.code === '23505'
							? 'One of the email addresses in this file was added by someone else just now. Nothing was imported; try again.'
							: `Nothing was imported: ${insertError.message}`
				});
			}
		}

		// What the page shows afterwards
		return {
			success: true,
			added: fresh.length,
			alreadyThere: rows.filter((row) => row.existing).length,
			problems: rows
				.filter((row) => row.problem)
				.map((row) => ({ row: row.row, problem: /** @type {string} */ (row.problem) }))
		};
	}
};
