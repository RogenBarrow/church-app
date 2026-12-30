<script>
	import { onMount } from 'svelte';
	import logo from '$lib/assets/arise-logo.png';
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	// What came after the # in the address (see +page.server.js). Only the
	// browser can read it, so this starts after the page has loaded.
	let ready = $state(false);
	let accessToken = $state('');
	let refreshToken = $state('');
	let hashType = $state('');
	/** The account the link is for; only known for the # kind @type {string | null} */
	let linkEmail = $state(null);

	let type = $derived(data.type ?? hashType);
	let valid = $derived(Boolean(data.token_hash && data.type) || Boolean(accessToken));

	/**
	 * The email address inside an access token. The middle part of it is
	 * readable text. Only to SHOW: the server checks the token itself.
	 * @param {string} token
	 */
	function emailIn(token) {
		try {
			const middle = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
			return JSON.parse(atob(middle)).email ?? null;
		} catch {
			return null;
		}
	}

	onMount(() => {
		const hash = new URLSearchParams(location.hash.slice(1));
		accessToken = hash.get('access_token') ?? '';
		refreshToken = hash.get('refresh_token') ?? '';
		hashType = hash.get('type') ?? '';
		linkEmail = accessToken ? emailIn(accessToken) : null;

		// Don't leave the login in the address bar and in the history
		if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
		ready = true;
	});
</script>

<svelte:head>
	<title>Bon biní · ARISE</title>
	<!-- The address holds a login: don't pass it on to other websites. (Not
	     "no-referrer": that also hides the origin of our own form, and then
	     SvelteKit refuses it.) -->
	<meta name="referrer" content="same-origin" />
</svelte:head>

<main
	class="relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10"
>
	<div class="contours" aria-hidden="true"></div>

	<div class="card w-full max-w-md sm:p-10">
		<img src={logo} alt="ARISE" width="132" height="48" class="logo h-12 w-auto" />

		{#if valid}
			<p class="eyebrow mt-6">{type === 'recovery' ? 'Kontraseña nobo' : 'Bon biní'}</p>
			<h1 class="text-[1.9rem]!">Un paso mas</h1>
			<p class="mt-4">
				{#if type === 'recovery'}
					Primi Kontinuá pa skohe un kontraseña nobo.
				{:else if type === 'invite'}
					Primi Kontinuá pa habri bo kuenta i skohe un kontraseña.
				{:else}
					Primi Kontinuá pa konfirmá bo adrès di email.
				{/if}
			</p>
			{#if linkEmail}
				<p class="mt-3">Kuenta: <strong class="wrap-anywhere">{linkEmail}</strong></p>
			{/if}
			{#if data.currentEmail && data.currentEmail !== linkEmail}
				<p class="notice notice-wait">
					<Icon name="alert" /> Den e browser aki
					<strong class="wrap-anywhere">{data.currentEmail}</strong> ta drentá. Ora bo kontinuá, e kuenta
					ei ta sali i esun di e link ta drenta.
				</p>
			{/if}

			<form method="POST" action={accessToken ? '?/session' : '?/token'} class="mt-6">
				<input type="hidden" name="next" value={data.next} />
				<input type="hidden" name="type" value={type} />
				{#if accessToken}
					<input type="hidden" name="access_token" value={accessToken} />
					<input type="hidden" name="refresh_token" value={refreshToken} />
				{:else}
					<input type="hidden" name="token_hash" value={data.token_hash} />
				{/if}
				<button class="btn w-full">Kontinuá</button>
			</form>
		{:else if ready}
			<p class="eyebrow mt-6">Link</p>
			<h1 class="text-[1.9rem]!">E link no ta bálido</h1>
			<p class="mt-4">
				Un link ta traha un biaha so, i despues di un tempu e ta vense. Tin un kuenta kaba? Pidi un
				link nobo pa skohe bo kontraseña.
			</p>
			<div class="mt-6 flex flex-wrap gap-3">
				<a href="/forgot-password" class="btn">Link nobo</a>
				<a href="/login" class="btn-secondary">Drenta</a>
			</div>
		{:else}
			<p class="muted mt-6">Ta karga…</p>
		{/if}
	</div>
</main>
