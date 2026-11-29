<script lang="ts">
	// Fonts are bundled into the app (DESIGN.md: never fetched at runtime).
	import '@fontsource-variable/google-sans-flex';
	import '@fontsource-variable/parkinsans';
	import '@fontsource/boldonse';
	import './layout.css';
	import { onMount } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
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

	// Errors nobody caught, such as a save that failed, go to the log file so
	// a bug report from an installed copy has them.
	function report(reason: unknown) {
		const message =
			reason instanceof Error ? `${reason.message}\n${reason.stack ?? ''}` : String(reason);
		invoke('report_error', { message }).catch(() => {});
	}

	function onRejection(event: PromiseRejectionEvent) {
		report(event.reason as unknown);
	}
</script>

<svelte:window
	onunhandledrejection={onRejection}
	onerror={(event) => {
		if (event instanceof ErrorEvent) report(event.error ?? event.message);
	}} />

{@render children()}
