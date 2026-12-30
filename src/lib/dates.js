// Dates and times, always in the church's timezone.
//
// Two kinds of values come out of Postgres:
//   date         "2026-11-15"                 a calendar day, no timezone at all
//   timestamptz  "2026-11-15T23:00:00+00:00"  one exact moment, stored in UTC
//
// A calendar day must never go through `new Date()` in local time (it can
// shift a day). An exact moment must always be SHOWN in the church's
// timezone, no matter where the server or the browser is.

export const CHURCH_TIME_ZONE = 'America/Curacao';

// Curaçao is UTC-4 all year (no daylight saving), so a fixed offset is safe.
const CHURCH_UTC_OFFSET = '-04:00';

/**
 * Today's calendar day in the church's timezone, e.g. "2026-11-09".
 * @returns {string}
 */
export function today() {
	// The en-CA locale formats dates as YYYY-MM-DD
	return new Intl.DateTimeFormat('en-CA', { timeZone: CHURCH_TIME_ZONE }).format(new Date());
}

// ── Papiamentu names ──
// Browsers don't know Papiamentu dates (Intl would fall back to another
// language), so the names are written out here.

const WEEKDAYS = [
	'Djadumingu',
	'Djaluna',
	'Djamars',
	'Djárason',
	'Djaweps',
	'Djabièrnè',
	'Djasabra'
];

export const WEEKDAYS_SHORT = ['Dum', 'Lun', 'Mar', 'Djár', 'Wep', 'Bièr', 'Sab'];

const MONTHS = [
	'yanüari',
	'febrüari',
	'mart',
	'aprel',
	'mei',
	'yüni',
	'yüli',
	'ougùstùs',
	'sèptèmber',
	'òktober',
	'novèmber',
	'desèmber'
];

const MONTHS_SHORT = [
	'yan',
	'feb',
	'mrt',
	'apr',
	'mei',
	'yün',
	'yül',
	'oug',
	'sèp',
	'òkt',
	'nov',
	'des'
];

/**
 * The parts of a calendar day. Noon UTC, read in UTC: the day can't shift.
 * @param {string} date
 */
function parts(date) {
	const d = new Date(`${date}T12:00:00Z`);
	return {
		weekday: d.getUTCDay(),
		day: d.getUTCDate(),
		month: d.getUTCMonth(),
		year: d.getUTCFullYear()
	};
}

/**
 * "2026-11-15" → "Dum 15 nov 2026"
 * @param {string | null | undefined} date
 * @returns {string}
 */
export function formatDate(date) {
	if (!date) return '';
	return `${WEEKDAYS_SHORT[parts(date).weekday]} ${formatShortDate(date)}`;
}

/**
 * "2026-11-15" → "Djadumingu 15 novèmber" (for a title)
 * @param {string | null | undefined} date
 * @returns {string}
 */
export function formatLongDate(date) {
	if (!date) return '';
	const { weekday, day, month } = parts(date);
	return `${WEEKDAYS[weekday]} ${day} ${MONTHS[month]}`;
}

/**
 * "1990-03-08" → "8 mrt 1990" (no weekday: for birthdays)
 * @param {string | null | undefined} date
 * @returns {string}
 */
export function formatShortDate(date) {
	if (!date) return '';
	const { day, month, year } = parts(date);
	return `${day} ${MONTHS_SHORT[month]} ${year}`;
}

/**
 * "2026-11-15" → "novèmber 2026"
 * @param {string} date
 * @returns {string}
 */
export function formatMonth(date) {
	const { month, year } = parts(date);
	return `${MONTHS[month]} ${year}`;
}

/**
 * "2026-11-15T23:00:00+00:00" → "Dum 15 nov 2026, 19:00"
 * @param {string | null | undefined} timestamp
 * @returns {string}
 */
export function formatDateTime(timestamp) {
	if (!timestamp) return '';
	const [date, time] = timestampToLocalInput(timestamp).split('T');
	return `${formatDate(date)}, ${time}`;
}

/**
 * The day of an exact moment, in Curaçao: "2026-12-31T02:30:00+00:00" → "30 des 2026"
 * (for "since …", where the weekday and the time don't matter)
 * @param {string | null | undefined} timestamp
 * @returns {string}
 */
export function formatDayOf(timestamp) {
	return formatShortDate(timestampToLocalInput(timestamp).split('T')[0]);
}

/**
 * [0] → "Djadumingu", [1, 3, 5] → "Djaluna, Djárason, Djabièrnè",
 * three or more days in a row → "Djaluna – Djabièrnè"
 * @param {number[]} weekdays   0 = Sunday … 6 = Saturday
 * @returns {string}
 */
export function formatWeekdays(weekdays) {
	// Monday first, Sunday last
	const days = [...weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
	const inARow = days.every((day, i) => i === 0 || (days[i - 1] + 1) % 7 === day);
	if (days.length > 2 && inARow) {
		return `${WEEKDAYS[days[0]]} – ${WEEKDAYS[days[days.length - 1]]}`;
	}
	return days.map((day) => WEEKDAYS[day]).join(', ');
}

/**
 * "19:00:00", "21:30:00" → "7:00 – 9:30 PM"; "19:30", null → "7:30 PM"
 * @param {string} startsAt
 * @param {string | null} endsAt
 * @returns {string}
 */
export function formatTimeRange(startsAt, endsAt) {
	const clock = (/** @type {string} */ time) => {
		const [hours, minutes] = time.split(':');
		return {
			text: `${Number(hours) % 12 || 12}:${minutes}`,
			half: Number(hours) < 12 ? 'AM' : 'PM'
		};
	};
	const start = clock(startsAt);
	if (!endsAt) return `${start.text} ${start.half}`;
	const end = clock(endsAt);
	// AM/PM once when it is the same for both
	return start.half === end.half
		? `${start.text} – ${end.text} ${end.half}`
		: `${start.text} ${start.half} – ${end.text} ${end.half}`;
}

// ── Counting with days ── (for the week of the rota and for the calendar)

/**
 * addDays("2026-11-30", 1) → "2026-12-01"
 * @param {string} date
 * @param {number} days
 * @returns {string}
 */
export function addDays(date, days) {
	const d = new Date(`${date}T12:00:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
}

/**
 * The Monday of the week this day is in. A week runs Monday to Sunday, so
 * the Sunday service closes the week.
 * @param {string} date
 * @returns {string}
 */
export function startOfWeek(date) {
	// Sunday = 0 → 6 days back; Monday = 1 → 0 days back
	return addDays(date, -((parts(date).weekday + 6) % 7));
}

/**
 * Seven days, starting at `date`.
 * @param {string} date
 * @returns {string[]}
 */
export function weekFrom(date) {
	return Array.from({ length: 7 }, (_, i) => addDays(date, i));
}

/**
 * 0 = Sunday … 6 = Saturday
 * @param {string} date
 * @returns {number}
 */
export function weekdayOf(date) {
	return parts(date).weekday;
}

/**
 * A date from the URL, or today when it is missing or nonsense.
 * @param {string | null} value
 * @returns {string}
 */
export function dateParam(value) {
	return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
		? value
		: today();
}

/**
 * The value of an <input type="datetime-local"> ("2026-11-15T19:00", church time)
 * → a timestamp Postgres understands ("2026-11-15T19:00:00-04:00").
 * Returns null if the input isn't a valid date and time.
 * @param {unknown} value
 * @returns {string | null}
 */
export function localInputToTimestamp(value) {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
	const timestamp = `${value}:00${CHURCH_UTC_OFFSET}`;
	return Number.isNaN(new Date(timestamp).getTime()) ? null : timestamp;
}

/**
 * The other way round, to pre-fill an <input type="datetime-local">.
 * @param {string | null | undefined} timestamp
 * @returns {string}
 */
export function timestampToLocalInput(timestamp) {
	if (!timestamp) return '';
	// The sv-SE locale formats as "2026-11-15 19:00"
	return new Intl.DateTimeFormat('sv-SE', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		timeZone: CHURCH_TIME_ZONE
	})
		.format(new Date(timestamp))
		.replace(' ', 'T');
}
