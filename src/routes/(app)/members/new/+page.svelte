<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import MemberFieldInputs from '$lib/components/MemberFieldInputs.svelte';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
</script>

<a href="/members" class="back-link"><Icon name="chevron-left" /> Members</a>

<h1>Add member</h1>
<p class="muted mt-1 max-w-prose">
	Only a name is required. A member doesn't need an email address or a login to be on the list, in a
	team, or on a service program.
</p>

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

<form method="POST" use:enhance class="card my-4 flex max-w-md flex-col gap-3">
	<!-- form.values: what was typed, sent back by the action when it fails -->
	<MemberFieldInputs values={form?.values ?? {}} withEmail />

	{#if data.canInvite}
		<label class="flex items-center gap-2">
			<input type="checkbox" name="invite" />
			Send an invitation email, so they can log in
		</label>
	{:else}
		<p class="muted">
			Invitations are not set up on this server yet, so this adds the member without a login.
		</p>
	{/if}

	<button class="btn mt-1 self-start">Add member</button>
</form>
