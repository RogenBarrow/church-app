// Tests the plain JavaScript helpers: dates, program times, the CSV import, …
//   pnpm test

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as dates from '../src/lib/dates.js';
import { departmentOf } from '../src/lib/departments.js';
import { memberFieldsProblem } from '../src/lib/memberFields.js';
import { decodeCsv, markExisting, readDate, readMembersCsv } from '../src/lib/memberImport.js';
import { computeProgramEnd, computeSchedule } from '../src/lib/program.js';

test('dates are written in Papiamentu, in Curaçao time', () => {
	assert.equal(dates.formatDate('2026-11-15'), 'Dum 15 nov 2026');
	assert.equal(dates.formatDate('2026-12-30'), 'Djár 30 des 2026');
	assert.equal(dates.formatLongDate('2026-12-30'), 'Djárason 30 desèmber');
	// 01:30 UTC on Monday is still Sunday evening in Curaçao
	assert.equal(dates.formatDateTime('2026-11-16T01:30:00+00:00'), 'Dum 15 nov 2026, 21:30');
	assert.equal(dates.formatDayOf('2026-12-31T02:30:00+00:00'), '30 des 2026');
	assert.equal(dates.formatDayOf(null), '');
	assert.equal(dates.formatDate(null), '');
});

test('today is the day in Curaçao, not in UTC', (t) => {
	// Sunday 10 January, 20:30 in Curaçao = Monday 00:30 UTC
	t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-11T00:30:00Z') });
	assert.equal(dates.today(), '2027-01-10');
});

test('a week runs from Monday to Sunday', () => {
	assert.equal(dates.startOfWeek('2027-01-03'), '2026-12-28');
	assert.equal(dates.startOfWeek('2026-12-28'), '2026-12-28');
	assert.equal(dates.addDays('2026-12-31', 1), '2027-01-01');
	assert.equal(dates.dateParam('nonsense'), dates.today());
});

test('weekdays and times in words', () => {
	assert.equal(dates.formatWeekdays([1, 2, 3, 4, 5]), 'Djaluna – Djabièrnè');
	assert.equal(dates.formatWeekdays([5, 1, 3]), 'Djaluna, Djárason, Djabièrnè');
	assert.equal(dates.formatTimeRange('09:30:00', '12:00:00'), '9:30 AM – 12:00 PM');
	assert.equal(dates.formatTimeRange('19:00', '21:30'), '7:00 – 9:30 PM');
	assert.equal(dates.formatTimeRange('19:30', null), '7:30 PM');
});

test('program times: one item after the other, a fixed time wins', () => {
	const sections = [
		{
			service_items: [
				{ id: 'a', fixed_start: null, duration_min: 5 },
				{ id: 'b', fixed_start: null, duration_min: 25 },
				{ id: 'c', fixed_start: '09:50:00', duration_min: 40 }
			]
		}
	];
	const schedule = computeSchedule('09:30:00', sections);
	assert.deepEqual(schedule.b, { start: 575, end: 600, overlap: false });
	assert.equal(schedule.c.overlap, true); // 09:50 is before b ends (10:00)
	assert.equal(computeProgramEnd(570, schedule), 630);
});

test('departments are recognised by name', () => {
	const expected = {
		'Arise Kids': 'kids',
		'Arise Worship': 'worship',
		Ushering: 'ushers',
		'Media Team': 'media',
		Hubentut: 'youth',
		'Orashon i Intersesion': 'prayer',
		'Bon Biní': 'welcome',
		Parking: 'none'
	};
	for (const [name, key] of Object.entries(expected)) assert.equal(departmentOf(name).key, key);
});

test('member details are checked', () => {
	assert.equal(memberFieldsProblem({ birth_date: '1990-03-14', email: 'a@b.co' }), null);
	assert.equal(memberFieldsProblem({ birth_date: null }), null);
	assert.ok(memberFieldsProblem({ birth_date: '2990-01-01' }));
	assert.ok(memberFieldsProblem({ email: 'ana@gmail' }));
});

test('CSV: dates of birth the way people type them', () => {
	assert.equal(readDate('14-03-1990'), '1990-03-14');
	assert.equal(readDate('14.3.90'), '1990-03-14');
	assert.equal(readDate('1990-03-14'), '1990-03-14');
	assert.equal(readDate('32946'), '1990-03-14'); // how Excel stores it
	assert.equal(readDate('31-02-1990'), null);
	assert.equal(readDate('1990'), null);
});

test('CSV: the example file on the import page is correct', () => {
	const file = readFileSync(new URL('../static/members-example.csv', import.meta.url));
	const { text, error } = decodeCsv(new Uint8Array(file).buffer);
	assert.equal(error, null);
	const result = readMembersCsv(text);
	assert.equal(result.error, null);
	assert.deepEqual(result.unknownColumns, []);
	assert.deepEqual(
		result.rows.map((row) => row.problem),
		[null, null]
	);
});

test('CSV: quotes, semicolons, doubles and people who are on the list already', () => {
	const { rows, unknownColumns } = readMembersCsv(
		'Fam;Nòmber;Adres;Email adress;Extra\n' +
			'Martina;Ana;"Kaya 12; Otrobanda";Ana@Example.com;x\n' +
			'Copy;Cat;;ana@example.com;\n' +
			';;;;\n' +
			'Solo;Sam;;;\n'
	);
	assert.deepEqual(unknownColumns, ['Extra']);
	assert.equal(rows.length, 3); // the empty row is skipped
	assert.equal(rows[0].values.address, 'Kaya 12; Otrobanda');
	assert.equal(rows[0].values.email, 'ana@example.com');
	assert.ok(rows[1].problem); // the same email twice

	const marked = markExisting(rows, [{ first_name: 'SAM', last_name: 'solo', email: null }]);
	assert.equal(marked[2].existing, true);
	assert.equal(marked[0].existing, false);
});

test('CSV: an Excel file that was only renamed is refused', () => {
	assert.ok(decodeCsv(new Uint8Array([0x50, 0x4b, 3, 4]).buffer).error);
});
