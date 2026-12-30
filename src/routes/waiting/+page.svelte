<script>
	import { invalidateAll } from '$app/navigation';
	import logo from '$lib/assets/arise-logo.png';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();
</script>

<svelte:head><title>Ta warda aprobashon · ARISE</title></svelte:head>

<main
	class="relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10"
>
	<div class="contours" aria-hidden="true"></div>

	<div class="card w-full max-w-md sm:p-10">
		<img src={logo} alt="ARISE" width="132" height="48" class="logo h-12 w-auto" />
		<p class="eyebrow mt-6">Kasi kla</p>
		<h1 class="text-[1.9rem]!">Bo kuenta ta warda aprobashon</h1>
		<p class="mt-4">
			Un pastor òf atministradó mester habri bo akseso promé. Bo ta haña un email ora esei ta kla.
		</p>
		{#if !data.hasName}
			<p class="mt-3 font-semibold">Yena bo nòmber kaba, asina nan sa ta ken bo ta.</p>
		{/if}

		<div class="mt-6 flex flex-wrap gap-3">
			<a href="/profile" class="btn">{data.hasName ? 'Mi perfil' : 'Yena mi datonan'}</a>
			<!-- Runs the load function again; approved in the meantime → to the home screen -->
			<button type="button" class="btn-secondary" onclick={() => invalidateAll()}>
				Kontrolá di nobo
			</button>
			<form method="POST" action="/logout"><button class="btn-quiet">Sali</button></form>
		</div>
	</div>
</main>
