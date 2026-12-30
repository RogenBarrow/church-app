<script>
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatLongDate } from '$lib/dates';
	import {
		assignmentStatusLabels,
		assignmentStatusClasses,
		roleLabel,
		serviceName
	} from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
</script>

<svelte:head><title>Mi orario · ARISE</title></svelte:head>

<header class="page-header">
	<div>
		<p class="eyebrow">Ora mi ta sirbi</p>
		<h1>Mi orario</h1>
		<p class="lead mt-3">Laga bo lider sa si bo por.</p>
	</div>
</header>

{#if form?.message}
	<p class="notice notice-no" role="alert">{form.message}</p>
{/if}

<div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
	{#each data.services as service (service.id)}
		<section class="card">
			<h2>{formatLongDate(service.service_date)}</h2>
			<p class="mt-1">
				<!-- Members can open a program once it is approved -->
				{#if service.status === 'approved'}
					<a href="/services/{service.id}">{serviceName(service)}</a>
				{:else}
					<span class="font-semibold">{serviceName(service)}</span>
				{/if}
				<span class="muted tabular-nums"> · {service.program_starts_at.slice(0, 5)}</span>
			</p>
			{#if service.status !== 'approved'}
				<p class="muted">E programa no ta kla ainda, pero bo por kontestá kaba.</p>
			{/if}

			<ul class="mt-3 divide-y divide-line">
				{#each service.assignments as assignment (assignment.id)}
					<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-3">
						<p class="flex flex-wrap items-center gap-2">
							<span class="font-bold">{roleLabel(assignment.role_name)}</span>
							<span class={['pill', assignmentStatusClasses[assignment.status]]}>
								{assignmentStatusLabels[assignment.status]}
							</span>
						</p>

						<form method="POST" action="?/respond" use:enhance class="flex gap-2">
							<input type="hidden" name="assignment_id" value={assignment.id} />
							<!-- Still waiting for an answer → "Konfirmá" is the orange (main) button -->
							<button
								name="response"
								value="accepted"
								disabled={assignment.status === 'accepted'}
								class={assignment.status === 'pending' ? 'btn' : 'btn-secondary'}
							>
								<Icon name="check" /> Konfirmá
							</button>
							<button
								name="response"
								value="declined"
								disabled={assignment.status === 'declined'}
								class="btn-secondary"
							>
								Mi no por
							</button>
						</form>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<div class="card relative isolate overflow-hidden py-14 text-center lg:col-span-2">
			<div class="contours" aria-hidden="true"></div>
			<h2>Bo no tin puesto plania</h2>
			<p class="muted mt-2">Ora un lider asigná bo, bo ta mir’é aki.</p>
		</div>
	{/each}
</div>
