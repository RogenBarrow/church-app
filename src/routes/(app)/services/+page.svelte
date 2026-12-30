<script>
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { formatDate } from '$lib/dates';
	import { serviceName, serviceStatusLabels, serviceStatusClasses } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
</script>

<svelte:head><title>Programanan · ARISE</title></svelte:head>

<Toast message={page.url.searchParams.has('deleted') ? 'E programa ta kitá.' : ''} />

<!-- Title on the left, the things you can do on the right.
     Only "Programa nobo" is orange: one main action per page. -->
<header class="page-header">
	<div>
		<p class="eyebrow">Sirbishi</p>
		<h1>Programanan</h1>
	</div>
	{#if isPastor}
		<div class="flex flex-wrap items-center gap-2">
			<a href="/services/templates" class="btn-secondary">Modelonan</a>
			<a href="/services/new" class="btn"><Icon name="plus" /> Programa nobo</a>
		</div>
	{/if}
</header>

<nav class="tabs mb-5" aria-label="Periodo">
	<a href="/services" aria-current={data.past ? undefined : 'true'}>Ta bini</a>
	<a href="/services?past=1" aria-current={data.past ? 'true' : undefined}>Pasá</a>
</nav>

<ul class="list">
	{#each data.services as service (service.id)}
		<li class="flex flex-wrap items-center justify-between gap-2">
			<span>
				<a href="/services/{service.id}">{serviceName(service)}</a>
				<span class="muted block">{formatDate(service.service_date)}</span>
			</span>
			{#if service.status !== 'approved'}
				<span class={['pill', serviceStatusClasses[service.status]]}>
					{serviceStatusLabels[service.status]}
				</span>
			{/if}
		</li>
	{:else}
		<li class="muted">{data.past ? 'No tin programa pasá.' : 'Ainda no tin programa.'}</li>
	{/each}
</ul>
