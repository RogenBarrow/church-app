// Tests the access rules (RLS), triggers and functions of the database.
//
//   pnpm test
//
// It never touches the real Supabase project. PGlite is a complete Postgres
// that runs inside Node, in memory: we run every migration on it from the
// first to the last, make a few people, and then act as each of them.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const MIGRATIONS = new URL('../supabase/migrations/', import.meta.url);

/** @type {PGlite} */
let db;
/** @type {Record<string, string>} name → account id */
const people = {};
let worship = '';
let media = '';
/** @type {{ id: string, section: string }} */
let draft;
/** @type {{ id: string, section: string }} */
let approved;
/** @type {{ id: string, section: string }} */
let past;

/** The first value of the first row, as the database owner (no RLS). */
async function value(/** @type {string} */ sql) {
	const row = /** @type {Record<string, any>} */ ((await db.query(sql)).rows[0] ?? {});
	return Object.values(row)[0];
}

/**
 * Runs one statement as a person, the way Supabase does it: the role
 * `authenticated` (or `anon` for a visitor) plus who they are.
 * @param {string | null} who
 * @param {string} sql
 * @param {{ keep?: boolean }} [options]   keep: save the change (default: undo it)
 * @returns {Promise<{ rows: any[], count: number, error: string | null }>}
 */
async function as(who, sql, { keep = false } = {}) {
	await db.exec('begin');
	try {
		await db.exec(
			`select set_config('request.uid', '${who ? people[who] : ''}', true);
			 set local role ${who ? 'authenticated' : 'anon'}`
		);
		const result = await db.query(sql);
		await db.exec(keep ? 'commit' : 'rollback');
		return { rows: result.rows, count: result.affectedRows || result.rows.length, error: null };
	} catch (error) {
		await db.exec('rollback');
		return { rows: [], count: 0, error: error instanceof Error ? error.message : String(error) };
	}
}

async function allowed(/** @type {string | null} */ who, /** @type {string} */ sql) {
	const { count, error } = await as(who, sql);
	assert.ok(!error && count > 0, `${who} should be allowed: ${sql} (${error ?? 'no rows'})`);
}

/** Refused = an error, or simply no rows: RLS hides what you may not touch. */
async function refused(/** @type {string | null} */ who, /** @type {string} */ sql) {
	const { count, error } = await as(who, sql);
	assert.ok(error || count === 0, `${who ?? 'visitor'} should be refused: ${sql}`);
}

async function sees(
	/** @type {string} */ who,
	/** @type {number} */ count,
	/** @type {string} */ sql
) {
	const result = await as(who, sql);
	assert.equal(result.error, null);
	assert.equal(result.rows.length, count, `${who}: ${sql}`);
}

async function asPastor(/** @type {string} */ sql) {
	const { rows, error } = await as('pastor', sql, { keep: true });
	assert.equal(error, null, sql);
	return rows[0];
}

/** An account, as Supabase makes one when somebody signs up. */
async function signUp(/** @type {string} */ email, columns = 'email_confirmed_at') {
	return /** @type {string} */ (
		await value(
			`insert into auth.users (email, ${columns}) values ('${email}', now()) returning id`
		)
	);
}

/** Someone on the member list without a login. */
async function addRecord(/** @type {string} */ name, /** @type {string | null} */ email = null) {
	const row = await asPastor(
		`insert into profiles (first_name, last_name, email)
		 values ('${name}', 'Rec', ${email ? `'${email}'` : 'null'}) returning id`
	);
	return /** @type {string} */ (row.id);
}

async function addService(/** @type {string} */ date) {
	const { id } = await asPastor(
		`insert into services (service_date) values ('${date}') returning id`
	);
	await asPastor(`insert into service_assignments (service_id, role_name, team_id, profile_id, person_label)
		values ('${id}', 'Keys', '${worship}', '${people.member}', 'member X'),
		       ('${id}', 'Camera', '${media}', '${people.other}', 'other X'),
		       ('${id}', 'Preacher', null, null, 'Guest')`);
	const section = await asPastor(
		`insert into service_sections (service_id, title, position) values ('${id}', 'A', 1) returning id`
	);
	await asPastor(
		`insert into service_items (section_id, position, action) values ('${section.id}', 1, 'x')`
	);
	return { id, section: section.id };
}

const approve = (/** @type {string} */ id) =>
	asPastor(`update services set status = 'approved' where id = '${id}'`);

before(async () => {
	db = new PGlite();

	// What Supabase has and a plain Postgres doesn't: the roles, the table with
	// accounts, and auth.uid()
	await db.exec(`
		create role anon nologin;
		create role authenticated nologin;
		create schema auth;
		grant usage on schema auth, public to anon, authenticated;
		create table auth.users (
			id uuid primary key default gen_random_uuid(),
			email text unique,
			invited_at timestamptz,
			email_confirmed_at timestamptz
		);
		create function auth.uid() returns uuid language sql stable
			as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
		grant execute on function auth.uid() to anon, authenticated;
		alter default privileges in schema public grant all on tables to anon, authenticated;
		alter default privileges in schema public grant execute on functions to anon, authenticated;
	`);

	const files = readdirSync(MIGRATIONS)
		.filter((name) => name.endsWith('.sql'))
		.sort();
	for (const file of files) {
		try {
			await db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
		} catch (error) {
			throw new Error(`Migration ${file} fails`, { cause: error });
		}
	}

	for (const name of ['pastor', 'administrator', 'leader', 'member', 'other', 'stranger']) {
		people[name] = await signUp(`${name}@example.com`);
	}
	await db.exec(`
		update profiles set first_name = split_part(email, '@', 1), last_name = 'X';
		update profiles set is_approved = true where email <> 'stranger@example.com';
		update profiles set role = 'pastor' where id = '${people.pastor}';
		update profiles set role = 'administrator' where id = '${people.administrator}';
	`);

	worship = (await asPastor(`insert into teams (name) values ('Worship') returning id`)).id;
	media = (await asPastor(`insert into teams (name) values ('Media') returning id`)).id;
	await asPastor(`insert into team_members (team_id, profile_id, is_leader)
		values ('${worship}', '${people.leader}', true),
		       ('${worship}', '${people.member}', false),
		       ('${media}', '${people.other}', false)`);
	await asPastor(`insert into events (title, starts_at) values ('Event', now())`);

	draft = await addService('2090-01-08');
	approved = await addService('2090-01-15');
	past = await addService('2020-01-05');
	await approve(approved.id);
	await approve(past.id);
});

after(() => db.close());

const TABLES = [
	'services',
	'service_assignments',
	'service_sections',
	'service_items',
	'teams',
	'team_members',
	'team_roles',
	'events',
	'event_rsvps',
	'availability_blocks',
	'church_identity',
	'service_times'
];

test('a visitor who is not logged in reads nothing', async () => {
	for (const table of [...TABLES, 'profiles']) await refused(null, `select * from ${table}`);
	await refused(null, `select * from my_assignments('2020-01-01')`);
});

test('a new account sees only its own profile until it is approved', async () => {
	for (const table of TABLES) await refused('stranger', `select * from ${table}`);
	await refused('stranger', 'select * from event_rsvp_counts()');
	await sees('stranger', 1, 'select * from profiles');

	const self = `where id = '${people.stranger}'`;
	await allowed('stranger', `update profiles set phone = '1' ${self}`);
	await refused('stranger', `update profiles set is_approved = true ${self}`);
	await refused('stranger', `select approve_member('${people.stranger}')`);
	await refused(
		'stranger',
		`insert into availability_blocks (starts_on, ends_on) values ('2090-01-01', '2090-01-01')`
	);
});

test('a pastor or administrator approves an account', async () => {
	const call = `select approve_member('${people.stranger}')`;
	await refused('member', call);
	await refused('leader', call);
	await allowed('pastor', call);

	assert.equal((await as('administrator', call, { keep: true })).error, null);
	await sees('stranger', 2, 'select * from teams');
	await db.exec(`update profiles set is_approved = false where id = '${people.stranger}'`);
});

test('invited people and people on the member list are approved automatically', async () => {
	const status = (/** @type {string} */ email) =>
		value(`select is_approved from profiles where email = '${email}' and has_account`);

	await signUp('unknown@example.com');
	assert.equal(await status('unknown@example.com'), false);

	await signUp('invited@example.com', 'invited_at');
	assert.equal(await status('invited@example.com'), true);

	// On the list, but the address must be confirmed first: otherwise anyone
	// could type somebody else's
	const record = await addRecord('Listed', 'listed@example.com');
	await asPastor(
		`insert into team_members (team_id, profile_id) values ('${worship}', '${record}')`
	);
	const id = /** @type {string} */ (
		await value(`insert into auth.users (email) values ('listed@example.com') returning id`)
	);
	assert.equal(await status('listed@example.com'), false);

	await db.exec(`update auth.users set email_confirmed_at = now() where id = '${id}'`);
	assert.equal(await status('listed@example.com'), true);
	assert.equal(await value(`select first_name from profiles where id = '${id}'`), 'Listed');
	assert.equal(await value(`select count(*)::int from team_members where profile_id = '${id}'`), 1);
	assert.equal(await value(`select count(*)::int from profiles where id = '${record}'`), 0);
});

test('members see approved programs, and of a draft only their own position', async () => {
	await sees('member', 2, 'select id from services');
	await sees('member', 1, 'select id from profiles');
	await sees('member', 0, `select id from service_sections where service_id = '${draft.id}'`);
	await sees('member', 0, `select id from service_items where section_id = '${draft.section}'`);
	await sees('member', 1, `select id from service_assignments where service_id = '${draft.id}'`);
	await sees('member', 2, `select * from my_assignments('2090-01-01')`);
	await sees('administrator', 0, `select * from my_assignments('2090-01-01')`);
});

test('members answer for themselves and change nothing else', async () => {
	const mine = `where service_id = '${draft.id}' and profile_id = '${people.member}'`;
	await allowed('member', `update service_assignments set status = 'declined' ${mine}`);
	await refused('member', `update service_assignments set person_label = 'z' ${mine}`);
	await refused('member', `update service_assignments set profile_id = null ${mine}`);
	await refused(
		'member',
		`update service_assignments set status = 'accepted' where profile_id = '${people.other}'`
	);
	for (const sql of [
		`update profiles set role = 'pastor' where id = '${people.member}'`,
		`select set_member_role('${people.member}', 'pastor')`,
		`update services set status = 'approved' where id = '${draft.id}'`,
		`update teams set name = 'z'`,
		`insert into team_members (team_id, profile_id) values ('${media}', '${people.member}')`,
		`insert into team_roles (team_id, name) values ('${worship}', 'x')`,
		`insert into events (title, starts_at) values ('x', now())`,
		`insert into profiles (first_name) values ('x')`,
		`update church_identity set vision = 'x'`,
		`insert into service_times (name, weekdays, starts_at) values ('x', '{1}', '10:00')`
	]) {
		await refused('member', sql);
	}
});

test('blockout dates are private, except for the people who schedule', async () => {
	const add = `insert into availability_blocks (starts_on, ends_on)
		values ('2090-01-08', '2090-01-08') returning id`;
	assert.equal((await as('member', add, { keep: true })).error, null);
	await sees('other', 0, 'select * from availability_blocks');
	await sees('administrator', 0, 'select * from availability_blocks');
	await sees('leader', 1, 'select * from availability_blocks');
	await sees('pastor', 1, 'select * from availability_blocks');
	await refused(
		'member',
		`insert into availability_blocks (profile_id, starts_on, ends_on)
		 values ('${people.other}', '2090-01-01', '2090-01-01')`
	);
});

test('leaders manage their own department, while the program is a draft', async () => {
	const assign = (
		/** @type {string} */ service,
		/** @type {string} */ team,
		/** @type {string} */ person
	) =>
		`update service_assignments set profile_id = '${person}'
		 where service_id = '${service}' and team_id = '${team}'`;
	await allowed('leader', assign(draft.id, worship, people.leader));
	await refused('leader', assign(draft.id, media, people.leader));
	await refused('leader', assign(approved.id, worship, people.leader));
	await refused('leader', assign(draft.id, worship, people.other)); // not in the department

	await allowed('leader', `select submit_service('${draft.id}')`);
	await refused('leader', `update services set status = 'approved' where id = '${draft.id}'`);
	await allowed('leader', `insert into team_roles (team_id, name) values ('${worship}', 'x')`);
	await refused('leader', `insert into team_roles (team_id, name) values ('${media}', 'x')`);
	await allowed('leader', `update church_identity set vision = 'x'`);
});

test('who may change the program', async () => {
	const change = (/** @type {{ section: string }} */ service) =>
		`update service_items set action = 'q' where section_id = '${service.section}' returning id`;
	const move = `update service_sections set position = 5, title = 'B' where id = '${draft.section}' returning id`;
	await allowed('pastor', change(draft));
	await allowed('pastor', change(approved));
	await allowed('pastor', move);
	await allowed('leader', change(draft));
	await refused('leader', change(approved));
	await refused('leader', move);
	await refused('administrator', change(draft));
	await refused('member', change(approved));
});

test('administrators manage people and nothing else', async () => {
	await allowed('administrator', `update profiles set phone = '1' where id = '${people.member}'`);
	await refused('administrator', `select set_member_role('${people.administrator}', 'pastor')`);
	await refused('administrator', `delete from profiles where id = '${people.member}'`);
	await refused('administrator', `update services set theme = 'x'`);
	await refused('administrator', 'update service_assignments set profile_id = null');
});

test('changing an approved program puts it back to draft; an answer does not', async () => {
	const status = () => value(`select status from services where id = '${approved.id}'`);
	await as(
		'member',
		`update service_assignments set status = 'accepted' where profile_id = '${people.member}'`,
		{ keep: true }
	);
	assert.equal(await status(), 'approved');

	await asPastor(
		`update service_items set action = 'new' where section_id = '${approved.section}'`
	);
	assert.equal(await status(), 'draft');
	await approve(approved.id);
});

test('removing someone opens their positions on coming programs, and keeps past ones', async () => {
	for (const who of ['administrator', 'pastor']) {
		const id = await addRecord('Rita');
		for (const service of [approved, past]) {
			await asPastor(`update service_assignments set profile_id = '${id}', person_label = 'Rita Rec'
				where service_id = '${service.id}' and role_name = 'Preacher'`);
			await approve(service.id);
		}

		const { error } = await as(who, `delete from profiles where id = '${id}'`, { keep: true });
		assert.equal(error, null, who);

		const label = (/** @type {string} */ service) =>
			value(`select person_label from service_assignments
				where service_id = '${service}' and role_name = 'Preacher'`);
		assert.equal(await label(approved.id), null);
		assert.equal(await label(past.id), 'Rita Rec');
		assert.equal(
			await value(`select status from services where id = '${approved.id}'`),
			'approved'
		);
	}
});

test('copying a program copies positions and sections, as a new draft', async () => {
	const { id } = await asPastor(`select copy_service('${approved.id}', '2090-02-05', false) as id`);
	assert.equal(await value(`select status from services where id = '${id}'`), 'draft');
	assert.equal(
		await value(`select count(*)::int from service_assignments where service_id = '${id}'`),
		3
	);
	assert.equal(
		await value(`select count(*)::int from service_sections where service_id = '${id}'`),
		1
	);
});

test('a role given before someone has a login moves along to the login', async () => {
	const role = (/** @type {string} */ email) =>
		value(`select role from profiles where email = '${email}' and has_account`);
	const leads = (/** @type {string} */ id) =>
		value(`select count(*)::int from team_members where profile_id = '${id}' and is_leader`);

	// Invited: approved and merged at once
	const pastor = await addRecord('Paula', 'paula@example.com');
	await refused('administrator', `select set_member_role('${pastor}', 'pastor')`);
	await asPastor(`select set_member_role('${pastor}', 'pastor')`);
	await asPastor(
		`insert into team_members (team_id, profile_id, is_leader) values ('${media}', '${pastor}', true)`
	);
	const account = await signUp('paula@example.com', 'invited_at');
	assert.equal(await role('paula@example.com'), 'pastor');
	assert.equal(await leads(account), 1);

	// Signed up without being on the list, or with an address that isn't
	// confirmed: no role
	await signUp('nobody@example.com');
	assert.equal(await role('nobody@example.com'), 'member');
	const other = await addRecord('Adam', 'adam@example.com');
	await asPastor(`select set_member_role('${other}', 'administrator')`);
	await db.exec(`insert into auth.users (email) values ('adam@example.com')`);
	assert.equal(await role('adam@example.com'), 'member');
	await db.exec(
		`update auth.users set email_confirmed_at = now() where email = 'adam@example.com'`
	);
	assert.equal(await role('adam@example.com'), 'administrator');
});

test('only a pastor changes the address of someone with a role', async () => {
	const change = (/** @type {string} */ id) =>
		`update profiles set email = 'mine@example.com' where id = '${id}' returning email`;
	const plain = await addRecord('Plain', 'plain@example.com');
	const special = await addRecord('Special'); // no address yet: adding one counts too
	const leader = await addRecord('Lead', 'lead@example.com');
	await asPastor(`select set_member_role('${special}', 'pastor')`);
	await asPastor(
		`insert into team_members (team_id, profile_id, is_leader) values ('${media}', '${leader}', true)`
	);

	await allowed('administrator', change(plain));
	await refused('administrator', change(special));
	await refused('administrator', change(leader));
	await allowed('pastor', change(special));
	await allowed('administrator', `update profiles set phone = '1' where id = '${special}'`);

	// The address of an account is never changed here
	const { rows } = await as('pastor', change(people.member));
	assert.equal(rows[0].email, 'member@example.com');
});

test('someone keeps their "on the list since" date when they get a login', async () => {
	const record = await addRecord('Olga', 'olga@example.com');
	await db.exec(`update profiles set created_at = '2026-11-09T14:00:00Z' where id = '${record}'`);
	const account = await signUp('olga@example.com', 'invited_at');
	assert.notEqual(account, record);
	assert.equal(
		await value(`select created_at = '2026-11-09T14:00:00Z' from profiles where id = '${account}'`),
		true
	);
});
