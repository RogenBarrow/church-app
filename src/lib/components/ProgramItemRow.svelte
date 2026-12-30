<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatMinutes } from '$lib/program';

	/**
	 * @typedef {Object} Item
	 * @property {string} id
	 * @property {string | null} fixed_start
	 * @property {number | null} duration_min
	 * @property {string} action
	 * @property {string | null} who
	 * @property {string | null} sound
	 * @property {string | null} screen
	 */

	/** @type {{ item: Item, time: { start: number, end: number, overlap: boolean }, canEdit: boolean }} */
	let { item, time, canEdit } = $props();

	let editing = $state(false);
</script>

{#if editing}
	<tr>
		<td colspan="7" class="bg-brand-50">
			<!-- These fields have no visible label (the column headers are right above),
			     so each gets an aria-label for screen readers -->
			<form
				method="POST"
				action="?/updateItem"
				class="flex flex-wrap items-start gap-2"
				use:enhance={() => {
					return async ({ result, update }) => {
						await update();
						if (result.type === 'success') editing = false;
					};
				}}
			>
				<input type="hidden" name="item_id" value={item.id} />

				<input
					type="time"
					name="fixed_start"
					aria-label="Fixed start time"
					value={item.fixed_start?.slice(0, 5) ?? ''}
				/>
				<textarea
					name="action"
					aria-label="Action / song"
					placeholder="Action / song"
					rows="2"
					class="min-w-56 flex-1"
					value={item.action}></textarea>
				<input type="text" name="who" aria-label="Who" placeholder="Who" value={item.who ?? ''} />
				<input
					type="text"
					name="sound"
					aria-label="Sound"
					placeholder="Sound"
					value={item.sound ?? ''}
				/>
				<input
					type="text"
					name="screen"
					aria-label="Screen"
					placeholder="Screen"
					value={item.screen ?? ''}
				/>
				<input
					type="number"
					name="duration_min"
					aria-label="Minutes"
					placeholder="Minutes"
					min="0"
					class="w-28"
					value={item.duration_min ?? ''}
				/>

				<button>Save</button>
				<button type="button" onclick={() => (editing = false)}>Cancel</button>
			</form>
		</td>
	</tr>
{:else}
	<tr class="break-inside-avoid">
		<!-- data-label: on a phone the table becomes a card per row, and this is
		     the name shown in front of the value (see .table-stack in layout.css).
		     tabular-nums: every digit is equally wide, so the times line up under each other -->
		<td
			data-label="Time"
			class={['whitespace-nowrap tabular-nums', { 'font-bold text-red-700': time.overlap }]}
		>
			{#if item.duration_min}
				{formatMinutes(time.start)} – {formatMinutes(time.end)}
			{:else}
				{formatMinutes(time.start)}
			{/if}
			<!-- An icon alone says nothing to a screen reader: sr-only is text only they get.
			     title is the tooltip for the mouse. -->
			{#if item.fixed_start}
				<span title="Fixed time" class="text-brand-600">
					<Icon name="pin" /><span class="sr-only">Fixed time</span>
				</span>
			{/if}
			{#if time.overlap}
				<span title="Overlaps with another item">
					<Icon name="alert" /><span class="sr-only">Overlaps with another item</span>
				</span>
			{/if}
		</td>
		<td data-label="Action" class="whitespace-pre-line">{item.action}</td>
		<td data-label="Who" class="whitespace-pre-line">{item.who}</td>
		<td data-label="Sound" class="whitespace-pre-line">{item.sound}</td>
		<td data-label="Screen" class="whitespace-pre-line">{item.screen}</td>
		<td data-label="Minutes" class="tabular-nums">{item.duration_min}</td>
		{#if canEdit}
			<td>
				<div class="flex items-center gap-1">
					<form method="POST" action="?/moveItem" use:enhance class="flex gap-1">
						<input type="hidden" name="item_id" value={item.id} />
						<button class="btn-icon" name="direction" value="up" aria-label="Move up">
							<Icon name="arrow-up" />
						</button>
						<button class="btn-icon" name="direction" value="down" aria-label="Move down">
							<Icon name="arrow-down" />
						</button>
					</form>
					<button class="btn-icon" type="button" onclick={() => (editing = true)}>Edit</button>
					<form
						method="POST"
						action="?/deleteItem"
						use:enhance
						onsubmit={(event) => {
							if (!confirm('Delete this item?')) event.preventDefault();
						}}
					>
						<input type="hidden" name="item_id" value={item.id} />
						<button class="btn-icon text-red-700" aria-label="Delete item">
							<Icon name="x" />
						</button>
					</form>
				</div>
			</td>
		{/if}
	</tr>
{/if}
