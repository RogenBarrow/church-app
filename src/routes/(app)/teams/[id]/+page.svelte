<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate } from '$lib/dates';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let leaders = $derived(data.members.filter((m) => m.is_leader));

	/**
	 * The blockout that covers this date for this member, if there is one.
	 * Dates are "YYYY-MM-DD" strings, and those compare correctly as text.
	 * @param {string} profileId
	 * @param {string} date
	 */
	function blockOn(profileId, date) {
		return data.blocks.find(
			(b) => b.profile_id === profileId && b.starts_on <= date && b.ends_on >= date
		);
	}

	// ── The two pop-ups (pastors only) ──
	// They work like the one on the availability page: <dialog> is the browser's
	// own pop-up element, and bind:this gives us the element so we can call
	// showModal() and close() on it. $state, because both sit inside an {#if}.

	// 1. "Add members": tick one or more people who aren't in the team yet
	/** @type {HTMLDialogElement | undefined} */
	let addDialog = $state();
	let addError = $state('');
	let adding = $state(false);
	// What is typed in the search box
	let query = $state('');
	// The ids of the people that are ticked (bind:group fills this list)
	/** @type {string[]} */
	let picked = $state([]);

	/**
	 * Does this person match what is typed in the search box?
	 * @param {{ full_name: string | null }} person
	 */
	function matches(person) {
		return (person.full_name ?? '').toLowerCase().includes(query.trim().toLowerCase());
	}

	let matchCount = $derived(data.candidates.filter(matches).length);

	function openAdd() {
		addError = '';
		query = '';
		picked = [];
		addDialog?.showModal();
	}

	// 2. "Edit team": name and description
	/** @type {HTMLDialogElement | undefined} */
	let editDialog = $state();
	let editError = $state('');
	let editName = $state('');
	let editDescription = $state('');

	function openEdit() {
		// Start from what is saved, also after an earlier edit that was cancelled
		editError = '';
		editName = data.team.name;
		editDescription = data.team.description ?? '';
		editDialog?.showModal();
	}
</script>

<!--
	The page from top to bottom:
	  1. back link, messages
	  2. the team: name, description, who leads it; the buttons on the right
	  3. wide screen: members + availability on the left (2/3), blockout dates
	     on the right (1/3). Phone: one column, in that order.
	  4. pastor only: delete the team
	  5. the two pop-ups (invisible until opened)
-->

<a href="/teams" class="back-link"><Icon name="chevron-left" /> Teams</a>

<!-- form = what the last action sent back. The pop-ups show their own errors;
     this one is for the buttons in the table (make leader, remove). -->
{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}
{#if form?.added}
	<p class="notice bg-green-100 text-green-800" role="status">
		<Icon name="check" />
		{form.added}
		{form.added === 1 ? 'member' : 'members'} added to the team.
	</p>
{/if}

<header class="page-header items-start">
	<div>
		<h1>{data.team.name}</h1>
		{#if data.team.description}
			<p class="mt-1 text-slate-700">{data.team.description}</p>
		{/if}
		<p class="muted mt-1">
			{data.members.length}
			{data.members.length === 1 ? 'member' : 'members'} ·
			{#if leaders.length > 0}
				led by {leaders.map((m) => m.full_name ?? '(no name yet)').join(', ')}
			{:else}
				no leader yet
			{/if}
		</p>
	</div>

	{#if isPastor}
		<!-- One filled button: adding members is what you come here for most -->
		<div class="flex flex-wrap items-center gap-2">
			<button type="button" onclick={openEdit}>Edit team</button>
			<button type="button" class="btn" onclick={openAdd}>
				<Icon name="plus" /> Add members
			</button>
		</div>
	{/if}
</header>

<!-- grid-cols-1: on a phone ONE column that is exactly as wide as the screen.
     Without it, a wide table inside would stretch the column (and the page). -->
<div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
	<div class="flex flex-col gap-8 xl:col-span-2">
		<section>
			<h2 class="mb-2">Members</h2>

			<div class="table-wrap">
				<table class="table-stack">
					<thead>
						<tr>
							<th>Name</th>
							<th>Phone</th>
							<th>Role in team</th>
							{#if isPastor}
								<th><span class="sr-only">Change</span></th>
							{/if}
						</tr>
					</thead>
					<tbody>
						{#each data.members as member (member.id)}
							<tr>
								<td data-label="Name" class="align-middle">
									<a href="/members/{member.id}">
										{member.full_name ?? '(no name yet)'}
									</a>
								</td>
								<td data-label="Phone" class="align-middle whitespace-nowrap">{member.phone}</td>
								<td data-label="Role" class="align-middle">
									{#if member.is_leader}
										<span class="badge bg-brand-100 text-brand-800">
											<Icon name="star" /> Leader
										</span>
									{:else}
										Member
									{/if}
								</td>
								{#if isPastor}
									<td>
										<div class="flex flex-wrap gap-2 sm:justify-end">
											<form method="POST" action="?/toggleLeader" use:enhance>
												<input type="hidden" name="profile_id" value={member.id} />
												<!-- The value is what it should BECOME -->
												<input
													type="hidden"
													name="is_leader"
													value={member.is_leader ? 'false' : 'true'}
												/>
												<button class="btn-secondary">
													{member.is_leader ? 'Remove as leader' : 'Make leader'}
												</button>
											</form>
											<form
												method="POST"
												action="?/removeMember"
												use:enhance
												onsubmit={(event) => {
													if (!confirm('Remove this person from the team?')) event.preventDefault();
												}}
											>
												<input type="hidden" name="profile_id" value={member.id} />
												<button class="btn-danger">Remove</button>
											</form>
										</div>
									</td>
								{/if}
							</tr>
						{:else}
							<tr>
								<td colspan={isPastor ? 4 : 3} class="muted">
									No members yet.
									{#if isPastor}Use "Add members" to put people in this team.{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section>
			<h2 class="mb-2">Availability for the next services</h2>

			{#if data.services.length === 0}
				<p class="muted">No upcoming services.</p>
			{:else if data.members.length === 0}
				<p class="muted">Once the team has members, you see here who is away on which Sunday.</p>
			{:else}
				<!-- A grid of people × dates stays a table on a phone too; it scrolls sideways -->
				<div class="table-wrap">
					<table>
						<thead>
							<tr>
								<th>Name</th>
								{#each data.services as service (service.id)}
									<th>
										<a href="/services/{service.id}">{formatDate(service.service_date)}</a>
									</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each data.members as member (member.id)}
								<tr>
									<td class="font-medium whitespace-nowrap">
										{member.full_name ?? '(no name yet)'}
									</td>
									{#each data.services as service (service.id)}
										{@const block = blockOn(member.id, service.service_date)}
										<!-- Red/green PLUS a word or an icon: colour alone is not enough -->
										<td class={block ? 'bg-red-50 text-red-800' : 'text-green-700'}>
											{#if block}
												<Icon name="x" /> Away{block.note ? ` · ${block.note}` : ''}
											{:else}
												<Icon name="check" /><span class="sr-only">Available</span>
											{/if}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
	</div>

	<section>
		<h2 class="mb-2">Upcoming blockout dates</h2>
		<ul class="list text-sm">
			{#each data.blocks as block (block.id)}
				<li>
					<p class="font-medium">
						{data.members.find((m) => m.id === block.profile_id)?.full_name ?? '(no name yet)'}
					</p>
					<p class="text-slate-700">
						{formatDate(block.starts_on)} – {formatDate(block.ends_on)}
						{#if block.note}<span class="muted"> · {block.note}</span>{/if}
					</p>
				</li>
			{:else}
				<li class="muted">Nobody in this team has blocked a date.</li>
			{/each}
		</ul>
	</section>
</div>

{#if isPastor}
	<form
		method="POST"
		action="?/deleteTeam"
		use:enhance
		onsubmit={(event) => {
			if (!confirm('Delete this team? Its positions on services stay, but lose their team.'))
				event.preventDefault();
		}}
		class="mt-10 border-t border-slate-200 pt-4"
	>
		<button class="btn-danger">Delete team</button>
	</form>

	<!--
		Pop-up 1: add members.
		Ways out without saving: Cancel, the Esc key, or a click on the dimmed
		page behind the card (that click lands on the <dialog> element itself).
	-->
	<dialog
		bind:this={addDialog}
		class="dialog"
		aria-labelledby="add-members-title"
		onclick={(event) => {
			if (event.target === addDialog) addDialog?.close();
		}}
	>
		<form
			method="POST"
			action="?/addMember"
			class="flex flex-col gap-3 p-5"
			use:enhance={() => {
				addError = '';
				adding = true;
				// This inner function runs when the server has answered
				return async ({ result, update }) => {
					adding = false;
					if (result.type === 'failure') {
						// Not saved: keep the pop-up open and say why
						addError = String(result.data?.message ?? 'Could not add to the team.');
					} else {
						// Saved: update() reloads the page data (the new members are in
						// the table, and gone from the list of people you can add)
						await update();
						addDialog?.close();
					}
				};
			}}
		>
			<h2 id="add-members-title">Add members to {data.team.name}</h2>

			{#if data.candidates.length === 0}
				<p class="muted">
					Everyone on the members list is already in this team. To add someone new, first put them
					on the <a href="/members">members list</a>.
				</p>
				<div class="mt-2 flex justify-end">
					<button type="button" onclick={() => addDialog?.close()}>Close</button>
				</div>
			{:else}
				<!-- The search box has no name="…", so it is not sent with the form.
				     Enter in it must not send the form either: you are still searching. -->
				<label>
					Search
					<input
						type="search"
						bind:value={query}
						placeholder="Type a name"
						autocomplete="off"
						onkeydown={(event) => {
							if (event.key === 'Enter') event.preventDefault();
						}}
					/>
				</label>

				<!-- fieldset + legend: a group of tick boxes with one name for screen readers -->
				<fieldset>
					<legend class="sr-only">People who are not in this team yet</legend>

					<!-- When the list is long it scrolls inside this box.
					     Someone who doesn't match the search is HIDDEN, not removed: a box
					     you ticked before searching for the next name still counts. -->
					<ul
						class="max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-md border border-slate-300"
					>
						{#each data.candidates as person (person.id)}
							<li class={{ hidden: !matches(person) }}>
								<label
									class="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-slate-900 hover:bg-brand-50"
								>
									<!-- Every ticked box sends its own profile_id; bind:group keeps
									     the list `picked` in step with the boxes -->
									<input type="checkbox" name="profile_id" value={person.id} bind:group={picked} />
									{person.full_name ?? '(no name yet)'}
								</label>
							</li>
						{/each}
					</ul>

					{#if matchCount === 0}
						<p class="muted mt-2" role="status">Nobody matches "{query}".</p>
					{/if}
				</fieldset>

				{#if addError}
					<p class="notice my-0 bg-red-100 text-red-800" role="alert">{addError}</p>
				{/if}

				<div class="mt-2 flex flex-wrap items-center justify-end gap-2">
					<!-- mr-auto pushes the count to the left, the buttons to the right -->
					<p class="muted mr-auto" role="status">{picked.length} selected</p>
					<button type="button" onclick={() => addDialog?.close()}>Cancel</button>
					<button disabled={adding || picked.length === 0}>
						{#if adding}
							Adding…
						{:else if picked.length > 1}
							Add {picked.length} members
						{:else}
							Add member
						{/if}
					</button>
				</div>
			{/if}
		</form>
	</dialog>

	<!-- Pop-up 2: edit the team's name and description -->
	<dialog
		bind:this={editDialog}
		class="dialog"
		aria-labelledby="edit-team-title"
		onclick={(event) => {
			if (event.target === editDialog) editDialog?.close();
		}}
	>
		<form
			method="POST"
			action="?/updateTeam"
			class="flex flex-col gap-3 p-5"
			use:enhance={() => {
				editError = '';
				return async ({ result, update }) => {
					if (result.type === 'failure') {
						editError = String(result.data?.message ?? 'Could not save the team.');
					} else {
						// reset: false → don't empty the fields (they are filled again on opening)
						await update({ reset: false });
						editDialog?.close();
					}
				};
			}}
		>
			<h2 id="edit-team-title">Edit team</h2>

			{#if editError}
				<p class="notice my-0 bg-red-100 text-red-800" role="alert">{editError}</p>
			{/if}

			<label>
				Name
				<input type="text" name="name" bind:value={editName} required />
			</label>
			<label>
				Description (optional)
				<input type="text" name="description" bind:value={editDescription} />
			</label>

			<div class="mt-2 flex justify-end gap-2">
				<button type="button" onclick={() => editDialog?.close()}>Cancel</button>
				<button>Save</button>
			</div>
		</form>
	</dialog>
{/if}
