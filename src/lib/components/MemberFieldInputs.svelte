<script>
	import { editableMemberFields } from '$lib/memberFields';

	// The inputs for the membership details, used by "My profile", by the
	// pastor's edit form on a member's page, and by "Add member". It renders
	// only the inputs: the <form>, its action and its buttons belong to the page.
	//
	// withEmail: also ask for the email address. Only for members WITHOUT a
	// login account; for an account the email is the login email and is not
	// edited here.

	/** @type {{ values: Record<string, any>, withEmail?: boolean }} */
	let { values, withEmail = false } = $props();
</script>

{#each editableMemberFields as field (field.name)}
	<label class="flex flex-col">
		{field.label}
		{#if field.type === 'textarea'}
			<textarea name={field.name} rows="2" value={values[field.name] ?? ''}></textarea>
		{:else}
			<input type={field.type} name={field.name} value={values[field.name] ?? ''} />
		{/if}
	</label>

	<!-- Email comes right after the phone number, like on the sheet -->
	{#if withEmail && field.name === 'phone'}
		<label class="flex flex-col">
			Email address
			<input type="email" name="email" value={values.email ?? ''} />
		</label>
	{/if}
{/each}
