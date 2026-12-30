<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import Toast from '$lib/components/Toast.svelte';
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
	let toast = $state('');
	// On how many positions this person already is, on the dates just blocked
	let conflicts = $state(0);
	// What is picked as start date: the end date can't be before it
	let startsOn = $state('');

	function openDialog() {
		addError = '';
		toast = '';
		conflicts = 0;
		// showModal (not show): dims the page behind it, keeps the Tab key inside
		// the pop-up, and lets the Esc key close it
		dialog.showModal();
	}
</script>

<svelte:head><title>Mi disponibilidat · ARISE</title></svelte:head>

<header class="page-header">
	<div>
		<p class="eyebrow">Ora mi no por</p>
		<h1>Mi disponibilidat</h1>
		<p class="lead mt-3">
			Agregá e fechanan ku bo <strong>no</strong> por. Riba tur otro fecha nos por asigná bo.
		</p>
	</div>
	<button type="button" class="btn" onclick={openDialog}>
		<Icon name="plus" /> Agregá fecha
	</button>
</header>

<Toast message={toast} />

{#if conflicts > 0}
	<p class="notice notice-wait" role="status">
		<Icon name="alert" /> Bo ta riba programa kaba den e fechanan aki. Laga bo lider sa:
		<a href="/schedule">kontestá "Mi no por" den mi orario</a>.
	</p>
{/if}

<!-- form = what the last action sent back. Only "delete" ends up here:
     the add form handles its own result (see its use:enhance below). -->
{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<ul class="list">
	{#each data.blocks as block (block.id)}
		<li class="flex items-center justify-between gap-3">
			<span>
				<span class="font-bold">{formatDate(block.starts_on)} – {formatDate(block.ends_on)}</span>
				{#if block.note}<span class="muted block">{block.note}</span>{/if}
			</span>

			<form
				method="POST"
				action="?/delete"
				use:enhance
				onsubmit={(event) => {
					if (!confirm('Kita e fecha aki?')) event.preventDefault();
				}}
			>
				<input type="hidden" name="block_id" value={block.id} />
				<!-- Only an icon in the button, so the aria-label says what it does -->
				<button class="btn-icon text-danger" aria-label="Kita e fecha aki">
					<Icon name="x" />
				</button>
			</form>
		</li>
	{:else}
		<li class="muted">Bo no a bloke niun fecha. Bo ta disponibel tur siman.</li>
	{/each}
</ul>

<!--
	The pop-up. It is in the page all the time, but a <dialog> is invisible
	until showModal() is called.

	Three ways out without saving: the Kanselá button, the Esc key (the browser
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
		class="flex flex-col gap-4 p-6"
		use:enhance={() => {
			addError = '';
			// This inner function runs when the server has answered
			return async ({ result, update }) => {
				if (result.type === 'failure') {
					// Not saved: keep the pop-up open, with what was typed, and say why
					addError = String(result.data?.message ?? 'No por a warda e fecha.');
				} else {
					// Saved: update() reloads the list and empties the form
					await update();
					startsOn = '';
					if (result.type === 'success') {
						toast = 'E fecha ta wardá.';
						conflicts = Number(result.data?.conflicts ?? 0);
					}
					dialog.close();
				}
			};
		}}
	>
		<h2 id="add-blockout-title">Mi no por</h2>

		{#if addError}
			<p class="notice notice-no my-0" role="alert">{addError}</p>
		{/if}

		<!-- The first field of a pop-up gets the cursor when it opens -->
		<label>
			For di
			<input type="date" name="starts_on" bind:value={startsOn} required />
		</label>
		<label>
			Te ku
			<!-- min: the date picker greys out the days before the start date -->
			<input type="date" name="ends_on" min={startsOn || undefined} required />
			<span class="muted font-normal">Pa un solo dia, skohe e mesun fecha dos biaha.</span>
		</label>
		<label>
			Nota (opshonal)
			<input type="text" name="note" placeholder="Biahe ku famia" />
		</label>

		<div class="mt-1 flex justify-end gap-3">
			<button type="button" onclick={() => dialog.close()}>Kanselá</button>
			<button>Warda</button>
		</div>
	</form>
</dialog>
