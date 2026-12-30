<script>
	import { enhance } from '$app/forms';
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDateTime, timestampToLocalInput } from '$lib/dates';
	import { noName, rsvpLabels, rsvpClasses } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let editing = $state(false);

	// Optimistic UI: the answer the user just clicked, shown BEFORE the server
	// has replied. null = nothing in flight, show what the server says.
	/** @type {string | null} */
	let optimisticStatus = $state(null);
	let shownStatus = $derived(optimisticStatus ?? data.myRsvp?.status ?? null);
</script>

<svelte:head><title>{data.event.title} · ARISE</title></svelte:head>

<a href="/events" class="back-link"><Icon name="chevron-left" /> Eventonan</a>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

{#if editing}
	<form
		method="POST"
		action="?/update"
		class="card form-grid"
		use:enhance={() => {
			return async ({ result, update }) => {
				// reset: false keeps the fields as they are instead of clearing the form
				await update({ reset: false });
				if (result.type === 'success') editing = false;
			};
		}}
	>
		<h2>Editá evento</h2>
		<label>
			Título
			<input type="text" name="title" value={data.event.title} required />
		</label>
		<label>
			Fecha i ora
			<input
				type="datetime-local"
				name="starts_at"
				value={timestampToLocalInput(data.event.starts_at)}
				required
			/>
		</label>
		<label>
			Lugá
			<input type="text" name="location" value={data.event.location ?? ''} />
		</label>
		<label class="col-span-full">
			Deskripshon
			<textarea name="description" rows="4" value={data.event.description ?? ''}></textarea>
		</label>
		<div class="mt-1 flex gap-3">
			<button>Warda</button>
			<button type="button" onclick={() => (editing = false)}>Kanselá</button>
		</div>
	</form>
{:else}
	<header class="page-header">
		<div>
			<p class="eyebrow">{formatDateTime(data.event.starts_at)}</p>
			<h1>{data.event.title}</h1>
			{#if data.event.location}<p class="lead mt-3">{data.event.location}</p>{/if}
		</div>
		{#if isPastor}
			<button type="button" onclick={() => (editing = true)}>Editá</button>
		{/if}
	</header>
	{#if data.event.description}
		<!-- max-w-prose: lines of about 65 characters, the easiest to read -->
		<p class="max-w-prose whitespace-pre-line">{data.event.description}</p>
	{/if}
{/if}

<!-- Wide screen: your own answer on the left, everyone's answers on the right -->
<div class="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
	<section class="card">
		<h2>Bo ta bini?</h2>

		<form
			method="POST"
			action="?/rsvp"
			class="mt-4 flex flex-col gap-4"
			use:enhance={({ formData }) => {
				// Runs the moment the form is submitted: show the new answer right away…
				optimisticStatus = String(formData.get('status'));
				return async ({ update }) => {
					// …then let SvelteKit reload the real data, and stop pretending.
					// (If the server said no, the old answer comes back, with the error above.)
					await update({ reset: false });
					optimisticStatus = null;
				};
			}}
		>
			<label>
				Kantidat di bishita ku mi ta trese
				<input
					type="number"
					name="guests"
					min="0"
					max="20"
					value={data.myRsvp?.guests ?? 0}
					class="w-28"
				/>
			</label>
			<!-- The chosen answer is a filled chip with a check mark; aria-pressed says the
			     same to a screen reader (and is what gives the chip its colour) -->
			<div class="flex flex-wrap gap-2">
				{#each Object.entries(rsvpLabels) as [value, label] (value)}
					<button name="status" {value} aria-pressed={shownStatus === value} class="chip">
						{#if shownStatus === value}<Icon name="check" />{/if}
						{label}
					</button>
				{/each}
			</div>
		</form>

		<p class="muted mt-5 border-t border-line pt-4">
			{data.counts.going} ta bini (ku nan bishita) · {data.counts.maybe} kisas ·
			{data.counts.not_going} no por
		</p>
	</section>

	{#if isPastor}
		<section class="card">
			<h2>Kontestanan</h2>
			<ul class="mt-2 divide-y divide-line">
				{#each data.attendees as attendee (attendee.profile_id)}
					<li class="flex flex-wrap items-center gap-3 py-2.5">
						<Avatar name={attendee.full_name} />
						<a href="/members/{attendee.profile_id}">{attendee.full_name ?? noName}</a>
						{#if attendee.guests > 0}<span class="muted">+{attendee.guests} bishita</span>{/if}
						<span class={['pill ml-auto', rsvpClasses[attendee.status]]}>
							{rsvpLabels[attendee.status]}
						</span>
					</li>
				{:else}
					<li class="muted py-2.5">Ainda niun hende no a kontestá.</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

{#if isPastor}
	<form
		method="POST"
		action="?/delete"
		use:enhance
		onsubmit={(event) => {
			if (!confirm('Kita e evento aki ku tur kontesta? Bo no por trese esaki bèk.'))
				event.preventDefault();
		}}
		class="mt-16 border-t border-line pt-6"
	>
		<button class="btn-danger">Kita evento</button>
	</form>
{/if}
