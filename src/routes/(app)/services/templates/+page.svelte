<script>
	import Icon from '$lib/components/Icon.svelte';
	import { serviceName } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();
</script>

<svelte:head><title>Modelonan · ARISE</title></svelte:head>

<a href="/services" class="back-link"><Icon name="chevron-left" /> Programanan</a>

<p class="eyebrow">Sirbishi</p>
<h1>Modelonan</h1>
<p class="lead mt-3">Un modelo ta un programa ku bo por usa di nobo: habri unu i skohe un fecha.</p>

<ul class="list mt-7">
	{#each data.templates as template (template.id)}
		<li>
			<a href="/services/{template.id}">{serviceName(template)}</a>
		</li>
	{:else}
		<li class="muted">Ainda no tin modelo. Habri un programa i primi "Warda komo modelo".</li>
	{/each}
</ul>
