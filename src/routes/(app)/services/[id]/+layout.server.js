import { error } from '@sveltejs/kit';

/** @type {import('./$types').LayoutServerLoad} */
export const load = async ({ params, locals }) => {
	const [{ data: service, error: queryError }, { data: teams }] = await Promise.all([
		locals.supabase
			.from('services')
			.select(
				`
        id, title, service_date, theme, program_starts_at, is_template, status, approved_at,
        service_assignments ( id, role_name, person_label, profile_id, position, status, team_id ),
        service_sections (
            id, title, leader_label, position,
            service_items ( id, position, fixed_start, duration_min, action, who, sound, screen )
        )
    `
			)
			.eq('id', params.id)
			.order('position', { referencedTable: 'service_assignments' })
			.order('position', { referencedTable: 'service_sections' })
			.order('position', { referencedTable: 'service_sections.service_items' })
			.maybeSingle(),
		// Teams, to group the positions (page and print view), and their roles:
		// the suggestions when you add a position
		locals.supabase
			.from('teams')
			.select('id, name, team_roles ( name )')
			.order('name')
			.order('position', { referencedTable: 'team_roles' })
	]);

	if (queryError || !service) {
		error(404, 'No a haña e programa');
	}

	return { service, teams: teams ?? [] };
};
