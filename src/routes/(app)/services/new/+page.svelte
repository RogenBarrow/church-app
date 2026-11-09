<script>
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { form } = $props();
</script>

<a href="/services" class="back-link"><Icon name="chevron-left" /> Services</a>

<h1>New service</h1>

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

<!-- A label AROUND its input: clicking the text puts the cursor in the field,
     and layout.css puts the text above the field -->
<form method="POST" class="card my-4 flex max-w-md flex-col gap-3">
	<label>
		Date
		<input type="date" name="service_date" id="service_date" />
	</label>
	<label>
		Theme
		<input type="text" name="theme" id="theme" />
	</label>
	<label>
		Program starts at
		<input type="time" name="program_starts_at" value="08:30" id="program_starts_at" />
	</label>
	<label>
		Coordinator
		<input type="text" name="coordinator" id="coordinator" />
	</label>
	<label>
		Preacher
		<input type="text" name="preacher" id="preacher" />
	</label>
	<label>
		Open church
		<input type="text" name="open_church" id="open_church" />
	</label>
	<label>
		Close church
		<input type="text" name="close_church" id="close_church" />
	</label>
	<button class="btn mt-1 self-start">Create</button>
</form>
