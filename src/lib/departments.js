// The look of the departments (= the teams in the database): a colour, an
// icon and the serving roles it starts with, from the design handover.
//
// The database only knows a team's NAME, so the look is found by name:
// "Worship", "Arise Worship" and "Worship team" all get the orange music
// note. A team we don't recognise gets a neutral grey, so nothing breaks.
//
// The colours themselves are in src/routes/layout.css (--dep-worship, …),
// where they also have a value for dark mode.

/**
 * @typedef {Object} Department
 * @property {string} key       part of the CSS names: --dep-<key>, --dep-<key>-bg
 * @property {RegExp} match     which team names belong to it
 * @property {string} icon      a name from $lib/components/Icon.svelte
 * @property {string[]} roles   the roles a NEW department of this kind starts with;
 *                              after that they are in the table team_roles
 */

/** @type {Department[]} */
const departments = [
	{
		key: 'kids',
		match: /kid|mucha/i,
		icon: 'star',
		roles: ['Lider di klas', 'Asistente', 'Check-in', 'Seguridat']
	},
	// Youth before worship: "Adorashon hubentut" is Youth
	{
		key: 'youth',
		match: /youth|hubentut|hoben/i,
		icon: 'flame',
		roles: ['Lider di hubentut', 'Asistente', 'Adorashon hubentut']
	},
	{
		key: 'worship',
		match: /worship|adorashon|alabansa|musik|band/i,
		icon: 'music',
		roles: ['Lider di adorashon', 'Kantó', 'Gitarista', 'Bajista', 'Tekladista', 'Drummer']
	},
	{
		key: 'ushers',
		match: /usher/i,
		icon: 'door',
		roles: ['Usher prinsipal', 'Usher', 'Kolekta', 'Orden di sala']
	},
	{
		key: 'media',
		match: /media|sound|sonido|tech|tekno|stream|kamera/i,
		icon: 'camera',
		roles: ['Sonido', 'Proyekshon', 'Livestream', 'Kamera', 'Potret']
	},
	{
		key: 'prayer',
		match: /pray|orashon|interces|interses/i,
		icon: 'pray',
		roles: ['Lider di orashon', 'Intersesor', 'Zoom host (5 AM)']
	},
	{
		key: 'welcome',
		match: /hospital|welcome|bon bin/i,
		icon: 'coffee',
		roles: ['Bon biní na porta', 'Bishitante nobo', 'Kafe i refresko']
	}
];

/** @type {Department} */
const unknown = { key: 'none', match: /$^/, icon: 'users', roles: [] };

/**
 * @param {string | null | undefined} teamName
 * @returns {Department}
 */
export function departmentOf(teamName) {
	return departments.find((d) => d.match.test(teamName ?? '')) ?? unknown;
}

/**
 * For the style attribute: hands the colours of this department to the
 * classes .card[data-dep], .dep-tag, .dep-dot and .dep-icon.
 *   <section class="card" data-dep style={depStyle(team.name)}>
 * @param {string | null | undefined} teamName
 */
export function depStyle(teamName) {
	const { key } = departmentOf(teamName);
	return `--dep: var(--dep-${key}); --dep-bg: var(--dep-${key}-bg)`;
}
