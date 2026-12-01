<script lang="ts">
	// Fonts are bundled into the app (DESIGN.md: never fetched at runtime).
	import '@fontsource-variable/google-sans-flex';
	import '@fontsource-variable/parkinsans';
	import '@fontsource/boldonse';
	import './layout.css';
	import { onMount } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
	import { applyAppearance } from '#lib/appearance.ts';
	import { isBrowserKey, keepsContextMenu } from '#lib/browser-keys.ts';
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

	// WebView2's browser keys and menu (src/lib/browser-keys.ts). Added on mount,
	// which runs after the page's, so the page's own keys are handled first.
	onMount(() => {
		const keydown = (event: KeyboardEvent) => {
			if (isBrowserKey(event)) event.preventDefault();
		};
		// The mouse's back and forward buttons.
		const mouse = (event: MouseEvent) => {
			if (event.button === 3 || event.button === 4) event.preventDefault();
		};
		const contextmenu = (event: MouseEvent) => {
			// In development, Shift+right-click still opens it, for Inspect.
			if (import.meta.env.DEV && event.shiftKey) return;
			if (!keepsContextMenu(event.target)) event.preventDefault();
		};
		window.addEventListener('keydown', keydown);
		window.addEventListener('mousedown', mouse);
		window.addEventListener('mouseup', mouse);
		window.addEventListener('contextmenu', contextmenu);
		return () => {
			window.removeEventListener('keydown', keydown);
			window.removeEventListener('mousedown', mouse);
			window.removeEventListener('mouseup', mouse);
			window.removeEventListener('contextmenu', contextmenu);
		};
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

	// Anything the Content Security Policy blocks (tauri.conf.json) goes to the
	// log too, since a release build has no devtools to show it.
	onMount(() => {
		const blocked = (event: SecurityPolicyViolationEvent) =>
			report(`CSP blocked ${event.blockedURI || 'inline code'} (${event.effectiveDirective})`);
		document.addEventListener('securitypolicyviolation', blocked);
		return () => document.removeEventListener('securitypolicyviolation', blocked);
	});
</script>

<svelte:window
	onunhandledrejection={onRejection}
	onerror={(event) => {
		if (event instanceof ErrorEvent) report(event.error ?? event.message);
	}} />

{@render children()}
