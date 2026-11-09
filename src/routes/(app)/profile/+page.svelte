<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import MemberFieldInputs from '$lib/components/MemberFieldInputs.svelte';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
</script>

<h1>My profile</h1>

{#if page.url.searchParams.has('welcome')}
	<p class="notice bg-green-100 text-green-800">
		<Icon name="check" /> Your password is saved. Please check your details below.
	</p>
{/if}

<!-- reset: false → after saving, the inputs keep what was typed -->
<form
	method="POST"
	class="card my-4 flex max-w-md flex-col gap-3"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: false })}
>
	<MemberFieldInputs values={data.profile ?? {}} />

	<!-- The login email: shown, but not changed here -->
	<label>
		Email address
		<input type="email" value={data.profile?.email ?? data.user?.email ?? ''} disabled />
		<span class="muted font-normal">This is your login. It can't be changed here.</span>
	</label>

	<!-- The result appears right next to the button that was clicked -->
	<div class="mt-1 flex flex-wrap items-center gap-3">
		<button class="btn">Save</button>
		{#if form?.success}
			<p class="text-sm font-medium text-green-800" role="status">
				<Icon name="check" /> Saved
			</p>
		{/if}
		{#if form?.message}
			<p class="text-sm font-medium text-red-700" role="alert">{form.message}</p>
		{/if}
	</div>
</form>
