<script>
	import { church } from '$lib/church';
	import Icon from '$lib/components/Icon.svelte';
</script>

<!-- The three pillars of the church as a navy strip, with the tagline in orange -->
<section
	class="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-2xl bg-navy px-6 py-6 text-white sm:px-9"
	aria-label="Pilánan"
>
	<ul class="flex flex-wrap gap-x-9 gap-y-4">
		{#each church.pillars as pillar (pillar.name)}
			<li class="flex items-center gap-3 font-extrabold tracking-wide uppercase">
				<Icon name={pillar.icon} class="text-2xl" />
				{pillar.name}
			</li>
		{/each}
	</ul>
	<!-- the light orange: the bright one is hard to read on navy at this size -->
	<p class="font-bold text-[#ff9447]">{church.tagline}</p>
</section>
