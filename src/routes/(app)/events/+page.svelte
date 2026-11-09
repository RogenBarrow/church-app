<script>
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDateTime } from '$lib/dates';
	import { rsvpLabels, rsvpClasses } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();
</script>

{#if page.url.searchParams.has('deleted')}
	<p class="notice bg-green-100 text-green-800"><Icon name="check" /> Event deleted.</p>
{/if}

<header class="page-header">
	<h1>{data.past ? 'Past events' : 'Upcoming events'}</h1>

	<div class="flex flex-wrap items-center gap-2">
		{#if data.past}
			<a href="/events" class="btn-secondary">Show upcoming</a>
		{:else}
			<a href="/events?past=1" class="btn-secondary">Show past events</a>
		{/if}
		{#if data.profile?.role === 'pastor'}
			<a href="/events/new" class="btn"><Icon name="plus" /> New event</a>
		{/if}
	</div>
</header>

<ul class="list">
	{#each data.events as event (event.id)}
		<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
			<div>
				<a href="/events/{event.id}">{event.title}</a>
				<p class="text-sm text-stone-700">
					{formatDateTime(event.starts_at)}
					{#if event.location}· {event.location}{/if}
				</p>
				<p class="muted">
					{event.going} going{event.maybe ? `, ${event.maybe} maybe` : ''}
				</p>
			</div>

			<!-- Your own answer, as a badge on the right -->
			{#if event.myStatus}
				<span class={['badge', rsvpClasses[event.myStatus]]}>
					You: {rsvpLabels[event.myStatus]}
				</span>
			{:else}
				<span class="badge bg-accent-100 text-accent-800">You haven't answered yet</span>
			{/if}
		</li>
	{:else}
		<li class="muted">{data.past ? 'No past events.' : 'No upcoming events.'}</li>
	{/each}
</ul>
