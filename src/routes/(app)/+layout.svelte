<script>
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import logo from '$lib/assets/arise-logo.png';
	import Icon from '$lib/components/Icon.svelte';
	import { canManageMembers } from '$lib/roles';

	/** @type {import('./$types').LayoutProps} */
	let { data, children } = $props();

	let isPastor = $derived(data.profile?.role === 'pastor');
	let isLeader = $derived(data.ledTeamIds.length > 0);

	// The links this user gets. A list (instead of seven <a> tags) so each
	// link is written once and they all get exactly the same styling.
	let links = $derived(
		[
			{ href: '/', label: 'Home', show: true },
			{ href: '/services', label: 'Services', show: true },
			{ href: '/schedule', label: 'My schedule', show: true },
			{ href: '/availability', label: 'My availability', show: true },
			{ href: '/events', label: 'Events', show: true },
			{ href: '/teams', label: 'Teams', show: isPastor || isLeader },
			{ href: '/members', label: 'Members', show: canManageMembers(data.profile) || isLeader }
		].filter((link) => link.show)
	);

	// On a phone the links are folded away behind a "Menu" button.
	// On a wide screen (lg: 1024px and up) they are always visible and this is ignored.
	let menuOpen = $state(false);

	// After following a link the menu closes again
	afterNavigate(() => {
		menuOpen = false;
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

<!-- The first thing a keyboard user reaches with Tab: skips the menu -->
<a href="#main" class="skip-link">Skip to content</a>

<!-- The blue line along the top is the brand blue -->
<header class="border-t-4 border-b border-t-brand-500 border-b-slate-200 bg-white print:hidden">
	<!-- No max-width: the app uses the whole width of the screen.
	     The space at the sides grows with the screen: px-4 → sm:px-6 → lg:px-8. -->
	<div class="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
		<a href="/" class="shrink-0 rounded-md">
			<img src={logo} alt="ARISE, to the home page" width="101" height="36" class="h-9 w-auto" />
		</a>

		<!-- aria-expanded tells a screen reader whether the menu is open -->
		<button
			type="button"
			class="btn-secondary ml-auto lg:hidden"
			aria-expanded={menuOpen}
			aria-controls="main-menu"
			onclick={() => (menuOpen = !menuOpen)}
		>
			<Icon name={menuOpen ? 'x' : 'menu'} />
			Menu
		</button>

		<!-- Phone: a column under the logo, only when open. Wide screen: one row, always. -->
		<div
			id="main-menu"
			class={[
				menuOpen ? 'flex' : 'hidden',
				'w-full flex-col gap-2 pb-2 lg:flex lg:w-auto lg:flex-1 lg:flex-row lg:items-center lg:gap-6 lg:pb-0'
			]}
		>
			<nav class="flex flex-col gap-1 lg:flex-row lg:items-center" aria-label="Main">
				{#each links as link (link.href)}
					<!-- aria-current tells screen readers which page this is;
					     the orange underline tells everyone else -->
					<a
						href={link.href}
						aria-current={isActive(link.href) ? 'page' : undefined}
						class={[
							'rounded-md border-b-2 px-3 py-2.5 text-sm font-medium transition-colors lg:px-2.5 lg:py-1.5',
							isActive(link.href)
								? 'border-accent-500 bg-brand-50 font-semibold text-brand-900'
								: 'border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-950'
						]}
					>
						{link.label}
					</a>
				{/each}
			</nav>

			<!-- Profile and logout: apart from the menu links (a line on a phone, the far right on a wide screen) -->
			<div
				class="flex items-center justify-between gap-3 border-t border-slate-200 pt-2 text-sm lg:ml-auto lg:border-0 lg:pt-0"
			>
				<a
					href="/profile"
					aria-current={isActive('/profile') ? 'page' : undefined}
					class={[
						'rounded-md px-3 py-2.5 font-medium transition-colors hover:bg-slate-100 lg:px-2.5 lg:py-1.5',
						isActive('/profile') ? 'bg-brand-50 text-brand-900' : 'text-slate-700'
					]}
				>
					{data.profile?.full_name ?? data.user?.email}
				</a>
				<form action="/logout" method="POST">
					<button class="btn-secondary">Logout</button>
				</form>
			</div>
		</div>
	</div>
</header>

<main id="main" class="px-4 py-6 sm:px-6 sm:py-8 lg:px-8 print:p-0">
	{@render children()}
</main>
