<script lang="ts">
	import { invoke } from '@tauri-apps/api/core';
	import { innerWidth } from 'svelte/reactivity/window';
	import { sidebarCollapsed, type View } from '#lib/dashboard.ts';
	import Sidebar from '#lib/ui/Sidebar.svelte';

	let view: View = $state('notes');
	// Your own choice, remembered on this PC. Settings (chunk 8) has the real store.
	let collapsedByYou = $state(readCollapsed());
	let paneOpen = $state(false);
	const width = $derived(innerWidth.current ?? 1040);
	const collapsed = $derived(sidebarCollapsed(collapsedByYou, paneOpen, width));

	function readCollapsed(): boolean {
		try {
			return localStorage.getItem('sidebar-collapsed') === 'true';
		} catch {
			return false;
		}
	}

	function toggleSidebar() {
		// Expanding while the pane forced it shut clears your choice too.
		collapsedByYou = !collapsed;
		try {
			localStorage.setItem('sidebar-collapsed', String(collapsedByYou));
		} catch {
			// Storage blocked: the choice lasts until the window closes.
		}
	}
</script>

<div class="flex h-screen bg-canvas text-ink">
	<Sidebar
		{view}
		{collapsed}
		noteCount={0}
		trashCount={0}
		onview={(next: View) => (view = next)}
		ontoggle={toggleSidebar}
		onnew={() => void invoke('create_note')} />
	<main class="mr-2 mb-2 flex min-w-0 flex-1 gap-2 pt-2">
		<section class="flex min-w-0 flex-1 flex-col rounded-lg bg-surface shadow-card"></section>
	</main>
</div>
