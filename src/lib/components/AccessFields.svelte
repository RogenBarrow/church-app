<script>
	import { depStyle } from '$lib/departments';
	import { roleLabels } from '$lib/labels';

	// Which role someone has in the app, and per department whether they are a
	// member or the leader. Only the fields: the <form> belongs to the page.
	// Read by $lib/server/access.js. For pastors only.

	/**
	 * @type {{
	 *   teams: { id: string, name: string }[],
	 *   role?: string,
	 *   memberships?: { id: string, is_leader: boolean }[],
	 *   isSelf?: boolean
	 * }}
	 *
	 * isSelf: this is the pastor who is looking. Nobody changes their own role:
	 * the church could end up without a pastor. (The database refuses it too.)
	 */
	let { teams, role = 'member', memberships = [], isSelf = false } = $props();

	/** @type {Record<string, string>} */
	const explanations = {
		member: 'Ta mira e programanan aprobá, su propio orario i su disponibilidat.',
		administrator: 'Ta manehá e lista di hende: agregá, editá, invitá i aprobá.',
		pastor: 'Por hasi tur kos: programa, departamento, evento i ròl.'
	};

	// What is chosen now, to show the explanation that goes with it
	// svelte-ignore state_referenced_locally
	let chosen = $state(role);

	/** @param {string} teamId */
	function current(teamId) {
		const membership = memberships.find((m) => m.id === teamId);
		if (!membership) return 'none';
		return membership.is_leader ? 'leader' : 'member';
	}
</script>

<label>
	Ròl den e app
	<!-- A disabled field is not sent with the form, so the role stays as it is -->
	<select name="role" bind:value={chosen} disabled={isSelf}>
		{#each Object.entries(roleLabels) as [value, label] (value)}
			<option {value}>{label}</option>
		{/each}
	</select>
	<span class="muted font-normal">
		{isSelf ? 'Bo no por kambia bo propio ròl.' : explanations[chosen]}
	</span>
</label>

{#if teams.length > 0}
	<fieldset>
		<legend class="text-[0.82rem] font-bold">Departamento</legend>
		<ul class="mt-1.5 divide-y divide-line rounded-lg border-[1.5px] border-line">
			{#each teams as team (team.id)}
				<li
					class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5"
					style={depStyle(team.name)}
				>
					<span class="flex items-center gap-2.5 font-semibold">
						<span class="dep-dot"></span>
						{team.name}
					</span>
					<select name="team:{team.id}" class="w-44!" aria-label="Ròl den {team.name}">
						{#each [['none', 'No ta den dje'], ['member', 'Miembro'], ['leader', 'Lider']] as [value, label] (value)}
							<option {value} selected={current(team.id) === value}>{label}</option>
						{/each}
					</select>
				</li>
			{/each}
		</ul>
		<p class="muted mt-1.5">
			Un lider ta plania hende di su departamento i por manda e programa pa aprobashon.
		</p>
	</fieldset>
{/if}
