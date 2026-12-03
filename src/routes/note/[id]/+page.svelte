<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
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
	import { isTextField } from '#lib/browser-keys.ts';
	import { windowTitle } from '#lib/dashboard.ts';
	import { db } from '#lib/db.ts';
	import {
		createNote,
		getNote,
		layerAction,
		trashNote,
		updateNote,
		type Note,
		type NoteChanges,
		type NoteColor
	} from '#lib/notes.ts';
	import {
		debounce,
		openNoteWindow,
		otherLayer,
		savedPlacement,
		setNoteLayer,
		bringBack,
		scheduleWake,
		setNoteRaised,
		toScreen
	} from '#lib/note-window.ts';
	import { newNoteRect, placeNote, usableSize, type Rect } from '#lib/placement.ts';
	import { switchKind, type KindSwitch } from '#lib/rows.ts';
	import { loadSettings } from '#lib/settings.ts';
	import { announceChange, onNoteChanged } from '#lib/sync.ts';
	import { onTextSizeKey } from '#lib/text-size.ts';
	import RowEditor from '#lib/editor/RowEditor.svelte';
	import { historyFor, type Snapshot } from '#lib/editor/history.ts';
	import type { EditorHandle } from '#lib/editor/handle.ts';
	import NoteHeaderButton from '#lib/ui/NoteHeaderButton.svelte';
	import NoteMenu from '#lib/ui/NoteMenu.svelte';
	import NoteTitle from '#lib/ui/NoteTitle.svelte';
	import { dragsWindow, onHeaderSpace } from '#lib/ui/note-header.ts';
	import ResizeGrip from '#lib/ui/ResizeGrip.svelte';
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
	// Its "Hide until…" came (R-09): Rust's wake chore opened it.
	const woken = new URLSearchParams(location.search).has('wake');
	// Set when the app moves the window, so that move doesn't become its home.
	let movedByApp = false;
	let header: HTMLElement | undefined = $state();
	// The title's text field is open (a double-click, or More actions).
	let editingTitle = $state(false);
	let editor: EditorHandle | undefined = $state();
	// The last text/checklist switch, so switching straight back restores it.
	let lastSwitch: KindSwitch | null = null;
	// This note's undo steps, for as long as the window is open.
	const history = $derived(historyFor(params.id));
	// Where the caret was when Escape took you to the header, to go back to.
	let leftAt: Range | null = null;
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
		if (note) return persist({ content: note.content });
	}, 300);

	// Moves and resizes fire many events; save once the window settles.
	const saveGeometry = debounce(saveRect, 400);

	// The last rename's save. Hiding and Quit wait for it.
	let renaming: Promise<void> = Promise.resolve();

	// Before the window goes: a title still being typed (A-10) and a move made
	// just before (A-11) are saved. Leaving the field saves the title.
	async function finishUp() {
		if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
		await Promise.all([renaming, saveGeometry.flush()]);
	}

	// D-44: what Narrator and window lists call this window, once the title or
	// the first line stops changing. Rust opens it as "Note".
	const windowName = $derived(note ? windowTitle(note) : null);
	const nameWindow = debounce(() => {
		if (windowName) return appWindow.setTitle(windowName);
	}, 300);
	$effect(() => {
		if (windowName) nameWindow();
	});

	async function saveRect() {
		if (!note) return;
		// Minimised, the window is 160×28 at (-32000, -32000): not a size to keep (C-29).
		if (await appWindow.isMinimized()) return;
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
		const saved = savedPlacement(note);
		if (!saved) return null;
		const current = usableSize(saved, note.scale ?? 1);
		const home =
			note.homeX !== null && note.homeY !== null ? { x: note.homeX, y: note.homeY } : null;
		const screens = (await availableMonitors()).map(toScreen);
		return placeNote(current, home, screens);
	}

	async function moveTo(rect: Rect) {
		await appWindow.setPosition(new PhysicalPosition(rect.x, rect.y));
		await appWindow.setSize(new PhysicalSize(rect.width, rect.height));
	}

	async function isAt(rect: Rect): Promise<boolean> {
		const position = await appWindow.outerPosition();
		const size = await appWindow.innerSize();
		return (
			position.x === rect.x &&
			position.y === rect.y &&
			size.width === rect.width &&
			size.height === rect.height
		);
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
		await setNoteLayer(note.layer, wantsFocus);
		// A note on top is in front already.
		if (woken && note.layer === 'desktop') await bringBack();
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
			if (!payload) void saveContent.flush();
		});
		await onNoteChanged((id) => {
			// 'all': a restore or Empty Trash touched many notes at once. Reload
			// unless you've typed something here that isn't saved yet. Being
			// focused isn't enough to skip it: the Dashboard's save of what you
			// typed there arrives just after you click into this window.
			if ((id === params.id || id === 'all') && !saveContent.pending()) void reload();
		});
		// Alt+F4, or Close from the window menu: the same as × (hide and save),
		// instead of Tauri destroying the window with the note still "visible".
		await appWindow.onCloseRequested((event) => {
			event.preventDefault();
			void hide();
		});
		await listen('notes:hide-all', () => void hide());
		await listen('monitors:changed', () => void replace());
		// Quit and Restart to update: save now, before the app ends.
		// Rust waits for every window's answer, up to 2 s (C-15).
		await listen<number>('app:before-exit', ({ payload }) => {
			void Promise.all([saveContent.flush(), finishUp()]).finally(
				() => void invoke('exit_saved', { id: payload })
			);
		});

		if (wantsFocus) await appWindow.setFocus();
		// show() in setNoteLayer can focus the window before the focus listener
		// above existed, so no focus event came: here, and at launch when no
		// window of ours was in front to hand it back to. Ask instead, so the
		// first drag counts as yours and the header doesn't stay faded.
		focused = await appWindow.isFocused();
		// Raise a desktop note now so it opens in front.
		if (focused && note.layer === 'desktop') await setNoteRaised(true);
		if (isNew) {
			await tick();
			document.querySelector<HTMLElement>('[data-row-id]')?.focus();
		}
	}

	// Another window changed this note.
	async function reload() {
		const fresh = await getNote(db, params.id);
		if (!fresh || !fresh.visible || fresh.deletedAt !== null) {
			await appWindow.destroy();
			return;
		}
		// You typed while it was being read: that wins, as it does before (A-09).
		if (saveContent.pending()) return;
		if (fresh.layer !== note?.layer) await setNoteLayer(fresh.layer);
		const unchanged = note && fresh.content === note.content && fresh.kind === note.kind;
		// Its home counts too: targetRect() sends a note home when it can.
		const placed =
			!note ||
			(['x', 'y', 'width', 'height', 'homeX', 'homeY'] as const).every(
				(side) => fresh[side] === note?.[side]
			);
		note = fresh;
		// A restore gave it another place (C-27). A move of yours that hasn't
		// been saved yet wins, as typing does.
		if (!placed && !saveGeometry.pending()) {
			const rect = await targetRect();
			// In place already: no move would follow to clear movedByApp, and your
			// next drag would count as the app's (A-12).
			if (rect && !(await isAt(rect))) {
				movedByApp = true;
				await moveTo(rect);
			}
		}
		if (unchanged) return;
		// Remounting the editor drops the caret; put it back where it was.
		const at = editor?.caret() ?? null;
		revision += 1;
		if (at) {
			await tick();
			editor?.placeCaret(at);
		}
	}

	function contentChanged(content: string) {
		if (!note) return;
		note.content = content;
		saveContent();
	}

	async function toggleKind() {
		if (!note) return;
		const next = switchKind(note.id, note.content, note.kind, lastSwitch);
		history.record(
			{ content: note.content, kind: note.kind, caret: editor?.caret() ?? null },
			next,
			{ type: 'edit', row: -1, at: Date.now() }
		);
		lastSwitch = next.last;
		note.content = next.content;
		note.kind = next.kind;
		revision += 1;
		saveContent.cancel();
		await persist({ kind: next.kind, content: next.content });
	}

	// Undo or redo: load the step's content (and kind), then put the caret back.
	async function restore(snapshot: Snapshot) {
		if (!note) return;
		const kindChanged = snapshot.kind !== note.kind;
		note.content = snapshot.content;
		note.kind = snapshot.kind;
		lastSwitch = null;
		revision += 1;
		if (kindChanged) {
			saveContent.cancel();
			void persist({ kind: snapshot.kind, content: snapshot.content });
		} else {
			saveContent();
		}
		await tick();
		if (snapshot.caret) editor?.placeCaret(snapshot.caret);
	}

	// The note's own keys, anywhere in it. Ctrl+Z here is for outside the text
	// (the header, after a kind switch): the text handles its own and marks the
	// event, so it isn't done twice. So does the title's field (A-08).
	function onkeydown(event: KeyboardEvent) {
		if (onTextSizeKey(event)) return;
		if (!event.ctrlKey || event.altKey) return;
		if (event.code === 'KeyW' && !event.shiftKey) {
			// Ctrl+W hides the note, like ×.
			event.preventDefault();
			void hide();
		} else if (event.code === 'KeyP' && event.shiftKey) {
			event.preventDefault();
			void togglePin();
		} else if (
			(event.code === 'KeyZ' || event.code === 'KeyY') &&
			!event.defaultPrevented &&
			!isTextField(event.target)
		) {
			event.preventDefault();
			if (event.code === 'KeyY' || event.shiftKey) editor?.redo();
			else editor?.undo();
		}
	}

	async function pickColor(color: NoteColor) {
		if (!note) return;
		note.color = color;
		await persist({ color });
	}

	async function rename(title: string) {
		if (!note) return;
		note.title = title;
		renaming = persist({ title });
		await renaming;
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
		await finishUp();
		saveContent.cancel();
		await persist({ visible: false, content: note.content });
		await appWindow.destroy();
	}

	// "Hide until…" (R-09): hidden as × hides it, and Rust told when to bring
	// it back.
	async function hideUntil(at: number) {
		if (!note) return;
		await finishUp();
		saveContent.cancel();
		await persist({ visible: false, wakeAt: at, content: note.content });
		await scheduleWake(at);
		await appWindow.destroy();
	}

	async function moveToTrash() {
		if (!note) return;
		await finishUp();
		saveContent.cancel();
		await updateNote(db, params.id, { content: note.content });
		await trashNote(db, params.id);
		await announceChange(params.id);
		// Gone at once: the Trash is the undo (the Dashboard can restore it).
		await appWindow.destroy();
	}

	async function setHideCompleted(hideCompleted: boolean) {
		if (!note) return;
		note.hideCompleted = hideCompleted;
		await persist({ hideCompleted });
	}

	// A copy a little below and to the right, in its own window, with focus.
	async function duplicate() {
		if (!note) return;
		await saveContent.flush();
		const position = await appWindow.outerPosition();
		const size = await appWindow.innerSize();
		const scale = await appWindow.scaleFactor();
		const step = Math.round(24 * scale);
		const x = position.x + step;
		const y = position.y + step;
		const copy = await createNote(db, {
			kind: note.kind,
			content: note.content,
			color: note.color,
			layer: note.layer,
			hideCompleted: note.hideCompleted,
			title: note.title,
			x,
			y,
			width: size.width,
			height: size.height,
			scale,
			homeX: x,
			homeY: y
		});
		await announceChange(copy.id);
		await openNoteWindow(copy.id, true);
	}

	// Escape in the text: to the header's first button. Escape there: back.
	function toHeader() {
		const selection = getSelection();
		leftAt = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
		header?.querySelector<HTMLElement>('button')?.focus();
	}

	function onHeaderKeydown(event: KeyboardEvent) {
		// An open popover takes its own Escape.
		if (event.key !== 'Escape' || document.querySelector(':popover-open')) return;
		event.preventDefault();
		backToText();
	}

	// To where the caret was when you left the text, or the first row.
	function backToText() {
		const row = leftAt?.startContainer.parentElement?.closest<HTMLElement>('[data-row-id]');
		if (leftAt && row?.isConnected) {
			row.focus();
			getSelection()?.removeAllRanges();
			getSelection()?.addRange(leftAt);
		} else {
			document.querySelector<HTMLElement>('[data-row-id]')?.focus();
		}
	}

	// A press on the paper outside the text puts the caret in the nearest row.
	function onPaperMousedown(event: MouseEvent) {
		if (event.button !== 0) return;
		if ((event.target as Element).closest('[data-row-id], button, a')) return;
		event.preventDefault();
		editor?.focusNear(event.clientX, event.clientY);
	}

	// A setup that throws (the database is locked, say) would leave a hidden
	// webview behind: log why, and close the window (C-14).
	async function failed(error: unknown) {
		const reason =
			error instanceof Error
				? `${error.message}
${error.stack ?? ''}`
				: String(error);
		await invoke('report_error', { message: `Note ${params.id} couldn't open: ${reason}` }).catch(
			() => {}
		);
		await appWindow.destroy();
	}

	onMount(() => {
		setUp().catch(failed);
	});
</script>

<svelte:window {onkeydown} />

<div class="group h-screen p-2">
	{#if note}
		<!-- Settings' note opacity fades the whole note; it turns solid while the
		     pointer is over it or it has focus (!important beats the inline style).
		     Contrast themes drop the shadow, so the paper gets an edge (D-20). -->
		<article
			class="relative flex h-full flex-col overflow-hidden rounded-md bg-(--paper) text-note-ink shadow-note transition-opacity duration-150 selection-note group-hover:opacity-100! forced-colors:border forced-colors:border-[color:CanvasText]"
			style:--paper="var(--paper-{note.color})"
			style:opacity={focused ? undefined : 'var(--note-opacity, 1)'}>
			<!-- A press anywhere in the header but its buttons drags the window
			     once it moves; a double-click there opens the title (O-01).
			     Escape from a header button returns to the text. -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<header
				bind:this={header}
				{@attach dragsWindow(() => void appWindow.startDragging())}
				onkeydown={onHeaderKeydown}
				ondblclick={(event) => {
					if (onHeaderSpace(event)) editingTitle = true;
				}}
				class="grid h-5 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-1 bg-note-header px-0.5">
				<!-- DESIGN.md: the buttons fade in while the pointer is over the note
				     or the note has focus. The drag region always works. -->
				<div class={['flex justify-self-start', fade]}>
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
				<!-- The title, centred between the button groups (O-01). The sides
				     share the space evenly, so it's truly centred until it's too
				     long, when it slides towards the narrower side and then cuts off. -->
				<div class="flex min-w-0 justify-center">
					<NoteTitle
						title={note.title}
						bind:editing={editingTitle}
						onrename={(title: string) => void rename(title)}
						ondone={backToText} />
				</div>
				<div class={['flex gap-1 justify-self-end', fade]}>
					<!-- Says what a click does, like the Dashboard's layer button (D-34). -->
					<NoteHeaderButton label={layerAction(note.layer)} onclick={() => void togglePin()}>
						{#if note.layer === 'top'}
							<PinFillIcon class="size-3.5" />
						{:else}
							<PinIcon class="size-3.5" />
						{/if}
					</NoteHeaderButton>
					<!-- Colour lives in the menu; the header has no colour button. -->
					<NoteMenu
						color={{ value: note.color, onpick: (color: NoteColor) => void pickColor(color) }}
						title={{ has: note.title !== '', onedit: () => (editingTitle = true) }}
						completed={note.kind === 'checklist'
							? {
									hidden: note.hideCompleted,
									ontoggle: () => void setHideCompleted(!note?.hideCompleted)
								}
							: undefined}
						onduplicate={() => void duplicate()}
						onhideuntil={(at: number) => void hideUntil(at)}
						ontrash={() => void moveToTrash()} />
					<NoteHeaderButton label="Hide note" onclick={() => void hide()}>
						<MultiplyIcon class="size-3.5" />
					</NoteHeaderButton>
				</div>
			</header>
			<!-- A press on the paper is the mouse-only way to reach a row the
				     keyboard reaches with the arrows. -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				class="scrollbar-note flex-1 scroll-fade cursor-text overflow-auto px-3.5 pt-2 pb-3.5 type-note-body"
				onmousedown={onPaperMousedown}>
				{#key revision}
					<RowEditor
						bind:this={editor}
						kind={note.kind}
						content={note.content}
						onchange={contentChanged}
						onescape={toHeader}
						{history}
						onrestore={(snapshot: Snapshot) => void restore(snapshot)}
						hideCompleted={note.hideCompleted}
						onshowcompleted={() => void setHideCompleted(false)} />
				{/key}
			</div>
			<!-- Above the text and the scrollbar's end, and it fades with the
			     header buttons, so a note at rest stays clean (D-30). -->
			<ResizeGrip
				class={['absolute right-0 bottom-0 z-10', fade]}
				onresize={() => void appWindow.startResizeDragging('SouthEast')} />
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
