<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();

	// A link in an email can end on another page than it should: Supabase sends
	// people to the "Site URL" when it doesn't know the address of this app. The
	// login (or the reason why it failed) is then after the # in the address.
	// Take it to the page that handles it.
	onMount(() => {
		if (
			location.pathname !== '/auth/confirm' &&
			/[#&](access_token|error_code)=/.test(location.hash)
		) {
			goto(`/auth/confirm${location.hash}`, { replaceState: true });
		}
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>
{@render children()}
