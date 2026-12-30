<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { form } = $props();
</script>

<svelte:head><title>Evento nobo · ARISE</title></svelte:head>

<a href="/events" class="back-link"><Icon name="chevron-left" /> Eventonan</a>

<p class="eyebrow">Agenda</p>
<h1>Evento nobo</h1>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<form method="POST" use:enhance class="card form-grid mt-7">
	<label>
		Título
		<input type="text" name="title" value={form?.title ?? ''} required />
	</label>
	<label>
		Fecha i ora
		<input type="datetime-local" name="starts_at" value={form?.starts_at ?? ''} required />
	</label>
	<label>
		Lugá (opshonal)
		<input type="text" name="location" value={form?.location ?? ''} />
	</label>
	<label class="col-span-full">
		Deskripshon (opshonal)
		<textarea name="description" rows="4" value={form?.description ?? ''}></textarea>
	</label>
	<button class="btn mt-1">Krea evento</button>
</form>
