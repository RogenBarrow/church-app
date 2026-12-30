<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDateTime } from '$lib/dates';
	import { rsvpLabels, rsvpClasses } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	// ── The pop-up with the "new event" form (pastors only) ──
	// Works like the one on the availability page: <dialog> is the browser's
	// own pop-up element, and bind:this gives us the element so we can call
	// showModal() and close() on it.
	// $state, because the <dialog> sits inside an {#if}: it only exists (and
	// this variable only gets filled) when the user is a pastor.
	/** @type {HTMLDialogElement | undefined} */
	let dialog = $state();

	// The error of the form, shown INSIDE the pop-up (so the pop-up can stay open)
	let createError = $state('');
	// True between clicking "Create event" and the answer of the server
	let creating = $state(false);

	function openDialog() {
		createError = '';
		dialog?.showModal();
	}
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
			<button type="button" class="btn" onclick={openDialog}>
				<Icon name="plus" /> New event
			</button>
		{/if}
	</div>
</header>

<ul class="list">
	{#each data.events as event (event.id)}
		<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
			<div>
				<a href="/events/{event.id}">{event.title}</a>
				<p class="text-sm text-slate-700">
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

{#if data.profile?.role === 'pastor'}
	<!--
		The pop-up. Invisible until showModal() is called.
		Ways out without saving: Cancel, the Esc key, or a click on the dimmed
		page behind the card (that click lands on the <dialog> element itself).

		action="/events/new": the form is sent to the action that already exists
		in src/routes/(app)/events/new/+page.server.js, so creating an event
		is written in one place only. (That page still works on its own too.)
	-->
	<dialog
		bind:this={dialog}
		class="dialog"
		aria-labelledby="new-event-title"
		onclick={(event) => {
			if (event.target === dialog) dialog?.close();
		}}
	>
		<form
			method="POST"
			action="/events/new"
			class="flex flex-col gap-3 p-5"
			use:enhance={() => {
				createError = '';
				creating = true;
				// This inner function runs when the server has answered
				return async ({ result, update }) => {
					creating = false;
					if (result.type === 'failure') {
						// Not saved: keep the pop-up open, with what was typed, and say why
						createError = String(result.data?.message ?? 'Could not create the event.');
					} else {
						// Saved: the action answers with a redirect to the new event's
						// page, and update() follows it
						await update();
					}
				};
			}}
		>
			<h2 id="new-event-title">New event</h2>

			{#if createError}
				<p class="notice my-0 bg-red-100 text-red-800" role="alert">{createError}</p>
			{/if}

			<label>
				Title
				<input type="text" name="title" required />
			</label>
			<label>
				Starts at
				<input type="datetime-local" name="starts_at" required />
			</label>
			<label>
				Location (optional)
				<input type="text" name="location" />
			</label>
			<label>
				Description (optional)
				<textarea name="description" rows="3"></textarea>
			</label>

			<div class="mt-2 flex justify-end gap-2">
				<button type="button" onclick={() => dialog?.close()}>Cancel</button>
				<!-- Disabled while saving, so a double click can't create the event twice -->
				<button disabled={creating}>{creating ? 'Creating…' : 'Create event'}</button>
			</div>
		</form>
	</dialog>
{/if}
