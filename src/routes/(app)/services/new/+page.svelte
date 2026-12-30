<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { newServiceRoles, noName, roleLabel } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();

	let date = $state('');
	let creating = $state(false);
	// Per role: the member that is picked ('' = a guest, type the name)
	let picked = $state(newServiceRoles.map(() => ''));

	/**
	 * Did this person block the chosen date?
	 * @param {string} id
	 */
	function isAway(id) {
		return data.blocks.some((b) => b.profile_id === id && b.starts_on <= date && b.ends_on >= date);
	}
</script>

<svelte:head><title>Programa nobo · ARISE</title></svelte:head>

<a href="/services" class="back-link"><Icon name="chevron-left" /> Programanan</a>

<p class="eyebrow">Sirbishi</p>
<h1>Programa nobo</h1>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<!-- reset: false → after an error, what was typed is still there -->
<form
	method="POST"
	class="card form-grid mt-7"
	use:enhance={() => {
		creating = true;
		return async ({ update }) => {
			await update({ reset: false });
			creating = false;
		};
	}}
>
	<label>
		Fecha
		<input type="date" name="service_date" bind:value={date} required />
	</label>
	<label>
		Tema (opshonal)
		<input type="text" name="theme" />
	</label>
	<label>
		E programa ta kuminsá
		<input type="time" name="program_starts_at" value="08:30" required />
	</label>

	<div class="mt-2">
		<h2>Hendenan klave</h2>
		<p class="muted mt-1">
			Skohe un miembro, òf laga "Bishita" para i skirbi un nòmber. Un miembro ta haña un email. Bo
			por laga nan habrí tambe.
		</p>
	</div>
	{#each newServiceRoles as role, i (role)}
		<!-- Both fields are always sent (an empty one too), so the lists the server
		     gets stay in the same order as the roles -->
		<label>
			{roleLabel(role)}
			<select name="profile_id" bind:value={picked[i]}>
				<option value="">— Bishita (skirbi un nòmber) —</option>
				{#each data.members as member (member.id)}
					<option value={member.id}>
						{member.full_name ?? noName}{isAway(member.id) ? ' (no por e dia aki)' : ''}
					</option>
				{/each}
			</select>
			<input
				type={picked[i] ? 'hidden' : 'text'}
				name="person_label"
				aria-label="Nòmber pa {roleLabel(role)}"
				placeholder="Nòmber"
			/>
		</label>
	{/each}

	<button class="btn mt-1" disabled={creating}>{creating ? 'Ta krea…' : 'Krea programa'}</button>
</form>
