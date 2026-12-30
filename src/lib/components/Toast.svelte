<script>
	import Icon from '$lib/components/Icon.svelte';

	// A short "it worked" message at the bottom of the screen. It goes away by
	// itself after 6 seconds. For errors use a .notice: those must stay.
	//
	//   <Toast message={saved ? 'Wardá.' : ''} />
	//
	// role="status": a screen reader reads it aloud without moving the focus.
	// The box that has the role must be on the page BEFORE the text appears,
	// otherwise some screen readers miss it.

	/** @type {{ message: string | null | undefined }} */
	let { message } = $props();

	let visible = $state(false);

	// Runs when the message changes: show it, and hide it again later.
	// The returned function cleans up the timer if a new message comes first.
	$effect(() => {
		visible = Boolean(message);
		if (!message) return;
		const timer = setTimeout(() => (visible = false), 6000);
		return () => clearTimeout(timer);
	});
</script>

<div
	role="status"
	class="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex justify-center lg:bottom-6 print:hidden"
>
	{#if visible}
		<p
			class="animate-[rise_180ms_ease-out] rounded-xl bg-ink px-5 py-3 font-semibold text-bg shadow-(--shadow)"
		>
			<Icon name="check" />
			{message}
		</p>
	{/if}
</div>
