<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');

	// ── The pop-up with the "new team" form (pastors only) ──
	// Works like the ones on the availability, events and members pages:
	// <dialog> is the browser's own pop-up element, and bind:this gives us the
	// element so we can call showModal() and close() on it.
	// $state, because the <dialog> sits inside an {#if}: it only exists (and
	// this variable only gets filled) when the user is a pastor.
	/** @type {HTMLDialogElement | undefined} */
	let dialog = $state();

	// The error of the form, shown INSIDE the pop-up (so the pop-up can stay open)
	let createError = $state('');
	// True between clicking "Create team" and the answer of the server
	let creating = $state(false);

	function openDialog() {
		createError = '';
		dialog?.showModal();
	}
</script>

<header class="page-header">
	<div>
		<h1>Teams</h1>
		{#if !isPastor}
			<p class="muted mt-1">You see the teams you lead.</p>
		{/if}
	</div>
	{#if isPastor}
		<button type="button" class="btn" onclick={openDialog}>
			<Icon name="plus" /> Create team
		</button>
	{/if}
</header>

{#if page.url.searchParams.has('deleted')}
	<p class="notice bg-green-100 text-green-800"><Icon name="check" /> Team deleted.</p>
{/if}

<ul class="list">
	{#each data.teams as team (team.id)}
		<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
			<span>
				<a href="/teams/{team.id}">{team.name}</a>
				{#if team.description}<span class="muted"> · {team.description}</span>{/if}
			</span>
			<span class="muted">
				{team.size}
				{team.size === 1 ? 'member' : 'members'}
			</span>
		</li>
	{:else}
		<li class="muted">
			No teams yet.
			{#if isPastor}Use "Create team" to make the first one.{/if}
		</li>
	{/each}
</ul>

{#if isPastor}
	<!--
		The pop-up. Invisible until showModal() is called.
		Ways out without saving: Cancel, the Esc key, or a click on the dimmed
		page behind the card (that click lands on the <dialog> element itself).
	-->
	<dialog
		bind:this={dialog}
		class="dialog"
		aria-labelledby="new-team-title"
		onclick={(event) => {
			if (event.target === dialog) dialog?.close();
		}}
	>
		<form
			method="POST"
			action="?/create"
			class="flex flex-col gap-3 p-5"
			use:enhance={() => {
				createError = '';
				creating = true;
				// This inner function runs when the server has answered
				return async ({ result, update }) => {
					creating = false;
					if (result.type === 'failure') {
						// Not saved (e.g. the name is taken): keep the pop-up open,
						// with what was typed, and say why
						createError = String(result.data?.message ?? 'Could not create the team.');
					} else {
						// Saved: the action answers with a redirect to the new team's
						// page (where you add its members), and update() follows it
						await update();
					}
				};
			}}
		>
			<h2 id="new-team-title">New team</h2>

			{#if createError}
				<p class="notice my-0 bg-red-100 text-red-800" role="alert">{createError}</p>
			{/if}

			<label>
				Name
				<input type="text" name="name" placeholder="Worship" required />
			</label>
			<label>
				Description (optional)
				<input type="text" name="description" placeholder="Band and singers" />
			</label>

			<div class="mt-2 flex justify-end gap-2">
				<button type="button" onclick={() => dialog?.close()}>Cancel</button>
				<!-- Disabled while saving, so a double click can't create the team twice -->
				<button disabled={creating}>{creating ? 'Creating…' : 'Create team'}</button>
			</div>
		</form>
	</dialog>
{/if}
