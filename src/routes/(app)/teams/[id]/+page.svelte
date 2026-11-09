<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate } from '$lib/dates';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let editing = $state(false);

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
</script>

<a href="/teams" class="back-link"><Icon name="chevron-left" /> Teams</a>

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

{#if editing}
	<form
		method="POST"
		action="?/updateTeam"
		class="card my-4 flex max-w-2xl flex-wrap items-end gap-3"
		use:enhance={() => {
			return async ({ result, update }) => {
				await update();
				if (result.type === 'success') editing = false;
			};
		}}
	>
		<label>
			Name
			<input type="text" name="name" value={data.team.name} required />
		</label>
		<label class="min-w-40 flex-1">
			Description
			<input type="text" name="description" value={data.team.description ?? ''} />
		</label>
		<button>Save</button>
		<button type="button" onclick={() => (editing = false)}>Cancel</button>
	</form>
{:else}
	<header class="page-header">
		<div>
			<h1>{data.team.name}</h1>
			{#if data.team.description}
				<p class="mt-1 text-stone-700">{data.team.description}</p>
			{/if}
		</div>
		{#if isPastor}
			<button type="button" onclick={() => (editing = true)}>Edit team</button>
		{/if}
	</header>
{/if}

<h2 class="mt-6 mb-2">Members</h2>

<div class="table-wrap">
	<table>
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
					<td class="align-middle">
						<a href="/members/{member.id}">
							{member.full_name ?? '(no name yet)'}
						</a>
					</td>
					<td class="align-middle whitespace-nowrap">{member.phone}</td>
					<td class="align-middle">
						{#if member.is_leader}
							<span class="badge bg-brand-100 text-brand-800"><Icon name="star" /> Leader</span>
						{:else}
							Member
						{/if}
					</td>
					{#if isPastor}
						<td>
							<div class="flex justify-end gap-2">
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
				<tr><td colspan={isPastor ? 4 : 3} class="muted">No members yet.</td></tr>
			{/each}
		</tbody>
	</table>
</div>

{#if isPastor}
	<form
		method="POST"
		action="?/addMember"
		use:enhance
		class="panel mt-2 flex max-w-md flex-wrap items-end gap-3"
	>
		<label class="min-w-40 flex-1">
			Add a member
			<select name="profile_id" required>
				<option value="">— pick someone —</option>
				{#each data.candidates as person (person.id)}
					<option value={person.id}>{person.full_name ?? '(no name yet)'}</option>
				{/each}
			</select>
		</label>
		<button><Icon name="plus" /> Add</button>
	</form>
{/if}

<h2 class="mt-8 mb-2">Availability for the next services</h2>

{#if data.services.length === 0}
	<p class="muted">No upcoming services.</p>
{:else if data.members.length > 0}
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
						<td class="font-medium whitespace-nowrap">{member.full_name ?? '(no name yet)'}</td>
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

{#if data.blocks.length > 0}
	<h3 class="mt-6 mb-2">All upcoming blockout dates</h3>
	<ul class="list max-w-2xl text-sm">
		{#each data.blocks as block (block.id)}
			<li>
				<span class="font-medium">
					{data.members.find((m) => m.id === block.profile_id)?.full_name ?? '(no name yet)'}
				</span>
				· {formatDate(block.starts_on)} – {formatDate(block.ends_on)}
				{#if block.note}<span class="muted"> · {block.note}</span>{/if}
			</li>
		{/each}
	</ul>
{/if}

{#if isPastor}
	<form
		method="POST"
		action="?/deleteTeam"
		use:enhance
		onsubmit={(event) => {
			if (!confirm('Delete this team? Its positions on services stay, but lose their team.'))
				event.preventDefault();
		}}
		class="mt-10 border-t border-stone-200 pt-4"
	>
		<button class="btn-danger">Delete team</button>
	</form>
{/if}
