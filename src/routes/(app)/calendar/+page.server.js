import { error } from '@sveltejs/kit';
import {
	addDays,
	dateParam,
	localInputToTimestamp,
	startOfWeek,
	timestampToLocalInput,
	today,
	weekdayOf
} from '$lib/dates';
import { serviceName } from '$lib/labels';

/**
 * One block in the calendar.
 * @typedef {Object} Entry
 * @property {'service' | 'event' | 'fixed'} kind
 * @property {string} id
 * @property {string} time        "09:30"
 * @property {string} title
 * @property {string | null} href
 * @property {string[]} teams     names of the departments that serve (for the colours)
 * @property {string | null} status   of a service that isn't approved yet
 */

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, url }) => {
	const view = url.searchParams.get('bista') === 'siman' ? 'week' : 'month';
	const day = dateParam(url.searchParams.get('dia'));
	const month = day.slice(0, 7); // "2026-11"

	// The days on the screen: whole weeks, Monday to Sunday. The month view
	// starts in the week of the 1st and ends in the week of the last day.
	const first = view === 'week' ? startOfWeek(day) : startOfWeek(`${month}-01`);
	const nextMonth = addDays(`${month}-01`, 32).slice(0, 7) + '-01';
	const last =
		view === 'week' ? addDays(first, 6) : addDays(startOfWeek(addDays(nextMonth, -1)), 6);

	const [servicesResult, eventsResult, teamsResult, timesResult] = await Promise.all([
		locals.supabase
			.from('services')
			.select(
				'id, title, theme, service_date, program_starts_at, status, service_assignments ( team_id )'
			)
			.eq('is_template', false)
			.gte('service_date', first)
			.lte('service_date', last)
			.order('service_date'),
		// An event has an exact moment; the borders are midnight in Curaçao
		locals.supabase
			.from('events')
			.select('id, title, starts_at')
			.gte('starts_at', localInputToTimestamp(`${first}T00:00`))
			.lt('starts_at', localInputToTimestamp(`${addDays(last, 1)}T00:00`))
			.order('starts_at'),
		locals.supabase.from('teams').select('id, name').order('name'),
		// The fixed times of the week (edited on the Identidat screen)
		locals.supabase
			.from('service_times')
			.select('id, name, weekdays, starts_at, has_program')
			.eq('in_calendar', true)
	]);

	const queryError =
		servicesResult.error ?? eventsResult.error ?? teamsResult.error ?? timesResult.error;
	if (queryError) {
		error(500, { message: queryError.message });
	}

	const teams = teamsResult.data ?? [];

	/** @type {{ date: string, inMonth: boolean, entries: Entry[] }[]} */
	const days = [];
	for (let date = first; date <= last; date = addDays(date, 1)) {
		const services = (servicesResult.data ?? []).filter((s) => s.service_date === date);

		/** @type {Entry[]} */
		const entries = [
			...services.map((service) => ({
				kind: /** @type {const} */ ('service'),
				id: service.id,
				time: service.program_starts_at.slice(0, 5),
				title: serviceName(service),
				href: `/rota?dia=${date}#service-${service.id}`,
				teams: teams
					.filter((t) => service.service_assignments.some((a) => a.team_id === t.id))
					.map((t) => t.name),
				status: service.status === 'approved' ? null : service.status
			})),
			...(eventsResult.data ?? [])
				.map((event) => ({ ...event, local: timestampToLocalInput(event.starts_at) }))
				.filter((event) => event.local.startsWith(date))
				.map((event) => ({
					kind: /** @type {const} */ ('event'),
					id: event.id,
					time: event.local.slice(11),
					title: event.title,
					href: `/events/${event.id}`,
					teams: [],
					status: null
				})),
			// The fixed times of the week. Not the Sunday service on a Sunday that
			// has a real program: that would show it twice.
			...(timesResult.data ?? [])
				.filter((t) => t.weekdays.includes(weekdayOf(date)))
				.filter((t) => !(t.has_program && services.length > 0))
				.map((t) => ({
					kind: /** @type {const} */ ('fixed'),
					id: `${date}-${t.id}`,
					time: t.starts_at.slice(0, 5),
					title: t.name,
					href: null,
					teams: [],
					status: null
				}))
		].sort((a, b) => a.time.localeCompare(b.time));

		days.push({ date, inMonth: view === 'week' || date.startsWith(month), entries });
	}

	return {
		view,
		day,
		days,
		today: today(),
		previous: view === 'week' ? addDays(first, -7) : `${addDays(`${month}-01`, -1).slice(0, 7)}-01`,
		next: view === 'week' ? addDays(first, 7) : nextMonth
	};
};
