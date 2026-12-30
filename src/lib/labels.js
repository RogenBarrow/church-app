// The text (and colours) shown for the enum values stored in the database.
// One place, so every page shows the same words. The values themselves
// (pending, draft, …) stay English: they live in the database and the code.
//
// The *Classes go on a pill:  <span class={['pill', serviceStatusClasses[status]]}>
// A pill always shows the word too, never the colour alone.

/** @type {Record<string, string>} */
export const assignmentStatusLabels = {
	pending: 'Ta warda',
	accepted: 'Konfirmá',
	declined: 'No por'
};

/** @type {Record<string, string>} */
export const assignmentStatusClasses = {
	pending: 'pill-wait',
	accepted: 'pill-ok',
	declined: 'pill-no'
};

/** @type {Record<string, string>} */
export const serviceStatusLabels = {
	draft: 'Konsepto',
	submitted: 'Ta warda aprobashon',
	approved: 'Aprobá'
};

/** @type {Record<string, string>} */
export const serviceStatusClasses = {
	draft: 'pill-quiet',
	submitted: 'pill-wait',
	approved: 'pill-ok'
};

/** @type {Record<string, string>} */
export const rsvpLabels = {
	going: 'Ta bini',
	maybe: 'Kisas',
	not_going: 'No por'
};

/** @type {Record<string, string>} */
export const rsvpClasses = {
	going: 'pill-ok',
	maybe: 'pill-wait',
	not_going: 'pill-quiet'
};

/** @type {Record<string, string>} */
export const roleLabels = {
	member: 'Miembro',
	administrator: 'Atministradó',
	pastor: 'Pastor'
};

/** Shown for a person whose name isn't filled in */
export const noName = '(sin nòmber)';

/** Shown for a position nobody has yet */
export const openPosition = 'Ainda no tin hende';

/**
 * The name of a service. Every service gets the title "Sunday service" from
 * the database unless someone typed another one, so show that in Papiamentu.
 * @param {{ title: string, theme?: string | null }} service
 */
export function serviceName({ title, theme }) {
	return theme || (title === 'Sunday service' ? 'Asamblea di Famia' : title);
}

/**
 * The key people the app creates with every new service have English names in
 * the database. Anything else is shown as it was typed.
 * @type {Record<string, string>}
 */
const keyRoles = {
	'Service coordinator': 'Koordinadó di sirbishi',
	Preacher: 'Predikadó',
	'Open church': 'Habri misa',
	'Close church': 'Sera misa'
};

/** The key people every new service starts with */
export const newServiceRoles = Object.keys(keyRoles);

/** @param {string} roleName */
export function roleLabel(roleName) {
	return keyRoles[roleName] ?? roleName;
}
