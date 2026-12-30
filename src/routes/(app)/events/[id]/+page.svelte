<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDateTime, timestampToLocalInput } from '$lib/dates';
	import { rsvpLabels, rsvpClasses } from '$lib/labels';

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

<a href="/events" class="back-link"><Icon name="chevron-left" /> Events</a>

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

{#if editing}
	<form
		method="POST"
		action="?/update"
		class="card form-grid my-4"
		use:enhance={() => {
			return async ({ result, update }) => {
				// reset: false keeps the fields as they are instead of clearing the form
				await update({ reset: false });
				if (result.type === 'success') editing = false;
			};
		}}
	>
		<label>
			Title
			<input type="text" name="title" value={data.event.title} required />
		</label>
		<label>
			Starts at
			<input
				type="datetime-local"
				name="starts_at"
				value={timestampToLocalInput(data.event.starts_at)}
				required
			/>
		</label>
		<label>
			Location
			<input type="text" name="location" value={data.event.location ?? ''} />
		</label>
		<label class="col-span-full">
			Description
			<textarea name="description" rows="4" value={data.event.description ?? ''}></textarea>
		</label>
		<div class="mt-1 flex gap-2">
			<button>Save</button>
			<button type="button" onclick={() => (editing = false)}>Cancel</button>
		</div>
	</form>
{:else}
	<header class="page-header items-start">
		<div>
			<h1>{data.event.title}</h1>
			<p class="mt-1 text-slate-700">
				{formatDateTime(data.event.starts_at)}
				{#if data.event.location}· {data.event.location}{/if}
			</p>
		</div>
		{#if isPastor}
			<button type="button" onclick={() => (editing = true)}>Edit event</button>
		{/if}
	</header>
	{#if data.event.description}
		<!-- max-w-prose: lines of about 65 characters, the easiest to read -->
		<p class="my-2 max-w-prose whitespace-pre-line">{data.event.description}</p>
	{/if}
{/if}

<!-- Wide screen: your own answer on the left, everyone's answers on the right -->
<div class="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
	<section class="card">
		<h2>Are you coming?</h2>

		<form
			method="POST"
			action="?/rsvp"
			class="mt-3 flex flex-wrap items-end gap-2"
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
			<!-- The chosen answer is filled and gets a check mark; aria-pressed says the same to a screen reader -->
			{#each Object.entries(rsvpLabels) as [value, label] (value)}
				<button
					name="status"
					{value}
					aria-pressed={shownStatus === value}
					class={shownStatus === value ? 'btn' : 'btn-secondary'}
				>
					{#if shownStatus === value}<Icon name="check" />{/if}
					{label}
				</button>
			{/each}
			<label class="ml-auto">
				Guests I'm bringing
				<input
					type="number"
					name="guests"
					min="0"
					max="20"
					value={data.myRsvp?.guests ?? 0}
					class="w-24"
				/>
			</label>
		</form>

		<p class="muted mt-3 border-t border-slate-200 pt-3">
			{data.counts.going} going (guests included) · {data.counts.maybe} maybe · {data.counts
				.not_going}
			can't go
		</p>
	</section>

	{#if isPastor}
		<section>
			<h2 class="mb-2">Answers</h2>
			<ul class="list">
				{#each data.attendees as attendee (attendee.profile_id)}
					<li class="flex flex-wrap items-center justify-between gap-2">
						<span>
							<a href="/members/{attendee.profile_id}">
								{attendee.full_name ?? '(no name yet)'}
							</a>
							{#if attendee.guests > 0}
								<span class="muted">
									+{attendee.guests}
									{attendee.guests === 1 ? 'guest' : 'guests'}
								</span>
							{/if}
						</span>
						<span class={['badge', rsvpClasses[attendee.status]]}
							>{rsvpLabels[attendee.status]}</span
						>
					</li>
				{:else}
					<li class="muted">Nobody has answered yet.</li>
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
			if (!confirm('Delete this event and all its answers? This cannot be undone.'))
				event.preventDefault();
		}}
		class="mt-10 border-t border-slate-200 pt-4"
	>
		<button class="btn-danger">Delete event</button>
	</form>
{/if}
