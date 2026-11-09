<script>
	import { enhance } from '$app/forms';

	/** @type {import('./$types').PageProps} */
	let { form } = $props();
</script>

<h1>Choose your password</h1>
<p class="muted mt-1 max-w-prose">
	Welcome! Choose a password, and from now on you log in with your email address and this password.
</p>

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

<form method="POST" use:enhance class="card my-4 flex max-w-md flex-col gap-3">
	<label>
		Password
		<!-- autocomplete="new-password": password managers offer to create and save one -->
		<input type="password" name="password" autocomplete="new-password" minlength="8" required />
		<span class="muted font-normal">At least 8 characters.</span>
	</label>
	<label>
		Repeat the password
		<input type="password" name="confirm" autocomplete="new-password" minlength="8" required />
	</label>
	<button class="btn mt-1 self-start">Save password</button>
</form>
