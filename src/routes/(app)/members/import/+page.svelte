<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatShortDate } from '$lib/dates';
	import {
		decodeCsv,
		expectedColumns,
		markExisting,
		MAX_FILE_BYTES,
		readMembersCsv
	} from '$lib/memberImport';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	// ── The preview ──
	// The moment a file is chosen, the BROWSER reads it and shows what would
	// happen. Nothing has been uploaded at that point. Only "Import" sends the
	// file to the server, which reads it again by itself (same code, see
	// $lib/memberImport.js) and saves the members.

	/** @type {HTMLInputElement | undefined} */
	let fileInput = $state();
	// Something wrong with the file as a whole (not a CSV, no column names, …)
	let fileError = $state('');
	/** @type {string[]} */
	let unknownColumns = $state([]);
	/** @type {import('$lib/memberImport').ImportRow[]} */
	let rows = $state([]);
	let fileName = $state('');
	// True between clicking "Import" and the answer of the server
	let importing = $state(false);

	// The three kinds of rows
	let fresh = $derived(rows.filter((row) => !row.problem && !row.existing));
	let alreadyThere = $derived(rows.filter((row) => row.existing));
	let problems = $derived(rows.filter((row) => row.problem));

	function clearPreview() {
		fileError = '';
		unknownColumns = [];
		rows = [];
		fileName = '';
	}

	/** Runs when a file is picked (or the picker is cancelled) */
	async function readFile() {
		clearPreview();

		const file = fileInput?.files?.[0];
		if (!file) return;

		fileName = file.name;

		if (file.size > MAX_FILE_BYTES) {
			fileError = 'E file ta muchu grandi. Partié den filenan mas chikí i importá nan un pa un.';
			return;
		}

		// arrayBuffer() = the raw bytes of the file (it can take a moment, hence await)
		const { text, error } = decodeCsv(await file.arrayBuffer());
		if (error) {
			fileError = error;
			return;
		}

		const result = readMembersCsv(text);
		if (result.error) {
			fileError = result.error;
			return;
		}

		unknownColumns = result.unknownColumns;
		// data.existing: the names and emails on the list now (from the load function)
		rows = markExisting(result.rows, data.existing);
	}
</script>

<svelte:head><title>Importá hende · ARISE</title></svelte:head>

<a href="/members" class="back-link"><Icon name="chevron-left" /> Hendenan</a>

<p class="eyebrow">Hendenan</p>
<h1>Importá hende</h1>
<p class="lead mt-3">
	Agregá hopi hende pareu for di un file CSV, por ehèmpel e lista di miembresia di Excel. Nan ta
	wòrdu agregá sin login; despues bo por invitá nan un pa un for di nan propio página.
</p>

<!-- What the server answered after "Import" -->
{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

{#if form?.success}
	<div class="notice notice-ok" role="status">
		<p>
			<Icon name="check" />
			{form.added}
			{form.added === 1 ? 'persona' : 'personanan'} agregá.
			{#if form.alreadyThere > 0}
				{form.alreadyThere}
				tabata riba e lista kaba i a keda afó.
			{/if}
			<a href="/members">Habri e lista</a>
		</p>
		{#if form.problems.length > 0}
			<p class="mt-2">
				{form.problems.length}
				{form.problems.length === 1 ? 'reglon' : 'reglonnan'} no a drenta:
			</p>
			<ul class="mt-1 list-disc pl-5 font-normal">
				{#each form.problems as item (item.row)}
					<li>Reglon {item.row}: {item.problem}</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}

<!-- Wide screen: the upload on the left (2/3), the instructions on the right (1/3) -->
<div class="mt-7 grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
	<div class="flex flex-col gap-4 xl:col-span-2">
		<!--
			enctype="multipart/form-data": needed to send a FILE with a form
			(the normal way of sending a form can only carry text).
		-->
		<form
			method="POST"
			enctype="multipart/form-data"
			class="card flex flex-col gap-3"
			use:enhance={() => {
				importing = true;
				return async ({ result, update }) => {
					// update() puts the answer in `form`. When it worked, it also
					// empties the file field and reloads data.existing (the new
					// members are on the list now), so the preview goes away too.
					await update();
					importing = false;
					if (result.type === 'success') clearPreview();
				};
			}}
		>
			<label>
				File CSV
				<!-- accept: the file picker only offers .csv files -->
				<input
					bind:this={fileInput}
					type="file"
					name="file"
					accept=".csv,text/csv"
					required
					onchange={readFile}
					class="file-input"
				/>
			</label>

			{#if fileError}
				<p class="notice notice-no my-0" role="alert">{fileError}</p>
			{/if}

			{#if rows.length > 0}
				<!-- The summary: what will happen when you click Import -->
				<div class="notice notice-ok my-0" role="status">
					<p>
						<strong>{fileName}</strong>: {rows.length}
						{rows.length === 1 ? 'reglon' : 'reglonnan'}.
					</p>
					<ul class="mt-1 list-disc pl-5 font-normal">
						<li>
							<strong>{fresh.length}</strong>
							{fresh.length === 1 ? 'persona' : 'personanan'} lo wòrdu agregá
						</li>
						{#if alreadyThere.length > 0}
							<li>
								<strong>{alreadyThere.length}</strong> ta riba e lista kaba (mesun email òf mesun nòmber):
								ta keda afó
							</li>
						{/if}
						{#if problems.length > 0}
							<li>
								<strong>{problems.length}</strong> ku un problema: no ta drenta. Drecha nan den e file
								i skoh’é di nobo, òf importá e resto awor.
							</li>
						{/if}
					</ul>
					{#if unknownColumns.length > 0}
						<p class="mt-2 font-normal">
							Nos no konosé e kolumna(nan) aki, i nan ta keda afó: {unknownColumns.join(', ')}.
						</p>
					{/if}
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-2">
				<!-- Disabled until there is something to import, and while importing -->
				<button disabled={importing || fresh.length === 0}>
					<Icon name="upload" />
					{#if importing}
						Ta importá…
					{:else if fresh.length > 0}
						Importá {fresh.length} {fresh.length === 1 ? 'persona' : 'personanan'}
					{:else}
						Importá
					{/if}
				</button>
				{#if rows.length > 0 && fresh.length === 0}
					<span class="muted">No tin nada nobo den e file aki.</span>
				{/if}
			</div>
		</form>

		{#if rows.length > 0}
			<section class="mt-8">
				<h2 class="mb-4">Bista previo</h2>
				<div class="table-wrap">
					<table class="table-stack">
						<thead>
							<tr>
								<th>Reglon</th>
								<th>Kiko ta pasa</th>
								<th>Fam</th>
								<th>Nòmber</th>
								<th>Fecha di nasementu</th>
								<th>Telefòn</th>
								<th>Email</th>
							</tr>
						</thead>
						<tbody>
							{#each rows as row (row.row)}
								<tr>
									<td data-label="Reglon" class="tabular-nums">{row.row}</td>
									<!-- A badge with words, plus the reason: never the colour alone -->
									<!-- data-label is short: on a phone there is little room for it -->
									<td data-label="Status">
										{#if row.problem}
											<span class="pill pill-no">No ta drenta</span>
											<p class="mt-1 text-danger">{row.problem}</p>
										{:else if row.existing}
											<span class="pill">Riba e lista kaba</span>
										{:else}
											<span class="pill pill-ok">Ta drenta</span>
										{/if}
									</td>
									<td data-label="Fam">{row.values.last_name}</td>
									<td data-label="Nòmber">{row.values.first_name}</td>
									<td data-label="Nasementu" class="whitespace-nowrap tabular-nums">
										<!-- A date we couldn't read is shown as it is in the file -->
										{row.problem ? row.values.birth_date : formatShortDate(row.values.birth_date)}
									</td>
									<td data-label="Telefòn" class="whitespace-nowrap">{row.values.phone}</td>
									<td data-label="Email">{row.values.email}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="muted mt-2">
					E otro kolumnanan (adrès, profeshon, talento, …) ta drenta tambe; nos no ta mustra nan aki
					pa e bista previo keda fásil pa lesa.
				</p>
			</section>
		{/if}
	</div>

	<section class="card text-sm">
		<h2>Kon ta traha e file</h2>
		<ol class="mt-2 list-decimal space-y-2 pl-5">
			<li>
				Pone e nòmbernan di kolumna den e promé reglon, i un persona den kada reglon bou di dje.
				<a href="/members-example.csv" download>Download un file di ehèmpel</a>
			</li>
			<li>
				Den Excel skohe <strong>File → Save As</strong> i e formato
				<strong>CSV UTF-8 (Comma delimited)</strong>. Un file di Excel normal (.xlsx) no ta drenta.
			</li>
			<li>
				Skohe e file aki. Promé bo ta haña un bista previo; nada no ta wòrdu wardá te ora bo primi
				Importá.
			</li>
		</ol>

		<h3 class="mt-4">E kolumnanan</h3>
		<p class="muted mt-1">
			Solamente nòmber òf fam ta nesesario. E órden no ta importá, i tur dos nòmber di kolumna ta
			bon.
		</p>
		<!-- dl = a list of "name: value" pairs -->
		<dl class="mt-2 divide-y divide-line">
			{#each expectedColumns as column (column.field)}
				<div class="flex flex-wrap justify-between gap-x-3 py-1.5">
					<dt class="font-bold">{column.header}</dt>
					<dd class="text-muted">{column.english}</dd>
				</div>
			{/each}
		</dl>

		<h3 class="mt-4">Bon pa sa</h3>
		<ul class="mt-1 list-disc space-y-1 pl-5">
			<li>Skirbi e fecha di nasementu komo dia-luna-aña, por ehèmpel 14-03-1990.</li>
			<li>
				Un persona ku mesun email òf mesun nòmber i fam ku un hende riba e lista ta keda afó, pues
				bo por importá e mesun file dos biaha sin problema.
			</li>
			<li>Nos no ta manda email.</li>
		</ul>
	</section>
</div>
