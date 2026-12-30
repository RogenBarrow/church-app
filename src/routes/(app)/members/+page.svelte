<script>
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import MemberFieldInputs from '$lib/components/MemberFieldInputs.svelte';
	import { formatShortDate } from '$lib/dates';
	import { roleLabels } from '$lib/labels';
	import { memberFields } from '$lib/memberFields';
	import { canManageMembers } from '$lib/roles';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let canManage = $derived(canManageMembers(data.profile));
	let hasFilters = $derived(Boolean(data.filters.q || data.filters.role || data.filters.team));

	// ── The pop-up with the "add member" form ──
	// Works like the ones on the availability and events pages.
	// $state, because the <dialog> sits inside an {#if}: it only exists (and
	// this variable only gets filled) for someone who may add members.
	/** @type {HTMLDialogElement | undefined} */
	let dialog = $state();

	// The error of the form, shown INSIDE the pop-up (so the pop-up can stay open)
	let addError = $state('');
	/** @type {HTMLElement | undefined} */
	let errorBox = $state();
	// True between clicking "Add member" and the answer of the server
	let adding = $state(false);

	function openDialog() {
		addError = '';
		dialog?.showModal();
	}
</script>

<header class="page-header">
	<div>
		<h1>Members</h1>
		{#if !canManage}
			<p class="muted mt-1">You see the members of the teams you lead.</p>
		{/if}
	</div>
	{#if canManage}
		<!-- One member: the pop-up. Many at once: the import page. -->
		<div class="flex flex-wrap items-center gap-2">
			<a href="/members/import" class="btn-secondary"><Icon name="upload" /> Import CSV</a>
			<button type="button" class="btn" onclick={openDialog}>
				<Icon name="plus" /> Add member
			</button>
		</div>
	{/if}
</header>

{#if page.url.searchParams.has('removed')}
	<p class="notice bg-green-100 text-green-800"><Icon name="check" /> Member removed.</p>
{/if}

<!-- A GET form: no action on the server. Submitting it just puts the fields
     in the URL (?q=…&role=…), and the load function reads them from there. -->
<form method="GET" class="card my-4 flex flex-wrap items-end gap-3">
	<label class="min-w-48 flex-1">
		Search
		<input type="search" name="q" value={data.filters.q} placeholder="First or last name" />
	</label>
	{#if canManage}
		<label>
			Role
			<select name="role">
				<option value="">All roles</option>
				{#each Object.entries(roleLabels) as [value, label] (value)}
					<option {value} selected={data.filters.role === value}>{label}</option>
				{/each}
			</select>
		</label>
	{/if}
	<label>
		Team
		<select name="team">
			<option value="">All teams</option>
			{#each data.teams as team (team.id)}
				<option value={team.id} selected={data.filters.team === team.id}>{team.name}</option>
			{/each}
		</select>
	</label>
	<button class="btn-secondary">Filter</button>
	{#if hasFilters}
		<a href="/members" class="self-center text-sm">Clear</a>
	{/if}
</form>

<!-- role="status": a screen reader reads the new number after filtering -->
<p class="muted mb-2" role="status">
	{data.members.length}
	{data.members.length === 1 ? 'member' : 'members'}
</p>

<!-- Many columns (the membership sheet). Wide screen: a table that scrolls
     sideways inside this box when it doesn't fit. Phone: one card per member
     (.table-stack), where the fields that are empty are left out. -->
<div class="table-wrap">
	<table class="table-stack">
		<thead>
			<tr>
				{#each memberFields as field (field.name)}
					<th>{field.label}</th>
				{/each}
				<th>Login</th>
				<th>App role</th>
				<th>Teams</th>
			</tr>
		</thead>
		<tbody>
			{#each data.members as member (member.id)}
				<tr>
					{#each memberFields as field (field.name)}
						<td
							data-label={field.label}
							class={{
								'max-sm:hidden':
									!member.details[field.name] &&
									field.name !== 'last_name' &&
									field.name !== 'first_name'
							}}
						>
							{#if field.name === 'last_name' || field.name === 'first_name'}
								<!-- Both name cells open the member's page -->
								<a href="/members/{member.id}" class="whitespace-nowrap">
									{member.details[field.name] ?? (member.full_name ? '' : '(not filled in)')}
								</a>
							{:else if field.type === 'date'}
								<span class="whitespace-nowrap tabular-nums">
									{formatShortDate(member.details[field.name])}
								</span>
							{:else}
								{member.details[field.name]}
							{/if}
						</td>
					{/each}
					<td data-label="Login" class="whitespace-nowrap">
						{#if member.has_account}
							<span class="badge bg-green-100 text-green-800">Account</span>
						{:else}
							<span class="badge bg-slate-200 text-slate-800">No account</span>
						{/if}
					</td>
					<td data-label="App role" class="whitespace-nowrap">{roleLabels[member.role]}</td>
					<td data-label="Teams" class={{ 'max-sm:hidden': member.teams.length === 0 }}>
						{member.teams.map((t) => (t.is_leader ? `${t.name} (leader)` : t.name)).join(', ')}
					</td>
				</tr>
			{:else}
				<tr>
					<td colspan={memberFields.length + 3} class="muted">
						{hasFilters ? 'Nobody matches these filters.' : 'No members yet.'}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

{#if canManage}
	<!--
		The pop-up. Invisible until showModal() is called.
		Ways out without saving: Cancel, the Esc key, or a click on the dimmed
		page behind the card (that click lands on the <dialog> element itself).

		action="/members/new": the form is sent to the action that already exists
		in src/routes/(app)/members/new/+page.server.js, so adding a member is
		written in one place only. (That page still works on its own too.)

		dialog-wide: this form has many fields, so the card is wider and the
		fields sit in two columns (one column on a phone). When the form is
		taller than the screen, it scrolls inside the card and the buttons stay
		in view at the bottom (sticky). scroll-pb-20 keeps a field you Tab to
		from ending up hidden behind those buttons.
	-->
	<dialog
		bind:this={dialog}
		class="dialog dialog-wide scroll-pb-20"
		aria-labelledby="add-member-title"
		onclick={(event) => {
			if (event.target === dialog) dialog?.close();
		}}
	>
		<form
			method="POST"
			action="/members/new"
			class="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2"
			use:enhance={() => {
				addError = '';
				adding = true;
				// This inner function runs when the server has answered
				return async ({ result, update }) => {
					adding = false;
					if (result.type === 'failure') {
						// Not saved: keep the pop-up open, with what was typed, and say why
						addError = String(result.data?.message ?? 'Could not add the member.');
						// tick() waits until the error is on the page; then bring it into view
						await tick();
						errorBox?.scrollIntoView({ block: 'nearest' });
					} else {
						// Saved: the action answers with a redirect to the new member's
						// page, and update() follows it
						await update();
					}
				};
			}}
		>
			<div class="sm:col-span-2">
				<h2 id="add-member-title">Add member</h2>
				<p class="muted mt-1">
					Only a name is required. A member doesn't need an email address or a login to be on the
					list, in a team, or on a service program.
				</p>
			</div>

			<MemberFieldInputs values={{}} withEmail />

			{#if data.canInvite}
				<label class="flex items-center gap-2 sm:col-span-2">
					<input type="checkbox" name="invite" />
					Send an invitation email, so they can log in
				</label>
			{:else}
				<p class="muted sm:col-span-2">
					Invitations are not set up on this server yet, so this adds the member without a login.
				</p>
			{/if}

			{#if addError}
				<p
					bind:this={errorBox}
					class="notice my-0 bg-red-100 text-red-800 sm:col-span-2"
					role="alert"
				>
					{addError}
				</p>
			{/if}

			<div
				class="sticky bottom-0 -mx-5 -mb-5 flex justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3 sm:col-span-2"
			>
				<button type="button" onclick={() => dialog?.close()}>Cancel</button>
				<!-- Disabled while saving, so a double click can't add the member twice -->
				<button disabled={adding}>{adding ? 'Adding…' : 'Add member'}</button>
			</div>
		</form>
	</dialog>
{/if}
