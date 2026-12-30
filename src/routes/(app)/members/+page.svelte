<script>
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import AccessFields from '$lib/components/AccessFields.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import MemberFieldInputs from '$lib/components/MemberFieldInputs.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { formatDateTime, formatShortDate, today } from '$lib/dates';
	import { depStyle } from '$lib/departments';
	import { noName, roleLabels } from '$lib/labels';
	import { memberFields } from '$lib/memberFields';
	import { canManageMembers } from '$lib/roles';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let canManage = $derived(canManageMembers(data.profile));
	let hasFilters = $derived(Boolean(data.filters.q || data.filters.role || data.filters.team));

	// The name has its own column (with the avatar); the rest of the membership
	// sheet comes after the departments and the availability
	const otherFields = memberFields.filter((f) => f.name !== 'last_name' && f.name !== 'first_name');
	let columnCount = $derived(otherFields.length + 4 + (data.seesAvailability ? 1 : 0));

	// ── The pop-up with the "add someone" form ──
	// $state, because the <dialog> sits inside an {#if}: it only exists (and
	// this variable only gets filled) for someone who may add members.
	/** @type {HTMLDialogElement | undefined} */
	let dialog = $state();

	// The error of the form, shown INSIDE the pop-up (so the pop-up can stay open)
	let addError = $state('');
	/** @type {HTMLElement | undefined} */
	let errorBox = $state();
	// True between clicking the button and the answer of the server
	let adding = $state(false);

	function openDialog() {
		addError = '';
		dialog?.showModal();
	}
</script>

<svelte:head><title>Hendenan · ARISE</title></svelte:head>

<Toast
	message={form?.success
		? form.notice || 'E kuenta ta aprobá.'
		: page.url.searchParams.has('removed')
			? 'E persona ta kitá for di e lista.'
			: ''}
/>

<header class="page-header">
	<div>
		<p class="eyebrow">Boluntario i miembro</p>
		<h1>Hendenan</h1>
		{#if !canManage}
			<p class="lead mt-3">E miembronan di e departamentonan ku bo ta lider di dje.</p>
		{/if}
	</div>
	{#if canManage}
		<!-- One person: the pop-up. Many at once: the import page. -->
		<div class="flex flex-wrap items-center gap-2.5">
			<a href="/members/import" class="btn-secondary"><Icon name="upload" /> Importá CSV</a>
			<button type="button" class="btn" onclick={openDialog}>
				<Icon name="plus" /> Agregá persona
			</button>
		</div>
	{/if}
</header>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

{#if data.waiting.length > 0}
	<!-- Until someone approves them, these accounts see nothing of the church -->
	<section class="card mb-6">
		<p class="eyebrow">Kuenta nobo</p>
		<h2>Ta warda aprobashon</h2>
		<p class="muted mt-1">Aprobá solamente hende ku bo konosé. Te e ora ei nan no ta mira nada.</p>
		<ul class="mt-3 divide-y divide-line">
			{#each data.waiting as account (account.id)}
				<li class="flex flex-wrap items-center gap-3 py-3">
					<Avatar name={account.full_name ?? account.email} />
					<div class="min-w-0 flex-1">
						<a href="/members/{account.id}">{account.full_name ?? noName}</a>
						<p class="muted wrap-anywhere">
							{account.email} · {formatDateTime(account.created_at)}
						</p>
					</div>
					<form method="POST" action="?/approve" use:enhance>
						<input type="hidden" name="id" value={account.id} />
						<button class="btn-secondary btn-sm">
							<Icon name="check" /> Aprobá
							<span class="sr-only">{account.full_name ?? account.email}</span>
						</button>
					</form>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<!-- A GET form: no action on the server. Submitting it just puts the fields
     in the URL (?q=…&role=…), and the load function reads them from there. -->
<form method="GET" class="card flex flex-wrap items-end gap-3">
	<label class="min-w-48 flex-1">
		Buska
		<input type="search" name="q" value={data.filters.q} placeholder="Nòmber òf fam" />
	</label>
	<label>
		Departamento
		<select name="team">
			<option value="">Tur</option>
			{#each data.teams as team (team.id)}
				<option value={team.id} selected={data.filters.team === team.id}>{team.name}</option>
			{/each}
		</select>
	</label>
	{#if canManage}
		<label>
			Ròl
			<select name="role">
				<option value="">Tur</option>
				{#each Object.entries(roleLabels) as [value, label] (value)}
					<option {value} selected={data.filters.role === value}>{label}</option>
				{/each}
			</select>
		</label>
	{/if}
	<button class="btn-secondary">Buska</button>
	{#if hasFilters}
		<a href="/members" class="self-center">Limpia</a>
	{/if}
</form>

<!-- role="status": a screen reader reads the new number after filtering -->
<p class="muted mt-6 mb-2" role="status">
	{data.members.length}
	{data.members.length === 1 ? 'persona' : 'personanan'}
</p>

<!-- Many columns (the membership sheet). Wide screen: a table that scrolls
     sideways inside this box when it doesn't fit. Small screen: one card per
     person (.table-stack), where the fields that are empty are left out. -->
<div class="table-wrap">
	<table class="table-stack">
		<thead>
			<tr>
				<th>Nòmber</th>
				<th>Departamento</th>
				{#if data.seesAvailability}<th>Disponibilidat</th>{/if}
				{#each otherFields as field (field.name)}
					<th>{field.label}</th>
				{/each}
				<th>Login</th>
				<th>Ròl den app</th>
			</tr>
		</thead>
		<tbody>
			{#each data.members as member (member.id)}
				<tr>
					<td data-label="Nòmber">
						<span class="flex items-center gap-2.5">
							<Avatar name={member.full_name} />
							<!-- "Fam, Nòmber": the list is in this order -->
							<a href="/members/{member.id}" class="md:whitespace-nowrap">
								{[member.details.last_name, member.details.first_name].filter(Boolean).join(', ') ||
									(member.full_name ?? noName)}
							</a>
						</span>
					</td>
					<td data-label="Departamento" class={{ 'max-md:hidden': member.teams.length === 0 }}>
						<span class="flex flex-wrap gap-1.5">
							{#each member.teams as team (team.id)}
								<span class="dep-tag whitespace-nowrap" style={depStyle(team.name)}>
									{team.name}{team.is_leader ? ' (lider)' : ''}
								</span>
							{/each}
						</span>
					</td>
					{#if data.seesAvailability}
						<td data-label="Disponibel" class="md:whitespace-nowrap">
							{#if !member.away}
								<span class="pill pill-ok">Disponibel</span>
							{:else if member.away.starts_on <= today()}
								<span class="pill pill-no">No por te {formatShortDate(member.away.ends_on)}</span>
							{:else}
								<span class="pill pill-wait">
									No por for di {formatShortDate(member.away.starts_on)}
								</span>
							{/if}
						</td>
					{/if}
					{#each otherFields as field (field.name)}
						<td data-label={field.label} class={{ 'max-md:hidden': !member.details[field.name] }}>
							{#if field.type === 'date'}
								<span class="whitespace-nowrap tabular-nums">
									{formatShortDate(member.details[field.name])}
								</span>
							{:else}
								{member.details[field.name]}
							{/if}
						</td>
					{/each}
					<td data-label="Login" class="whitespace-nowrap">
						{#if member.is_waiting}
							<span class="pill pill-wait">Ta warda aprobashon</span>
						{:else}
							<span class={['pill', member.has_account && 'pill-ok']}>
								{member.has_account ? 'Tin login' : 'Sin login'}
							</span>
						{/if}
					</td>
					<td data-label="Ròl den app" class="whitespace-nowrap">{roleLabels[member.role]}</td>
				</tr>
			{:else}
				<tr>
					<td colspan={columnCount} class="muted">
						{hasFilters ? 'No a haña niun hende.' : 'Ainda no tin hende riba e lista.'}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

{#if canManage}
	<!--
		The pop-up. Invisible until showModal() is called.
		Ways out without saving: Kanselá, the Esc key, or a click on the dimmed
		page behind the card (that click lands on the <dialog> element itself).

		action="/members/new": the form is sent to the action that already exists
		in src/routes/(app)/members/new/+page.server.js, so adding a member is
		written in one place only. (That page still works on its own too.)

		dialog-wide: this form has many fields, so the card is wider and the
		fields sit in two columns (one column on a phone). When the form is
		taller than the screen, it scrolls inside the card and the buttons stay
		in view at the bottom (sticky). scroll-pb-24 keeps a field you Tab to
		from ending up hidden behind those buttons.
	-->
	<dialog
		bind:this={dialog}
		class="dialog dialog-wide scroll-pb-24"
		aria-labelledby="add-member-title"
		onclick={(event) => {
			if (event.target === dialog) dialog?.close();
		}}
	>
		<form
			method="POST"
			action="/members/new"
			class="grid grid-cols-1 gap-4 p-6 pb-0 sm:grid-cols-2"
			use:enhance={() => {
				addError = '';
				adding = true;
				// This inner function runs when the server has answered
				return async ({ result, update }) => {
					adding = false;
					if (result.type === 'failure') {
						// Not saved: keep the pop-up open, with what was typed, and say why
						addError = String(result.data?.message ?? 'No por a agregá e persona.');
						// tick() waits until the error is on the page; then bring it into view
						await tick();
						errorBox?.scrollIntoView({ block: 'nearest' });
					} else {
						// Saved: the action answers with a redirect to the new member's
						// page, and update() follows it
						await update();
					}
				};
			}}
		>
			<div class="sm:col-span-2">
				<h2 id="add-member-title">Agregá persona</h2>
				<p class="muted mt-2">
					Solamente un nòmber ta nesesario. Un persona no mester di email ni login pa ta riba e
					lista, den un departamento òf riba un programa.
				</p>
			</div>

			<MemberFieldInputs values={{}} withEmail />

			{#if isPastor}
				<h3 class="mt-2 sm:col-span-2">Ròl i departamento</h3>
				<div class="flex flex-col gap-4 sm:col-span-2">
					<AccessFields teams={data.teams} />
				</div>
			{/if}

			{#if data.canInvite}
				<label class="flex items-center gap-3 sm:col-span-2">
					<input type="checkbox" name="invite" class="switch" />
					Manda un invitashon pa email, pa e persona por drenta
				</label>
			{:else}
				<p class="muted sm:col-span-2">
					Invitashon no ta konfigurá riba e server aki ainda, pues e persona ta wòrdu agregá sin
					login.
				</p>
			{/if}

			{#if addError}
				<p bind:this={errorBox} class="notice notice-no my-0 sm:col-span-2" role="alert">
					{addError}
				</p>
			{/if}

			<div
				class="sticky bottom-0 -mx-6 flex justify-end gap-3 border-t border-line bg-surface px-6 py-4 sm:col-span-2"
			>
				<button type="button" onclick={() => dialog?.close()}>Kanselá</button>
				<!-- Disabled while saving, so a double click can't add the member twice -->
				<button disabled={adding}>{adding ? 'Ta agregá…' : 'Agregá'}</button>
			</div>
		</form>
	</dialog>
{/if}
