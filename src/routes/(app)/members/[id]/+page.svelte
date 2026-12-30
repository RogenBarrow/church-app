<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import AccessFields from '$lib/components/AccessFields.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import MemberFieldInputs from '$lib/components/MemberFieldInputs.svelte';
	import { formatDate, formatDateTime, formatDayOf, formatShortDate } from '$lib/dates';
	import { depStyle } from '$lib/departments';
	import {
		assignmentStatusLabels,
		assignmentStatusClasses,
		noName,
		roleLabel,
		roleLabels,
		rsvpLabels,
		rsvpClasses,
		serviceName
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
	let outranksMe = $derived(data.member.role !== 'member' && !isPastor);
	// Deleting a login account needs the secret key on the server (the same
	// one invitations need). A member without a login can always be removed.
	let needsSecretKey = $derived(data.member.has_account && !data.canInvite);
	let canRemove = $derived(canManage && !isSelf && !outranksMe && !needsSecretKey);

	let removeQuestion = $derived(
		data.member.has_account
			? `Kita ${data.member.full_name ?? 'e persona aki'}?\n\nSu login ta kitá i e no por drenta mas. E ta sali for di su departamentonan, i su fechanan i kontestanan ta kitá. Su puestonan riba programanan ku ta bini ta bira habrí.\n\nBo no por trese esaki bèk.`
			: 'Kita e persona aki for di e lista? Bo no por trese esaki bèk.'
	);
</script>

<a href="/members" class="back-link"><Icon name="chevron-left" /> Hendenan</a>

<svelte:head><title>{data.member.full_name ?? noName} · ARISE</title></svelte:head>

<header class="flex items-center gap-4">
	<Avatar name={data.member.full_name} class="size-16 text-xl" />
	<div>
		<p class="eyebrow mb-1.5!">{roleLabels[data.member.role]}</p>
		<h1>{data.member.full_name ?? noName}</h1>
	</div>
</header>

{#if page.url.searchParams.has('added')}
	<p class="notice notice-ok"><Icon name="check" /> E persona ta riba e lista.</p>
{/if}
{#if page.url.searchParams.has('invited')}
	<p class="notice notice-ok">
		<Icon name="check" /> E invitashon ta mandá na {data.member.details.email}. E persona por drenta
		ora e skohe un kontraseña.
	</p>
{/if}
{#if page.url.searchParams.has('access_failed')}
	<p class="notice notice-wait">
		E persona ta riba e lista, pero no por a warda e ròl òf e departamento. Purba di nobo aki bou.
	</p>
{/if}
{#if page.url.searchParams.has('invite_failed')}
	<p class="notice notice-wait">
		E persona ta riba e lista, pero no por a manda e invitashon. Purba di nobo aki bou.
	</p>
{/if}

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}
{#if form?.success}
	<p class="notice notice-ok" role="status">
		<Icon name="check" />
		{form.saved === 'access' ? 'E ròl i e departamentonan ta wardá.' : 'E datonan ta wardá.'}
	</p>
{/if}

<!-- Wide screen: details on the left (2/3), everything about this member's
     activity on the right (1/3). Phone: one column. -->
<div class="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
	<div class="flex flex-col gap-4 lg:col-span-2">
		{#if editing}
			<form
				method="POST"
				action="?/updateDetails"
				class="card grid grid-cols-1 gap-4 md:grid-cols-2"
				use:enhance={() => {
					return async ({ result, update }) => {
						await update({ reset: false });
						if (result.type === 'success') editing = false;
					};
				}}
			>
				<h2 class="md:col-span-2">Editá datonan</h2>
				<MemberFieldInputs values={data.member.details} withEmail={!data.member.has_account} />
				<div class="mt-1 flex gap-3 md:col-span-2">
					<button>Warda</button>
					<button type="button" onclick={() => (editing = false)}>Kanselá</button>
				</div>
			</form>
		{:else}
			<section class="card">
				<div class="flex items-center justify-between gap-2">
					<h2>Datonan</h2>
					{#if canManage}
						<button type="button" onclick={() => (editing = true)}>Editá</button>
					{/if}
				</div>

				<!-- Phone: label above value. From sm (640px): label left, value right. -->
				<dl class="mt-3 divide-y divide-line text-[0.95rem]">
					{#each memberFields as field (field.name)}
						<div class="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-3">
							<dt class="font-bold text-muted">{field.label}</dt>
							<dd class="whitespace-pre-line">
								{(field.type === 'date'
									? formatShortDate(data.member.details[field.name])
									: data.member.details[field.name]) || '—'}
							</dd>
						</div>
					{/each}
					<div class="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-3">
						<dt class="font-bold text-muted">Login</dt>
						<dd>{data.member.has_account ? 'Tin login' : 'Sin login'}</dd>
					</div>
					<div class="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-3">
						<dt class="font-bold text-muted">Ròl den app</dt>
						<dd>{roleLabels[data.member.role]}</dd>
					</div>
					<div class="py-2 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-3">
						<dt class="font-bold text-muted">Riba e lista for di</dt>
						<dd>{formatDayOf(data.member.created_at)}</dd>
					</div>
				</dl>
			</section>
		{/if}

		{#if canManage && !data.member.has_account}
			<section class="card">
				<h2>Login</h2>
				<p class="muted mt-1 max-w-prose">
					E persona aki por ta den departamento i riba programa, pero no por drenta den e app. Ku un
					invitashon pa email e por skohe un kontraseña; su datonan i puestonan ta keda.
				</p>
				{#if !data.canInvite}
					<p class="mt-2 text-sm text-warn">
						Invitashon no ta konfigurá riba e server aki ainda (SUPABASE_SECRET_KEY ta falta den
						.env).
					</p>
				{:else if !data.member.details.email}
					<p class="mt-2 text-sm">Promé agregá un adrès di email (Editá).</p>
				{:else}
					<form method="POST" action="?/invite" use:enhance class="mt-3">
						<button>Manda invitashon na {data.member.details.email}</button>
					</form>
				{/if}
			</section>
		{/if}

		{#if isPastor}
			<!-- {#key}: after saving, a fresh form with what is in the database now -->
			{#key JSON.stringify([data.member.role, data.teams])}
				<form
					method="POST"
					action="?/setAccess"
					class="card flex flex-col gap-4"
					use:enhance={() =>
						async ({ update }) =>
							update({ reset: false })}
				>
					<h2>Ròl i departamento</h2>
					{#if !data.member.has_account}
						<p class="muted -mt-2">
							E persona aki no tin login ainda. E ròl i e departamentonan ta kuminsá traha ora e
							aseptá un invitashon.
						</p>
					{/if}
					<AccessFields
						teams={data.allTeams}
						role={data.member.role}
						memberships={data.teams}
						{isSelf}
					/>
					<button class="btn-secondary self-start">Warda ròl i departamento</button>
				</form>
			{/key}
		{/if}
	</div>

	<div class="flex flex-col gap-4">
		<section class="card">
			<h2>Departamentonan</h2>
			<ul class="mt-2 divide-y divide-line text-[0.95rem]">
				{#each data.teams as team (team.id)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-2">
						<!-- An administrator may know the departments, but not open them -->
						{#if isPastor || data.ledTeamIds.includes(team.id)}
							<a href="/teams/{team.id}">{team.name}</a>
						{:else}
							<span class="font-semibold">{team.name}</span>
						{/if}
						{#if team.is_leader}
							<span class="pill pill-ok"><Icon name="star" /> Lider</span>
						{/if}
					</li>
				{:else}
					<li class="muted py-2">No ta den un departamento.</li>
				{/each}
			</ul>
		</section>

		<section class="card">
			<h2>Ora e ta sirbi</h2>
			<ul class="mt-2 divide-y divide-line text-[0.95rem]">
				{#each data.assignments as assignment (assignment.id)}
					<li class="py-2">
						<a href="/services/{assignment.service.id}">
							{formatDate(assignment.service.service_date)} ·
							{serviceName(assignment.service)}
						</a>
						<p class="mt-1 flex flex-wrap items-center gap-2">
							{roleLabel(assignment.role_name)}
							<span class={['pill', assignmentStatusClasses[assignment.status]]}>
								{assignmentStatusLabels[assignment.status]}
							</span>
						</p>
					</li>
				{:else}
					<li class="muted py-2">No tin puesto plania.</li>
				{/each}
			</ul>
		</section>

		{#if seesAvailability}
			<section class="card">
				<h2>Fecha ku no por</h2>
				<ul class="mt-2 divide-y divide-line text-[0.95rem]">
					{#each data.blocks as block (block.id)}
						<li class="py-2">
							{formatDate(block.starts_on)} – {formatDate(block.ends_on)}
							{#if block.note}<span class="muted"> · {block.note}</span>{/if}
						</li>
					{:else}
						<li class="muted py-2">No a bloke niun fecha.</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if isPastor}
			<section class="card">
				<h2>Eventonan</h2>
				<ul class="mt-2 divide-y divide-line text-[0.95rem]">
					{#each data.rsvps as rsvp (rsvp.event.id)}
						<li class="py-2">
							<a href="/events/{rsvp.event.id}">{rsvp.event.title}</a>
							<p class="mt-1 flex flex-wrap items-center gap-2">
								<span class="muted">{formatDateTime(rsvp.event.starts_at)}</span>
								<span class={['pill', rsvpClasses[rsvp.status]]}>
									{rsvpLabels[rsvp.status]}
									{#if rsvp.guests > 0}(+{rsvp.guests}){/if}
								</span>
							</p>
						</li>
					{:else}
						<li class="muted py-2">No a kontestá riba un evento ainda.</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</div>

{#if canManage}
	<!-- Removing sits apart, at the very bottom: it must not be hit by accident.
	     When it isn't possible, say why instead of silently hiding the button. -->
	<section class="mt-16 border-t border-line pt-6">
		{#if canRemove}
			<form
				method="POST"
				action="?/remove"
				use:enhance
				onsubmit={(event) => {
					if (!confirm(removeQuestion)) event.preventDefault();
				}}
			>
				<button class="btn-danger">Kita persona</button>
			</form>
			{#if data.member.has_account}
				<p class="muted mt-2 max-w-prose">
					Esaki ta kita e login tambe. Pa kita un persona solamente for di un departamento, usa e
					página di e departamento.
				</p>
			{/if}
		{:else if isSelf}
			<p class="muted">Bo no por kita bo mes. Un otro pastor òf atministradó por.</p>
		{:else if outranksMe}
			<p class="muted">Solamente un pastor por kita un pastor òf un atministradó.</p>
		{:else}
			<p class="muted max-w-prose">
				E persona aki tin un login, i kita login no ta konfigurá riba e server aki ainda
				(SUPABASE_SECRET_KEY ta falta den .env).
			</p>
		{/if}
	</section>
{/if}
