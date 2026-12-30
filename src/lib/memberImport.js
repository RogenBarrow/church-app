// Reading a CSV file with members (the bulk upload on /members/import).
//
// Everything in this file is plain JavaScript without a browser or a server
// in it, so the SAME code runs in two places:
//
//   in the browser   to show a preview the moment a file is chosen
//   on the server    again, on the uploaded file, before anything is saved
//
// The server never trusts what the browser worked out: it reads and checks
// the file itself. The preview is only there to be helpful.
//
// The steps, in order:
//   decodeCsv        bytes of the file      → text
//   parseCsv         text                   → rows of cells
//   readMembersCsv   rows of cells          → members, each with a possible problem
//   markExisting     members + the database → which ones are on the list already

import { editableMemberFields, looksLikeEmail } from './memberFields.js';

/** Biggest file we accept. (The Node server refuses requests over 512 KB.) */
export const MAX_FILE_BYTES = 400_000;

/** Most rows in one file: enough for a church, small enough to preview. */
export const MAX_ROWS = 1000;

// ── Which column is which ──────────────────────────────────────────────
// The first row of the file holds the column names. For every field: the
// names we recognise. First the header of the church's own sheet
// (Papiamentu), then the English label, then a few common variants.
// Capitals, accents, spaces and punctuation don't matter (see `simplify`).

/** @type {Record<string, string[]>} */
const columnNames = {
	last_name: ['Fam', 'Last name', 'Surname', 'Family name'],
	first_name: ['Nòmber', 'First name', 'Given name'],
	birth_date: ['Fecha di nasementu', 'Date of birth', 'Birth date', 'Birthday'],
	address: ['Adres', 'Address'],
	neighborhood: ['Bario', 'Neighbourhood', 'Neighborhood'],
	phone: ['Number di telefòn', 'Phone number', 'Phone', 'Telephone', 'Telefòn', 'Mobile'],
	email: ['Email adress', 'Email address', 'Email', 'E-mail'],
	profession: ['Profeshon / Estudio', 'Profession / Study', 'Profession', 'Study'],
	talents: ['Talento i Abilidatnan', 'Talents and skills', 'Talents', 'Skills'],
	church_role: ['Okupashon aktual den iglesia', 'Current role in church', 'Church role'],
	serve_interest: ['Tin deseo di sirbi den un area den iglesia', 'Would like to serve in']
};

/** The fields a file may fill: the editable ones, plus the email address */
export const importFields = [...editableMemberFields.map((field) => field.name), 'email'];

/**
 * "Nòmber ", "NOMBER" and "nomber" all become "nomber".
 * normalize('NFD') splits ò into o + a separate accent mark, which the first
 * replace removes; the second removes everything that isn't a letter or digit.
 * @param {string} text
 */
function simplify(text) {
	return text
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '');
}

// simplified column name → field, e.g. "fam" → "last_name"
/** @type {Map<string, string>} */
const fieldByColumnName = new Map();
for (const [field, names] of Object.entries(columnNames)) {
	fieldByColumnName.set(simplify(field), field); // the database name works too
	for (const name of names) fieldByColumnName.set(simplify(name), field);
}

/** For the help text on the page: the first (the sheet's own) name per field */
export const expectedColumns = Object.entries(columnNames).map(([field, names]) => ({
	field,
	header: names[0],
	english: names[1]
}));

// ── 1. Bytes → text ────────────────────────────────────────────────────

/**
 * Turns the bytes of the uploaded file into text.
 *
 * Excel has two "CSV" choices that look the same but aren't: "CSV UTF-8"
 * and plain "CSV", which uses an old Windows encoding where ò is a
 * different byte. So: try UTF-8 strictly, and if the bytes aren't valid
 * UTF-8, read them the old Windows way. Either file comes out right.
 *
 * @param {ArrayBuffer} buffer
 * @returns {{ text: string, error: string | null }}
 */
export function decodeCsv(buffer) {
	const bytes = new Uint8Array(buffer);

	// An Excel workbook is a zip file, and every zip file starts with "PK".
	// (An old .xls file starts with D0 CF.) Renaming it to .csv doesn't make
	// it a CSV file, so say what to do instead of showing garbage.
	const isExcel =
		(bytes[0] === 0x50 && bytes[1] === 0x4b) || (bytes[0] === 0xd0 && bytes[1] === 0xcf);
	if (isExcel) {
		return {
			text: '',
			error:
				'This is an Excel file, not a CSV file. Open it in Excel, choose File → Save As, and pick the file format "CSV UTF-8 (Comma delimited)". Then upload that file.'
		};
	}

	// Excel's "Unicode Text" starts with the two bytes FF FE
	if (bytes[0] === 0xff && bytes[1] === 0xfe) {
		return { text: new TextDecoder('utf-16le').decode(bytes), error: null };
	}

	try {
		// fatal: true → throw on bytes that aren't UTF-8, instead of guessing
		return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), error: null };
	} catch {
		return { text: new TextDecoder('windows-1252').decode(bytes), error: null };
	}
}

// ── 2. Text → rows of cells ────────────────────────────────────────────

/**
 * Which character separates the cells? Excel uses a comma in some countries
 * and a semicolon in others (where the comma is the decimal sign); "Unicode
 * Text" uses a tab. Whichever appears most in the first line wins.
 * @param {string} text
 */
function findSeparator(text) {
	const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
	let best = ',';
	let bestCount = 0;
	for (const candidate of [',', ';', '\t']) {
		const count = firstLine.split(candidate).length - 1;
		if (count > bestCount) {
			best = candidate;
			bestCount = count;
		}
	}
	return best;
}

/**
 * Splits CSV text into rows of cells.
 *
 * Not simply split(',') on every line, because a cell may be wrapped in
 * double quotes, and then it may contain the separator, a line break, or a
 * quote itself (written as two quotes):
 *
 *   Martina,"Kaya Example 12, Willemstad","She said ""hi"""
 *
 * So we walk through the text one character at a time and remember whether
 * we are inside quotes.
 *
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCsv(text) {
	// Some programs put an invisible marker (BOM) at the very start
	if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

	const separator = findSeparator(text);

	/** @type {string[][]} */
	const rows = [];
	/** @type {string[]} */
	let row = [];
	let cell = '';
	let inQuotes = false;

	for (let i = 0; i < text.length; i++) {
		const char = text[i];

		if (inQuotes) {
			if (char === '"' && text[i + 1] === '"') {
				cell += '"'; // two quotes inside quotes = one real quote
				i++;
			} else if (char === '"') {
				inQuotes = false;
			} else {
				cell += char;
			}
		} else if (char === '"' && cell === '') {
			inQuotes = true;
		} else if (char === separator) {
			row.push(cell);
			cell = '';
		} else if (char === '\n' || char === '\r') {
			// Windows ends a line with \r\n: count that as one line break
			if (char === '\r' && text[i + 1] === '\n') i++;
			row.push(cell);
			rows.push(row);
			row = [];
			cell = '';
		} else {
			cell += char;
		}
	}

	// The last line usually has no line break after it
	if (cell !== '' || row.length > 0) {
		row.push(cell);
		rows.push(row);
	}

	return rows;
}

// ── Dates ──────────────────────────────────────────────────────────────

/**
 * Reads a date of birth the way people type it, and returns it the way the
 * database wants it ("1990-03-14"), or null when it can't be read.
 *
 * Accepted:  14-03-1990   14/3/1990   14.03.1990   (day first, as in Curaçao)
 *            1990-03-14   1990/03/14                (year first)
 *            14-3-90                                (two-digit year)
 *            32946                                  (how Excel stores a date
 *                                                    when the cell isn't
 *                                                    formatted as a date)
 * @param {string} value
 * @returns {string | null}
 */
export function readDate(value) {
	let year, month, day;
	let match;

	if ((match = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) {
		[year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
	} else if ((match = value.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/))) {
		[day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
		if (match[3].length === 2) {
			// "90" → 1990, "08" → 2008: a date of birth is never in the future
			const thisYear = new Date().getFullYear();
			year += year + 2000 > thisYear ? 1900 : 2000;
		}
	} else if (/^\d{5}$/.test(value)) {
		// Excel counts days; day 25569 is 1 January 1970. Five digits only:
		// four digits is more likely just a year ("1990"), which is not a date.
		const date = new Date((Number(value) - 25569) * 86_400_000);
		[year, month, day] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
	} else {
		return null;
	}

	// Is it a real day? new Date turns 31 February into 3 March, so build the
	// date and check that it still says what we put in.
	const date = new Date(Date.UTC(year, month - 1, day));
	const real =
		date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;

	if (!real || year < 1900 || date.getTime() > Date.now()) return null;

	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// ── 3. Rows of cells → members ─────────────────────────────────────────

/**
 * @typedef {Object} ImportRow
 * @property {number} row       the row number as Excel shows it (the column names are row 1)
 * @property {Record<string, string | null>} values   ready for `.insert(...)`
 * @property {string | null} problem   why this row can't be imported, or null
 * @property {boolean} [existing]      set by markExisting: on the list already
 */

/**
 * @typedef {Object} ImportResult
 * @property {string | null} error   something wrong with the file as a whole
 * @property {string[]} unknownColumns   column names we don't know (they are skipped)
 * @property {ImportRow[]} rows
 */

/**
 * "ana" + "Martina" → "ana|martina". Two members with the same key are
 * (almost certainly) the same person.
 * @param {string | null | undefined} firstName
 * @param {string | null | undefined} lastName
 */
export function nameKey(firstName, lastName) {
	return `${simplify(firstName ?? '')}|${simplify(lastName ?? '')}`;
}

/**
 * Reads the text of a CSV file into members.
 * @param {string} text
 * @returns {ImportResult}
 */
export function readMembersCsv(text) {
	const table = parseCsv(text);

	if (table.length === 0 || table.every((cells) => cells.every((cell) => !cell.trim()))) {
		return { error: 'This file is empty.', unknownColumns: [], rows: [] };
	}

	// Row 1: the column names. columns[3] = 'address' means "the 4th cell of
	// every row is the address"; null = a column we don't know.
	const header = table[0].map((cell) => cell.trim());
	/** @type {(string | null)[]} */
	const columns = [];
	/** @type {string[]} */
	const unknownColumns = [];

	for (const name of header) {
		const field = fieldByColumnName.get(simplify(name)) ?? null;
		// The same field twice (two "Email" columns): the first one counts
		const isNew = field !== null && !columns.includes(field);
		columns.push(isNew ? field : null);
		if (!isNew && name) unknownColumns.push(name);
	}

	if (!columns.includes('last_name') && !columns.includes('first_name')) {
		return {
			error:
				'The first row of the file must hold the column names, with at least "Fam" (last name) or "Nòmber" (first name). Download the example file to see how.',
			unknownColumns: [],
			rows: []
		};
	}

	/** @type {ImportRow[]} */
	const rows = [];
	// To find the same person twice in one file
	/** @type {Map<string, number>} */
	const rowByEmail = new Map();
	/** @type {Map<string, number>} */
	const rowByName = new Map();

	for (let index = 1; index < table.length; index++) {
		const cells = table[index];

		// Excel often leaves a few empty rows at the bottom: skip them
		if (cells.every((cell) => !cell.trim())) continue;

		if (rows.length >= MAX_ROWS) {
			return {
				error: `This file has more than ${MAX_ROWS} members. Split it into smaller files and upload them one by one.`,
				unknownColumns,
				rows: []
			};
		}

		// Every field gets a value, null when the file has nothing for it.
		// (All rows of one insert must have the same set of keys.)
		/** @type {Record<string, string | null>} */
		const values = Object.fromEntries(importFields.map((field) => [field, null]));

		columns.forEach((field, position) => {
			const cell = (cells[position] ?? '').trim();
			if (field && cell) values[field] = cell;
		});

		const row = index + 1;
		/** @type {string | null} */
		let problem = null;

		if (!values.first_name && !values.last_name) {
			problem = 'No first or last name';
		}

		if (!problem && values.email) {
			// Stored in lower case, so the same address typed two ways is the same
			values.email = values.email.toLowerCase();
			if (!looksLikeEmail(values.email)) {
				problem = `"${values.email}" is not an email address`;
			}
		}

		if (!problem && values.birth_date) {
			const date = readDate(values.birth_date);
			if (date) {
				values.birth_date = date;
			} else {
				problem = `"${values.birth_date}" is not a date of birth we can read. Write it as day-month-year, for example 14-03-1990`;
			}
		}

		// The same person twice in this file?
		if (!problem) {
			const key = nameKey(values.first_name, values.last_name);
			const sameEmail = values.email ? rowByEmail.get(values.email) : undefined;
			const sameName = values.email ? undefined : rowByName.get(key);

			if (sameEmail) {
				problem = `Same email address as row ${sameEmail}`;
			} else if (sameName) {
				problem = `Same name as row ${sameName}`;
			} else {
				if (values.email) rowByEmail.set(values.email, row);
				else rowByName.set(key, row);
			}
		}

		rows.push({ row, values, problem });
	}

	if (rows.length === 0) {
		return {
			error: 'The file has column names, but no members under them.',
			unknownColumns,
			rows: []
		};
	}

	return { error: null, unknownColumns, rows };
}

// ── 4. Who is on the list already? ─────────────────────────────────────

/**
 * Marks the rows whose member is in the database already, so uploading the
 * same file twice doesn't add everyone twice.
 *
 * "The same member" = the same email address, or the same first and last
 * name. (Two different people with exactly the same name: add the second
 * one by hand with "Add member".)
 *
 * @param {ImportRow[]} rows
 * @param {{ first_name: string | null, last_name: string | null, email: string | null }[]} existing
 * @returns {ImportRow[]}   the same rows, with `existing` filled in
 */
export function markExisting(rows, existing) {
	// A Set answers "is this in the list?" quickly, however long the list is
	const emails = new Set(existing.map((m) => m.email?.toLowerCase()).filter(Boolean));
	const names = new Set(existing.map((m) => nameKey(m.first_name, m.last_name)));

	return rows.map((row) => ({
		...row,
		existing:
			!row.problem &&
			((row.values.email !== null && emails.has(row.values.email)) ||
				names.has(nameKey(row.values.first_name, row.values.last_name)))
	}));
}
