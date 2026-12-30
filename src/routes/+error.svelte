<script>
	import { page } from '$app/state';
</script>

<!-- Shown for every error(…) in a load function: not found, not allowed, … -->
<svelte:head><title>{page.status} · ARISE</title></svelte:head>

<main class="mx-auto max-w-xl px-5 py-20">
	<p class="eyebrow">Eror {page.status}</p>
	<h1>{page.status === 404 ? 'No a haña e página' : 'Esaki no a logra'}</h1>
	<p class="lead mt-4">{page.error?.message}</p>
	<a href="/" class="btn mt-8">Bèk na inisio</a>
</main>
