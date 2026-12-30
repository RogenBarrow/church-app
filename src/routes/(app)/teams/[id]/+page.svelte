<script>
	import { enhance } from '$app/forms';
	import AddTeamMembers from '$lib/components/AddTeamMembers.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { formatDate } from '$lib/dates';
	import { departmentOf, depStyle } from '$lib/departments';
	import { noName } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let leaders = $derived(data.members.filter((m) => m.is_leader));
	let department = $derived(departmentOf(data.team.name));
	// Arise Kids gets a playful header: rounded letters on the kids' gradient
	let isKids = $derived(department.key === 'kids');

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

	let toast = $state('');
	// Changing the roles: the labels turn into fields
	let editingRoles = $state(false);

	// ── The pop-up "Editá departamento": name and description ──
	/** @type {HTMLDialogElement | undefined} */
	let editDialog = $state();
	let editError = $state('');
	let editName = $state('');
	let editDescription = $state('');

	function openEdit() {
		// Start from what is saved, also after an earlier edit that was cancelled
		editError = '';
		toast = '';
		editName = data.team.name;
		editDescription = data.team.description ?? '';
		editDialog?.showModal();
	}
</script>

<svelte:head><title>{data.team.name} · ARISE</title></svelte:head>

<!--
	The page from top to bottom:
	  1. back link, messages
	  2. the department: name, description, who leads it; the buttons on the right
	  3. wide screen: members + availability on the left (2/3), blockout dates
	     on the right (1/3). Phone: one column, in that order.
	  4. pastor only: delete the department
	  5. the pop-up to edit it (invisible until opened)
-->

<a href="/teams" class="back-link"><Icon name="chevron-left" /> Departamentonan</a>

<Toast message={toast} />

<!-- form = what the last action sent back. The pop-ups show their own errors;
     this one is for the buttons in the table (make leader, remove). -->
{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<header
	class={[
		'page-header',
		isKids &&
			'rounded-2xl bg-linear-to-r from-[#e55a00] via-[#ff6f0d] to-[#0f92dc] p-6 text-white sm:p-9'
	]}
	style={depStyle(data.team.name)}
>
	<div class="flex items-start gap-4">
		<span class={['dep-icon mt-1 max-sm:hidden', isKids && 'bg-white/20! text-yellow!']}>
			<Icon name={department.icon} />
		</span>
		<div>
			<p class={['eyebrow', isKids && 'text-white! before:bg-white!']}>Departamento</p>
			<h1 class={isKids ? 'font-kids text-white!' : ''}>{data.team.name}</h1>
			{#if data.team.description}
				<p class={['lead mt-3', isKids && 'text-white!']}>{data.team.description}</p>
			{/if}
			<p class={['mt-2', isKids ? 'font-semibold' : 'muted']}>
				{data.members.length}
				{data.members.length === 1 ? 'miembro' : 'miembronan'} ·
				{#if leaders.length > 0}
					Lider: {leaders.map((m) => m.full_name ?? noName).join(', ')}
				{:else}
					ainda no tin lider
				{/if}
			</p>
		</div>
	</div>

	{#if isPastor}
		<!-- One orange button: adding members is what you come here for most -->
		<div class="flex flex-wrap items-center gap-2.5">
			<button
				type="button"
				class={['btn-secondary', isKids && 'border-white/60! text-white!']}
				onclick={openEdit}
			>
				Editá
			</button>
			<AddTeamMembers
				teams={[{ ...data.team, memberIds: data.members.map((m) => m.id) }]}
				people={data.candidates}
				ondone={(count) => (toast = `${count} ${count === 1 ? 'miembro' : 'miembronan'} agregá.`)}
			/>
		</div>
	{/if}
</header>

<!-- grid-cols-1: on a phone ONE column that is exactly as wide as the screen.
     Without it, a wide table inside would stretch the column (and the page). -->
<div class="mt-10 grid grid-cols-1 items-start gap-x-6 gap-y-14 xl:grid-cols-3">
	<div class="flex min-w-0 flex-col gap-14 xl:col-span-2">
		<section>
			<h2 class="mb-5">Miembronan</h2>

			<div class="table-wrap">
				<table class="table-stack">
					<thead>
						<tr>
							<th>Nòmber</th>
							<th>Telefòn</th>
							<th>Ròl</th>
							{#if isPastor}
								<th><span class="sr-only">Kambia</span></th>
							{/if}
						</tr>
					</thead>
					<tbody>
						{#each data.members as member (member.id)}
							<tr>
								<td data-label="Nòmber" class="align-middle">
									<span class="flex items-center gap-2.5">
										<Avatar name={member.full_name} />
										<a href="/members/{member.id}">{member.full_name ?? noName}</a>
									</span>
								</td>
								<td data-label="Telefòn" class="align-middle whitespace-nowrap">{member.phone}</td>
								<td data-label="Ròl" class="align-middle">
									{#if member.is_leader}
										<span class="pill pill-ok"><Icon name="star" /> Lider</span>
									{:else}
										Miembro
									{/if}
								</td>
								{#if isPastor}
									<td>
										<div class="flex flex-wrap gap-2 md:justify-end">
											<form method="POST" action="?/toggleLeader" use:enhance>
												<input type="hidden" name="profile_id" value={member.id} />
												<!-- The value is what it should BECOME -->
												<input
													type="hidden"
													name="is_leader"
													value={member.is_leader ? 'false' : 'true'}
												/>
												<button class="btn-secondary btn-sm">
													{member.is_leader ? 'Kita komo lider' : 'Hasi lider'}
												</button>
											</form>
											<form
												method="POST"
												action="?/removeMember"
												use:enhance
												onsubmit={(event) => {
													if (!confirm('Kita e persona aki for di e departamento?'))
														event.preventDefault();
												}}
											>
												<input type="hidden" name="profile_id" value={member.id} />
												<button class="btn-danger btn-sm">Kita</button>
											</form>
										</div>
									</td>
								{/if}
							</tr>
						{:else}
							<tr>
								<td colspan={isPastor ? 4 : 3} class="muted">
									Ainda no tin miembro.
									{#if isPastor}Primi "Agregá miembro" pa pone hende den e departamento aki.{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section>
			<h2 class="mb-5">Disponibilidat</h2>

			{#if data.services.length === 0}
				<p class="muted">No tin sirbishi plania.</p>
			{:else if data.members.length === 0}
				<p class="muted">
					Ora e departamento tin miembro, bo ta mira aki ken no por ki djadumingu.
				</p>
			{:else}
				<!-- A grid of people × dates stays a table on a phone too; it scrolls sideways -->
				<div class="table-wrap">
					<table>
						<thead>
							<tr>
								<th>Nòmber</th>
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
									<td class="font-bold whitespace-nowrap">{member.full_name ?? noName}</td>
									{#each data.services as service (service.id)}
										{@const block = blockOn(member.id, service.service_date)}
										<!-- A colour PLUS a word or an icon: colour alone is not enough -->
										<td class={block ? 'font-semibold text-danger' : 'text-ok'}>
											{#if block}
												<Icon name="x" /> No por{block.note ? ` · ${block.note}` : ''}
											{:else}
												<Icon name="check" /><span class="sr-only">Disponibel</span>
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

	<div class="flex flex-col gap-6">
		<section class="card" style={depStyle(data.team.name)}>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<h2>Puestonan</h2>
				<!-- Everyone who can open this page is a pastor or a leader of this department -->
				<button
					type="button"
					class="btn-secondary btn-sm"
					aria-expanded={editingRoles}
					onclick={() => (editingRoles = !editingRoles)}
				>
					{editingRoles ? 'Kla' : 'Editá'}
				</button>
			</div>

			{#if !editingRoles}
				<ul class="mt-4 flex flex-wrap gap-1.5">
					{#each data.roles as role (role.id)}
						<li class="dep-tag">{role.name}</li>
					{:else}
						<li class="muted">Ainda no tin puesto.</li>
					{/each}
				</ul>
			{:else}
				<p class="muted mt-2">
					Esakinan ta sugerensia ora bo ta agregá un puesto na un programa. Programanan ku ta
					eksistí kaba no ta kambia.
				</p>
				<ul class="mt-4 flex flex-col gap-2">
					{#each data.roles as role (role.id)}
						<li class="flex items-center gap-2">
							<!-- reset: false → the field keeps the new name after saving -->
							<form
								method="POST"
								action="?/renameRole"
								class="flex min-w-0 flex-1 gap-2"
								use:enhance={() =>
									async ({ result, update }) => {
										await update({ reset: false });
										if (result.type === 'success') toast = 'Wardá.';
									}}
							>
								<input type="hidden" name="role_id" value={role.id} />
								<input
									type="text"
									name="name"
									value={role.name}
									class="min-w-0 flex-1"
									aria-label="Nòmber di e puesto {role.name}"
									required
								/>
								<button class="btn-secondary px-3!" aria-label="Warda {role.name}">
									<Icon name="check" />
								</button>
							</form>
							<form method="POST" action="?/deleteRole" use:enhance>
								<input type="hidden" name="role_id" value={role.id} />
								<button class="btn-danger px-3!" aria-label="Kita {role.name}"
									><Icon name="x" /></button
								>
							</form>
						</li>
					{/each}
				</ul>
				<form method="POST" action="?/addRole" use:enhance class="panel mt-4 flex gap-2">
					<input
						type="text"
						name="name"
						class="min-w-0 flex-1"
						aria-label="Puesto nobo"
						placeholder="Puesto nobo"
						required
					/>
					<button class="btn-secondary"><Icon name="plus" /> Agregá</button>
				</form>
			{/if}
		</section>

		<section class="card">
			<h2>Fecha ku no por</h2>
			<ul class="mt-2 divide-y divide-line">
				{#each data.blocks as block (block.id)}
					<li class="py-3">
						<p class="font-bold">
							{data.members.find((m) => m.id === block.profile_id)?.full_name ?? noName}
						</p>
						<p class="muted">
							{formatDate(block.starts_on)} – {formatDate(block.ends_on)}
							{#if block.note}· {block.note}{/if}
						</p>
					</li>
				{:else}
					<li class="muted py-3">Niun hende den e departamento aki no a bloke un fecha.</li>
				{/each}
			</ul>
		</section>
	</div>
</div>

{#if isPastor}
	<form
		method="POST"
		action="?/deleteTeam"
		use:enhance
		onsubmit={(event) => {
			if (
				!confirm(
					'Kita e departamento aki? Su puestonan riba e programanan ta keda, pero sin departamento.'
				)
			)
				event.preventDefault();
		}}
		class="mt-16 border-t border-line pt-6"
	>
		<button class="btn-danger">Kita departamento</button>
	</form>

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
			class="flex flex-col gap-4 p-6"
			use:enhance={() => {
				editError = '';
				return async ({ result, update }) => {
					if (result.type === 'failure') {
						editError = String(result.data?.message ?? 'No por a warda e departamento.');
					} else {
						// reset: false → don't empty the fields (they are filled again on opening)
						await update({ reset: false });
						if (result.type === 'success') toast = 'Wardá.';
						editDialog?.close();
					}
				};
			}}
		>
			<h2 id="edit-team-title">Editá departamento</h2>

			{#if editError}
				<p class="notice notice-no my-0" role="alert">{editError}</p>
			{/if}

			<label>
				Nòmber
				<input type="text" name="name" bind:value={editName} required />
				<span class="muted font-normal">E nòmber ta disidí e koló i e ikono.</span>
			</label>
			<label>
				Deskripshon (opshonal)
				<input type="text" name="description" bind:value={editDescription} />
			</label>

			<div class="mt-1 flex justify-end gap-3">
				<button type="button" onclick={() => editDialog?.close()}>Kanselá</button>
				<button>Warda</button>
			</div>
		</form>
	</dialog>
{/if}
