<script>
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate, formatDateTime } from '$lib/dates';
	import { serviceStatusLabels, serviceStatusClasses } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let isLeader = $derived(data.ledTeamIds.length > 0);
</script>

<h1>Welcome, {data.profile?.full_name ?? data.user?.email}</h1>

{#if data.myPending.length > 0}
	<p class="notice bg-accent-100 text-accent-800">
		You have {data.myPending.length}
		{data.myPending.length === 1 ? 'assignment' : 'assignments'} waiting for your answer.
		<a href="/schedule">Open my schedule</a>
	</p>
{/if}

<!-- 1 column on a phone, 2 on a tablet, 3 on a wide screen -->
<div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
	<section class="card">
		<h2>Next service</h2>

		{#if data.nextService}
			<p class="mt-2 flex flex-wrap items-center gap-2">
				<a href="/services/{data.nextService.id}" class="font-semibold">
					{formatDate(data.nextService.service_date)} ·
					{data.nextService.theme ?? data.nextService.title}
				</a>
				{#if isPastor || isLeader}
					<span class={['badge', serviceStatusClasses[data.nextService.status]]}>
						{serviceStatusLabels[data.nextService.status]}
					</span>
				{/if}
			</p>

			{#if isPastor || isLeader}
				{#if data.attention.length > 0}
					<div class="notice mb-0 bg-red-50 text-red-800">
						<p class="font-bold"><Icon name="alert" /> Needs attention</p>
						<ul class="mt-1 list-disc pl-5 font-normal">
							{#each data.attention as position (position.id)}
								<li>
									{position.role_name}:
									{#if position.status === 'declined'}
										{position.person_label} declined
									{:else}
										nobody assigned yet
									{/if}
								</li>
							{/each}
						</ul>
					</div>
				{:else if data.nextService.positions > 0}
					<p class="mt-2 text-sm font-medium text-green-800">
						<Icon name="check" /> Every position is filled and nobody declined.
					</p>
				{/if}
			{/if}
		{:else}
			<p class="muted mt-2">No upcoming service yet.</p>
		{/if}
	</section>

	<section class="card">
		<h2>Upcoming events</h2>

		<ul class="mt-1 divide-y divide-slate-200">
			{#each data.events as event (event.id)}
				<li class="py-2">
					<a href="/events/{event.id}">{event.title}</a>
					<p class="muted">
						{formatDateTime(event.starts_at)}
						<!-- Streamed: the list is on screen first, the counts arrive after -->
						{#await data.rsvpCounts}
							· counting…
						{:then counts}
							{@const count = counts.find((c) => c.event_id === event.id)}
							· {count?.going ?? 0} going{count?.maybe ? `, ${count.maybe} maybe` : ''}
						{:catch}
							<!-- Counts are a nice-to-have: without them the list still works -->
						{/await}
					</p>
				</li>
			{:else}
				<li class="muted py-2">No upcoming events.</li>
			{/each}
		</ul>
		<a href="/events" class="mt-2 inline-block text-sm">All events</a>
	</section>

	{#if isPastor || isLeader}
		<section class="card">
			<h2>Teams</h2>

			{#await data.teamSizes}
				<p class="muted mt-2">Loading teams…</p>
			{:then teams}
				<ul class="mt-1 divide-y divide-slate-200">
					{#each teams as team (team.id)}
						<li class="flex flex-wrap items-center justify-between gap-2 py-2">
							<a href="/teams/{team.id}">{team.name}</a>
							<span class="muted">
								{team.size}
								{team.size === 1 ? 'member' : 'members'}
							</span>
						</li>
					{:else}
						<li class="muted py-2">No teams yet. <a href="/teams">Create one</a></li>
					{/each}
				</ul>
			{:catch}
				<p class="mt-2 text-sm text-red-700">Could not load the teams.</p>
			{/await}
		</section>
	{/if}
</div>
