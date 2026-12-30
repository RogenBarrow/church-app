<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { noName } from '$lib/labels';

	// The button "Agregá miembro" and its pop-up: pick a department, tick one or
	// more people, add them. Used by the list of departments (choose which one)
	// and by the page of one department (only one to choose, so no select).
	// For pastors only: the page decides that, and RLS enforces it.

	/**
	 * @type {{
	 *   teams: { id: string, name: string, memberIds: string[] }[],
	 *   people: { id: string, full_name: string | null }[],
	 *   ondone: (added: number) => void
	 * }}
	 */
	let { teams, people, ondone } = $props();

	/** @type {HTMLDialogElement} */
	let dialog;
	let teamId = $state('');
	let addError = $state('');
	let adding = $state(false);
	// What is typed in the search box
	let query = $state('');
	// The ids of the people that are ticked (bind:group fills this list)
	/** @type {string[]} */
	let picked = $state([]);

	let team = $derived(teams.find((t) => t.id === teamId) ?? teams[0]);
	// People who aren't in this department yet
	let candidates = $derived(people.filter((p) => !team.memberIds.includes(p.id)));

	/**
	 * Does this person match what is typed in the search box?
	 * @param {{ full_name: string | null }} person
	 */
	function matches(person) {
		return (person.full_name ?? '').toLowerCase().includes(query.trim().toLowerCase());
	}

	let matchCount = $derived(candidates.filter(matches).length);

	function open() {
		addError = '';
		query = '';
		picked = [];
		teamId = teams[0].id;
		dialog.showModal();
	}
</script>

<button type="button" class="btn" onclick={open}>
	<Icon name="plus" /> Agregá miembro
</button>

<!-- Ways out without saving: Kanselá, the Esc key, or a click on the dimmed
     page behind the card (that click lands on the <dialog> element itself) -->
<dialog
	bind:this={dialog}
	class="dialog text-base"
	aria-labelledby="add-members-title"
	onclick={(event) => {
		if (event.target === dialog) dialog.close();
	}}
>
	<!-- The form goes to the action on the page of the chosen department -->
	<form
		method="POST"
		action="/teams/{team.id}?/addMember"
		class="flex flex-col gap-4 p-6"
		use:enhance={() => {
			addError = '';
			adding = true;
			// This inner function runs when the server has answered
			return async ({ result, update }) => {
				adding = false;
				if (result.type === 'failure') {
					// Not saved: keep the pop-up open and say why
					addError = String(result.data?.message ?? 'No por a agregá e miembro.');
				} else {
					// Saved: update() reloads the page data
					await update({ reset: false });
					dialog.close();
					if (result.type === 'success') ondone(Number(result.data?.added ?? 0));
				}
			};
		}}
	>
		<h2 id="add-members-title">
			{teams.length > 1 ? 'Agregá miembro' : `Agregá miembro na ${team.name}`}
		</h2>

		{#if teams.length > 1}
			<!-- Another department has another list of people, so start ticking again -->
			<label>
				Departamento
				<select bind:value={teamId} onchange={() => (picked = [])}>
					{#each teams as t (t.id)}
						<option value={t.id}>{t.name}</option>
					{/each}
				</select>
			</label>
		{/if}

		{#if candidates.length === 0}
			<p class="muted">
				Tur hende riba e lista ta den e departamento aki kaba. Pa agregá un persona nobo, pon’é
				promé riba e <a href="/members">lista di hende</a>.
			</p>
		{:else}
			<!-- The search box has no name="…", so it is not sent with the form.
			     Enter in it must not send the form either: you are still searching. -->
			<label>
				Buska
				<input
					type="search"
					bind:value={query}
					placeholder="Skirbi un nòmber"
					autocomplete="off"
					onkeydown={(event) => {
						if (event.key === 'Enter') event.preventDefault();
					}}
				/>
			</label>

			<!-- fieldset + legend: a group of tick boxes with one name for screen readers -->
			<fieldset>
				<legend class="sr-only">Hende ku no ta den e departamento aki ainda</legend>

				<!-- When the list is long it scrolls inside this box.
				     Someone who doesn't match the search is HIDDEN, not removed: a box
				     you ticked before searching for the next name still counts. -->
				<ul
					class="max-h-64 divide-y divide-line overflow-y-auto rounded-lg border-[1.5px] border-line"
				>
					{#each candidates as person (person.id)}
						<li class={{ hidden: !matches(person) }}>
							<label
								class="flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2 text-[0.95rem] hover:bg-surface-2"
							>
								<!-- Every ticked box sends its own profile_id; bind:group keeps
								     the list `picked` in step with the boxes -->
								<input type="checkbox" name="profile_id" value={person.id} bind:group={picked} />
								{person.full_name ?? noName}
							</label>
						</li>
					{/each}
				</ul>

				{#if matchCount === 0}
					<p class="muted mt-2" role="status">Niun hende ku "{query}".</p>
				{/if}
			</fieldset>
		{/if}

		{#if addError}
			<p class="notice notice-no my-0" role="alert">{addError}</p>
		{/if}

		<div class="mt-1 flex flex-wrap items-center justify-end gap-3">
			<!-- mr-auto pushes the count to the left, the buttons to the right -->
			<p class="muted mr-auto" role="status">{picked.length} skohé</p>
			<button type="button" onclick={() => dialog.close()}>Kanselá</button>
			<button disabled={adding || picked.length === 0}>
				{adding ? 'Ta agregá…' : picked.length > 1 ? `Agregá ${picked.length}` : 'Agregá'}
			</button>
		</div>
	</form>
</dialog>
