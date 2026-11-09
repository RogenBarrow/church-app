<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate } from '$lib/dates';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
</script>

<h1>My availability</h1>
<p class="muted">
	Add the dates you're <strong>not</strong> available. On all other dates you can be scheduled.
</p>

{#if form?.message}
	<p
		class={['notice', form?.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800']}
		role={form?.success ? 'status' : 'alert'}
	>
		{form.message}
	</p>
{/if}

<ul class="list my-4 max-w-2xl">
	{#each data.blocks as block (block.id)}
		<li class="flex items-center justify-between gap-3">
			<span>
				<span class="font-medium">{formatDate(block.starts_on)} – {formatDate(block.ends_on)}</span>
				{#if block.note}<span class="muted"> · {block.note}</span>{/if}
			</span>

			<form
				method="POST"
				action="?/delete"
				use:enhance
				onsubmit={(event) => {
					if (!confirm('Remove this blockout date?')) event.preventDefault();
				}}
			>
				<input type="hidden" name="block_id" value={block.id} />
				<!-- Only an icon in the button, so the aria-label says what it does -->
				<button class="btn-icon text-red-700" aria-label="Remove this blockout date">
					<Icon name="x" />
				</button>
			</form>
		</li>
	{:else}
		<li class="muted">No blockout dates. You're available every Sunday.</li>
	{/each}
</ul>

<h2>Add a blockout</h2>
<form
	method="POST"
	action="?/add"
	use:enhance
	class="panel mt-2 flex max-w-2xl flex-wrap items-end gap-3"
>
	<label>
		Start date
		<input type="date" name="starts_on" required />
	</label>
	<label>
		End date
		<input type="date" name="ends_on" required />
	</label>
	<label class="min-w-40 flex-1">
		Note (optional)
		<input type="text" name="note" placeholder="Family trip" />
	</label>
	<button>Add</button>
</form>
