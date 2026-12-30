<script>
	import Icon from '$lib/components/Icon.svelte';
	import ProgramItemRow from '$lib/components/ProgramItemRow.svelte';
	import TeamAssignments from '$lib/components/TeamAssignments.svelte';
	import { formatDate } from '$lib/dates';
	import {
		assignmentStatusLabels,
		assignmentStatusClasses,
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
</script>

<!--
	The page from top to bottom:
	  1. back link, messages
	  2. title + date, with Print and Copy on the right
	  3. status (draft → submitted → approved) and its buttons
	  4. key people (or the form to edit them)
	  5. teams
	  6. the program: one table per section
	  7. pastor only: add a section, save as template, delete
-->

<a href={data.service.is_template ? '/services/templates' : '/services'} class="back-link">
	<Icon name="chevron-left" />
	{data.service.is_template ? 'Templates' : 'Services'}
</a>

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

<!-- Set by the actions that send email (approve, picking a member): who was told -->
{#if form?.notice}
	<p class="notice bg-green-100 text-green-800" role="status">
		<Icon name="check" />
		{form.notice}
	</p>
{/if}

{#if page.url.searchParams.has('copied')}
	<p class="notice bg-green-100 text-green-800">
		<Icon name="check" /> Program copied. You are now editing the copy for
		{formatDate(data.service.service_date)}.
	</p>
{/if}

{#if page.url.searchParams.has('template')}
	<p class="notice bg-green-100 text-green-800">
		<Icon name="check" /> Template saved. You are now editing the template.
	</p>
{/if}

<header class="page-header items-start">
	<div>
		{#if data.service.is_template}
			<h1>Template: {data.service.title}</h1>
		{:else}
			<h1>{data.service.theme ?? data.service.title}</h1>
		{/if}
		<p class="mt-1 text-slate-700">
			{#if !data.service.is_template}
				{formatDate(data.service.service_date)} ·
			{/if}
			<span class="tabular-nums">
				{formatMinutes(programStart)} – {formatMinutes(programEnd)}
			</span>
			({formatDuration(programEnd - programStart)})
		</p>
	</div>

	<div class="flex flex-wrap items-end gap-2">
		{#if data.profile?.role === 'pastor'}
			<form
				method="POST"
				action="?/copy"
				class="flex items-end gap-2"
				use:enhance={() => {
					copying = true;
					return async ({ update }) => {
						await update();
						copying = false;
					};
				}}
			>
				<input type="date" name="new_date" aria-label="Date for the copy" required />
				<!-- For a template this is THE action (filled); for a normal service it's a side action -->
				<button disabled={copying} class={data.service.is_template ? 'btn' : 'btn-secondary'}>
					{copying ? 'Copying…' : data.service.is_template ? 'Use for date' : 'Copy to date'}
				</button>
			</form>
		{/if}
		<a href="/services/{data.service.id}/print" class="btn-secondary">Print view</a>
	</div>
</header>

{#if !data.service.is_template}
	<!-- The state machine: draft → submitted → approved (and back to draft) -->
	<div class="my-4 flex flex-wrap items-center gap-2">
		<span class={['badge', serviceStatusClasses[data.service.status]]}>
			{serviceStatusLabels[data.service.status]}
		</span>

		{#if isDraft && (isPastor || isLeader)}
			<form method="POST" action="?/submit" use:enhance>
				<!-- A pastor can approve directly, so for them "Approve" is the main button -->
				<button class={isPastor ? 'btn-secondary' : 'btn'}>Submit for approval</button>
			</form>
		{/if}
		{#if isPastor}
			{#if data.service.status !== 'approved'}
				<form method="POST" action="?/approve" use:enhance>
					<button><Icon name="check" /> Approve</button>
				</form>
			{/if}
			{#if !isDraft}
				<form method="POST" action="?/unapprove" use:enhance>
					<button class="btn-secondary">Back to draft</button>
				</form>
			{/if}
		{/if}
	</div>
{/if}

{#if editingDetails && data.profile?.role === 'pastor'}
	<form
		method="POST"
		action="?/updateDetails"
		class="card form-grid my-4"
		use:enhance={() => {
			return async ({ result, update }) => {
				await update();
				if (result.type === 'success') editingDetails = false;
			};
		}}
	>
		<h2>Edit details</h2>

		<label>
			Title
			<input type="text" name="title" value={data.service.title} required />
		</label>

		<label>
			Theme
			<input type="text" name="theme" value={data.service.theme ?? ''} />
		</label>

		{#if !data.service.is_template}
			<label>
				Date
				<input type="date" name="service_date" value={data.service.service_date} required />
			</label>
		{/if}

		<label>
			Program starts at
			<input
				type="time"
				name="program_starts_at"
				value={data.service.program_starts_at.slice(0, 5)}
				required
			/>
		</label>

		<h3 class="mt-2">Key people</h3>
		<p class="muted -mt-2">Pick a member, or leave it on "Guest" and type a name.</p>
		{#each keyPeople as person}
			<input type="hidden" name="assignment_id" value={person.id} />
			<label>
				{person.role_name}
				<select name="profile_id">
					<option value="">— Guest (type a name) —</option>
					{#each data.members as member}
						<option value={member.id} selected={member.id === person.profile_id}>
							{member.full_name ?? '(no name yet)'}
							{data.unavailableIds.includes(member.id) ? ' (unavailable)' : ''}
						</option>
					{/each}
				</select>
				<input
					type="text"
					name="person_label"
					aria-label="Name for {person.role_name}"
					placeholder="Name"
					value={person.person_label ?? ''}
				/>
			</label>
		{/each}

		<div class="mt-1 flex gap-2">
			<button>Save</button>
			<button type="button" onclick={() => (editingDetails = false)}>Cancel</button>
		</div>
	</form>
{:else}
	<section class="card my-4">
		<div class="flex items-center justify-between gap-2">
			<h2>Key people</h2>
			{#if data.profile?.role === 'pastor'}
				<button type="button" onclick={() => (editingDetails = true)}>Edit details</button>
			{/if}
		</div>

		<!-- dl = a list of "name: value" pairs -->
		<!-- 1 column on a phone, 2 on a tablet, 4 on a wide screen -->
		<dl class="mt-2 grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2 xl:grid-cols-4">
			{#each keyPeople as person}
				<div class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 py-2">
					<dt class="w-32 font-medium text-slate-600">{person.role_name}</dt>
					<dd class="flex flex-wrap items-center gap-2">
						{person.person_label ?? '—'}
						{#if person.profile_id && (isPastor || isLeader)}
							<span class={['badge', assignmentStatusClasses[person.status]]}>
								{assignmentStatusLabels[person.status]}
							</span>
						{/if}
					</dd>
				</div>
			{:else}
				<div class="muted py-2">No key people on this service.</div>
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

<h2 class="mt-8">Program</h2>

{#each data.service.service_sections as section}
	<section class="mt-4">
		<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
			<h3 class="text-base">
				{section.title}
				{#if section.leader_label}
					<span class="font-normal text-slate-600"> · {section.leader_label}</span>
				{/if}
			</h3>
			{#if data.profile?.role === 'pastor'}
				<form
					method="POST"
					action="?/deleteSection"
					use:enhance
					onsubmit={(event) => {
						if (!confirm('Delete this section and all its items?')) event.preventDefault();
					}}
				>
					<input type="hidden" name="section_id" value={section.id} />
					<button class="btn-danger">Delete section</button>
				</form>
			{/if}
		</div>

		<div class="table-wrap">
			<table class="table-stack">
				<thead>
					<tr>
						<th>Time</th>
						<th>Action</th>
						<th>Who</th>
						<th>Sound</th>
						<th>Screen</th>
						<th>Minutes</th>
						{#if canEditItems}
							<!-- A header cell needs text, even if only screen readers get it -->
							<th><span class="sr-only">Change</span></th>
						{/if}
					</tr>
				</thead>
				<tbody>
					{#each section.service_items as item}
						<ProgramItemRow {item} time={schedule[item.id]} canEdit={canEditItems} />
					{:else}
						<tr><td colspan="7" class="muted">No items in this section.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>

		{#if canEditItems}
			<form
				method="POST"
				action="?/addItem"
				use:enhance
				class="panel mt-2 flex flex-wrap items-start gap-2"
			>
				<input type="hidden" name="section_id" value={section.id} />
				<input type="time" name="fixed_start" aria-label="Fixed start time (optional)" />
				<textarea
					name="action"
					aria-label="Action / song"
					placeholder="Action / song"
					rows="2"
					class="min-w-56 flex-1"></textarea>
				<input type="text" name="who" aria-label="Who" placeholder="Who" />
				<input type="text" name="sound" aria-label="Sound" placeholder="Sound" />
				<input type="text" name="screen" aria-label="Screen" placeholder="Screen" />
				<input
					type="number"
					name="duration_min"
					aria-label="Minutes"
					placeholder="Minutes"
					min="0"
					class="w-28"
				/>
				<button><Icon name="plus" /> Add item</button>
			</form>
		{/if}
	</section>
{:else}
	<p class="muted mt-2">This program has no sections yet.</p>
{/each}

{#if data.profile?.role === 'pastor'}
	<!-- Everything only the pastor does with the service as a whole, together at the bottom -->
	<section class="card mt-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
		<h2 class="lg:col-span-2">Manage</h2>

		<form method="POST" action="?/addSection" use:enhance class="flex flex-wrap items-end gap-2">
			<label class="min-w-36 flex-1">
				New section
				<input type="text" name="title" placeholder="Title, e.g. Worship" />
			</label>
			<label class="min-w-36 flex-1">
				Led by (optional)
				<input type="text" name="leader_label" placeholder="Name" />
			</label>
			<button class="btn-secondary">Add section</button>
		</form>

		{#if !data.service.is_template}
			<form
				method="POST"
				action="?/saveTemplate"
				use:enhance
				class="flex flex-wrap items-end gap-2"
			>
				<label class="min-w-48 flex-1">
					Save this program as a template
					<input
						type="text"
						name="title"
						placeholder="Template name, e.g. Regular Sunday"
						required
					/>
				</label>
				<button class="btn-secondary">Save as template</button>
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
						'Delete this whole service, with all its sections and items? This cannot be undone.'
					)
				)
					event.preventDefault();
			}}
			class="border-t border-slate-200 pt-4 lg:col-span-2"
		>
			<button class="btn-danger">Delete service</button>
		</form>
	</section>
{/if}
