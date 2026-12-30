<script>
	import { enhance } from '$app/forms';
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { departmentOf, depStyle } from '$lib/departments';
	import {
		assignmentStatusLabels,
		assignmentStatusClasses,
		noName,
		openPosition
	} from '$lib/labels';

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
	 *   teams: { id: string, name: string, team_roles: { name: string }[] }[],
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
	<section class="mt-14 lg:mt-20">
		<p class="eyebrow">Ken ta sirbi</p>
		<h2>Departamentonan</h2>

		<!-- Two teams next to each other on a wide screen -->
		<div class="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-2 2xl:grid-cols-3">
			{#each groups as team (team.id)}
				<section class="card" data-dep style={depStyle(team.name)}>
					<h3 class="flex items-center gap-3">
						<span class="dep-icon"><Icon name={departmentOf(team.name).icon} /></span>
						{team.name}
					</h3>

					<ul class="mt-2 divide-y divide-line">
						{#each team.assignments as assignment (assignment.id)}
							<li class="flex flex-wrap items-center gap-2.5 py-3">
								<span class="w-full text-[0.9rem] font-bold sm:w-32">{assignment.role_name}</span>

								{#if team.canManage}
									<!-- Picking a name saves right away: the select submits its own form -->
									<form method="POST" action="?/assignMember" use:enhance class="min-w-44 flex-1">
										<input type="hidden" name="assignment_id" value={assignment.id} />
										<select
											name="profile_id"
											class="w-full"
											aria-label="Persona pa {assignment.role_name}"
											onchange={(event) => event.currentTarget.form?.requestSubmit()}
										>
											<option value="" selected={!assignment.profile_id}>— {openPosition} —</option>
											{#each team.members as member (member.id)}
												<!-- An <option> can only hold text, so "can't" is written out -->
												<option value={member.id} selected={member.id === assignment.profile_id}>
													{member.full_name ?? noName}
													{unavailableIds.includes(member.id) ? ' (no por e dia aki)' : ''}
												</option>
											{/each}
										</select>
									</form>
								{:else if assignment.person_label}
									<span class="flex items-center gap-2.5 font-semibold">
										<Avatar name={assignment.person_label} />
										{assignment.person_label}
									</span>
								{:else}
									<span
										class="rounded-md border-[1.5px] border-dashed border-line px-3 py-1.5 text-muted"
									>
										{openPosition}
									</span>
								{/if}

								{#if assignment.profile_id}
									<span class={['pill', assignmentStatusClasses[assignment.status]]}>
										{assignmentStatusLabels[assignment.status]}
									</span>
									{#if unavailableIds.includes(assignment.profile_id)}
										<span class="pill pill-wait">A bloke e fecha</span>
									{/if}
								{/if}

								{#if team.canManage}
									<form
										method="POST"
										action="?/deleteAssignment"
										use:enhance
										onsubmit={(event) => {
											if (!confirm(`Kita e puesto "${assignment.role_name}"?`))
												event.preventDefault();
										}}
										class="ml-auto"
									>
										<input type="hidden" name="assignment_id" value={assignment.id} />
										<button
											class="btn-icon text-danger"
											aria-label="Kita e puesto {assignment.role_name}"
										>
											<Icon name="x" />
										</button>
									</form>
								{/if}
							</li>
						{:else}
							<li class="muted py-3">Ainda no tin puesto.</li>
						{/each}
					</ul>

					{#if team.canManage}
						<form
							method="POST"
							action="?/addAssignment"
							use:enhance
							class="panel mt-3 flex flex-wrap gap-2.5"
						>
							<input type="hidden" name="team_id" value={team.id} />
							<!-- list → <datalist>: suggestions while you type; another name is fine too -->
							<input
								type="text"
								name="role_name"
								aria-label="Puesto nobo"
								placeholder="Puesto"
								list="roles-{team.id}"
								class="min-w-36 flex-1"
								required
							/>
							<datalist id="roles-{team.id}">
								{#each team.team_roles as role (role.name)}
									<option value={role.name}></option>
								{/each}
							</datalist>
							<select name="profile_id" aria-label="Persona" class="min-w-36 flex-1">
								<option value="">— {openPosition} —</option>
								{#each team.members as member (member.id)}
									<option value={member.id}>
										{member.full_name ?? noName}
										{unavailableIds.includes(member.id) ? ' (no por e dia aki)' : ''}
									</option>
								{/each}
							</select>
							<button class="btn-secondary"><Icon name="plus" /> Agregá puesto</button>
						</form>
					{/if}
				</section>
			{/each}
		</div>
	</section>
{/if}
