<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import RotaCard from '$lib/components/RotaCard.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { addDays, formatDate, formatShortDate } from '$lib/dates';
	import { depStyle } from '$lib/departments';
	import { noName, openPosition, roleLabel, serviceName } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');

	// ── The filter chips: one department, or all of them (null) ──
	/** @type {string | null} */
	let onlyTeam = $state(null);
	// Only departments that are on the rota this week get a chip
	let teamsThisWeek = $derived(
		data.teams.filter((team) =>
			data.services.some((s) => s.service_assignments.some((a) => a.team_id === team.id))
		)
	);

	/** @typedef {(typeof data.services)[number]} Service */
	/** @typedef {Service['service_assignments'][number]} Position */

	/**
	 * Pastors fill every position; leaders those of their own team, while the
	 * program is a draft. (RLS enforces the same: this only hides buttons.)
	 * @param {{ status: string }} service
	 * @param {{ team_id: string | null }} position
	 */
	function canAssign(service, position) {
		return (
			isPastor ||
			(service.status === 'draft' &&
				position.team_id !== null &&
				data.ledTeamIds.includes(position.team_id))
		);
	}

	// ── The pop-up "Asigná un persona" ──
	// Every position I may fill, with its service; the open ones first
	let positions = $derived(
		data.services
			.flatMap((service) =>
				service.service_assignments
					.filter((position) => canAssign(service, position))
					.map((position) => ({ ...position, service }))
			)
			.sort((a, b) => Number(Boolean(a.person_label)) - Number(Boolean(b.person_label)))
	);

	/** @type {HTMLDialogElement | undefined} */
	let dialog = $state();
	let positionId = $state('');
	let profileId = $state('');
	let assignError = $state('');
	let saving = $state(false);
	let toast = $state('');

	let position = $derived(positions.find((p) => p.id === positionId));

	// Who can do it: the members of that department. Key people have no
	// department, so there it is everyone.
	let candidates = $derived(
		data.people.filter(
			(person) =>
				!position?.team_id ||
				data.teamMembers.some(
					(tm) => tm.team_id === position.team_id && tm.profile_id === person.id
				)
		)
	);

	/**
	 * Did this person block this date?
	 * @param {string | null} id
	 * @param {string | undefined} date
	 */
	function isAway(id, date) {
		return (
			date !== undefined &&
			data.blocks.some((b) => b.profile_id === id && b.starts_on <= date && b.ends_on >= date)
		);
	}

	/** @param {{ id: string, profile_id: string | null } | undefined} chosen */
	function openDialog(chosen) {
		assignError = '';
		toast = '';
		positionId = chosen?.id ?? '';
		profileId = chosen?.profile_id ?? '';
		dialog?.showModal();
	}
</script>

<svelte:head><title>Programa di sirbishi · ARISE</title></svelte:head>

<header class="page-header">
	<div>
		<p class="eyebrow">
			{data.monday === data.thisWeek
				? 'E siman aki'
				: data.monday === addDays(data.thisWeek, 7)
					? 'Siman ku ta bini'
					: 'Siman'}
		</p>
		<h1>Programa di sirbishi</h1>
		<p class="lead mt-3">{formatShortDate(data.monday)} – {formatShortDate(data.sunday)}</p>
	</div>
	{#if positions.length > 0}
		<button type="button" class="btn" onclick={() => openDialog(positions[0])}>
			<Icon name="plus" /> Asigná un persona
		</button>
	{/if}
</header>

<!-- One week back or forward: plain links, so the week is in the URL -->
<nav class="flex flex-wrap items-center gap-2" aria-label="Skohe siman">
	<a href="/rota?dia={addDays(data.monday, -7)}" class="btn-secondary">
		<Icon name="chevron-left" /> Siman anterior
	</a>
	{#if data.monday !== data.thisWeek}
		<a href="/rota" class="btn-secondary">E siman aki</a>
	{/if}
	<a href="/rota?dia={addDays(data.monday, 7)}" class="btn-secondary">
		Siguiente siman <Icon name="chevron-right" />
	</a>
	<a href="/services" class="ml-auto">Tur programa</a>
</nav>

{#if teamsThisWeek.length > 1}
	<div class="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter pa departamento">
		<button
			type="button"
			class="chip"
			aria-pressed={onlyTeam === null}
			onclick={() => (onlyTeam = null)}
		>
			Tur
		</button>
		{#each teamsThisWeek as team (team.id)}
			<button
				type="button"
				class="chip"
				style={depStyle(team.name)}
				aria-pressed={onlyTeam === team.id}
				onclick={() => (onlyTeam = team.id)}
			>
				<span class="dep-dot"></span>
				{team.name}
			</button>
		{/each}
	</div>
{/if}

<!-- Two services next to each other on a very wide screen; one uses the whole width -->
<div
	class={['mt-6 grid grid-cols-1 items-start gap-6', data.services.length > 1 && '2xl:grid-cols-2']}
>
	{#each data.services as service (service.id)}
		<RotaCard
			{service}
			teams={data.teams}
			{onlyTeam}
			isAway={(s, p) => isAway(p.profile_id, s.service_date)}
			{canAssign}
			onassign={openDialog}
		/>
	{:else}
		<div class="card relative isolate overflow-hidden py-14 text-center">
			<div class="contours" aria-hidden="true"></div>
			<h2>No tin sirbishi e siman aki</h2>
			<p class="muted mt-2">
				{isPastor ? 'Krea un programa pa kuminsá asigná hende.' : 'Mira un otro siman.'}
			</p>
			{#if isPastor}
				<a href="/services/new" class="btn-secondary mt-5">Programa nobo</a>
			{/if}
		</div>
	{/each}
</div>

<Toast message={toast} />

{#if positions.length > 0}
	<dialog
		bind:this={dialog}
		class="dialog"
		aria-labelledby="assign-title"
		onclick={(event) => {
			if (event.target === dialog) dialog?.close();
		}}
	>
		<!-- The form goes to the action that already exists on the service's own
		     page, so assigning someone (and emailing them) is written once. -->
		<form
			method="POST"
			action="/services/{position?.service.id}?/assignMember"
			class="flex flex-col gap-4 p-6"
			use:enhance={() => {
				assignError = '';
				saving = true;
				return async ({ result, update }) => {
					saving = false;
					if (result.type === 'failure') {
						assignError = String(result.data?.message ?? 'No por a warda esaki.');
					} else {
						// reset: false → the chosen values belong to this page, not to the form
						await update({ reset: false });
						if (result.type === 'success') toast = String(result.data?.notice || 'Wardá.');
						dialog?.close();
					}
				};
			}}
		>
			<h2 id="assign-title">Asigná un persona</h2>

			<label>
				Puesto
				<select
					name="assignment_id"
					bind:value={positionId}
					onchange={() => (profileId = position?.profile_id ?? '')}
					required
				>
					{#each positions as p (p.id)}
						<option value={p.id}>
							{formatDate(p.service.service_date)} · {data.teams.find((t) => t.id === p.team_id)
								?.name ?? serviceName(p.service)} · {roleLabel(p.role_name)}
							{p.person_label ? `(${p.person_label})` : ''}
						</option>
					{/each}
				</select>
			</label>
			<label>
				Persona
				<select name="profile_id" bind:value={profileId}>
					<option value="">— {openPosition} —</option>
					{#each candidates as person (person.id)}
						<option value={person.id}>
							{person.full_name ?? noName}{isAway(person.id, position?.service.service_date)
								? ' (no por e dia aki)'
								: ''}
						</option>
					{/each}
				</select>
			</label>
			{#if position?.service.status === 'approved'}
				<p class="muted">E programa aki ta aprobá. Un kambio ta pon’é bèk na konsepto.</p>
			{/if}

			{#if assignError}
				<p class="notice notice-no my-0" role="alert">{assignError}</p>
			{/if}

			<div class="mt-1 flex justify-end gap-3">
				<button type="button" onclick={() => dialog?.close()}>Kanselá</button>
				<button disabled={saving}>{saving ? 'Ta warda…' : 'Warda'}</button>
			</div>
		</form>
	</dialog>
{/if}
