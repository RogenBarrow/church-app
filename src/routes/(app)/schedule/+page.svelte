<script>
	import { enhance } from '$app/forms';
	import { formatDate } from '$lib/dates';
	import { assignmentStatusLabels, assignmentStatusClasses } from '$lib/labels';

	/** @type {import('./$types').PageProps} */
	let { data, form } = $props();
</script>

<h1>My schedule</h1>
<p class="muted">The services you are scheduled for. Let your leader know if you can make it.</p>

{#if form?.message}
	<p class="notice bg-red-100 text-red-800" role="alert">{form.message}</p>
{/if}

{#each data.services as service (service.id)}
	<section class="card my-4">
		<h2>
			<a href="/services/{service.id}">
				{formatDate(service.service_date)} · {service.theme ?? service.title}
			</a>
		</h2>

		<ul class="mt-2 divide-y divide-stone-200">
			{#each service.service_assignments as assignment (assignment.id)}
				<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
					<p class="flex flex-wrap items-center gap-2">
						<span class="font-medium">{assignment.role_name}</span>
						<span class={['badge', assignmentStatusClasses[assignment.status]]}>
							{assignmentStatusLabels[assignment.status]}
						</span>
					</p>

					<form method="POST" action="?/respond" use:enhance class="flex gap-2">
						<input type="hidden" name="assignment_id" value={assignment.id} />
						<!-- Still waiting for an answer → "Accept" is the filled (main) button -->
						<button
							name="response"
							value="accepted"
							disabled={assignment.status === 'accepted'}
							class={assignment.status === 'pending' ? 'btn' : 'btn-secondary'}
						>
							Accept
						</button>
						<button
							name="response"
							value="declined"
							disabled={assignment.status === 'declined'}
							class="btn-secondary"
						>
							Decline
						</button>
					</form>
				</li>
			{/each}
		</ul>
	</section>
{:else}
	<p class="card muted my-4">You don't have any upcoming assignments.</p>
{/each}
