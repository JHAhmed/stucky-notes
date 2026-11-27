<script lang="ts">
	// Fonts are bundled into the app (DESIGN.md: never fetched at runtime).
	import '@fontsource-variable/google-sans-flex';
	import '@fontsource-variable/parkinsans';
	import '@fontsource/boldonse';
	import './layout.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
