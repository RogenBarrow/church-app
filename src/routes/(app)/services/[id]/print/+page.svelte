<script>
	import ProgramItemRow from '$lib/components/ProgramItemRow.svelte';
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

<button class="btn print:hidden" type="button" onclick={() => window.print()}>Print</button>

<!-- ── HEADER (like the top of your Excel sheet) ── -->
<h1 class="mt-4 text-xl print:mt-0">Service program</h1>
<p>
	{data.service.service_date} · {data.service.theme ?? data.service.title}
	· {formatMinutes(programStart)} – {formatMinutes(programEnd)}
	({formatDuration(programEnd - programStart)})
</p>

<ul>
	{#each keyPeople as person}
		<li>{person.role_name}: {person.person_label}</li>
	{/each}
</ul>

<!-- Team positions, one line per team: "Worship: Keys – Ana, Drums – Ben" -->
{#each teams as team}
	<p>
		<strong>{team.name}:</strong>
		{team.assignments.map((a) => `${a.role_name} – ${a.person_label ?? 'open'}`).join(', ')}
	</p>
{/each}

<!-- ── ONE TABLE for the whole program ── -->
<table class="table-grid w-full text-sm print:text-xs">
	<thead>
		<tr>
			<th>Time</th>
			<th>Action</th>
			<th>Who</th>
			<th>Sound</th>
			<th>Screen</th>
			<th>Minutes</th>
		</tr>
	</thead>
	<tbody>
		{#each data.service.service_sections as section}
			<!-- The dark section row, spanning all 6 columns -->
			<tr class="break-inside-avoid bg-brown-800 text-white">
				<td colspan="6" class="font-bold">
					{section.title}
					{#if section.leader_label}
						<span> - {section.leader_label}</span>
					{/if}
				</td>
			</tr>

			{#each section.service_items as item}
				<ProgramItemRow {item} time={schedule[item.id]} canEdit={false} />
			{/each}
		{/each}
	</tbody>
</table>
