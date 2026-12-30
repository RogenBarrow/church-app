<script>
	// A round picture with someone's initials: "Ana Martina" → AM.
	// Orange or blue, depending on the name, so two people next to each other
	// usually differ and the same person always looks the same.
	//
	// aria-hidden: the name is always written next to it.

	/** @type {{ name: string | null | undefined, class?: string }} */
	let { name, class: className = 'size-9 text-xs' } = $props();

	let words = $derived((name ?? '').split(/\s+/).filter(Boolean));
	let initials = $derived(
		((words[0]?.[0] ?? '?') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
	);
	let blue = $derived([...(name ?? '')].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 2 === 1);
</script>

<span
	aria-hidden="true"
	class={[
		'inline-flex shrink-0 items-center justify-center rounded-full bg-linear-to-br font-extrabold text-white',
		blue ? 'from-[#0b6fa8] to-[#095480]' : 'from-[#c95100] to-[#b04600]',
		className
	]}
>
	{initials}
</span>
