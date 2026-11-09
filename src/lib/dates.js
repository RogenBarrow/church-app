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

/**
 * "2026-11-15" → "Sun 15 Nov 2026"
 * @param {string | null | undefined} date
 * @returns {string}
 */
export function formatDate(date) {
	if (!date) return '';
	// Noon UTC on that day, formatted in UTC: the day can't shift
	return new Intl.DateTimeFormat('en-GB', {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC'
	}).format(new Date(`${date}T12:00:00Z`));
}

/**
 * "1990-03-08" → "8 Mar 1990" (no weekday: for birthdays)
 * @param {string | null | undefined} date
 * @returns {string}
 */
export function formatShortDate(date) {
	if (!date) return '';
	return new Intl.DateTimeFormat('en-GB', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC'
	}).format(new Date(`${date}T12:00:00Z`));
}

/**
 * "2026-11-15T23:00:00+00:00" → "Sun 15 Nov 2026, 19:00"
 * @param {string | null | undefined} timestamp
 * @returns {string}
 */
export function formatDateTime(timestamp) {
	if (!timestamp) return '';
	return new Intl.DateTimeFormat('en-GB', {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		timeZone: CHURCH_TIME_ZONE
	}).format(new Date(timestamp));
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
