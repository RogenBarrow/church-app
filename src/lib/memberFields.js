import { today } from './dates.js';

// The membership columns, in the order of the church's Excel sheet
// ("Draft kopjes miembresia.xlsx"). One list drives everything: the members
// table, the member page, both edit forms and the server actions that save
// them. Adding a column later = one migration + one line here.

/**
 * @typedef {Object} MemberField
 * @property {string} name      the column in `profiles`
 * @property {string} label     the label on the screen (the header of the Excel sheet is in the comment)
 * @property {'text' | 'date' | 'tel' | 'textarea'} type   which input to show
 * @property {boolean} [readonly]   shown, never edited through a form
 */

/** @type {MemberField[]} */
export const memberFields = [
	{ name: 'last_name', label: 'Fam', type: 'text' }, // Fam
	{ name: 'first_name', label: 'Nòmber', type: 'text' }, // Nòmber
	{ name: 'birth_date', label: 'Fecha di nasementu', type: 'date' }, // Fecha di nasementu
	{ name: 'address', label: 'Adrès', type: 'text' }, // Adres
	{ name: 'neighborhood', label: 'Bario', type: 'text' }, // Bario
	{ name: 'phone', label: 'Telefòn', type: 'tel' }, // Number di telefòn
	{ name: 'email', label: 'Adrès di email', type: 'text', readonly: true }, // Email adress
	{ name: 'profession', label: 'Profeshon / Estudio', type: 'text' }, // Profeshon / Estudio
	{ name: 'talents', label: 'Talento i abilidat', type: 'textarea' }, // Talento i Abilidatnan
	{ name: 'church_role', label: 'Okupashon den iglesia', type: 'text' }, // Okupashon aktual den iglesia
	{ name: 'serve_interest', label: 'Ke sirbi den', type: 'textarea' } // Tin deseo di sirbi den un area den iglesia
];

/** The fields a form may change (email is a copy of the login email) */
export const editableMemberFields = memberFields.filter((field) => !field.readonly);

/**
 * For `.select(...)`: "full_name, last_name, first_name, birth_date, …"
 * full_name is not a field of its own: the database builds it from
 * first_name + last_name (a trigger), and the app uses it wherever a
 * person is shown as one name.
 */
export const memberColumns = ['full_name', ...memberFields.map((field) => field.name)].join(', ');

/**
 * Reads the editable fields out of a submitted form, ready for `.update(...)`
 * or `.insert(...)`. Empty inputs become null (an empty string is not a date,
 * and "no value" should look the same everywhere in the database).
 *
 * The email is only read when the form actually has an email input (members
 * without a login account). It is stored in lower case, so the same address
 * typed two ways is still recognised as the same.
 * @param {FormData} formdata
 * @returns {Record<string, string | null>}
 */
export function readMemberFields(formdata) {
	/** @type {Record<string, string | null>} */
	const values = {};

	for (const field of editableMemberFields) {
		const value = formdata.get(field.name);
		values[field.name] = typeof value === 'string' && value.trim() ? value.trim() : null;
	}

	if (formdata.has('email')) {
		const email = formdata.get('email');
		values.email = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null;
	}

	return values;
}

/**
 * What is wrong with these values, or null when they are fine.
 * @param {Record<string, string | null>} values   from readMemberFields
 * @returns {string | null}
 */
export function memberFieldsProblem(values) {
	if (values.email && !looksLikeEmail(values.email)) {
		return 'E adrès di email no ta korekto';
	}
	// "YYYY-MM-DD" strings compare correctly as text
	const born = values.birth_date;
	if (born && (!/^\d{4}-\d{2}-\d{2}$/.test(born) || born < '1900-01-01' || born > today())) {
		return 'E fecha di nasementu no ta korekto';
	}
	return null;
}

/**
 * A light check that catches typos like "ana@gmail" or "ana gmail.com".
 * The real proof that an address works is the email arriving.
 * @param {string} email
 */
export function looksLikeEmail(email) {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
