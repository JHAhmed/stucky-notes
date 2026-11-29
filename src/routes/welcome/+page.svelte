<script lang="ts">
	import { onMount } from 'svelte';
	import { currentMonitor, getCurrentWindow } from '@tauri-apps/api/window';
	import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
	import { db } from '#lib/db.ts';
	import { keysOf } from '#lib/hotkey.ts';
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
	let startWithWindows: boolean | null = $state(null);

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
			content: sampleNoteContent(keysOf(settings.hotkey)),
			color: settings.defaultColor,
			layer: settings.defaultLayer,
			...(await placement())
		});
		await announceChange(note.id);
		await openNoteWindow(note.id);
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
		keys = keysOf(settings.hotkey);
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
	});
</script>

<!-- DESIGN.md Welcome window: a centred column, the hotkey as kbd keys, the
     start-on-boot opt-in as a switch, and one primary button. -->
<main
	class="flex h-screen flex-col items-center justify-center gap-7 bg-canvas px-10 text-center text-ink">
	<h1 class="type-display-md">Welcome to Stucky Notes</h1>

	<div class="space-y-3 type-body text-ink-muted">
		<p class="flex min-h-5 items-center justify-center gap-1.5">
			Make a note anywhere with
			{#if keys.length > 0}<Kbd {keys} />{/if}
		</p>
		<p>
			Notes stay on your desktop. Click the tray icon for the Dashboard, where every note is listed.
		</p>
		<p>The note beside this window has a few things to try.</p>
	</div>

	<div class="flex items-center gap-3">
		<span class="type-body-strong">Start Stucky Notes when Windows starts</span>
		<Switch
			label="Start Stucky Notes when Windows starts"
			checked={startWithWindows ?? false}
			disabled={startWithWindows === null}
			onchange={(on: boolean) => void changeStartWithWindows(on)} />
	</div>

	<Button variant="primary" size="lg" onclick={() => void appWindow.destroy()}>Get started</Button>
</main>
