<script>
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import { formatShortDate } from '$lib/dates';
	import { roleLabels } from '$lib/labels';
	import { memberFields } from '$lib/memberFields';
	import { canManageMembers } from '$lib/roles';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let canManage = $derived(canManageMembers(data.profile));
	let hasFilters = $derived(Boolean(data.filters.q || data.filters.role || data.filters.team));
</script>

<header class="page-header">
	<div>
		<h1>Members</h1>
		{#if !canManage}
			<p class="muted mt-1">You see the members of the teams you lead.</p>
		{/if}
	</div>
	{#if canManage}
		<a href="/members/new" class="btn"><Icon name="plus" /> Add member</a>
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

<!-- Many columns (the membership sheet): the table scrolls sideways
     inside this box instead of making the whole page wider -->
<div class="table-wrap">
	<table>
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
						<td>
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
					<td class="whitespace-nowrap">
						{#if member.has_account}
							<span class="badge bg-green-100 text-green-800">Account</span>
						{:else}
							<span class="badge bg-stone-200 text-stone-800">No account</span>
						{/if}
					</td>
					<td class="whitespace-nowrap">{roleLabels[member.role]}</td>
					<td>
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
