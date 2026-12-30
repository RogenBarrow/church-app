<script>
	import { enhance } from '$app/forms';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
</script>

<svelte:head><title>Skohe kontraseña · ARISE</title></svelte:head>

<p class="eyebrow">Bon biní</p>
<h1>Skohe bo kontraseña</h1>
<p class="lead mt-3">For di awor bo ta drenta ku bo adrès di email i e kontraseña aki.</p>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<form method="POST" use:enhance class="card mt-7 flex max-w-md flex-col gap-4">
	<!-- Whose password? Good to see when more people use the same computer; a
	     password manager also reads the username from here -->
	<label>
		Kuenta
		<input type="email" value={data.user?.email ?? ''} autocomplete="username" readonly />
	</label>
	<label>
		Kontraseña
		<!-- autocomplete="new-password": password managers offer to create and save one -->
		<input type="password" name="password" autocomplete="new-password" minlength="8" required />
		<span class="muted font-normal">Por lo ménos 8 karakter.</span>
	</label>
	<label>
		Ripití e kontraseña
		<input type="password" name="confirm" autocomplete="new-password" minlength="8" required />
	</label>
	<button class="btn mt-1 self-start">Warda kontraseña</button>
</form>
