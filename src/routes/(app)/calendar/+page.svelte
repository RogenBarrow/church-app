<script>
	import Icon from '$lib/components/Icon.svelte';
	import NewEventDialog from '$lib/components/NewEventDialog.svelte';
	import { formatLongDate, formatMonth, formatShortDate, WEEKDAYS_SHORT } from '$lib/dates';
	import { depStyle } from '$lib/departments';
	import { serviceStatusLabels } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let bista = $derived(data.view === 'week' ? 'siman' : 'luna');
	let title = $derived(
		data.view === 'week'
			? `${formatShortDate(data.days[0].date)} – ${formatShortDate(data.days[6].date)}`
			: formatMonth(data.day)
	);

	/**
	 * The coloured line of a block: a service gets the colour of its first
	 * department, an event the brand blue, a fixed time of the week grey.
	 * @param {(typeof data.days)[number]['entries'][number]} entry
	 */
	function lineColour(entry) {
		if (entry.teams.length > 0) return depStyle(entry.teams[0]);
		return `--dep: var(${entry.kind === 'fixed' ? '--dep-none' : '--blue'})`;
	}
</script>

<svelte:head><title>Kalender · ARISE</title></svelte:head>

<header class="page-header">
	<div>
		<p class="eyebrow">{title}</p>
		<h1>Kalender</h1>
	</div>
	{#if data.profile?.role === 'pastor'}
		<NewEventDialog />
	{/if}
</header>

<div class="mb-5 flex flex-wrap items-end justify-between gap-3">
	<nav class="tabs" aria-label="Bista">
		<a
			href="/calendar?bista=luna&dia={data.day}"
			aria-current={data.view === 'month' ? 'true' : undefined}>Luna</a
		>
		<a
			href="/calendar?bista=siman&dia={data.day}"
			aria-current={data.view === 'week' ? 'true' : undefined}>Siman</a
		>
	</nav>
	<nav class="flex gap-2" aria-label="Skohe periodo">
		<a
			href="/calendar?bista={bista}&dia={data.previous}"
			class="btn-secondary px-3!"
			aria-label={data.view === 'week' ? 'Siman anterior' : 'Luna anterior'}
		>
			<Icon name="chevron-left" />
		</a>
		<a href="/calendar?bista={bista}" class="btn-secondary">Awe</a>
		<a
			href="/calendar?bista={bista}&dia={data.next}"
			class="btn-secondary px-3!"
			aria-label={data.view === 'week' ? 'Siguiente siman' : 'Siguiente luna'}
		>
			<Icon name="chevron-right" />
		</a>
	</nav>
</div>

<!--
	Wide screen: a grid of seven columns. Small screen: seven columns don't
	fit, so the days are under each other, and in the month view the days with
	nothing on them are left out.
-->
<div class="hidden grid-cols-7 gap-2 pb-2 md:grid" aria-hidden="true">
	{#each [1, 2, 3, 4, 5, 6, 0] as weekday (weekday)}
		<span class="px-2 text-[0.72rem] font-bold tracking-[0.12em] text-muted uppercase">
			{WEEKDAYS_SHORT[weekday]}
		</span>
	{/each}
</div>

<ol class="grid grid-cols-1 gap-2 md:grid-cols-7">
	{#each data.days as { date, inMonth, entries } (date)}
		<li
			class={[
				'rounded-lg border bg-surface p-2 md:min-h-28',
				data.view === 'week' && 'md:min-h-72',
				date === data.today ? 'border-orange outline-2 outline-orange' : 'border-line',
				!inMonth && 'border-dashed bg-transparent! max-md:hidden',
				data.view === 'month' && entries.length === 0 && 'max-md:hidden'
			]}
		>
			<!-- <time datetime>: the date in a form that computers understand -->
			<time datetime={date} class="flex items-center gap-2 px-1 text-sm font-bold">
				<span class="md:hidden">{formatLongDate(date)}</span>
				<span class="hidden md:inline" aria-label={formatLongDate(date)}>
					{Number(date.slice(8))}
				</span>
				{#if date === data.today}<span class="pill pill-wait">Awe</span>{/if}
			</time>

			<ul class="mt-1.5 flex flex-col gap-1.5">
				{#each entries as entry (entry.id)}
					<li>
						<svelte:element
							this={entry.href ? 'a' : 'div'}
							href={entry.href}
							style={lineColour(entry)}
							class={[
								'block rounded-sm border border-l-4 border-line border-l-dep bg-surface px-2 py-1.5 text-[0.82rem] leading-snug no-underline',
								entry.href ? 'text-ink! hover:bg-surface-2' : 'text-muted'
							]}
						>
							<span class="font-normal text-muted tabular-nums">{entry.time}</span>
							<span class={entry.href ? 'font-bold' : 'font-semibold'}>{entry.title}</span>
							{#if entry.status}
								<span class="block text-[0.75rem] text-muted">
									{serviceStatusLabels[entry.status]}
								</span>
							{/if}
							{#if entry.teams.length > 0}
								<!-- A dot per department; the names are for a screen reader and the mouse -->
								<span class="mt-1 flex gap-1" title={entry.teams.join(', ')}>
									{#each entry.teams as team (team)}
										<span class="dep-dot" style={depStyle(team)}></span>
									{/each}
									<span class="sr-only">{entry.teams.join(', ')}</span>
								</span>
							{/if}
						</svelte:element>
					</li>
				{/each}
			</ul>
		</li>
	{/each}
</ol>
