<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { form } = $props();
</script>

<a href="/events" class="back-link"><Icon name="chevron-left" /> Events</a>

<h1>New event</h1>

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

<form method="POST" use:enhance class="card my-4 flex max-w-md flex-col gap-3">
	<label>
		Title
		<input type="text" name="title" value={form?.title ?? ''} required />
	</label>
	<label>
		Starts at
		<input type="datetime-local" name="starts_at" value={form?.starts_at ?? ''} required />
	</label>
	<label>
		Location (optional)
		<input type="text" name="location" value={form?.location ?? ''} />
	</label>
	<label>
		Description (optional)
		<textarea name="description" rows="4" value={form?.description ?? ''}></textarea>
	</label>
	<button class="btn mt-1 self-start">Create event</button>
</form>
