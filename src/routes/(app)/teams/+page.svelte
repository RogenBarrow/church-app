<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import AddTeamMembers from '$lib/components/AddTeamMembers.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { departmentOf, depStyle } from '$lib/departments';
	import { noName } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');

	let added = $state('');
	let toast = $derived(
		added || (page.url.searchParams.has('deleted') ? 'E departamento ta kitá.' : '')
	);

	// ── The pop-up with the "new department" form (pastors only) ──
	// <dialog> is the browser's own pop-up element, and bind:this gives us the
	// element so we can call showModal() and close() on it.
	// $state, because the <dialog> sits inside an {#if}: it only exists (and
	// this variable only gets filled) when the user is a pastor.
	/** @type {HTMLDialogElement | undefined} */
	let dialog = $state();

	// The error of the form, shown INSIDE the pop-up (so the pop-up can stay open)
	let createError = $state('');
	// True between clicking the button and the answer of the server
	let creating = $state(false);

	function openDialog() {
		createError = '';
		dialog?.showModal();
	}
</script>

<svelte:head><title>Departamentonan · ARISE</title></svelte:head>

<Toast message={toast} />

<header class="page-header">
	<div>
		<p class="eyebrow">Ekiponan</p>
		<h1>Departamentonan</h1>
		{#if !isPastor}
			<p class="lead mt-3">E departamentonan ku bo ta lider di dje.</p>
		{/if}
	</div>
	{#if isPastor}
		<div class="flex flex-wrap items-center gap-2.5">
			<button type="button" onclick={openDialog}>Departamento nobo</button>
			{#if data.teams.length > 0}
				<AddTeamMembers
					teams={data.teams.map((team) => ({
						id: team.id,
						name: team.name,
						memberIds: team.members.map((m) => m.id)
					}))}
					people={data.people}
					ondone={(count) => (added = `${count} ${count === 1 ? 'miembro' : 'miembronan'} agregá.`)}
				/>
			{/if}
		</div>
	{/if}
</header>

<div class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
	{#each data.teams as team (team.id)}
		{@const leaders = team.members.filter((m) => m.is_leader)}
		<section class="card flex flex-col" data-dep style={depStyle(team.name)}>
			<div class="flex items-center gap-3">
				<span class="dep-icon"><Icon name={departmentOf(team.name).icon} /></span>
				<h2>{team.name}</h2>
			</div>
			{#if team.description}<p class="muted mt-3">{team.description}</p>{/if}

			<dl class="mt-4 flex flex-col gap-4">
				<div>
					<dt class="text-[0.82rem] font-bold text-muted">Lider</dt>
					<dd class="mt-1.5 flex flex-col gap-2">
						{#each leaders as leader (leader.id)}
							<span class="flex items-center gap-2.5 font-semibold">
								<Avatar name={leader.full_name} />
								{leader.full_name ?? noName}
							</span>
						{:else}
							<span class="text-muted">Ainda no tin lider</span>
						{/each}
					</dd>
				</div>
				<div>
					<dt class="text-[0.82rem] font-bold text-muted">Miembronan</dt>
					<dd class="mt-1.5 flex items-center">
						<!-- The first five faces overlap a little; then the total -->
						{#each team.members.slice(0, 5) as member (member.id)}
							<Avatar name={member.full_name} class="-mr-1 size-9 text-xs ring-2 ring-surface" />
						{/each}
						<span class={[team.members.length > 0 && 'ml-3', 'font-semibold']}>
							{team.members.length}
						</span>
					</dd>
				</div>
				{#if team.roles.length > 0}
					<div>
						<dt class="text-[0.82rem] font-bold text-muted">Puestonan</dt>
						<dd class="mt-1.5 flex flex-wrap gap-1.5">
							{#each team.roles as role (role)}<span class="dep-tag">{role}</span>{/each}
						</dd>
					</div>
				{/if}
			</dl>

			<!-- mt-auto: at the bottom of the card, so they line up in a row of cards -->
			<div class="mt-auto pt-5">
				<a href="/teams/{team.id}" class="btn-secondary btn-sm">
					Habri <span class="sr-only">{team.name}</span>
					<Icon name="chevron-right" />
				</a>
			</div>
		</section>
	{:else}
		<div class="card relative isolate col-span-full overflow-hidden py-14 text-center">
			<div class="contours" aria-hidden="true"></div>
			<h2>Ainda no tin departamento</h2>
			{#if isPastor}<p class="muted mt-2">Primi "Departamento nobo" pa krea e promé.</p>{/if}
		</div>
	{/each}
</div>

{#if isPastor}
	<!-- Ways out without saving: Kanselá, the Esc key, or a click on the dimmed
	     page behind the card (that click lands on the <dialog> element itself) -->
	<dialog
		bind:this={dialog}
		class="dialog"
		aria-labelledby="new-team-title"
		onclick={(event) => {
			if (event.target === dialog) dialog?.close();
		}}
	>
		<form
			method="POST"
			action="?/create"
			class="flex flex-col gap-4 p-6"
			use:enhance={() => {
				createError = '';
				creating = true;
				// This inner function runs when the server has answered
				return async ({ result, update }) => {
					creating = false;
					if (result.type === 'failure') {
						// Not saved (e.g. the name is taken): keep the pop-up open,
						// with what was typed, and say why
						createError = String(result.data?.message ?? 'No por a krea e departamento.');
					} else {
						// Saved: the action answers with a redirect to the new team's
						// page (where you add its members), and update() follows it
						await update();
					}
				};
			}}
		>
			<h2 id="new-team-title">Departamento nobo</h2>

			{#if createError}
				<p class="notice notice-no my-0" role="alert">{createError}</p>
			{/if}

			<label>
				Nòmber
				<!-- The name decides the colour and the icon (see $lib/departments.js) -->
				<input type="text" name="name" placeholder="Arise Worship" list="departments" required />
				<datalist id="departments">
					<option value="Arise Kids"></option>
					<option value="Arise Worship"></option>
					<option value="Ushers"></option>
					<option value="Media i Teknologia"></option>
					<option value="Hubentut"></option>
					<option value="Orashon i Intersesion"></option>
					<option value="Bon Biní"></option>
				</datalist>
			</label>
			<label>
				Deskripshon (opshonal)
				<input type="text" name="description" />
			</label>

			<div class="mt-1 flex justify-end gap-3">
				<button type="button" onclick={() => dialog?.close()}>Kanselá</button>
				<!-- Disabled while saving, so a double click can't create the team twice -->
				<button disabled={creating}>{creating ? 'Ta krea…' : 'Krea departamento'}</button>
			</div>
		</form>
	</dialog>
{/if}
