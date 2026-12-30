<script>
	import Icon from '$lib/components/Icon.svelte';
	import Pillars from '$lib/components/Pillars.svelte';
	import RotaCard from '$lib/components/RotaCard.svelte';
	import { formatDate, formatDateTime } from '$lib/dates';
	import { roleLabel } from '$lib/labels';
	import { departmentOf, depStyle } from '$lib/departments';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let isLeader = $derived(data.ledTeamIds.length > 0);
	let firstName = $derived(data.profile?.first_name ?? data.profile?.full_name ?? '');
</script>

<svelte:head><title>Inisio · ARISE</title></svelte:head>

<!-- isolate: the contour lines lie behind this block, but in front of the paper -->
<header class="relative isolate grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
	<!-- A bit taller than the block, so the lines run on under the header bar -->
	<div class="contours -top-12! right-0! lg:-right-8!" aria-hidden="true"></div>
	<div>
		<p class="eyebrow">Bon biní na Arise</p>
		<h1>Kon ta{firstName ? `, ${firstName}` : ''}</h1>
		<p class="lead mt-4">Aki bo ta mira ken ta sirbi e siman aki i kiko ainda ta habrí.</p>
		<a href="/rota" class="btn mt-6">Mira e siman <Icon name="chevron-right" /></a>
	</div>

	<!-- The welcome card: the orange shape of the brand sheet, with the mission.
	     The handover puts the pastors' photo here; the church still has to send it. -->
	<section class="orange-shape p-8 sm:p-10">
		<p class="text-[0.74rem] font-extrabold tracking-[0.16em] uppercase">Nos mishon</p>
		<p class="mt-3 text-2xl leading-tight font-black">{data.identity?.mission_short}</p>
		<p class="mt-4 font-bold">{data.identity?.pastors}</p>
	</section>
</header>

{#if data.myPending.length > 0}
	<p class="notice notice-wait mt-8">
		Bo tin {data.myPending.length}
		{data.myPending.length === 1 ? 'puesto' : 'puestonan'} ku ta warda riba bo kontesta.
		<a href="/schedule">Habri mi orario</a>
	</p>
{/if}

{#if data.waitingCount > 0}
	<p class="notice notice-wait mt-4">
		{data.waitingCount}
		kuenta nobo ta warda aprobashon.
		<a href="/members">Mira nan</a>
	</p>
{/if}

{#if data.attention.length > 0}
	<section class="card mt-8">
		<p class="eyebrow">Mester di bo atenshon</p>
		<h2>Hende ku no por</h2>
		<ul class="mt-2 divide-y divide-line">
			{#each data.attention as item (item.id)}
				<li class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
					<div class="min-w-48 flex-1">
						<p class="font-bold">{item.person} · {roleLabel(item.role_name)}</p>
						<p class="muted">{formatDate(item.service_date)}</p>
					</div>
					<span class={['pill', item.problem === 'declined' ? 'pill-no' : 'pill-wait']}>
						{item.problem === 'declined' ? 'A bisa no por' : 'A bloke e fecha'}
					</span>
					<a href="/rota?dia={item.service_date}" class="btn-secondary btn-sm">
						Buska un otro <span class="sr-only">pa {roleLabel(item.role_name)}</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<section class="mt-14 lg:mt-20">
	<p class="eyebrow">{data.isThisWeek ? 'E siman aki' : 'Siguiente sirbishi'}</p>
	<h2>Ken ta sirbi</h2>

	{#if data.services.length > 0}
		<dl class="mt-6 grid grid-cols-3 gap-3 sm:gap-5">
			{#each [{ label: 'Ta sirbi', value: data.counts.serving }, { label: 'Konfirmá', value: data.counts.confirmed }, { label: 'Ainda habrí', value: data.counts.open }] as number (number.label)}
				<!-- flex-col-reverse: the number on top, but a screen reader hears the name first -->
				<div class="card flex flex-col-reverse justify-end p-4! sm:p-6!">
					<dt class="muted leading-snug">{number.label}</dt>
					<dd class="text-[1.8rem] leading-tight font-extrabold text-brand-ink tabular-nums">
						{number.value}
					</dd>
				</div>
			{/each}
		</dl>
		<div
			class={[
				'mt-5 grid grid-cols-1 items-start gap-6',
				data.services.length > 1 && '2xl:grid-cols-2'
			]}
		>
			{#each data.services as service (service.id)}
				<RotaCard {service} teams={data.teams} />
			{/each}
		</div>
	{:else}
		<p class="card muted mt-6">Ainda no tin sirbishi plania.</p>
	{/if}
</section>

<div class="mt-14 grid grid-cols-1 items-start gap-6 lg:mt-20 lg:grid-cols-2">
	<section class="card">
		<p class="eyebrow">Agenda</p>
		<h2>Eventonan</h2>

		<ul class="mt-2 divide-y divide-line">
			{#each data.events as event (event.id)}
				<li class="py-3">
					<a href="/events/{event.id}">{event.title}</a>
					<p class="muted">
						{formatDateTime(event.starts_at)}
						<!-- Streamed: the list is on screen first, the counts arrive after -->
						{#await data.rsvpCounts then counts}
							{@const count = counts.find((c) => c.event_id === event.id)}
							· {count?.going ?? 0} ta bini{count?.maybe ? `, ${count.maybe} kisas` : ''}
						{:catch}
							<!-- Counts are a nice-to-have: without them the list still works -->
						{/await}
					</p>
				</li>
			{:else}
				<li class="muted py-3">No tin evento plania.</li>
			{/each}
		</ul>
		<a href="/events" class="mt-2 inline-block">Tur evento</a>
	</section>

	{#if isPastor || isLeader}
		<section class="card">
			<p class="eyebrow">Ekiponan</p>
			<h2>Departamentonan</h2>

			{#await data.teamSizes}
				<p class="muted mt-3">Ta karga…</p>
			{:then sizes}
				<ul class="mt-2 divide-y divide-line">
					{#each sizes as team (team.id)}
						<li class="flex flex-wrap items-center gap-3 py-2.5" style={depStyle(team.name)}>
							<span class="dep-icon size-9! text-base!">
								<Icon name={departmentOf(team.name).icon} />
							</span>
							<a href="/teams/{team.id}">{team.name}</a>
							<span class="muted ml-auto">
								{team.size}
								{team.size === 1 ? 'miembro' : 'miembronan'}
							</span>
						</li>
					{:else}
						<li class="muted py-3">Ainda no tin departamento. <a href="/teams">Krea unu</a></li>
					{/each}
				</ul>
			{:catch}
				<p class="mt-3 text-danger">No por a karga e departamentonan.</p>
			{/await}
		</section>
	{/if}
</div>

<div class="mt-14 lg:mt-20"><Pillars /></div>
