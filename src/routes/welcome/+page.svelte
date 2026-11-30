<script lang="ts">
	import { onMount } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
	import { currentMonitor, getCurrentWindow } from '@tauri-apps/api/window';
	import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
	import { db } from '#lib/db.ts';
	import { hotkeyWorks, keysOf } from '#lib/hotkey.ts';
	import { openNoteWindow, toScreen } from '#lib/note-window.ts';
	import { createNote, type NoteChanges } from '#lib/notes.ts';
	import { besideRect } from '#lib/placement.ts';
	import { loadSettings, saveSetting, type Settings } from '#lib/settings.ts';
	import { announceChange } from '#lib/sync.ts';
	import { sampleNoteContent } from '#lib/welcome.ts';
	import Button from '#lib/ui/Button.svelte';
	import Kbd from '#lib/ui/Kbd.svelte';
	import Switch from '#lib/ui/Switch.svelte';

	// Rust opens this window at the first launch (src-tauri/src/app_windows.rs).
	const appWindow = getCurrentWindow();

	let keys: string[] = $state([]);
	let taken = $state(false);
	let startWithWindows: boolean | null = $state(null);
	let sampleId: string | null = null;
	let getStarted: HTMLButtonElement | undefined = $state();

	// Beside this window, on its monitor. With no monitor to ask, nothing:
	// the note opens wherever Rust centres it.
	async function placement(): Promise<NoteChanges> {
		const monitor = await currentMonitor();
		if (!monitor) return {};
		const { x, y } = await appWindow.outerPosition();
		const { width, height } = await appWindow.outerSize();
		const screen = toScreen(monitor);
		const rect = besideRect({ x, y, width, height }, screen);
		return { ...rect, scale: screen.scale, homeX: rect.x, homeY: rect.y };
	}

	// The sample note, in the colour and layer Settings picked for new notes.
	async function addSampleNote(settings: Settings) {
		const note = await createNote(db, {
			kind: 'checklist',
			content: sampleNoteContent(keys),
			color: settings.defaultColor,
			layer: settings.defaultLayer,
			...(await placement())
		});
		await announceChange(note.id);
		await openNoteWindow(note.id);
		sampleId = note.id;
	}

	// Get started: into the sample note, so the first keys you press land there.
	async function start() {
		if (sampleId) await openNoteWindow(sampleId, true);
		await appWindow.destroy();
	}

	async function openDashboard() {
		await invoke('open_dashboard');
		await appWindow.destroy();
	}

	async function changeStartWithWindows(on: boolean) {
		startWithWindows = on;
		try {
			await (on ? enable() : disable());
		} finally {
			startWithWindows = await isEnabled();
		}
	}

	async function welcome() {
		const settings = await loadSettings();
		// No keys while another app holds them: Rust opens Settings for that.
		keys = (await hotkeyWorks()) ? keysOf(settings.hotkey) : [];
		taken = keys.length === 0;
		// Already welcomed: the page reloaded, so don't add a second note.
		if (settings.welcomed) return;
		try {
			await addSampleNote(settings);
		} finally {
			// Even if the note failed, don't greet again at every launch.
			await saveSetting('welcomed', true);
		}
	}

	onMount(() => {
		void isEnabled().then((on) => (startWithWindows = on));
		void welcome();
		// Enter starts: it's the window's main action.
		getStarted?.focus();
	});
</script>

<!-- DESIGN.md Welcome window: a centred column, the hotkey as kbd keys, the
     start-on-boot opt-in as a switch, then Open Dashboard and Get started. -->
<main
	class="flex h-screen flex-col items-center justify-center gap-7 bg-canvas px-10 text-center text-ink">
	<h1 class="type-display-md">Welcome to Stucky Notes</h1>

	<div class="space-y-3 type-body text-ink-muted">
		<p class="flex min-h-5 items-center justify-center gap-1.5">
			{#if taken}
				Another app is using the new-note keys. Pick others in Settings.
			{:else}
				Make a note anywhere with
				{#if keys.length > 0}<Kbd {keys} />{/if}
			{/if}
		</p>
		<!-- Not the tray icon: Windows 11 hides a new app's icon in the overflow. -->
		<p>
			Your notes stay on the desktop. To see them all, open Stucky Notes from the Start menu, or
			click its icon in the taskbar's hidden icons.
		</p>
		<p>Try the checklist in the note beside this window.</p>
	</div>

	<div class="flex items-center gap-3 text-left">
		<div class="flex flex-col">
			<span class="type-body-strong">Start with Windows</span>
			<span class="type-caption text-ink-subtle">Your notes come back after a restart</span>
		</div>
		<Switch
			label="Start with Windows"
			checked={startWithWindows ?? false}
			disabled={startWithWindows === null}
			onchange={(on: boolean) => void changeStartWithWindows(on)} />
	</div>

	<div class="flex items-center gap-2">
		<Button size="lg" onclick={() => void openDashboard()}>Open Dashboard</Button>
		<Button bind:element={getStarted} variant="primary" size="lg" onclick={() => void start()}>
			Get started
		</Button>
	</div>
</main>
