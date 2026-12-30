<script>
	import { enhance } from '$app/forms';
	import logo from '$lib/assets/arise-logo.png';
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { form } = $props();

	let sending = $state(false);
</script>

<svelte:head><title>Kontraseña lubidá · ARISE</title></svelte:head>

<!-- The same look as the login page -->
<main
	class="relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10"
>
	<div class="contours" aria-hidden="true"></div>

	<div class="card w-full max-w-md sm:p-10">
		<img src={logo} alt="ARISE" width="132" height="48" class="logo h-12 w-auto" />
		<a href="/login" class="back-link mt-4"><Icon name="chevron-left" /> Drenta</a>
		<h1 class="text-[1.9rem]!">Kontraseña lubidá</h1>

		{#if form?.success}
			<p class="notice notice-ok" role="status">
				<Icon name="mail" /> Si {form.email} tin un kuenta, nos a manda un email ku un link. Primi riba
				dje pa skohe un kontraseña nobo. Kontrolá bo spam tambe.
			</p>
			<p class="muted">Habri e link riba e mesun aparato i den e mesun browser.</p>
		{:else}
			<p class="muted mt-2 mb-5">
				Yena bo adrès di email, i nos ta manda bo un link pa skohe un kontraseña nobo.
			</p>
			<form
				method="POST"
				class="flex flex-col gap-4"
				use:enhance={() => {
					sending = true;
					return async ({ update }) => {
						await update({ reset: false });
						sending = false;
					};
				}}
			>
				<label>
					Email
					<input
						type="email"
						name="email"
						value={form?.email ?? ''}
						autocomplete="email"
						required
					/>
				</label>
				{#if form?.message}
					<p class="notice notice-no my-0" role="alert">{form.message}</p>
				{/if}
				<button class="btn" disabled={sending}>{sending ? 'Ta manda…' : 'Manda e link'}</button>
			</form>
		{/if}
	</div>
</main>
