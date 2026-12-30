<script>
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatLongDate } from '$lib/dates';
	import { departmentOf, depStyle } from '$lib/departments';
	import {
		assignmentStatusClasses,
		assignmentStatusLabels,
		openPosition,
		roleLabel,
		serviceName,
		serviceStatusClasses,
		serviceStatusLabels
	} from '$lib/labels';

	// One service on the rota: the date and time large, then a block per
	// department with a coloured line on the left, and in it a row per role:
	// who does it, and whether they confirmed.
	//
	// onassign: called with a position when its button is clicked. Only
	// positions for which canAssign(service, position) says yes get a button.
	// isAway: did this person block the date? (only the people who schedule know)
	// onlyTeam: show only this department (the filter chips on the rota).

	/**
	 * @typedef {{ id: string, role_name: string, person_label: string | null, profile_id: string | null, status: string, team_id: string | null }} Position
	 * @typedef {{ id: string, title: string, theme: string | null, service_date: string, program_starts_at: string, status: string, service_assignments: Position[] }} Service
	 */

	/**
	 * @type {{
	 *   service: Service,
	 *   teams: { id: string, name: string }[],
	 *   onlyTeam?: string | null,
	 *   isAway?: (service: Service, position: Position) => boolean,
	 *   canAssign?: (service: Service, position: Position) => boolean,
	 *   onassign?: (position: Position) => void
	 * }}
	 */
	let {
		service,
		teams,
		onlyTeam = null,
		isAway = () => false,
		canAssign = () => false,
		onassign
	} = $props();

	// The departments that have a position on this service, key people first
	let groups = $derived(
		[{ id: null, name: 'Hendenan klave' }, ...teams]
			.filter((team) => !onlyTeam || team.id === onlyTeam)
			.map((team) => ({
				...team,
				positions: service.service_assignments.filter((a) => a.team_id === team.id)
			}))
			.filter((team) => team.positions.length > 0)
	);
</script>

<article class="card" id="service-{service.id}">
	<header class="flex flex-wrap items-start justify-between gap-3">
		<div>
			<p class="eyebrow">{serviceName(service)}</p>
			<h2 class="text-[clamp(1.5rem,3vw,2.1rem)]! font-black!">
				{formatLongDate(service.service_date)}
				<span class="whitespace-nowrap text-muted tabular-nums">
					· {service.program_starts_at.slice(0, 5)}
				</span>
			</h2>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			{#if service.status !== 'approved'}
				<span class={['pill', serviceStatusClasses[service.status]]}>
					{serviceStatusLabels[service.status]}
				</span>
			{/if}
			<a href="/services/{service.id}" class="btn-secondary btn-sm">Mira e programa</a>
		</div>
	</header>

	<div class="mt-5 flex flex-col gap-3">
		{#each groups as group (group.id)}
			<section
				style={depStyle(group.name)}
				class="rounded-lg border border-l-4 border-line border-l-dep px-4 py-3"
			>
				<h3 class="flex items-center gap-2 text-[0.95rem]!">
					<Icon name={departmentOf(group.name).icon} />
					{group.name}
				</h3>

				<ul class="mt-1">
					{#each group.positions as position (position.id)}
						{@const open = !position.person_label && !position.profile_id}
						<li
							class={[
								'mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md',
								open && 'border-[1.5px] border-dashed border-line px-3 py-2'
							]}
						>
							<span class="w-full text-[0.9rem] font-bold text-muted sm:w-44">
								{roleLabel(position.role_name)}
							</span>
							{#if open}
								<span class="text-muted">{openPosition}</span>
							{:else}
								<span class="flex items-center gap-2.5 font-semibold">
									<Avatar name={position.person_label} />
									{position.person_label ?? '—'}
								</span>
								<!-- A guest (no profile) can't answer in the app, so has no status -->
								{#if position.profile_id}
									<span class={['pill', assignmentStatusClasses[position.status]]}>
										{assignmentStatusLabels[position.status]}
									</span>
								{/if}
								{#if isAway(service, position)}
									<span class="pill pill-wait">A bloke e fecha</span>
								{/if}
							{/if}
							{#if canAssign(service, position)}
								<button
									type="button"
									class="btn-quiet btn-sm ml-auto"
									aria-label="{open ? 'Asigná' : 'Kambia'}: {roleLabel(position.role_name)}"
									onclick={() => onassign?.(position)}
								>
									{open ? 'Asigná' : 'Kambia'}
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{:else}
			<p class="muted">Ainda no tin puesto riba e sirbishi aki.</p>
		{/each}
	</div>
</article>
