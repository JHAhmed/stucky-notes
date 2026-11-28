<script lang="ts">
	// Fonts are bundled into the app (DESIGN.md: never fetched at runtime).
	import '@fontsource-variable/google-sans-flex';
	import '@fontsource-variable/parkinsans';
	import '@fontsource/boldonse';
	import './layout.css';
	import { onMount } from 'svelte';
	import { applyAppearance } from '#lib/appearance.ts';
	import { loadSettings, onSettingsChanged } from '#lib/settings.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Every window (Dashboard, notes, chores) follows the appearance settings,
	// and picks up changes made in Settings straight away.
	onMount(() => {
		void loadSettings().then((settings) => applyAppearance(settings));
		const stop = onSettingsChanged((changes) => applyAppearance(changes));
		return () => void stop.then((unlisten) => unlisten());
	});
</script>

{@render children()}
