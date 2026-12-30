<script>
	import { page } from '$app/state';
	import NewEventDialog from '$lib/components/NewEventDialog.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { formatDateTime } from '$lib/dates';
	import { rsvpLabels, rsvpClasses } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();
</script>

<svelte:head><title>Eventonan · ARISE</title></svelte:head>

<Toast message={page.url.searchParams.has('deleted') ? 'E evento ta kitá.' : ''} />

<header class="page-header">
	<div>
		<p class="eyebrow">Agenda</p>
		<h1>Eventonan</h1>
	</div>
	{#if data.profile?.role === 'pastor'}
		<NewEventDialog />
	{/if}
</header>

<nav class="tabs mb-5" aria-label="Periodo">
	<a href="/events" aria-current={data.past ? undefined : 'true'}>Ta bini</a>
	<a href="/events?past=1" aria-current={data.past ? 'true' : undefined}>Pasá</a>
</nav>

<ul class="list">
	{#each data.events as event (event.id)}
		<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
			<div>
				<a href="/events/{event.id}">{event.title}</a>
				<p>
					{formatDateTime(event.starts_at)}
					{#if event.location}· {event.location}{/if}
				</p>
				<p class="muted">
					{event.going} ta bini{event.maybe ? `, ${event.maybe} kisas` : ''}
				</p>
			</div>

			<!-- Your own answer, as a pill on the right -->
			{#if event.myStatus}
				<span class={['pill', rsvpClasses[event.myStatus]]}>{rsvpLabels[event.myStatus]}</span>
			{:else if !data.past}
				<span class="pill pill-wait">Bo no a kontestá ainda</span>
			{/if}
		</li>
	{:else}
		<li class="muted">{data.past ? 'No tin evento pasá.' : 'No tin evento plania.'}</li>
	{/each}
</ul>
