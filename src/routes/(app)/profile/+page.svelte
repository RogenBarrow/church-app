<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import MemberFieldInputs from '$lib/components/MemberFieldInputs.svelte';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
</script>

<svelte:head><title>Mi perfil · ARISE</title></svelte:head>

<p class="eyebrow">Mi datonan</p>
<h1>Mi perfil</h1>

{#if page.url.searchParams.has('welcome')}
	<p class="notice notice-ok">
		<Icon name="check" /> Bo kontraseña ta wardá. Kontrolá bo datonan aki bou.
	</p>
{/if}

<!-- reset: false → after saving, the inputs keep what was typed -->
<form
	method="POST"
	class="card form-grid mt-7"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: false })}
>
	<MemberFieldInputs values={data.profile ?? {}} />

	<!-- The login email: shown, but not changed here -->
	<label>
		Adrès di email
		<input type="email" value={data.profile?.email ?? data.user?.email ?? ''} disabled />
		<span class="muted font-normal">Ku esaki bo ta drenta. Bo no por kambi’é aki.</span>
	</label>

	<!-- The result appears right next to the button that was clicked -->
	<div class="mt-1 flex flex-wrap items-center gap-4">
		<button class="btn">Warda</button>
		{#if form?.success}
			<p class="font-bold text-ok" role="status"><Icon name="check" /> Wardá</p>
		{/if}
		{#if form?.message}
			<p class="font-semibold text-danger" role="alert">{form.message}</p>
		{/if}
	</div>
</form>
