<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate } from '$lib/dates';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	// ── The pop-up with the "add a blockout" form ──
	// <dialog> is the browser's own pop-up element. bind:this gives us the
	// element itself, so we can call its showModal() and close() functions.
	/** @type {HTMLDialogElement} */
	let dialog;

	// The error of the add form, shown INSIDE the pop-up (so the pop-up can stay open)
	let addError = $state('');
	// Shown on the page after a blockout was added
	let added = $state(false);
	// What is picked as start date: the end date can't be before it
	let startsOn = $state('');

	function openDialog() {
		addError = '';
		added = false;
		// showModal (not show): dims the page behind it, keeps the Tab key inside
		// the pop-up, and lets the Esc key close it
		dialog.showModal();
	}
</script>

<header class="page-header">
	<div>
		<h1>My availability</h1>
		<p class="muted mt-1">
			Add the dates you're <strong>not</strong> available. On all other dates you can be scheduled.
		</p>
	</div>
	<button type="button" class="btn" onclick={openDialog}>
		<Icon name="plus" /> Add blockout
	</button>
</header>

{#if added}
	<p class="notice bg-green-100 text-green-800" role="status">
		<Icon name="check" /> Blockout date added.
	</p>
{/if}

<!-- form = what the last action sent back. Only "delete" ends up here:
     the add form handles its own result (see its use:enhance below). -->
{#if form?.message}
	<p
		class={['notice', form?.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800']}
		role={form?.success ? 'status' : 'alert'}
	>
		{form.message}
	</p>
{/if}

<ul class="list my-4">
	{#each data.blocks as block (block.id)}
		<li class="flex items-center justify-between gap-3">
			<span>
				<span class="font-medium">{formatDate(block.starts_on)} – {formatDate(block.ends_on)}</span>
				{#if block.note}<span class="muted"> · {block.note}</span>{/if}
			</span>

			<form
				method="POST"
				action="?/delete"
				use:enhance
				onsubmit={(event) => {
					if (!confirm('Remove this blockout date?')) event.preventDefault();
				}}
			>
				<input type="hidden" name="block_id" value={block.id} />
				<!-- Only an icon in the button, so the aria-label says what it does -->
				<button class="btn-icon text-red-700" aria-label="Remove this blockout date">
					<Icon name="x" />
				</button>
			</form>
		</li>
	{:else}
		<li class="muted">No blockout dates. You're available every Sunday.</li>
	{/each}
</ul>

<!--
	The pop-up. It is in the page all the time, but a <dialog> is invisible
	until showModal() is called.

	Three ways out without saving: the Cancel button, the Esc key (the browser
	does that by itself), and a click on the dimmed page behind the pop-up.
	That last one is the onclick below: the dimmed area belongs to the <dialog>
	element itself, while a click on the card lands on something INSIDE it.

	aria-labelledby: a screen reader announces the pop-up by its title.
-->
<dialog
	bind:this={dialog}
	class="dialog"
	aria-labelledby="add-blockout-title"
	onclick={(event) => {
		if (event.target === dialog) dialog.close();
	}}
>
	<form
		method="POST"
		action="?/add"
		class="flex flex-col gap-3 p-5"
		use:enhance={() => {
			addError = '';
			// This inner function runs when the server has answered
			return async ({ result, update }) => {
				if (result.type === 'failure') {
					// Not saved: keep the pop-up open, with what was typed, and say why
					addError = String(result.data?.message ?? 'Could not add the blockout date.');
				} else {
					// Saved: update() reloads the list and empties the form
					await update();
					startsOn = '';
					added = result.type === 'success';
					dialog.close();
				}
			};
		}}
	>
		<h2 id="add-blockout-title">Add a blockout</h2>

		{#if addError}
			<p class="notice my-0 bg-red-100 text-red-800" role="alert">{addError}</p>
		{/if}

		<!-- The first field of a pop-up gets the cursor when it opens -->
		<label>
			Start date
			<input type="date" name="starts_on" bind:value={startsOn} required />
		</label>
		<label>
			End date
			<!-- min: the date picker greys out the days before the start date -->
			<input type="date" name="ends_on" min={startsOn || undefined} required />
			<span class="muted font-normal">For one day, pick the same date twice.</span>
		</label>
		<label>
			Note (optional)
			<input type="text" name="note" placeholder="Family trip" />
		</label>

		<div class="mt-2 flex justify-end gap-2">
			<button type="button" onclick={() => dialog.close()}>Cancel</button>
			<button>Add blockout</button>
		</div>
	</form>
</dialog>
