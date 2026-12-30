<script>
	import Icon from '$lib/components/Icon.svelte';
	import ProgramItemRow from '$lib/components/ProgramItemRow.svelte';
	import { formatDate } from '$lib/dates';
	import { roleLabel, serviceName } from '$lib/labels';
	import {
		computeSchedule,
		computeProgramEnd,
		toMinutes,
		formatMinutes,
		formatDuration
	} from '$lib/program';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let schedule = $derived(
		computeSchedule(data.service.program_starts_at, data.service.service_sections)
	);
	let programStart = $derived(toMinutes(data.service.program_starts_at));
	let programEnd = $derived(computeProgramEnd(programStart, schedule));

	// Header people have no team; the rest is grouped per team
	let keyPeople = $derived(data.service.service_assignments.filter((a) => !a.team_id));
	let teams = $derived(
		data.teams
			.map((team) => ({
				name: team.name,
				assignments: data.service.service_assignments.filter((a) => a.team_id === team.id)
			}))
			.filter((team) => team.assignments.length > 0)
	);
</script>

<svelte:head><title>{serviceName(data.service)} · programa · ARISE</title></svelte:head>

<!--
	One page, three shapes:

	  on paper         the program as ONE table with lines around every cell,
	                   like the Excel sheet (class table-grid)
	  a wide screen    the same table, so you see what will be printed
	  a phone          the table doesn't fit, so every item becomes a small
	                   card (class table-stack). Handy to follow the program
	                   during the service. Printing from a phone still gives
	                   the table: the cards are for screens only.

	print:hidden = on screen only (the buttons). The menu at the top is hidden
	on paper by the layout.
-->

<div class="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
	<a href="/services/{data.service.id}" class="back-link mb-0">
		<Icon name="chevron-left" /> Bèk na e programa
	</a>
	<button class="btn" type="button" onclick={() => window.print()}>
		<Icon name="printer" /> Imprimí
	</button>
</div>

<!-- ── HEADER (like the top of your Excel sheet) ── -->
<p class="eyebrow">Programa di sirbishi</p>
<h1 class="print:text-xl">
	{#if data.service.is_template}
		Modelo: {serviceName(data.service)}
	{:else}
		{serviceName(data.service)}
	{/if}
</h1>
<p class="mt-1 text-muted print:text-sm print:text-black">
	{#if !data.service.is_template}
		{formatDate(data.service.service_date)} ·
	{/if}
	<span class="tabular-nums">{formatMinutes(programStart)} – {formatMinutes(programEnd)}</span>
	({formatDuration(programEnd - programStart)})
</p>

<!-- Key people: under each other on a phone, in two columns from 640px and on paper.
     dl = a list of "name: value" pairs. -->
{#if keyPeople.length > 0}
	<dl class="mt-3 grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2 print:grid-cols-2 print:text-xs">
		{#each keyPeople as person}
			<div class="flex gap-2 py-0.5">
				<dt class="font-semibold">{roleLabel(person.role_name)}:</dt>
				<dd>{person.person_label ?? '—'}</dd>
			</div>
		{/each}
	</dl>
{/if}

<!-- Team positions, one line per team: "Worship: Keys – Ana, Drums – Ben" -->
{#if teams.length > 0}
	<div class="mt-2 text-sm print:text-xs">
		{#each teams as team}
			<p class="py-0.5">
				<strong>{team.name}:</strong>
				{team.assignments.map((a) => `${a.role_name} – ${a.person_label ?? 'habrí'}`).join(', ')}
			</p>
		{/each}
	</div>
{/if}

<!-- ── ONE TABLE for the whole program ──
     table-grid: the lines around every cell.
     table-stack: on a phone screen, a card per item instead (the name in
     front of each value comes from data-label in ProgramItemRow). -->
<table class="table-grid table-stack mt-4 w-full text-sm print:text-xs">
	<thead>
		<tr>
			<th>Ora</th>
			<th>Akshon</th>
			<th>Ken</th>
			<th>Sonido</th>
			<th>Pantaya</th>
			<th>Minüt</th>
		</tr>
	</thead>
	<tbody>
		{#each data.service.service_sections as section}
			<!-- The dark section row, spanning all 6 columns. On a phone it is
			     the bar above the cards of that section. -->
			<tr class="break-inside-avoid bg-navy text-white hover:bg-navy">
				<td colspan="6" class="font-bold">
					{section.title}
					{#if section.leader_label}
						<span class="font-normal"> · {section.leader_label}</span>
					{/if}
				</td>
			</tr>

			{#each section.service_items as item}
				<ProgramItemRow {item} time={schedule[item.id]} canEdit={false} />
			{/each}
		{:else}
			<tr><td colspan="6" class="muted">E programa aki no tin parti ainda.</td></tr>
		{/each}
	</tbody>
</table>
