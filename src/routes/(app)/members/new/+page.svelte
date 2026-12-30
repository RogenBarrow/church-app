<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import AccessFields from '$lib/components/AccessFields.svelte';
	import MemberFieldInputs from '$lib/components/MemberFieldInputs.svelte';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
</script>

<svelte:head><title>Agregá persona · ARISE</title></svelte:head>

<a href="/members" class="back-link"><Icon name="chevron-left" /> Hendenan</a>

<p class="eyebrow">Hendenan</p>
<h1>Agregá persona</h1>
<p class="lead mt-3">
	Solamente un nòmber ta nesesario. Un persona no mester di email ni login pa ta riba e lista, den
	un departamento òf riba un programa.
</p>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<form method="POST" use:enhance class="card form-grid mt-7">
	<!-- form.values: what was typed, sent back by the action when it fails -->
	<MemberFieldInputs values={form?.values ?? {}} withEmail />

	{#if isPastor}
		<h2 class="mt-2">Ròl i departamento</h2>
		<AccessFields teams={data.teams} />
	{/if}

	{#if data.canInvite}
		<label class="col-span-full flex items-center gap-2">
			<input type="checkbox" name="invite" />
			Manda un invitashon pa email, pa e persona por drenta
		</label>
	{:else}
		<p class="muted">
			Invitashon no ta konfigurá riba e server aki ainda, pues e persona ta wòrdu agregá sin login.
		</p>
	{/if}

	<button class="btn mt-1">Agregá persona</button>
</form>
