<script>
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import ProgramMailDialog from '$lib/components/ProgramMailDialog.svelte';
	import ProgramItemRow from '$lib/components/ProgramItemRow.svelte';
	import TeamAssignments from '$lib/components/TeamAssignments.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { formatDate, formatLongDate } from '$lib/dates';
	import {
		assignmentStatusLabels,
		assignmentStatusClasses,
		noName,
		roleLabel,
		serviceName,
		serviceStatusLabels,
		serviceStatusClasses
	} from '$lib/labels';
	import { enhance } from '$app/forms';
	import {
		computeSchedule,
		toMinutes,
		formatMinutes,
		formatDuration,
		computeProgramEnd
	} from '$lib/program';
	import { page } from '$app/state';
	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
	let schedule = $derived(
		computeSchedule(data.service.program_starts_at, data.service.service_sections)
	);
	let programStart = $derived(toMinutes(data.service.program_starts_at));
	let programEnd = $derived(computeProgramEnd(programStart, schedule));
	let copying = $state(false);

	let isPastor = $derived(data.profile?.role === 'pastor');
	let isLeader = $derived(data.ledTeamIds.length > 0);
	let isDraft = $derived(data.service.status === 'draft');
	// Leaders work on the program only while it's a draft (the database enforces the same rule)
	let canEditItems = $derived(isPastor || (isLeader && isDraft));

	// Header people have no team; team positions are shown per team further down
	let keyPeople = $derived(data.service.service_assignments.filter((a) => !a.team_id));
	let editingDetails = $state(false);
	// The section whose title is being changed
	/** @type {string | null} */
	let editingSection = $state(null);

	// ── Emailing the approved program ──
	// The departments this user may email: a pastor all of them and the key
	// people ('key'), a leader their own. (The server checks it again.)
	let mailGroups = $derived(
		[{ id: 'key', name: 'Hendenan klave' }, ...data.teams]
			.filter((group) => isPastor || data.ledTeamIds.includes(group.id))
			.map((group) => ({
				...group,
				// How many different people of this department are on the program
				people: new Set(
					data.service.service_assignments
						.filter((a) => (a.team_id ?? 'key') === group.id && a.profile_id)
						.map((a) => a.profile_id)
				).size
			}))
	);

	let toast = $state('');
</script>

<svelte:head><title>{serviceName(data.service)} · ARISE</title></svelte:head>

<!--
	The page from top to bottom:
	  1. back link, messages
	  2. title + date, with Print and Copy on the right
	  3. status (draft → submitted → approved) and its buttons
	  4. key people (or the form to edit them)
	  5. departments
	  6. the program: one table per section
	  7. pastor only: add a section, save as template, delete
-->

<a href={data.service.is_template ? '/services/templates' : '/services'} class="back-link">
	<Icon name="chevron-left" />
	{data.service.is_template ? 'Modelonan' : 'Programanan'}
</a>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<!-- Set by every action that sends email: who was told -->
{#if form?.notice}
	<p class="notice notice-ok" role="status"><Icon name="mail" /> {form.notice}</p>
{/if}

{#if page.url.searchParams.has('copied')}
	<p class="notice notice-ok">
		<Icon name="check" /> E programa ta kopiá. Awor bo ta editá e kopia pa
		{formatDate(data.service.service_date)}.
	</p>
{/if}

{#if page.url.searchParams.has('template')}
	<p class="notice notice-ok">
		<Icon name="check" /> E modelo ta wardá. Awor bo ta editá e modelo.
	</p>
{/if}

<Toast message={toast} />

<header class="page-header">
	<div>
		<p class="eyebrow">
			{data.service.is_template ? 'Modelo' : formatLongDate(data.service.service_date)}
		</p>
		<h1>{serviceName(data.service)}</h1>
		<p class="lead mt-3">
			<span class="tabular-nums">
				{formatMinutes(programStart)} – {formatMinutes(programEnd)}
			</span>
			({formatDuration(programEnd - programStart)})
		</p>
	</div>

	<div class="flex flex-wrap items-end gap-2.5">
		{#if isPastor}
			<form
				method="POST"
				action="?/copy"
				class="flex flex-wrap items-end gap-2.5"
				use:enhance={() => {
					copying = true;
					return async ({ update }) => {
						await update();
						copying = false;
					};
				}}
			>
				<input type="date" name="new_date" class="w-44" aria-label="Fecha pa e kopia" required />
				<!-- For a template this is THE action (orange); for a normal service it's a side action -->
				<button disabled={copying} class={data.service.is_template ? 'btn' : 'btn-secondary'}>
					{copying ? 'Ta kopia…' : data.service.is_template ? 'Usa pa e fecha' : 'Kopia pa e fecha'}
				</button>
			</form>
		{/if}
		<a href="/services/{data.service.id}/print" class="btn-secondary">
			<Icon name="printer" /> Imprimí
		</a>
	</div>
</header>

{#if !data.service.is_template}
	<!-- The state machine: draft → submitted → approved (and back to draft) -->
	<div class="flex flex-wrap items-center gap-2.5">
		<span class={['pill', serviceStatusClasses[data.service.status]]}>
			{serviceStatusLabels[data.service.status]}
		</span>

		{#if isDraft && (isPastor || isLeader)}
			<form method="POST" action="?/submit" use:enhance>
				<!-- A pastor can approve directly, so for them "Aprobá" is the main button -->
				<button class={isPastor ? 'btn-secondary' : 'btn'}>Manda pa aprobashon</button>
			</form>
		{/if}
		{#if isPastor && data.service.status !== 'approved'}
			<!-- Approving asks at once which departments get the program by email -->
			<ProgramMailDialog
				approving
				groups={mailGroups}
				ondone={(notice) => (toast = notice ? '' : 'Aprobá.')}
			/>
		{/if}
		{#if data.service.status === 'approved' && mailGroups.length > 0}
			<ProgramMailDialog approving={false} groups={mailGroups} />
		{/if}
		{#if isPastor && !isDraft}
			<form method="POST" action="?/unapprove" use:enhance>
				<button class="btn-secondary">Bèk na konsepto</button>
			</form>
		{/if}
	</div>
{/if}

{#if editingDetails && isPastor}
	<form
		method="POST"
		action="?/updateDetails"
		class="card form-grid mt-7"
		use:enhance={() => {
			return async ({ result, update }) => {
				await update();
				if (result.type === 'success') editingDetails = false;
			};
		}}
	>
		<h2>Editá detayenan</h2>

		<label>
			Título
			<input type="text" name="title" value={data.service.title} required />
		</label>

		<label>
			Tema
			<input type="text" name="theme" value={data.service.theme ?? ''} />
		</label>

		{#if !data.service.is_template}
			<label>
				Fecha
				<input type="date" name="service_date" value={data.service.service_date} required />
			</label>
		{/if}

		<label>
			E programa ta kuminsá
			<input
				type="time"
				name="program_starts_at"
				value={data.service.program_starts_at.slice(0, 5)}
				required
			/>
		</label>

		<div class="mt-2">
			<h3>Hendenan klave</h3>
			<p class="muted mt-1">Skohe un miembro, òf laga "Bishita" para i skirbi un nòmber.</p>
		</div>
		{#each keyPeople as person}
			<input type="hidden" name="assignment_id" value={person.id} />
			<label>
				{roleLabel(person.role_name)}
				<select name="profile_id">
					<option value="">— Bishita (skirbi un nòmber) —</option>
					{#each data.members as member}
						<option value={member.id} selected={member.id === person.profile_id}>
							{member.full_name ?? noName}
							{data.unavailableIds.includes(member.id) ? ' (no por e dia aki)' : ''}
						</option>
					{/each}
				</select>
				<input
					type="text"
					name="person_label"
					aria-label="Nòmber pa {roleLabel(person.role_name)}"
					placeholder="Nòmber"
					value={person.person_label ?? ''}
				/>
			</label>
		{/each}

		<div class="mt-1 flex gap-3">
			<button>Warda</button>
			<button type="button" onclick={() => (editingDetails = false)}>Kanselá</button>
		</div>
	</form>
{:else}
	<section class="card mt-7">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2>Hendenan klave</h2>
			{#if isPastor}
				<button type="button" class="btn-secondary btn-sm" onclick={() => (editingDetails = true)}>
					Editá detayenan
				</button>
			{/if}
		</div>

		<!-- dl = a list of "name: value" pairs -->
		<!-- 1 column on a phone, 2 on a tablet, 4 on a wide screen -->
		<dl class="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
			{#each keyPeople as person}
				<div class="border-t border-line pt-3">
					<dt class="text-[0.82rem] font-bold text-muted">{roleLabel(person.role_name)}</dt>
					<dd class="mt-1.5 flex flex-wrap items-center gap-2.5 font-semibold">
						{#if person.person_label}
							<Avatar name={person.person_label} />
							{person.person_label}
						{:else}
							<span class="font-normal text-muted">Ainda no tin hende</span>
						{/if}
						{#if person.profile_id && (isPastor || isLeader)}
							<span class={['pill', assignmentStatusClasses[person.status]]}>
								{assignmentStatusLabels[person.status]}
							</span>
						{/if}
					</dd>
				</div>
			{:else}
				<div class="muted">E programa aki no tin hende klave.</div>
			{/each}
		</dl>
	</section>
{/if}

{#if !data.service.is_template || isPastor}
	<TeamAssignments
		assignments={data.service.service_assignments}
		teams={data.teams}
		members={data.members}
		teamMembers={data.teamMembers}
		unavailableIds={data.unavailableIds}
		canManageAll={isPastor}
		manageableTeamIds={isDraft ? data.ledTeamIds : []}
	/>
{/if}

<section class="mt-14 lg:mt-20">
	<p class="eyebrow">Di kuminsamentu te na final</p>
	<h2>Programa</h2>

	{#each data.service.service_sections as section, index (section.id)}
		<section class="mt-7">
			{#if editingSection === section.id}
				<form
					method="POST"
					action="?/updateSection"
					class="panel mb-3 flex flex-wrap items-end gap-3"
					use:enhance={() => {
						return async ({ result, update }) => {
							await update({ reset: false });
							if (result.type === 'success') editingSection = null;
						};
					}}
				>
					<input type="hidden" name="section_id" value={section.id} />
					<label class="min-w-36 flex-1">
						Título
						<input type="text" name="title" value={section.title} required />
					</label>
					<label class="min-w-36 flex-1">
						Lider (opshonal)
						<input type="text" name="leader_label" value={section.leader_label ?? ''} />
					</label>
					<button>Warda</button>
					<button type="button" onclick={() => (editingSection = null)}>Kanselá</button>
				</form>
			{:else}
				<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
					<h3>
						{section.title}
						{#if section.leader_label}
							<span class="text-muted"> · {section.leader_label}</span>
						{/if}
					</h3>
					{#if isPastor}
						<div class="flex flex-wrap gap-1.5">
							<form method="POST" action="?/moveSection" use:enhance class="flex gap-1.5">
								<input type="hidden" name="section_id" value={section.id} />
								<!-- The first one can't go up, the last one can't go down -->
								<button
									class="btn-icon"
									name="direction"
									value="up"
									disabled={index === 0}
									aria-label="Move {section.title} ariba"
								>
									<Icon name="arrow-up" />
								</button>
								<button
									class="btn-icon"
									name="direction"
									value="down"
									disabled={index === data.service.service_sections.length - 1}
									aria-label="Move {section.title} abou"
								>
									<Icon name="arrow-down" />
								</button>
							</form>
							<button
								type="button"
								class="btn-icon"
								aria-label="Editá {section.title}"
								onclick={() => (editingSection = section.id)}
							>
								Editá
							</button>
							<form
								method="POST"
								action="?/deleteSection"
								use:enhance
								onsubmit={(event) => {
									if (!confirm('Kita e parti aki ku tur su puntonan?')) event.preventDefault();
								}}
							>
								<input type="hidden" name="section_id" value={section.id} />
								<button class="btn-icon text-danger" aria-label="Kita {section.title}">
									<Icon name="x" />
								</button>
							</form>
						</div>
					{/if}
				</div>
			{/if}

			<div class="table-wrap">
				<table class="table-stack">
					<thead>
						<tr>
							<th>Ora</th>
							<th>Akshon</th>
							<th>Ken</th>
							<th>Sonido</th>
							<th>Pantaya</th>
							<th>Minüt</th>
							{#if canEditItems}
								<!-- A header cell needs text, even if only screen readers get it -->
								<th><span class="sr-only">Kambia</span></th>
							{/if}
						</tr>
					</thead>
					<tbody>
						{#each section.service_items as item}
							<ProgramItemRow {item} time={schedule[item.id]} canEdit={canEditItems} />
						{:else}
							<tr><td colspan="7" class="muted">E parti aki no tin punto ainda.</td></tr>
						{/each}
					</tbody>
				</table>
			</div>

			{#if canEditItems}
				<form
					method="POST"
					action="?/addItem"
					use:enhance
					class="panel mt-3 flex flex-wrap items-start gap-2.5"
				>
					<input type="hidden" name="section_id" value={section.id} />
					<input type="time" name="fixed_start" aria-label="Ora fiho (opshonal)" />
					<textarea
						name="action"
						aria-label="Akshon / kantika"
						placeholder="Akshon / kantika"
						rows="2"
						class="min-w-56 flex-1"
						required></textarea>
					<input type="text" name="who" aria-label="Ken" placeholder="Ken" />
					<input type="text" name="sound" aria-label="Sonido" placeholder="Sonido" />
					<input type="text" name="screen" aria-label="Pantaya" placeholder="Pantaya" />
					<input
						type="number"
						name="duration_min"
						aria-label="Minüt"
						placeholder="Minüt"
						min="0"
						class="w-28"
					/>
					<button class="btn-secondary"><Icon name="plus" /> Agregá punto</button>
				</form>
			{/if}
		</section>
	{:else}
		<p class="muted mt-4">E programa aki no tin parti ainda.</p>
	{/each}
</section>

{#if isPastor}
	<!-- Everything only the pastor does with the service as a whole, together at the bottom -->
	<section class="card mt-14 grid grid-cols-1 gap-6 lg:mt-20 lg:grid-cols-2">
		<h2 class="lg:col-span-2">Manehá</h2>

		<form method="POST" action="?/addSection" use:enhance class="flex flex-wrap items-end gap-3">
			<label class="min-w-36 flex-1">
				Parti nobo
				<input type="text" name="title" placeholder="Título, p.e. Adorashon" required />
			</label>
			<label class="min-w-36 flex-1">
				Lider (opshonal)
				<input type="text" name="leader_label" placeholder="Nòmber" />
			</label>
			<button class="btn-secondary">Agregá parti</button>
		</form>

		{#if !data.service.is_template}
			<form
				method="POST"
				action="?/saveTemplate"
				use:enhance
				class="flex flex-wrap items-end gap-3"
			>
				<label class="min-w-48 flex-1">
					Warda e programa aki komo modelo
					<input type="text" name="title" placeholder="P.e. Djadumingu normal" required />
				</label>
				<button class="btn-secondary">Warda komo modelo</button>
			</form>
		{/if}

		<!-- Deleting sits apart, under a line: it must not be hit by accident -->
		<form
			method="POST"
			action="?/deleteService"
			use:enhance
			onsubmit={(event) => {
				if (
					!confirm(
						'Kita henter e programa, ku tur su partinan i puntonan? Bo no por trese esaki bèk.'
					)
				)
					event.preventDefault();
			}}
			class="border-t border-line pt-5 lg:col-span-2"
		>
			<button class="btn-danger">Kita programa</button>
		</form>
	</section>
{/if}
