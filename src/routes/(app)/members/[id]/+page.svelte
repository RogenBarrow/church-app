<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import MemberFieldInputs from '$lib/components/MemberFieldInputs.svelte';
	import { formatDate, formatDateTime, formatShortDate } from '$lib/dates';
	import {
		assignmentStatusLabels,
		assignmentStatusClasses,
		roleLabels,
		rsvpLabels,
		rsvpClasses
	} from '$lib/labels';
	import { memberFields } from '$lib/memberFields';
	import { canManageMembers } from '$lib/roles';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	// Pastors and administrators edit, invite and remove; only pastors change roles
	let canManage = $derived(canManageMembers(data.profile));
	// Blockout dates are for the people who schedule: pastors and team leaders
	let seesAvailability = $derived(isPastor || data.ledTeamIds.length > 0);
	let editing = $state(false);

	// ── Removing this member ──
	let isSelf = $derived(data.member.id === data.user?.id);
	// An administrator may not remove a pastor or another administrator
	let outranksMe = $derived(data.member.has_account && data.member.role !== 'member' && !isPastor);
	// Deleting a login account needs the secret key on the server (the same
	// one invitations need). A member without a login can always be removed.
	let needsSecretKey = $derived(data.member.has_account && !data.canInvite);
	let canRemove = $derived(canManage && !isSelf && !outranksMe && !needsSecretKey);

	let removeQuestion = $derived(
		data.member.has_account
			? `Remove ${data.member.full_name ?? 'this member'}?\n\nTheir login is deleted, so they can no longer log in. They are taken out of their teams, and their blockout dates and event answers are deleted. Their positions on services become open.\n\nThis cannot be undone.`
			: 'Remove this member from the list? This cannot be undone.'
	);
</script>

<a href="/members" class="back-link"><Icon name="chevron-left" /> Members</a>

<h1>{data.member.full_name ?? '(no name yet)'}</h1>

{#if page.url.searchParams.has('added')}
	<p class="notice bg-green-100 text-green-800"><Icon name="check" /> Member added.</p>
{/if}
{#if page.url.searchParams.has('invited')}
	<p class="notice bg-green-100 text-green-800">
		<Icon name="check" /> Invitation sent to {data.member.details.email}. They can log in once they
		have chosen a password.
	</p>
{/if}
{#if page.url.searchParams.has('invite_failed')}
	<p class="notice bg-accent-100 text-accent-800">
		The member was added, but the invitation could not be sent. You can try again below.
	</p>
{/if}

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}
{#if form?.success}
	<p class="notice bg-green-100 text-green-800" role="status">
		<Icon name="check" />
		{form.saved === 'role' ? 'Role saved.' : 'Details saved.'}
	</p>
{/if}

<!-- Wide screen: details on the left (2/3), everything about this member's
     activity on the right (1/3). Phone: one column. -->
<div class="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
	<div class="flex flex-col gap-4 lg:col-span-2">
		{#if editing}
			<form
				method="POST"
				action="?/updateDetails"
				class="card form-grid"
				use:enhance={() => {
					return async ({ result, update }) => {
						await update({ reset: false });
						if (result.type === 'success') editing = false;
					};
				}}
			>
				<h2>Edit details</h2>
				<MemberFieldInputs values={data.member.details} withEmail={!data.member.has_account} />
				<div class="mt-1 flex gap-2">
					<button>Save</button>
					<button type="button" onclick={() => (editing = false)}>Cancel</button>
				</div>
			</form>
		{:else}
			<section class="card">
				<div class="flex items-center justify-between gap-2">
					<h2>Details</h2>
					{#if canManage}
						<button type="button" onclick={() => (editing = true)}>Edit details</button>
					{/if}
				</div>

				<!-- Phone: label above value. From sm (640px): label left, value right. -->
				<dl class="mt-2 divide-y divide-slate-200 text-sm">
					{#each memberFields as field (field.name)}
						<div class="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-3">
							<dt class="font-medium text-slate-600">{field.label}</dt>
							<dd class="whitespace-pre-line">
								{(field.type === 'date'
									? formatShortDate(data.member.details[field.name])
									: data.member.details[field.name]) || '—'}
							</dd>
						</div>
					{/each}
					<div class="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-3">
						<dt class="font-medium text-slate-600">Login</dt>
						<dd>{data.member.has_account ? 'Has an account' : 'No account (record only)'}</dd>
					</div>
					<div class="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-3">
						<dt class="font-medium text-slate-600">App role</dt>
						<dd>{roleLabels[data.member.role]}</dd>
					</div>
					<div class="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-3">
						<dt class="font-medium text-slate-600">Joined</dt>
						<dd>{formatDateTime(data.member.created_at)}</dd>
					</div>
				</dl>
			</section>
		{/if}

		{#if canManage && !data.member.has_account}
			<section class="card">
				<h2>Login account</h2>
				<p class="muted mt-1 max-w-prose">
					This member can be put in teams and on service programs, but can't log in. An invitation
					email lets them choose a password; their details, teams and positions stay with them.
				</p>
				{#if !data.canInvite}
					<p class="mt-2 text-sm text-accent-800">
						Invitations are not set up on this server yet (SUPABASE_SECRET_KEY is missing in .env).
					</p>
				{:else if !data.member.details.email}
					<p class="mt-2 text-sm">Add an email address first (Edit details).</p>
				{:else}
					<form method="POST" action="?/invite" use:enhance class="mt-3">
						<button>Send invitation to {data.member.details.email}</button>
					</form>
				{/if}
			</section>
		{/if}

		{#if isPastor && data.member.has_account}
			<form
				method="POST"
				action="?/setRole"
				use:enhance
				class="card flex flex-wrap items-end gap-3"
			>
				<label>
					Change role
					<select name="role">
						{#each Object.entries(roleLabels) as [value, label] (value)}
							<option {value} selected={data.member.role === value}>{label}</option>
						{/each}
					</select>
				</label>
				<button class="btn-secondary">Save role</button>
			</form>
		{/if}
	</div>

	<div class="flex flex-col gap-4">
		<section class="card">
			<h2>Teams</h2>
			<ul class="mt-1 divide-y divide-slate-200 text-sm">
				{#each data.teams as team (team.id)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-2">
						<a href="/teams/{team.id}">{team.name}</a>
						{#if team.is_leader}
							<span class="badge bg-brand-100 text-brand-800"><Icon name="star" /> Leader</span>
						{/if}
					</li>
				{:else}
					<li class="muted py-2">Not in a team.</li>
				{/each}
			</ul>
		</section>

		<section class="card">
			<h2>Upcoming assignments</h2>
			<ul class="mt-1 divide-y divide-slate-200 text-sm">
				{#each data.assignments as assignment (assignment.id)}
					<li class="py-2">
						<a href="/services/{assignment.service.id}">
							{formatDate(assignment.service.service_date)} ·
							{assignment.service.theme ?? assignment.service.title}
						</a>
						<p class="mt-1 flex flex-wrap items-center gap-2">
							{assignment.role_name}
							<span class={['badge', assignmentStatusClasses[assignment.status]]}>
								{assignmentStatusLabels[assignment.status]}
							</span>
						</p>
					</li>
				{:else}
					<li class="muted py-2">No upcoming assignments.</li>
				{/each}
			</ul>
		</section>

		{#if seesAvailability}
			<section class="card">
				<h2>Blockout dates</h2>
				<ul class="mt-1 divide-y divide-slate-200 text-sm">
					{#each data.blocks as block (block.id)}
						<li class="py-2">
							{formatDate(block.starts_on)} – {formatDate(block.ends_on)}
							{#if block.note}<span class="muted"> · {block.note}</span>{/if}
						</li>
					{:else}
						<li class="muted py-2">No upcoming blockout dates.</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if isPastor}
			<section class="card">
				<h2>Event answers</h2>
				<ul class="mt-1 divide-y divide-slate-200 text-sm">
					{#each data.rsvps as rsvp (rsvp.event.id)}
						<li class="py-2">
							<a href="/events/{rsvp.event.id}">{rsvp.event.title}</a>
							<p class="mt-1 flex flex-wrap items-center gap-2">
								<span class="muted">{formatDateTime(rsvp.event.starts_at)}</span>
								<span class={['badge', rsvpClasses[rsvp.status]]}>
									{rsvpLabels[rsvp.status]}
									{#if rsvp.guests > 0}(+{rsvp.guests}){/if}
								</span>
							</p>
						</li>
					{:else}
						<li class="muted py-2">No answers for upcoming events.</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</div>

{#if canManage}
	<!-- Removing sits apart, at the very bottom: it must not be hit by accident.
	     When it isn't possible, say why instead of silently hiding the button. -->
	<section class="mt-10 border-t border-slate-200 pt-4">
		{#if canRemove}
			<form
				method="POST"
				action="?/remove"
				use:enhance
				onsubmit={(event) => {
					if (!confirm(removeQuestion)) event.preventDefault();
				}}
			>
				<button class="btn-danger">Remove member</button>
			</form>
			{#if data.member.has_account}
				<p class="muted mt-2 max-w-prose">
					This also deletes their login. To only take someone out of a team, use the team's page.
				</p>
			{/if}
		{:else if isSelf}
			<p class="muted">You can't remove yourself. Another pastor or administrator can.</p>
		{:else if outranksMe}
			<p class="muted">Only a pastor can remove a pastor or an administrator.</p>
		{:else}
			<p class="muted max-w-prose">
				This member has a login, and removing a login is not set up on this server yet
				(SUPABASE_SECRET_KEY is missing in .env).
			</p>
		{/if}
	</section>
{/if}
