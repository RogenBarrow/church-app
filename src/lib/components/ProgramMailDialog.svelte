<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { depStyle } from '$lib/departments';

	// Who gets the program by email? The pastor (every department) or a leader
	// (their own departments) ticks the departments here.
	//
	// Used in two moments:
	//   approving = true    the pastor approves the program and sends it at once
	//   approving = false   the program is approved already; send it (again)

	/**
	 * @type {{
	 *   approving: boolean,
	 *   groups: { id: string, name: string, people: number }[],
	 *   ondone?: (notice: string) => void
	 * }}
	 *
	 * groups: what may be ticked. people = how many of them are on this program.
	 * ondone: called when it worked, with the sentence about who got an email
	 * (empty when nobody did). The page shows that sentence itself.
	 */
	let { approving, groups, ondone } = $props();

	/** @type {HTMLDialogElement} */
	let dialog;
	/** @type {string[]} */
	let chosen = $state([]);
	let wholeTeams = $state(false);
	let mailError = $state('');
	let sending = $state(false);

	function open() {
		mailError = '';
		wholeTeams = false;
		// Start with the departments that have someone on this program
		chosen = groups.filter((group) => group.people > 0).map((group) => group.id);
		dialog.showModal();
	}
</script>

<button type="button" class={approving ? 'btn' : 'btn-secondary'} onclick={open}>
	{#if approving}
		<Icon name="check" /> Aprobá
	{:else}
		<Icon name="mail" /> Manda e programa
	{/if}
</button>

<dialog
	bind:this={dialog}
	class="dialog text-base"
	aria-labelledby="mail-title"
	onclick={(event) => {
		if (event.target === dialog) dialog.close();
	}}
>
	<form
		method="POST"
		action={approving ? '?/approve' : '?/notify'}
		class="flex flex-col gap-4 p-6"
		use:enhance={() => {
			mailError = '';
			sending = true;
			return async ({ result, update }) => {
				sending = false;
				if (result.type === 'failure') {
					mailError = String(result.data?.message ?? 'Esaki no a logra.');
				} else {
					// Close first: after approving, this button (and its pop-up) changes
					dialog.close();
					await update({ reset: false });
					if (result.type === 'success') ondone?.(String(result.data?.notice ?? ''));
				}
			};
		}}
	>
		<div>
			<h2 id="mail-title">{approving ? 'Aprobá e programa' : 'Manda e programa'}</h2>
			<p class="muted mt-2">
				Skohe ken ta haña e programa pa email. Hende sin adrès di email no ta haña nada.
			</p>
		</div>

		<fieldset>
			<legend class="sr-only">Departamentonan</legend>
			<ul class="divide-y divide-line rounded-lg border-[1.5px] border-line">
				{#each groups as group (group.id)}
					<li style={depStyle(group.name)}>
						<label
							class="flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2.5 text-[0.95rem] hover:bg-surface-2"
						>
							<input type="checkbox" name="group" value={group.id} bind:group={chosen} />
							<span class="dep-dot"></span>
							{group.name}
							<span class="ml-auto text-[0.85rem] font-normal text-muted">
								{group.people}<span class="max-sm:sr-only"> riba e programa</span>
							</span>
						</label>
					</li>
				{/each}
			</ul>
		</fieldset>

		<label class="flex cursor-pointer items-center gap-3 text-[0.95rem]">
			<input type="checkbox" name="whole_teams" class="switch" bind:checked={wholeTeams} />
			Tambe na e miembronan ku no ta sirbi e biaha aki
		</label>

		{#if mailError}
			<p class="notice notice-no my-0" role="alert">{mailError}</p>
		{/if}

		<div class="mt-1 flex flex-wrap justify-end gap-3">
			<button type="button" onclick={() => dialog.close()}>Kanselá</button>
			<!-- Approving without telling anyone is fine; sending to nobody is not -->
			<button disabled={sending || (!approving && chosen.length === 0)}>
				{#if sending}
					Ta manda…
				{:else if approving}
					{chosen.length > 0 ? 'Aprobá i manda' : 'Aprobá sin manda'}
				{:else}
					Manda
				{/if}
			</button>
		</div>
	</form>
</dialog>
