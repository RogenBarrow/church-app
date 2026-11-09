<script>
	import { page } from '$app/state';
	import logo from '$lib/assets/arise-logo.png';

	/** @type {import('./$types').PageProps} */
	let { form } = $props();
</script>

<svelte:head><title>Log in · ARISE</title></svelte:head>

<!-- min-h-dvh: the height of the screen that is really visible on a phone
     (the address bar of the browser not counted) -->
<main class="flex min-h-dvh items-center justify-center bg-brand-50 px-4 py-10">
	<div class="card w-full max-w-sm p-6 shadow-md sm:p-8">
		<img src={logo} alt="ARISE" width="157" height="56" class="mx-auto mb-2 h-14 w-auto" />
		<!-- Every page needs an h1; this one is the small line under the logo -->
		<h1 class="mb-6 text-center text-sm font-medium text-stone-600">Log in to your church</h1>

		{#if page.url.searchParams.has('confirm_error')}
			<p class="notice bg-red-100 text-red-800" role="alert">
				That confirmation link is invalid or has expired. Please sign up again or log in.
			</p>
		{/if}

		<form method="POST" action="?/login" class="flex flex-col gap-3">
			<label>
				Email
				<input
					type="email"
					name="email"
					value={form?.email ?? ''}
					placeholder="you@example.com"
					autocomplete="email"
					required
				/>
			</label>
			<label>
				Password
				<input
					type="password"
					name="password"
					placeholder="Your password"
					autocomplete="current-password"
					required
				/>
			</label>

			{#if form?.message}
				<p
					class={[
						'notice my-0',
						form?.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
					]}
					role={form?.success ? 'status' : 'alert'}
				>
					{form.message}
				</p>
			{/if}

			<div class="mt-2 flex gap-2">
				<button class="btn flex-1">Log in</button>
				<!-- formaction: same form, same fields, but sent to the signup action -->
				<button class="btn-secondary flex-1" formaction="?/signup">Sign up</button>
			</div>
		</form>
	</div>
</main>
