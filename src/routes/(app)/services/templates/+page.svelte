<script>
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();
</script>

<a href="/services" class="back-link"><Icon name="chevron-left" /> Services</a>

<h1>Templates</h1>
<p class="muted">A template is a program you can reuse: open one and pick a date.</p>

<ul class="list my-4">
	{#each data.templates as template (template.id)}
		<li>
			<a href="/services/{template.id}">{template.title}</a>
		</li>
	{:else}
		<li class="muted">No templates yet. Open a service and click "Save as template".</li>
	{/each}
</ul>
