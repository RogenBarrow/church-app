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
			fileError = 'This file is too big. Split it into smaller files and upload them one by one.';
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

<a href="/members" class="back-link"><Icon name="chevron-left" /> Members</a>

<h1>Import members</h1>
<p class="muted mt-1 max-w-prose">
	Add many members at once from a CSV file, for example the membership sheet saved from Excel. They
	are added without a login; you can invite them one by one later, from their own page.
</p>

<!-- What the server answered after "Import" -->
{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

{#if form?.success}
	<div class="notice bg-green-100 text-green-800" role="status">
		<p>
			<Icon name="check" />
			{form.added}
			{form.added === 1 ? 'member' : 'members'} added.
			{#if form.alreadyThere > 0}
				{form.alreadyThere}
				{form.alreadyThere === 1 ? 'was' : 'were'} on the list already and
				{form.alreadyThere === 1 ? 'was' : 'were'} skipped.
			{/if}
			<a href="/members">Open the members list</a>
		</p>
		{#if form.problems.length > 0}
			<p class="mt-2">
				{form.problems.length}
				{form.problems.length === 1 ? 'row was' : 'rows were'} not imported:
			</p>
			<ul class="mt-1 list-disc pl-5 font-normal">
				{#each form.problems as item (item.row)}
					<li>Row {item.row}: {item.problem}</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}

<!-- Wide screen: the upload on the left (2/3), the instructions on the right (1/3) -->
<div class="mt-4 grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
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
				CSV file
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
				<p class="notice my-0 bg-red-100 text-red-800" role="alert">{fileError}</p>
			{/if}

			{#if rows.length > 0}
				<!-- The summary: what will happen when you click Import -->
				<div class="notice my-0 bg-brand-50 text-brand-900" role="status">
					<p>
						<strong>{fileName}</strong>: {rows.length}
						{rows.length === 1 ? 'row' : 'rows'}.
					</p>
					<ul class="mt-1 list-disc pl-5 font-normal">
						<li>
							<strong>{fresh.length}</strong>
							{fresh.length === 1 ? 'member' : 'members'} will be added
						</li>
						{#if alreadyThere.length > 0}
							<li>
								<strong>{alreadyThere.length}</strong> on the list already (same email address or same
								name): skipped
							</li>
						{/if}
						{#if problems.length > 0}
							<li>
								<strong>{problems.length}</strong> with a problem: not imported. Fix them in the file
								and choose it again, or import the rest now.
							</li>
						{/if}
					</ul>
					{#if unknownColumns.length > 0}
						<p class="mt-2 font-normal">
							{unknownColumns.length === 1 ? 'This column is' : 'These columns are'} not recognised and
							will be left out: {unknownColumns.join(', ')}.
						</p>
					{/if}
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-2">
				<!-- Disabled until there is something to import, and while importing -->
				<button disabled={importing || fresh.length === 0}>
					<Icon name="upload" />
					{#if importing}
						Importing…
					{:else if fresh.length > 0}
						Import {fresh.length} {fresh.length === 1 ? 'member' : 'members'}
					{:else}
						Import
					{/if}
				</button>
				{#if rows.length > 0 && fresh.length === 0}
					<span class="muted">There is nothing new in this file.</span>
				{/if}
			</div>
		</form>

		{#if rows.length > 0}
			<section>
				<h2 class="mb-2">Preview</h2>
				<div class="table-wrap">
					<table class="table-stack">
						<thead>
							<tr>
								<th>Row</th>
								<th>What happens</th>
								<th>Last name</th>
								<th>First name</th>
								<th>Date of birth</th>
								<th>Phone</th>
								<th>Email</th>
							</tr>
						</thead>
						<tbody>
							{#each rows as row (row.row)}
								<tr>
									<td data-label="Row" class="tabular-nums">{row.row}</td>
									<!-- A badge with words, plus the reason: never the colour alone -->
									<!-- data-label is short: on a phone there is little room for it -->
									<td data-label="Status">
										{#if row.problem}
											<span class="badge bg-red-100 text-red-800">Not imported</span>
											<p class="mt-1 text-red-800">{row.problem}</p>
										{:else if row.existing}
											<span class="badge bg-slate-200 text-slate-800">On the list already</span>
										{:else}
											<span class="badge bg-green-100 text-green-800">Will be added</span>
										{/if}
									</td>
									<td data-label="Last name">{row.values.last_name}</td>
									<td data-label="First name">{row.values.first_name}</td>
									<td data-label="Born" class="whitespace-nowrap tabular-nums">
										<!-- A date we couldn't read is shown as it is in the file -->
										{row.problem ? row.values.birth_date : formatShortDate(row.values.birth_date)}
									</td>
									<td data-label="Phone" class="whitespace-nowrap">{row.values.phone}</td>
									<td data-label="Email">{row.values.email}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="muted mt-2">
					The other columns (address, profession, talents, …) are imported too; they are left out
					here to keep the preview readable.
				</p>
			</section>
		{/if}
	</div>

	<section class="card text-sm">
		<h2>How to make the file</h2>
		<ol class="mt-2 list-decimal space-y-2 pl-5">
			<li>
				Put the column names in the first row, and one member in each row under it.
				<a href="/members-example.csv" download>Download an example file</a>
			</li>
			<li>
				In Excel choose <strong>File → Save As</strong> and pick the file format
				<strong>CSV UTF-8 (Comma delimited)</strong>. A normal Excel file (.xlsx) can't be imported.
			</li>
			<li>
				Choose that file here. You see a preview first; nothing is saved until you click Import.
			</li>
		</ol>

		<h3 class="mt-4">The columns</h3>
		<p class="muted mt-1">
			Only a first or a last name is required. The order of the columns doesn't matter, and either
			name works.
		</p>
		<!-- dl = a list of "name: value" pairs -->
		<dl class="mt-2 divide-y divide-slate-200">
			{#each expectedColumns as column (column.field)}
				<div class="flex flex-wrap justify-between gap-x-3 py-1.5">
					<dt class="font-medium">{column.header}</dt>
					<dd class="text-slate-600">{column.english}</dd>
				</div>
			{/each}
		</dl>

		<h3 class="mt-4">Good to know</h3>
		<ul class="mt-1 list-disc space-y-1 pl-5">
			<li>Write a date of birth as day-month-year, for example 14-03-1990.</li>
			<li>
				Someone with the same email address or the same first and last name as a member on the list
				is skipped, so importing the same file twice is safe.
			</li>
			<li>No emails are sent.</li>
		</ul>
	</section>
</div>
