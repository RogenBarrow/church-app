<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { assignmentStatusLabels, assignmentStatusClasses } from '$lib/labels';

	/**
	 * @typedef {Object} Assignment
	 * @property {string} id
	 * @property {string} role_name
	 * @property {string | null} person_label
	 * @property {string | null} profile_id
	 * @property {string} status
	 * @property {string | null} team_id
	 */

	/**
	 * @type {{
	 *   assignments: Assignment[],
	 *   teams: { id: string, name: string }[],
	 *   members: { id: string, full_name: string | null }[],
	 *   teamMembers: { team_id: string, profile_id: string }[],
	 *   unavailableIds: string[],
	 *   canManageAll: boolean,
	 *   manageableTeamIds: string[]
	 * }}
	 */
	let {
		assignments,
		teams,
		members,
		teamMembers,
		unavailableIds,
		canManageAll,
		manageableTeamIds
	} = $props();

	/** @param {string} teamId */
	function canManage(teamId) {
		return canManageAll || manageableTeamIds.includes(teamId);
	}

	// One entry per team, with its positions and the people who can fill them.
	// Teams without positions are only shown to someone who can add one.
	let groups = $derived(
		teams
			.map((team) => ({
				...team,
				canManage: canManage(team.id),
				assignments: assignments.filter((a) => a.team_id === team.id),
				members: members.filter((m) =>
					teamMembers.some((tm) => tm.team_id === team.id && tm.profile_id === m.id)
				)
			}))
			.filter((team) => team.assignments.length > 0 || team.canManage)
	);
</script>

{#if groups.length > 0}
	<h2 class="mt-8">Teams</h2>
{/if}

<!-- Two teams next to each other on a wide screen -->
<div class="mt-2 grid grid-cols-1 items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
	{#each groups as team (team.id)}
		<section class="card">
			<h3>{team.name}</h3>

			<ul class="mt-1 divide-y divide-slate-200">
				{#each team.assignments as assignment (assignment.id)}
					<li class="flex flex-wrap items-center gap-2 py-2">
						<span class="w-28 text-sm font-medium">{assignment.role_name}</span>

						{#if team.canManage}
							<!-- Picking a name saves right away: the select submits its own form -->
							<form method="POST" action="?/assignMember" use:enhance>
								<input type="hidden" name="assignment_id" value={assignment.id} />
								<select
									name="profile_id"
									aria-label="Member for {assignment.role_name}"
									onchange={(event) => event.currentTarget.form?.requestSubmit()}
								>
									<option value="" selected={!assignment.profile_id}>— open —</option>
									{#each team.members as member (member.id)}
										<!-- An <option> can only hold text, so "unavailable" is written out -->
										<option value={member.id} selected={member.id === assignment.profile_id}>
											{member.full_name ?? '(no name yet)'}
											{unavailableIds.includes(member.id) ? ' (unavailable)' : ''}
										</option>
									{/each}
								</select>
							</form>
						{:else}
							<span class={assignment.person_label ? '' : 'muted'}>
								{assignment.person_label ?? 'Open'}
							</span>
						{/if}

						{#if assignment.profile_id}
							<span class={['badge', assignmentStatusClasses[assignment.status]]}>
								{assignmentStatusLabels[assignment.status]}
							</span>
						{/if}

						{#if team.canManage}
							<form
								method="POST"
								action="?/deleteAssignment"
								use:enhance
								onsubmit={(event) => {
									if (!confirm(`Remove the position "${assignment.role_name}"?`))
										event.preventDefault();
								}}
								class="ml-auto"
							>
								<input type="hidden" name="assignment_id" value={assignment.id} />
								<button
									class="btn-icon text-red-700"
									aria-label="Remove the position {assignment.role_name}"
								>
									<Icon name="x" />
								</button>
							</form>
						{/if}
					</li>
				{:else}
					<li class="muted py-2">No positions yet.</li>
				{/each}
			</ul>

			{#if team.canManage}
				<form
					method="POST"
					action="?/addAssignment"
					use:enhance
					class="panel mt-3 flex flex-wrap gap-2"
				>
					<input type="hidden" name="team_id" value={team.id} />
					<input
						type="text"
						name="role_name"
						aria-label="New position"
						placeholder="Position, e.g. Keys"
						class="min-w-36 flex-1"
						required
					/>
					<select name="profile_id" aria-label="Member">
						<option value="">— open —</option>
						{#each team.members as member (member.id)}
							<option value={member.id}>
								{member.full_name ?? '(no name yet)'}
								{unavailableIds.includes(member.id) ? ' (unavailable)' : ''}
							</option>
						{/each}
					</select>
					<button>Add position</button>
				</form>
			{/if}
		</section>
	{/each}
</div>
