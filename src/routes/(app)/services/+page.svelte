<script>
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate } from '$lib/dates';
	import { serviceStatusLabels, serviceStatusClasses } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();
</script>

{#if page.url.searchParams.has('deleted')}
	<p class="notice bg-green-100 text-green-800"><Icon name="check" /> Service deleted.</p>
{/if}

<!-- Title on the left, the things you can do on the right.
     Only "New service" is filled: one main action per page. -->
<header class="page-header">
	<h1>{data.past ? 'Past services' : 'Upcoming services'}</h1>

	<div class="flex flex-wrap items-center gap-2">
		{#if data.past}
			<a href="/services" class="btn-secondary">Show upcoming</a>
		{:else}
			<a href="/services?past=1" class="btn-secondary">Show past services</a>
		{/if}
		{#if data.profile?.role === 'pastor'}
			<a href="/services/templates" class="btn-secondary">Templates</a>
			<a href="/services/new" class="btn"><Icon name="plus" /> New service</a>
		{/if}
	</div>
</header>

<ul class="list">
	{#each data.services as service (service.id)}
		<li class="flex flex-wrap items-center justify-between gap-2">
			<a href="/services/{service.id}">
				{formatDate(service.service_date)} · {service.theme ?? service.title}
			</a>
			{#if service.status !== 'approved'}
				<span class={['badge', serviceStatusClasses[service.status]]}>
					{serviceStatusLabels[service.status]}
				</span>
			{/if}
		</li>
	{:else}
		<li class="muted">{data.past ? 'No past services.' : 'No upcoming services.'}</li>
	{/each}
</ul>
