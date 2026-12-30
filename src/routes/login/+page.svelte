<script>
	import { page } from '$app/state';
	import logo from '$lib/assets/arise-logo.png';
	import { church } from '$lib/church';

	/** @type {import('./$types').PageProps} */
	let { form } = $props();
</script>

<svelte:head><title>Drenta · ARISE</title></svelte:head>

<!-- min-h-dvh: the height of the screen that is really visible on a phone
     (the address bar of the browser not counted).
     isolate: keeps the contour lines (z-index -1) in front of the paper. -->
<main
	class="relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10"
>
	<div class="contours" aria-hidden="true"></div>

	<div class="w-full max-w-md">
		<div class="card sm:p-10">
			<img src={logo} alt="ARISE" width="132" height="48" class="logo h-12 w-auto" />
			<p class="eyebrow mt-6">{church.tagline}</p>
			<h1 class="mb-6">Drenta</h1>

			{#if page.url.searchParams.has('confirm_error')}
				<p class="notice notice-no" role="alert">E link no ta bálido òf a vense. Purba di nobo.</p>
			{/if}

			<form method="POST" action="?/login" class="flex flex-col gap-4">
				<label>
					Email
					<input
						type="email"
						name="email"
						value={form?.email ?? ''}
						placeholder="bo@ehempel.com"
						autocomplete="email"
						required
					/>
				</label>
				<label>
					Kontraseña
					<input type="password" name="password" autocomplete="current-password" required />
				</label>

				{#if form?.message}
					<p
						class={['notice my-0', form?.success ? 'notice-ok' : 'notice-no']}
						role={form?.success ? 'status' : 'alert'}
					>
						{form.message}
					</p>
				{/if}

				<div class="mt-2 flex gap-3">
					<button class="btn flex-1">Drenta</button>
					<!-- formaction: same form, same fields, but sent to the signup action -->
					<button class="btn-secondary flex-1" formaction="?/signup">Registrá</button>
				</div>
				<a href="/forgot-password" class="self-center">Mi a lubidá mi kontraseña</a>
			</form>
		</div>
	</div>
</main>
