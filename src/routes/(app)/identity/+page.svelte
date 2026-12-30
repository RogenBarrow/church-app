<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import Pillars from '$lib/components/Pillars.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { formatTimeRange, formatWeekdays, WEEKDAYS_SHORT } from '$lib/dates';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let toast = $state('');
	// Shown INSIDE the pop-up that is open, so it can stay open
	let dialogError = $state('');
	let saving = $state(false);

	/** @type {HTMLDialogElement | undefined} */
	let textDialog = $state();
	/** @type {HTMLDialogElement | undefined} */
	let timeDialog = $state();

	// The service time in the pop-up; null = a new one
	/** @typedef {(typeof data.times)[number]} ServiceTime */
	/** @type {ServiceTime | null} */
	let time = $state(null);
	// Counts how often the pop-up was opened: every time a fresh form
	let opened = $state(0);

	/** @param {HTMLDialogElement | undefined} dialog */
	function open(dialog) {
		dialogError = '';
		toast = '';
		dialog?.showModal();
	}

	/** @param {ServiceTime | null} chosen */
	function openTime(chosen) {
		time = chosen;
		opened += 1;
		open(timeDialog);
	}

	/**
	 * Both pop-ups save the same way: on an error stay open and say why,
	 * otherwise reload the page data and close.
	 * @type {import('@sveltejs/kit').SubmitFunction}
	 */
	const saveInDialog = ({ formElement }) => {
		dialogError = '';
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			if (result.type === 'failure') {
				dialogError = String(result.data?.message ?? 'No por a warda esaki.');
			} else {
				await update({ reset: false });
				if (result.type === 'success') toast = 'Wardá.';
				formElement.closest('dialog')?.close();
			}
		};
	};
</script>

<svelte:head><title>Identidat · ARISE</title></svelte:head>

<Toast message={toast} />

<header class="page-header">
	<div>
		<p class="eyebrow">Ken nos ta</p>
		<h1>Identidat</h1>
		<p class="lead mt-3">{data.identity.mission_short}</p>
	</div>
	{#if data.canEdit}
		<button type="button" class="btn" onclick={() => open(textDialog)}>Editá</button>
	{/if}
</header>

<!-- The pop-ups show their own errors; this one is for "Kita" in the list of times -->
{#if form?.message && !dialogError}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
	<section class="card sm:p-9">
		<p class="eyebrow">Unda nos ta bai</p>
		<h2>Vishon</h2>
		<p class="mt-3 max-w-prose whitespace-pre-line">{data.identity.vision}</p>
	</section>
	<section class="card sm:p-9">
		<p class="eyebrow">Kiko nos ta hasi</p>
		<h2>Mishon</h2>
		<p class="mt-3 max-w-prose whitespace-pre-line">{data.identity.mission}</p>
	</section>

	<div class="lg:col-span-2"><Pillars /></div>

	<section class="card sm:p-9">
		<!-- The orange tab label of the brand sheet -->
		<h2 class="inline-block rounded-md bg-button px-4 py-2 text-white!">
			Nos Kultura i Balornan prinsipal
		</h2>
		<ul class="mt-5 flex flex-wrap gap-2">
			{#each data.identity.core_values as value (value)}
				<li class="rounded-full bg-ok px-4 py-1.5 text-[0.92rem] font-bold text-surface">
					{value}
				</li>
			{/each}
		</ul>
	</section>

	<section class="card sm:p-9">
		<p class="eyebrow">Tur siman</p>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2>Orarionan di sirbishi</h2>
			{#if data.canEdit}
				<button type="button" class="btn-secondary btn-sm" onclick={() => openTime(null)}>
					<Icon name="plus" /> Agregá
				</button>
			{/if}
		</div>
		<ul class="mt-3 divide-y divide-line">
			{#each data.times as item (item.id)}
				<li class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
					<div class="min-w-40 flex-1">
						<p class="font-bold">{item.name}</p>
						<p class="muted">{formatWeekdays(item.weekdays)}</p>
					</div>
					<p class="font-semibold tabular-nums">{formatTimeRange(item.starts_at, item.ends_at)}</p>
					{#if data.canEdit}
						<div class="flex gap-1.5">
							<button
								type="button"
								class="btn-icon"
								aria-label="Editá {item.name}"
								onclick={() => openTime(item)}>Editá</button
							>
							<form
								method="POST"
								action="?/deleteTime"
								use:enhance
								onsubmit={(event) => {
									if (!confirm(`Kita "${item.name}"?`)) event.preventDefault();
								}}
							>
								<input type="hidden" name="id" value={item.id} />
								<button class="btn-icon text-danger" aria-label="Kita {item.name}">
									<Icon name="x" />
								</button>
							</form>
						</div>
					{/if}
				</li>
			{:else}
				<li class="muted py-3">Ainda no tin orario.</li>
			{/each}
		</ul>
	</section>

	<section class="card sm:p-9 lg:col-span-2">
		<p class="eyebrow">Kontakto</p>
		<h2>{data.identity.pastors}</h2>
		<p class="mt-3 flex flex-wrap gap-x-8 gap-y-2">
			<a href="mailto:{data.identity.email}">{data.identity.email}</a>
			<!-- wa.me wants the number with digits only -->
			<a href="https://wa.me/{data.identity.whatsapp.replace(/\D/g, '')}">
				WhatsApp {data.identity.whatsapp}
			</a>
		</p>
	</section>
</div>

{#if data.canEdit}
	<!-- Ways out of both pop-ups without saving: Kanselá, the Esc key, or a
	     click on the dimmed page behind the card -->
	<dialog
		bind:this={textDialog}
		class="dialog dialog-wide scroll-pb-24"
		aria-labelledby="text-title"
		onclick={(event) => {
			if (event.target === textDialog) textDialog?.close();
		}}
	>
		<form
			method="POST"
			action="?/update"
			class="grid grid-cols-1 gap-4 p-6 pb-0 sm:grid-cols-2"
			use:enhance={saveInDialog}
		>
			<h2 id="text-title" class="sm:col-span-2">Editá identidat</h2>
			<label class="sm:col-span-2">
				Vishon
				<textarea name="vision" rows="4" value={data.identity.vision} required></textarea>
			</label>
			<label class="sm:col-span-2">
				Mishon, kòrtiku
				<input type="text" name="mission_short" value={data.identity.mission_short} required />
			</label>
			<label class="sm:col-span-2">
				Mishon, kompletu
				<textarea name="mission" rows="5" value={data.identity.mission} required></textarea>
			</label>
			<label class="sm:col-span-2">
				Balornan prinsipal
				<textarea name="core_values" rows="6" value={data.identity.core_values.join('\n')} required
				></textarea>
				<span class="muted font-normal">Un balor riba kada liña.</span>
			</label>
			<label class="sm:col-span-2">
				Pastornan
				<input type="text" name="pastors" value={data.identity.pastors} required />
			</label>
			<label>
				Email
				<input type="email" name="email" value={data.identity.email} required />
			</label>
			<label>
				WhatsApp
				<input type="tel" name="whatsapp" value={data.identity.whatsapp} required />
			</label>

			{#if dialogError}
				<p class="notice notice-no my-0 sm:col-span-2" role="alert">{dialogError}</p>
			{/if}

			<!-- sticky: the buttons stay in view while the long form scrolls -->
			<div
				class="sticky bottom-0 -mx-6 flex justify-end gap-3 border-t border-line bg-surface px-6 py-4 sm:col-span-2"
			>
				<button type="button" onclick={() => textDialog?.close()}>Kanselá</button>
				<button disabled={saving}>{saving ? 'Ta warda…' : 'Warda'}</button>
			</div>
		</form>
	</dialog>

	<dialog
		bind:this={timeDialog}
		class="dialog"
		aria-labelledby="time-title"
		onclick={(event) => {
			if (event.target === timeDialog) timeDialog?.close();
		}}
	>
		<!-- {#key opened}: a fresh form every time the pop-up opens, so nothing that
		     was typed before is left behind -->
		{#key opened}
			<form
				method="POST"
				action="?/saveTime"
				class="flex flex-col gap-4 p-6"
				use:enhance={saveInDialog}
			>
				<h2 id="time-title">{time ? 'Editá orario' : 'Orario nobo'}</h2>
				<input type="hidden" name="id" value={time?.id ?? ''} />
				<label>
					Nòmber
					<input type="text" name="name" value={time?.name ?? ''} required />
				</label>
				<fieldset>
					<legend class="text-[0.82rem] font-bold">Dia</legend>
					<div class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
						{#each [1, 2, 3, 4, 5, 6, 0] as day (day)}
							<label class="flex min-h-11 cursor-pointer items-center gap-2">
								<input
									type="checkbox"
									name="weekday"
									value={day}
									checked={time?.weekdays.includes(day) ?? false}
								/>
								{WEEKDAYS_SHORT[day]}
							</label>
						{/each}
					</div>
				</fieldset>
				<div class="grid grid-cols-2 gap-4">
					<label>
						Ta kuminsá
						<input
							type="time"
							name="starts_at"
							value={time?.starts_at.slice(0, 5) ?? ''}
							required
						/>
					</label>
					<label>
						Ta kaba (opshonal)
						<input type="time" name="ends_at" value={time?.ends_at?.slice(0, 5) ?? ''} />
					</label>
				</div>
				<label class="flex cursor-pointer items-center gap-3">
					<input
						type="checkbox"
						name="in_calendar"
						class="switch"
						checked={time?.in_calendar ?? true}
					/>
					Mustra den kalender
				</label>
				<label class="flex cursor-pointer items-center gap-3">
					<input
						type="checkbox"
						name="has_program"
						class="switch"
						checked={time?.has_program ?? false}
					/>
					E sirbishi aki tin su propio programa
				</label>

				{#if dialogError}
					<p class="notice notice-no my-0" role="alert">{dialogError}</p>
				{/if}

				<div class="mt-1 flex justify-end gap-3">
					<button type="button" onclick={() => timeDialog?.close()}>Kanselá</button>
					<button disabled={saving}>{saving ? 'Ta warda…' : 'Warda'}</button>
				</div>
			</form>
		{/key}
	</dialog>
{/if}
