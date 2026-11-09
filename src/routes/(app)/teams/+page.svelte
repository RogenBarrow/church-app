<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
</script>

<h1>Teams</h1>

{#if page.url.searchParams.has('deleted')}
	<p class="notice bg-green-100 text-green-800"><Icon name="check" /> Team deleted.</p>
{/if}

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

<ul class="list my-4">
	{#each data.teams as team (team.id)}
		<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
			<span>
				<a href="/teams/{team.id}">{team.name}</a>
				{#if team.description}<span class="muted"> · {team.description}</span>{/if}
			</span>
			<span class="muted">
				{team.size}
				{team.size === 1 ? 'member' : 'members'}
			</span>
		</li>
	{:else}
		<li class="muted">No teams yet.</li>
	{/each}
</ul>

{#if data.profile?.role === 'pastor'}
	<h2>New team</h2>
	<form
		method="POST"
		action="?/create"
		use:enhance
		class="panel mt-2 flex max-w-2xl flex-wrap items-end gap-3"
	>
		<label>
			Name
			<input type="text" name="name" placeholder="Worship" required />
		</label>
		<label class="min-w-40 flex-1">
			Description (optional)
			<input type="text" name="description" placeholder="Band and singers" />
		</label>
		<button><Icon name="plus" /> Create team</button>
	</form>
{/if}
