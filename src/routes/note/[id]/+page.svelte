<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { listen } from '@tauri-apps/api/event';
	import {
		availableMonitors,
		cursorPosition,
		getCurrentWindow,
		monitorFromPoint,
		PhysicalPosition,
		PhysicalSize,
		primaryMonitor
	} from '@tauri-apps/api/window';
	import { db } from '#lib/db.ts';
	import {
		createNote,
		getNote,
		trashNote,
		updateNote,
		type Note,
		type NoteChanges,
		type NoteColor
	} from '#lib/notes.ts';
	import {
		debounce,
		otherLayer,
		savedPlacement,
		setNoteLayer,
		setNoteRaised,
		toScreen
	} from '#lib/note-window.ts';
	import { newNoteRect, placeNote, type Rect } from '#lib/placement.ts';
	import { convertContent } from '#lib/rows.ts';
	import { loadSettings } from '#lib/settings.ts';
	import { announceChange, onNoteChanged } from '#lib/sync.ts';
	import RowEditor from '#lib/editor/RowEditor.svelte';
	import NoteHeaderButton from '#lib/ui/NoteHeaderButton.svelte';
	import ColorPicker from '#lib/ui/ColorPicker.svelte';
	import NoteMenu from '#lib/ui/NoteMenu.svelte';
	import NoteTextIcon from '~icons/mage/note-text';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import PinIcon from '~icons/mage/pin';
	import PinFillIcon from '~icons/mage/pin-fill';
	import MultiplyIcon from '~icons/mage/multiply';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const appWindow = getCurrentWindow();
	let note: Note | null = $state(null);
	let focused = $state(false);
	// Bumped to remount the editor with fresh content.
	let revision = $state(0);
	// Rust opens a brand-new note's window with "?new" (Ctrl+Alt+N, the tray).
	const isNew = new URLSearchParams(location.search).has('new');
	// "?focus": opened on purpose (the Dashboard's Open), so come forward.
	const wantsFocus = isNew || new URLSearchParams(location.search).has('focus');
	// Set when the app moves the window, so that move doesn't become its home.
	let movedByApp = false;
	// Both header button groups fade together.
	const fade = $derived([
		'transition-opacity duration-150',
		focused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
	]);

	// Save, then tell the other windows.
	async function persist(changes: NoteChanges) {
		await updateNote(db, params.id, changes);
		await announceChange(params.id);
	}

	const saveContent = debounce(() => {
		if (note) void persist({ content: note.content });
	}, 300);

	// Moves and resizes fire many events; save once the window settles.
	const saveGeometry = debounce(() => void saveRect(), 400);

	async function saveRect() {
		if (!note) return;
		const position = await appWindow.outerPosition();
		const size = await appWindow.innerSize();
		const scale = await appWindow.scaleFactor();
		const rect = { x: position.x, y: position.y, width: size.width, height: size.height, scale };
		// A move while the note has focus is you dragging it, so that spot becomes
		// its home. Moves by the app or by Windows (a monitor going away) don't.
		const byYou = focused && !movedByApp;
		movedByApp = false;
		const changes: NoteChanges = byYou ? { ...rect, homeX: rect.x, homeY: rect.y } : rect;
		Object.assign(note, changes);
		await updateNote(db, params.id, changes);
	}

	// Home if it's reachable, else where it was, else rescued onto a screen.
	async function targetRect(): Promise<Rect | null> {
		if (!note) return null;
		const current = savedPlacement(note);
		if (!current) return null;
		const home =
			note.homeX !== null && note.homeY !== null ? { x: note.homeX, y: note.homeY } : null;
		const screens = (await availableMonitors()).map(toScreen);
		return placeNote(current, home, screens);
	}

	async function moveTo(rect: Rect) {
		await appWindow.setPosition(new PhysicalPosition(rect.x, rect.y));
		await appWindow.setSize(new PhysicalSize(rect.width, rect.height));
	}

	// A monitor came or went (Rust's watcher): go home, or get rescued.
	async function replace() {
		const rect = await targetRect();
		if (!rect) return;
		const position = await appWindow.outerPosition();
		if (position.x === rect.x && position.y === rect.y) return;
		movedByApp = true;
		await moveTo(rect);
	}

	// A new note: save it where the cursor is, on the cursor's monitor, in the
	// colour and layer Settings picked.
	async function createAtCursor(): Promise<Note> {
		const settings = await loadSettings();
		const defaults = { color: settings.defaultColor, layer: settings.defaultLayer };
		const cursor = await cursorPosition();
		const monitor = (await monitorFromPoint(cursor.x, cursor.y)) ?? (await primaryMonitor());
		if (!monitor) return createNote(db, defaults, Date.now(), params.id);
		const screen = toScreen(monitor);
		const rect = newNoteRect(cursor, screen);
		return createNote(
			db,
			{ ...defaults, ...rect, scale: screen.scale, homeX: rect.x, homeY: rect.y },
			Date.now(),
			params.id
		);
	}

	// Rust opened this window hidden. Put it in place, then show it.
	async function setUp() {
		note = await getNote(db, params.id);
		if (!note && isNew) {
			note = await createAtCursor();
			await announceChange(params.id);
		}
		if (!note || !note.visible || note.deletedAt !== null) {
			await appWindow.destroy();
			return;
		}

		const saved = savedPlacement(note);
		const rect = await targetRect();
		if (rect) await moveTo(rect);
		await setNoteLayer(note.layer);
		// Rescued: remember where it is now (its home stays as it was).
		const moved =
			rect &&
			saved &&
			(rect.x !== saved.x ||
				rect.y !== saved.y ||
				rect.width !== saved.width ||
				rect.height !== saved.height);
		if (moved) await saveRect();

		// These listeners live as long as the window, so they're never removed.
		await appWindow.onMoved(saveGeometry);
		await appWindow.onResized(saveGeometry);
		await appWindow.onFocusChanged(({ payload }) => {
			focused = payload;
			if (note?.layer === 'desktop') void setNoteRaised(payload);
			// Never hold unsaved text while another window might edit this note.
			if (!payload) saveContent.flush();
		});
		await onNoteChanged((id) => {
			// 'all': a restore or Empty Trash touched many notes at once.
			if ((id === params.id || id === 'all') && !focused) void reload();
		});
		await listen('notes:hide-all', () => void hide());
		await listen('monitors:changed', () => void replace());
		// Quit and Restart to update: save now, before the app ends.
		await listen('app:before-exit', () => {
			saveContent.flush();
			saveGeometry.flush();
		});

		if (wantsFocus) {
			await appWindow.setFocus();
			// show() in setNoteLayer usually focused the window already, before
			// the listener above existed, so setFocus() fires no focus event.
			// Don't wait for one: raise a desktop note now so it opens in front.
			focused = await appWindow.isFocused();
			if (note.layer === 'desktop') await setNoteRaised(true);
			if (isNew) {
				await tick();
				document.querySelector<HTMLElement>('[data-row-id]')?.focus();
			}
		}
	}

	// Another window changed this note.
	async function reload() {
		const fresh = await getNote(db, params.id);
		if (!fresh || !fresh.visible || fresh.deletedAt !== null) {
			await appWindow.destroy();
			return;
		}
		if (fresh.layer !== note?.layer) await setNoteLayer(fresh.layer);
		note = fresh;
		revision += 1;
	}

	function contentChanged(content: string) {
		if (!note) return;
		note.content = content;
		saveContent();
	}

	async function toggleKind() {
		if (!note) return;
		const kind = note.kind === 'text' ? 'checklist' : 'text';
		note.content = convertContent(note.content, note.kind, kind);
		note.kind = kind;
		revision += 1;
		saveContent.cancel();
		await persist({ kind, content: note.content });
	}

	async function pickColor(color: NoteColor) {
		if (!note) return;
		note.color = color;
		await persist({ color });
	}

	async function togglePin() {
		if (!note) return;
		const layer = otherLayer(note.layer);
		await setNoteLayer(layer);
		// Pinning to the desktop while you're using the note shouldn't drop it
		// under everything until you click away.
		if (layer === 'desktop' && focused) await setNoteRaised(true);
		note.layer = layer;
		await persist({ layer });
	}

	// × hides the note: it stays in the Dashboard, and its window is destroyed
	// so it stops using memory. Unsaved text goes in the same write.
	async function hide() {
		if (!note) return;
		saveContent.cancel();
		await persist({ visible: false, content: note.content });
		await appWindow.destroy();
	}

	async function moveToTrash() {
		if (!note) return;
		saveContent.cancel();
		await updateNote(db, params.id, { content: note.content });
		await trashNote(db, params.id);
		await announceChange(params.id);
		await appWindow.destroy();
	}

	onMount(() => {
		void setUp();
	});
</script>

<div class="group h-screen p-2">
	{#if note}
		<!-- Settings' note opacity fades the whole note; it turns solid while the
		     pointer is over it or it has focus (!important beats the inline style). -->
		<article
			class="flex h-full flex-col overflow-hidden rounded-md bg-(--paper) text-note-ink shadow-note transition-opacity duration-150 group-hover:opacity-100!"
			style:--paper="var(--paper-{note.color})"
			style:opacity={focused ? undefined : 'var(--note-opacity, 1)'}>
			<!-- "deep": a press anywhere in the header drags the window; the
			     buttons inside still click. -->
			<header
				data-tauri-drag-region="deep"
				class="flex h-5.5 shrink-0 items-center justify-between bg-note-header px-0.5">
				<!-- DESIGN.md: the buttons fade in while the pointer is over the note
				     or the note has focus. The drag region always works. -->
				<div class={['flex', fade]}>
					<NoteHeaderButton
						label={note.kind === 'text' ? 'Switch to checklist' : 'Switch to text'}
						onclick={() => void toggleKind()}>
						{#if note.kind === 'text'}
							<NoteTextIcon class="size-3.5" />
						{:else}
							<ChecklistNoteIcon class="size-3.5" />
						{/if}
					</NoteHeaderButton>
				</div>
				<div class={['flex gap-0.5', fade]}>
					<ColorPicker value={note.color} onpick={(color: NoteColor) => void pickColor(color)} />
					<NoteHeaderButton
						label="Keep on top"
						aria-pressed={note.layer === 'top'}
						onclick={() => void togglePin()}>
						{#if note.layer === 'top'}
							<PinFillIcon class="size-3.5" />
						{:else}
							<PinIcon class="size-3.5" />
						{/if}
					</NoteHeaderButton>
					<NoteMenu ontrash={() => void moveToTrash()} />
					<NoteHeaderButton label="Hide" onclick={() => void hide()}>
						<MultiplyIcon class="size-3.5" />
					</NoteHeaderButton>
				</div>
			</header>
			<div class="scrollbar-note flex-1 overflow-auto px-3.5 pt-2 pb-3.5 type-note-body">
				{#key revision}
					<RowEditor kind={note.kind} content={note.content} onchange={contentChanged} />
				{/key}
			</div>
		</article>
	{/if}
</div>

<style>
	/* The window is transparent; only the paper should show. */
	:global(html),
	:global(body) {
		background: transparent;
	}
</style>
