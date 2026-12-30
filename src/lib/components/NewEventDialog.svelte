<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';

	// The button "Agregá evento" and the pop-up it opens. Used by the calendar
	// and by the list of events. For pastors only: the page decides that.
	//
	// The form is sent to the action that already exists in
	// src/routes/(app)/events/new/+page.server.js, so creating an event is
	// written in one place only.

	/** @type {HTMLDialogElement} */
	let dialog;

	// The error of the form, shown INSIDE the pop-up (so the pop-up can stay open)
	let createError = $state('');
	// True between clicking the button and the answer of the server
	let creating = $state(false);
</script>

<button
	type="button"
	class="btn"
	onclick={() => {
		createError = '';
		dialog.showModal();
	}}
>
	<Icon name="plus" /> Agregá evento
</button>

<!-- Ways out without saving: Kanselá, the Esc key, or a click on the dimmed
     page behind the card (that click lands on the <dialog> element itself) -->
<dialog
	bind:this={dialog}
	class="dialog"
	aria-labelledby="new-event-title"
	onclick={(event) => {
		if (event.target === dialog) dialog.close();
	}}
>
	<form
		method="POST"
		action="/events/new"
		class="flex flex-col gap-4 p-6"
		use:enhance={() => {
			createError = '';
			creating = true;
			// This inner function runs when the server has answered
			return async ({ result, update }) => {
				creating = false;
				if (result.type === 'failure') {
					// Not saved: keep the pop-up open, with what was typed, and say why
					createError = String(result.data?.message ?? 'No por a krea e evento.');
				} else {
					// Saved: the action answers with a redirect to the new event's
					// page, and update() follows it
					await update();
				}
			};
		}}
	>
		<h2 id="new-event-title">Evento nobo</h2>

		{#if createError}
			<p class="notice notice-no my-0" role="alert">{createError}</p>
		{/if}

		<label>
			Título
			<input type="text" name="title" required />
		</label>
		<label>
			Fecha i ora
			<input type="datetime-local" name="starts_at" required />
		</label>
		<label>
			Lugá (opshonal)
			<input type="text" name="location" />
		</label>
		<label>
			Deskripshon (opshonal)
			<textarea name="description" rows="3"></textarea>
		</label>

		<div class="mt-1 flex justify-end gap-3">
			<button type="button" onclick={() => dialog.close()}>Kanselá</button>
			<!-- Disabled while saving, so a double click can't create the event twice -->
			<button disabled={creating}>{creating ? 'Ta krea…' : 'Krea evento'}</button>
		</div>
	</form>
</dialog>
