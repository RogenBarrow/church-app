<script>
	// Small line icons, drawn as SVG (the shapes are from the open-source
	// Lucide set). SVG instead of emoji, because an emoji looks different on
	// every phone and can't take the colour of the text around it.
	//
	//   <Icon name="check" />
	//
	// The icon is as big as the text it sits in (.icon in layout.css) and has
	// the same colour (stroke="currentColor").
	//
	// aria-hidden: screen readers skip it. So an icon must always sit NEXT TO
	// text, or inside a button that has an aria-label.

	/** @type {Record<string, string>} */
	const paths = {
		check: 'M20 6 9 17l-5-5',
		x: 'M18 6 6 18M6 6l12 12',
		plus: 'M5 12h14M12 5v14',
		menu: 'M4 6h16M4 12h16M4 18h16',
		'arrow-up': 'm5 12 7-7 7 7M12 19V5',
		'arrow-down': 'M12 5v14m7-7-7 7-7-7',
		'chevron-left': 'm15 18-6-6 6-6',
		alert:
			'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3ZM12 9v4M12 17h.01',
		star: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
		pin: 'M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z'
	};

	/** @type {{ name: string, class?: string }} */
	let { name, class: className = '' } = $props();
</script>

<svg
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	class={['icon', className]}
>
	<path d={paths[name]} />
</svg>
