// The emails the app sends about services:
//
//   notifyAssigned   someone was picked for a position on a service
//   notifyProgram    a program is approved: the teams the pastor or a
//                    leader chose hear that it is final
//
// Each function looks up what it needs (the service, the people, their
// email addresses) with the LOGGED-IN user's own Supabase client, so RLS
// applies as always: a team leader can only email the people they are
// allowed to see anyway.
//
// Both return a short sentence for the page ("Ana Example got an email."),
// or '' when there was nobody to email.

import { formatDate, today } from '$lib/dates';
import { emailHtml, escapeHtml, sendEmail } from '$lib/server/email';

/**
 * @typedef {Object} Service
 * @property {string} id
 * @property {string} title
 * @property {string | null} theme
 * @property {string | null} service_date
 * @property {string} program_starts_at
 * @property {boolean} is_template
 */

/**
 * @typedef {Object} Person
 * @property {string} id
 * @property {string | null} full_name
 * @property {string | null} email
 * @property {boolean} has_account
 */

/**
 * Is this a service people should get email about? Not a template, and not
 * a service that is already over.
 * @param {Service | null} service
 * @returns {service is Service}
 */
function isUpcoming(service) {
	return Boolean(
		service && !service.is_template && service.service_date && service.service_date >= today()
	);
}

/**
 * "Keys", "Keys and Vocals", "Keys, Vocals and Drums"
 * @param {string[]} items
 */
function listInWords(items) {
	if (items.length <= 1) return items.join('');
	return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * Turns "who has which position" into one entry per person:
 * someone with two positions gets ONE email that names both.
 * @param {{ profile_id: string | null, role_name: string }[]} assignments
 * @returns {Map<string, string[]>}   profile id → their positions
 */
function positionsPerPerson(assignments) {
	/** @type {Map<string, string[]>} */
	const positions = new Map();
	for (const { profile_id, role_name } of assignments) {
		if (!profile_id) continue;
		positions.set(profile_id, [...(positions.get(profile_id) ?? []), role_name]);
	}
	return positions;
}

/**
 * The people behind a list of profile ids. Someone RLS doesn't let the
 * logged-in user read is simply not in the answer.
 * @param {App.Locals['supabase']} supabase
 * @param {string[]} ids
 * @returns {Promise<Person[]>}
 */
async function findPeople(supabase, ids) {
	if (ids.length === 0) return [];
	const { data } = await supabase
		.from('profiles')
		.select('id, full_name, email, has_account')
		.in('id', ids);
	return data ?? [];
}

/**
 * Sends one email to each person, all at the same time, and turns the
 * outcome into a sentence for the page.
 * @param {Person[]} people
 * @param {(person: Person) => Parameters<typeof sendEmail>[0]} writeEmail
 */
async function sendToAll(people, writeEmail) {
	// Promise.all: don't wait for one email before starting the next
	const results = await Promise.all(
		people.map(async (person) => ({ person, result: await sendEmail(writeEmail(person)) }))
	);

	const names = (/** @type {string} */ outcome) =>
		results.filter((r) => r.result === outcome).map((r) => r.person.full_name ?? r.person.email);

	const sent = names('sent');
	const failed = names('failed');

	/** @type {string[]} */
	const sentences = [];
	if (sent.length === 1) sentences.push(`${sent[0]} got an email.`);
	if (sent.length > 1) sentences.push(`${sent.length} people got an email.`);
	if (failed.length > 0) {
		sentences.push(`The email to ${listInWords(failed.map(String))} could not be sent.`);
	}
	return sentences.join(' ');
}

/**
 * Tell people they were picked for a position.
 *
 * `assignments`: the NEW picks only (not everyone on the service).
 * `actorId`: who did the picking; they don't email themselves.
 *
 * @param {App.Locals['supabase']} supabase   the logged-in user's client
 * @param {string} origin    where the app lives, e.g. "https://app.example.com" (for the link)
 * @param {{
 *   serviceId: string,
 *   assignments: { profile_id: string | null, role_name: string }[],
 *   actorId?: string | null
 * }} what
 * @returns {Promise<string>}
 */
export async function notifyAssigned(supabase, origin, { serviceId, assignments, actorId }) {
	const positions = positionsPerPerson(assignments);
	if (actorId) positions.delete(actorId);
	if (positions.size === 0) return '';

	const { data: service } = await supabase
		.from('services')
		.select('id, title, theme, service_date, program_starts_at, is_template')
		.eq('id', serviceId)
		.maybeSingle();

	if (!isUpcoming(service)) return '';

	const people = (await findPeople(supabase, [...positions.keys()])).filter((p) => p.email);
	const name = service.theme ?? service.title;
	const date = formatDate(service.service_date);

	return sendToAll(people, (person) => {
		const roles = listInWords(positions.get(person.id) ?? []);
		const greeting = `Hi ${person.full_name ?? 'there'},`;
		const news = `You are scheduled for ${roles} on ${date} (${name}).`;
		// Someone without a login can't answer in the app
		const ask = person.has_account
			? 'Please let us know if you can make it.'
			: "Let your team leader know if you can't make it.";

		return {
			to: /** @type {string} */ (person.email),
			toName: person.full_name,
			subject: `You are scheduled: ${roles} on ${date}`,
			category: 'assignment',
			text: [greeting, news, ask, person.has_account ? `Accept or decline: ${origin}/schedule` : '']
				.filter(Boolean)
				.join('\n\n'),
			html: emailHtml({
				title: 'You are scheduled',
				paragraphs: [
					escapeHtml(greeting),
					`You are scheduled for <strong>${escapeHtml(roles)}</strong> on <strong>${escapeHtml(date)}</strong> (${escapeHtml(name)}).`,
					escapeHtml(ask)
				],
				button: person.has_account
					? { label: 'Accept or decline', url: `${origin}/schedule` }
					: null
			})
		};
	});
}

/** The value of the "Key people" tick box: the positions that have no team */
export const KEY_PEOPLE = 'key';

/**
 * Email the approved program to the people the pastor or a leader chose.
 *
 * The choice is made per GROUP: a team (its id), or KEY_PEOPLE for the
 * positions without a team (coordinator, preacher, …).
 *
 *   groups       which groups get the email. From each: the people who are
 *                scheduled on this service in that group.
 *   wholeTeams   true → also the members of the chosen teams who are NOT
 *                scheduled on this service
 *
 * Whoever calls this must already have checked that the logged-in user may
 * email these groups (see the actions in services/[id]/+page.server.js).
 *
 * @param {App.Locals['supabase']} supabase
 * @param {string} origin
 * @param {{ serviceId: string, groups: string[], wholeTeams?: boolean }} what
 * @returns {Promise<string>}
 */
export async function notifyProgram(supabase, origin, { serviceId, groups, wholeTeams = false }) {
	if (groups.length === 0) return '';

	const { data: service } = await supabase
		.from('services')
		.select(
			'id, title, theme, service_date, program_starts_at, is_template, service_assignments ( profile_id, role_name, team_id )'
		)
		.eq('id', serviceId)
		.maybeSingle();

	if (!isUpcoming(service)) return '';

	const teamIds = groups.filter((group) => group !== KEY_PEOPLE);

	// Who gets it: everyone scheduled in one of the chosen groups…
	/** @type {Set<string>} */
	const recipientIds = new Set();
	for (const assignment of service.service_assignments) {
		const group = assignment.team_id ?? KEY_PEOPLE;
		if (assignment.profile_id && groups.includes(group)) {
			recipientIds.add(assignment.profile_id);
		}
	}

	// …and, if asked, the rest of those teams
	if (wholeTeams && teamIds.length > 0) {
		const { data: memberships } = await supabase
			.from('team_members')
			.select('profile_id')
			.in('team_id', teamIds);
		for (const membership of memberships ?? []) recipientIds.add(membership.profile_id);
	}

	// What each person does on this service: ALL their positions, also the
	// ones in a team that wasn't chosen (it is still their program)
	const positions = positionsPerPerson(service.service_assignments);

	const people = (await findPeople(supabase, [...recipientIds])).filter((p) => p.email);
	const name = service.theme ?? service.title;
	const date = formatDate(service.service_date);
	const startsAt = service.program_starts_at.slice(0, 5); // "08:30:00" → "08:30"

	return sendToAll(people, (person) => {
		// Empty for a team member who isn't scheduled this time
		const roles = listInWords(positions.get(person.id) ?? []);
		const greeting = `Hi ${person.full_name ?? 'there'},`;
		const news = `The program for ${date} (${name}) is approved. It starts at ${startsAt}.`;
		const yours = roles ? `You are on it for: ${roles}.` : '';

		return {
			to: /** @type {string} */ (person.email),
			toName: person.full_name,
			subject: `The program for ${date} is final`,
			category: 'service-program',
			text: [
				greeting,
				news,
				yours,
				person.has_account ? `See the program: ${origin}/services/${service.id}` : ''
			]
				.filter(Boolean)
				.join('\n\n'),
			html: emailHtml({
				title: 'The program is final',
				paragraphs: [
					escapeHtml(greeting),
					`The program for <strong>${escapeHtml(date)}</strong> (${escapeHtml(name)}) is approved. It starts at ${escapeHtml(startsAt)}.`,
					...(roles ? [`You are on it for: <strong>${escapeHtml(roles)}</strong>.`] : [])
				],
				button: person.has_account
					? { label: 'See the program', url: `${origin}/services/${service.id}` }
					: null
			})
		};
	});
}
