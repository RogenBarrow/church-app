<script>
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { form } = $props();
</script>

<svelte:head><title>Programa nobo · ARISE</title></svelte:head>

<a href="/services" class="back-link"><Icon name="chevron-left" /> Programanan</a>

<p class="eyebrow">Sirbishi</p>
<h1>Programa nobo</h1>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<!-- A label AROUND its input: clicking the text puts the cursor in the field,
     and layout.css puts the text above the field -->
<form method="POST" class="card form-grid mt-7">
	<label>
		Fecha
		<input type="date" name="service_date" required />
	</label>
	<label>
		Tema (opshonal)
		<input type="text" name="theme" />
	</label>
	<label>
		E programa ta kuminsá
		<input type="time" name="program_starts_at" value="08:30" required />
	</label>
	<label>
		Koordinadó
		<input type="text" name="coordinator" />
	</label>
	<label>
		Predikadó
		<input type="text" name="preacher" />
	</label>
	<label>
		Habri misa
		<input type="text" name="open_church" />
	</label>
	<label>
		Sera misa
		<input type="text" name="close_church" />
	</label>
	<button class="btn mt-1">Krea programa</button>
</form>
