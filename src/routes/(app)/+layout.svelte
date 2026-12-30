<script>
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import logo from '$lib/assets/arise-logo.png';
	import Avatar from '$lib/components/Avatar.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { canManageMembers } from '$lib/roles';

	/** @type {import('./$types').LayoutProps} */
	let { data, children } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let isLeader = $derived(data.ledTeamIds.length > 0);
	let name = $derived(data.profile?.full_name ?? data.user?.email ?? '');

	// The main screens. A wide screen shows them in the header.
	let mainLinks = $derived(
		[
			{ href: '/', label: 'Inisio', icon: 'home', show: data.isApproved },
			{ href: '/rota', label: 'Programa di sirbishi', icon: 'rota', show: data.isApproved },
			{ href: '/calendar', label: 'Kalender', icon: 'calendar', show: data.isApproved },
			{ href: '/teams', label: 'Departamentonan', icon: 'users', show: isPastor || isLeader },
			{
				href: '/members',
				label: 'Hendenan',
				icon: 'user',
				show: canManageMembers(data.profile) || isLeader
			},
			{ href: '/identity', label: 'Identidat', icon: 'crown', show: data.isApproved }
		].filter((link) => link.show)
	);

	// What is about YOU, and the detail screens: behind your name.
	const allMyLinks = [
		{ href: '/schedule', label: 'Mi orario', icon: 'check' },
		{ href: '/availability', label: 'Mi disponibilidat', icon: 'x' },
		{ href: '/services', label: 'Programanan', icon: 'rota' },
		{ href: '/events', label: 'Eventonan', icon: 'calendar' },
		{ href: '/profile', label: 'Mi perfil', icon: 'user' }
	];
	// An account that isn't approved yet can only open its own profile
	let myLinks = $derived(
		data.isApproved ? allMyLinks : allMyLinks.filter((link) => link.href === '/profile')
	);

	// The bar at the bottom of a phone: the four screens used most; the
	// rest is behind "Mas".
	const barLinks = [
		{ href: '/', label: 'Inisio', icon: 'home' },
		{ href: '/rota', label: 'Programa', icon: 'rota' },
		{ href: '/calendar', label: 'Kalender', icon: 'calendar' },
		{ href: '/schedule', label: 'Mi orario', icon: 'check' }
	];

	/** @type {HTMLDetailsElement | undefined} */
	let accountMenu = $state();
	/** @type {HTMLDialogElement | undefined} */
	let moreMenu = $state();

	// After following a link both menus close again
	afterNavigate(() => {
		if (accountMenu) accountMenu.open = false;
		moreMenu?.close();
	});

	/**
	 * Is this link the current page (or a page underneath it)?
	 * @param {string} href
	 */
	function isActive(href) {
		if (href === '/') return page.url.pathname === '/';
		return page.url.pathname === href || page.url.pathname.startsWith(href + '/');
	}
</script>

<!-- Clicking anywhere next to the open account menu closes it -->
<svelte:window
	onclick={(event) => {
		if (accountMenu?.open && !accountMenu.contains(/** @type {Node} */ (event.target))) {
			accountMenu.open = false;
		}
	}}
/>

<!-- One row in the account menu and in the "Mas" menu. A snippet is a piece
     of HTML you can use more than once. -->
{#snippet menuLink(/** @type {{ href: string, label: string, icon: string }} */ link)}
	<a
		href={link.href}
		aria-current={isActive(link.href) ? 'page' : undefined}
		class={[
			'flex min-h-11 items-center gap-3 rounded-lg px-3 font-bold hover:bg-surface-2',
			isActive(link.href) ? 'bg-surface-2 text-accent-ink' : 'text-ink'
		]}
	>
		<Icon name={link.icon} />
		{link.label}
	</a>
{/snippet}

{#snippet logout()}
	<form action="/logout" method="POST" class="mt-2 border-t border-line pt-2">
		<button class="btn-quiet w-full">Sali</button>
	</form>
{/snippet}

<!-- The first thing a keyboard user reaches with Tab: skips the menu -->
<a href="#main" class="skip-link">Bai na e kontenido</a>

<!-- sticky: the bar stays at the top while you scroll, and the page shines
     through it a little (92% + blur) -->
<header class="sticky top-0 z-30 border-b border-line bg-surface/92 backdrop-blur-md print:hidden">
	<div class="mx-auto flex h-18 max-w-(--page-max) items-center gap-6 px-5 lg:px-8">
		<a href="/" class="shrink-0 rounded-md">
			<img
				src={logo}
				alt="ARISE, bai na inisio"
				width="83"
				height="30"
				class="logo h-[30px] w-auto"
			/>
		</a>

		<!-- Wide screen: the main screens, the active one with the orange line -->
		<nav class="hidden h-full items-stretch gap-1 lg:flex" aria-label="Menú prinsipal">
			{#each mainLinks as link (link.href)}
				<a
					href={link.href}
					aria-current={isActive(link.href) ? 'page' : undefined}
					class={[
						'flex items-center border-y-3 border-t-transparent px-2.5 text-[0.92rem] font-bold whitespace-nowrap transition-colors xl:px-3.5',
						isActive(link.href)
							? 'border-b-orange text-brand-ink'
							: 'border-b-transparent text-muted hover:text-brand-ink'
					]}
				>
					{link.label}
				</a>
			{/each}
		</nav>

		<!-- <details> opens and closes by itself, also with the keyboard -->
		<details bind:this={accountMenu} class="relative ml-auto hidden lg:block">
			<summary
				class="flex min-h-11 list-none items-center gap-2.5 rounded-full border-[1.5px] border-line py-1 pr-4 pl-1 font-bold hover:border-brand-ink"
			>
				<Avatar {name} />
				<span class="max-w-40 truncate">{name}</span>
			</summary>
			<div
				class="absolute right-0 z-10 mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-(--shadow)"
			>
				{#each myLinks as link (link.href)}
					{@render menuLink(link)}
				{/each}
				{@render logout()}
			</div>
		</details>

		<a href="/profile" class="ml-auto rounded-full lg:hidden" aria-label="Mi perfil">
			<Avatar {name} class="size-11 text-sm" />
		</a>
	</div>
</header>

<!-- pb-28: room at the bottom of a phone, so the bar never covers the last lines -->
<main
	id="main"
	class="mx-auto max-w-(--page-max) px-5 pt-8 pb-28 lg:px-8 lg:pt-12 lg:pb-20 print:max-w-none print:p-0"
>
	{@render children()}
</main>

<!-- The bar at the bottom, on a phone and a tablet.
     env(safe-area-inset-bottom): stay above the line at the bottom of an iPhone. -->
<nav
	aria-label="Menú"
	class="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden print:hidden"
>
	{#each data.isApproved ? barLinks : [] as link (link.href)}
		<a
			href={link.href}
			aria-current={isActive(link.href) ? 'page' : undefined}
			class={[
				'flex min-h-16 flex-col items-center justify-center gap-0.5 border-t-3 text-[0.7rem] font-bold',
				isActive(link.href) ? 'border-orange text-brand-ink' : 'border-transparent text-muted'
			]}
		>
			<Icon name={link.icon} class="text-xl" />
			{link.label}
		</a>
	{/each}
	<button
		type="button"
		class="flex min-h-16 flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-[0.7rem] font-bold text-muted"
		aria-haspopup="dialog"
		onclick={() => moreMenu?.showModal()}
	>
		<Icon name="menu" class="text-xl" />
		Mas
	</button>
</nav>

<!-- "Mas": everything, in a pop-up -->
<dialog
	bind:this={moreMenu}
	class="dialog"
	aria-label="Menú"
	onclick={(event) => {
		if (event.target === moreMenu) moreMenu?.close();
	}}
>
	<nav class="p-3" aria-label="Tur pantaya">
		{#each mainLinks as link (link.href)}
			{@render menuLink(link)}
		{/each}
		<div class="mt-2 border-t border-line pt-2">
			{#each myLinks as link (link.href)}
				{@render menuLink(link)}
			{/each}
		</div>
		{@render logout()}
		<button type="button" class="btn-secondary mt-2 w-full" onclick={() => moreMenu?.close()}>
			Sera
		</button>
	</nav>
</dialog>
