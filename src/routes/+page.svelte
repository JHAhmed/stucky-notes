<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
	import { listen } from '@tauri-apps/api/event';
	import { getCurrentWindow } from '@tauri-apps/api/window';
	import { innerWidth } from 'svelte/reactivity/window';
	import { isTextField } from '#lib/browser-keys.ts';
	import { dailyStatus, NO_DAILY, onDailyStatus, type DailyStatus } from '#lib/daily-backup.ts';
	import { db } from '#lib/db.ts';
	import {
		compactRows,
		filterNotes,
		focusAfterRemoval,
		isSort,
		sidebarCollapsed,
		placeNote,
		sortNotes,
		type Show,
		type Sort,
		type View
	} from '#lib/dashboard.ts';
	import {
		listNotes,
		listTrash,
		deleteForever,
		emptyTrash,
		restoreNote,
		trashNote,
		setPositions,
		updateNote,
		type Note,
		type NoteChanges,
		type NoteColor
	} from '#lib/notes.ts';
	import {
		closeNoteWindow,
		debounce,
		openNoteWindow,
		otherLayer,
		scheduleWake
	} from '#lib/note-window.ts';
	import { hotkeyWorks, keysOf } from '#lib/hotkey.ts';
	import { switchKind, type KindSwitch } from '#lib/rows.ts';
	import {
		DEFAULT_SETTINGS,
		loadSettings,
		onSettingsChanged,
		saveSetting,
		type EditableSetting,
		type Settings
	} from '#lib/settings.ts';
	import { announceChange, onNoteChanged } from '#lib/sync.ts';
	import { onTextSizeKey } from '#lib/text-size.ts';
	import { historyFor, type Snapshot } from '#lib/editor/history.ts';
	import { installUpdate, onUpdateStatus, updateStatus, type UpdateStatus } from '#lib/updates.ts';
	import Button from '#lib/ui/Button.svelte';
	import Dialog from '#lib/ui/Dialog.svelte';
	import Kbd from '#lib/ui/Kbd.svelte';
	import ListMenu from '#lib/ui/ListMenu.svelte';
	import NotePane from '#lib/ui/NotePane.svelte';
	import type { CaretKeeper } from '#lib/editor/handle.ts';
	import NoteList from '#lib/ui/NoteList.svelte';
	import SearchInput from '#lib/ui/SearchInput.svelte';
	import SettingsView from '#lib/ui/SettingsView.svelte';
	import ShortcutsDialog from '#lib/ui/ShortcutsDialog.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Sidebar from '#lib/ui/Sidebar.svelte';
	import Toast from '#lib/ui/Toast.svelte';

	const appWindow = getCurrentWindow();
	let view: View = $state('notes');
	let settings: Settings = $state({ ...DEFAULT_SETTINGS });
	// Whether Windows let the app have the new-note keys. Asked again whenever
	// they change, since Settings saves new keys only once they work.
	let hotkeyTaken = $state(false);
	$effect(() => {
		void settings.hotkey;
		void hotkeyWorks().then((works) => (hotkeyTaken = !works));
	});
	let update: UpdateStatus = $state({ state: 'unknown' });
	let daily: DailyStatus = $state(NO_DAILY);
	// Your own choice, remembered on this PC.
	let collapsedByYou = $state(readCollapsed());
	const width = $derived(innerWidth.current ?? 1040);

	let notes: Note[] = $state([]);
	let trash: Note[] = $state([]);
	let show: Show = $state('all');
	// Remembered on this PC. The colour filter isn't, so the list never opens
	// filtered by a choice you've forgotten.
	let sort: Sort = $state(readSort());
	let color: NoteColor | null = $state(null);
	let query = $state('');
	let search: HTMLInputElement | undefined = $state();
	let now = $state(Date.now());
	// Nothing shows until the tray's view is known and the first load is in,
	// so the Dashboard never flashes Notes before Settings, or "make your
	// first note" before your notes arrive. Slow: skeleton rows after 150ms.
	let viewKnown = $state(false);
	let loaded = $state(false);
	let slow = $state(false);

	let selectedId: string | null = $state(null);
	let shortcutsOpen = $state(false);
	// Bumped to remount the pane's editor with content another window saved.
	let revision = $state(0);
	// Text typed in the pane and not saved yet. It carries its note's id, so a
	// reload or a new selection before the save can't lose or misplace it.
	let draft: { id: string; content: string } | null = null;
	// The last text/checklist switch, so switching straight back restores it.
	let lastSwitch: KindSwitch | null = null;
	let pane: CaretKeeper | undefined = $state();
	// "Moved to Trash · Undo" after the list's Trash button. key restarts the
	// toast's time when another note follows.
	let trashed: { note: Note; wasSelected: boolean; key: number } | null = $state(null);

	const selected = $derived(
		(view === 'notes' ? notes : trash).find((note) => note.id === selectedId)
	);
	const paneOpen = $derived(selected !== undefined);
	const collapsed = $derived(sidebarCollapsed(collapsedByYou, paneOpen, width));

	// The Trash keeps its own order: newest deleted first.
	const rows = $derived(
		view === 'notes'
			? sortNotes(filterNotes(notes, show, query, color), sort)
			: filterNotes(trash, 'all', query)
	);
	const compact = $derived(compactRows(width, paneOpen));

	function readCollapsed(): boolean {
		try {
			return localStorage.getItem('sidebar-collapsed') === 'true';
		} catch {
			return false;
		}
	}

	function readSort(): Sort {
		try {
			const saved = localStorage.getItem('dashboard-sort');
			return isSort(saved) ? saved : 'edited';
		} catch {
			return 'edited';
		}
	}

	function setSort(next: Sort) {
		sort = next;
		try {
			localStorage.setItem('dashboard-sort', next);
		} catch {
			// Storage blocked: the choice lasts until the window closes.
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

	async function load() {
		const [freshNotes, freshTrash] = await Promise.all([listNotes(db), listTrash(db)]);
		// Keep text typed in the pane that isn't saved yet.
		const pending = draft;
		const typed = pending && freshNotes.find((note) => note.id === pending.id);
		if (pending && typed) typed.content = pending.content;
		notes = freshNotes;
		trash = freshTrash;
		now = Date.now();
	}

	// Save, then tell the other windows.
	async function persist(id: string, changes: NoteChanges) {
		await updateNote(db, id, changes);
		await announceChange(id);
	}

	const saveContent = debounce(() => {
		if (!draft) return;
		const saving = draft;
		// Kept until it's written: a reload meanwhile could read the older row
		// (A-09). Typing more makes a new draft, which stays.
		return persist(saving.id, { content: saving.content }).finally(() => {
			if (draft === saving) draft = null;
		});
	}, 300);

	function select(note: Note) {
		void saveContent.flush();
		selectedId = selectedId === note.id ? null : note.id;
	}

	function closePane() {
		void saveContent.flush();
		selectedId = null;
	}

	// D-39: focus never drops to the top of the page. After the list changes,
	// it goes to a row (found by its data-note-id), or to search if none is left.
	async function focusRow(id: string | null) {
		await tick();
		const row = id && document.querySelector(`li[data-note-id="${CSS.escape(id)}"] > button`);
		if (row instanceof HTMLElement) row.focus();
		else search?.focus();
	}

	// The pane's × or Escape: back to the row that was open.
	function closePaneToRow() {
		const id = selectedId;
		closePane();
		void focusRow(id);
	}

	function showView(next: View) {
		closePane();
		trashed = null;
		view = next;
	}

	// The sidebar's "Daily backup failed": its row in Settings says why. Focus
	// scrolls it into view.
	async function showDailyBackup() {
		showView('settings');
		await tick();
		document.querySelector<HTMLElement>('[data-daily-backup]')?.focus();
	}

	// The tray's Settings item asks Rust for a view; Rust holds it until we take
	// it.
	async function takeView() {
		const wanted = await invoke<string | null>('take_view');
		if (wanted === 'notes' || wanted === 'trash' || wanted === 'settings') showView(wanted);
	}

	async function changeSetting<K extends EditableSetting>(key: K, value: Settings[K]) {
		settings[key] = value;
		await saveSetting(key, value);
		// The title bars and other native parts follow the theme through Rust.
		if (key === 'theme') await invoke('set_theme', { theme: value });
	}

	function contentChanged(content: string) {
		if (!selected) return;
		selected.content = content;
		draft = { id: selected.id, content };
		saveContent();
	}

	async function toggleKind() {
		if (!selected) return;
		const next = switchKind(selected.id, selected.content, selected.kind, lastSwitch);
		historyFor(selected.id).record(
			{ content: selected.content, kind: selected.kind, caret: pane?.caret() ?? null },
			next,
			{ type: 'edit', row: -1, at: Date.now() }
		);
		lastSwitch = next.last;
		selected.content = next.content;
		selected.kind = next.kind;
		revision += 1;
		// The converted content goes in this write.
		saveContent.cancel();
		draft = null;
		await persist(selected.id, { kind: next.kind, content: next.content });
	}

	// Undo or redo in the pane: load the step, then put the caret back.
	async function restoreStep(snapshot: Snapshot) {
		if (!selected) return;
		const { id } = selected;
		const kindChanged = snapshot.kind !== selected.kind;
		selected.content = snapshot.content;
		selected.kind = snapshot.kind;
		lastSwitch = null;
		revision += 1;
		if (kindChanged) {
			saveContent.cancel();
			draft = null;
			void persist(id, { kind: snapshot.kind, content: snapshot.content });
		} else {
			draft = { id, content: snapshot.content };
			saveContent();
		}
		await tick();
		if (snapshot.caret) pane?.placeCaret(snapshot.caret);
	}

	// Another window saved: remount the pane's editor with the new content,
	// unless you've typed something in it that isn't saved yet. Being focused
	// isn't enough to skip it: a note window's save of what you typed there
	// arrives just after you click back into the Dashboard.
	async function refreshPane() {
		if (draft) return;
		const at = pane?.caret() ?? null;
		revision += 1;
		if (at) {
			await tick();
			pane?.placeCaret(at);
		}
	}

	async function pickColor(color: NoteColor) {
		if (!selected) return;
		selected.color = color;
		await persist(selected.id, { color });
	}

	async function rename(title: string) {
		if (!selected) return;
		selected.title = title;
		await persist(selected.id, { title });
	}

	async function setHideCompleted(hideCompleted: boolean) {
		if (!selected) return;
		selected.hideCompleted = hideCompleted;
		await persist(selected.id, { hideCompleted });
	}

	// A double-click on a row, or the pane's Bring to front: the note's window,
	// forward, made visible first if it was hidden.
	async function bringToFront(note: Note) {
		if (!note.visible) {
			await updateNote(db, note.id, { visible: true });
			await announceChange(note.id);
		}
		await openNoteWindow(note.id, true);
		await load();
	}

	// Show opens the note's window and brings it forward; Hide closes it.
	async function toggleVisible(note: Note) {
		const visible = !note.visible;
		await updateNote(db, note.id, { visible });
		await (visible ? openNoteWindow(note.id, true) : closeNoteWindow(note.id));
		await announceChange(note.id);
		await load();
	}

	// "Hide until…" (R-09), from the pane's More actions: hidden as the eye
	// hides it, and Rust told when to bring it back.
	async function hideUntil(note: Note, at: number) {
		await updateNote(db, note.id, { visible: false, wakeAt: at });
		await closeNoteWindow(note.id);
		await announceChange(note.id);
		await scheduleWake(at);
		await load();
	}

	// An open note window follows when it hears the change.
	// Your order (L-02): the new place on screen first, then saved. Only the
	// Dashboard shows positions, so no other window needs telling.
	async function move(id: string, to: number) {
		const positions = placeNote(
			notes,
			rows.map((row) => row.id),
			id,
			to
		);
		if (positions.size === 0) return;
		notes = notes.map((note) => {
			const position = positions.get(note.id);
			return position === undefined ? note : { ...note, position };
		});
		await setPositions(db, positions);
	}

	async function toggleLayer(note: Note) {
		await updateNote(db, note.id, { layer: otherLayer(note.layer) });
		await announceChange(note.id);
		await load();
	}

	async function moveToTrash(note: Note) {
		const next = focusAfterRemoval(
			rows.map((row) => row.id),
			note.id
		);
		const wasSelected = note.id === selectedId;
		if (wasSelected) closePane();
		await closeNoteWindow(note.id);
		await trashNote(db, note.id);
		await announceChange(note.id);
		await load();
		trashed = { note, wasSelected, key: (trashed?.key ?? 0) + 1 };
		await focusRow(next);
	}

	// Undo: the note comes back as it was, and so does its pane.
	async function undoTrash() {
		const target = trashed;
		trashed = null;
		if (!target) return;
		await restore(target.note);
		if (target.wasSelected) selectedId = target.note.id;
	}

	// The Trash's Restore (its row or its pane): the note leaves the list.
	async function restoreFromTrash(note: Note) {
		const next = focusAfterRemoval(
			rows.map((row) => row.id),
			note.id
		);
		if (note.id === selectedId) closePane();
		await restore(note);
		await focusRow(next);
	}

	async function restore(note: Note) {
		await restoreNote(db, note.id);
		// A restored note comes back as it was: visible notes reopen.
		if (note.visible) await openNoteWindow(note.id);
		await announceChange(note.id);
		await load();
	}

	// Delete forever and Empty Trash wait here for the dialog's answer.
	let confirming: { kind: 'one'; note: Note } | { kind: 'all' } | null = $state(null);

	async function confirmed() {
		const target = confirming;
		// Cleared first, so the dialog's close doesn't count as a cancel.
		confirming = null;
		if (!target) return;
		let next: string | null = null;
		if (target.kind === 'one') {
			next = focusAfterRemoval(
				rows.map((row) => row.id),
				target.note.id
			);
			if (target.note.id === selectedId) closePane();
			await deleteForever(db, target.note.id);
		} else {
			closePane();
			await emptyTrash(db);
		}
		await announceChange('all');
		await load();
		await focusRow(next);
	}

	// event.code, so the keys work with Caps Lock on and on any layout.
	function onkeydown(event: KeyboardEvent) {
		if (onTextSizeKey(event)) return;
		const ctrlOnly = event.ctrlKey && !event.altKey && !event.shiftKey;
		if (ctrlOnly && event.code === 'KeyF') {
			event.preventDefault();
			search?.focus();
		} else if (ctrlOnly && event.code === 'KeyN') {
			event.preventDefault();
			void invoke('create_note');
		} else if (
			ctrlOnly &&
			event.code === 'KeyZ' &&
			trashed &&
			!event.defaultPrevented &&
			!isTextField(event.target)
		) {
			// Ctrl+Z in the pane or search undoes there, not the Trash.
			event.preventDefault();
			void undoTrash();
		} else if (ctrlOnly && event.code === 'Slash') {
			event.preventDefault();
			shortcutsOpen = true;
		} else if (event.key === 'Escape' && selectedId && !confirming && !shortcutsOpen) {
			// With a dialog open, Escape only closes the dialog.
			closePaneToRow();
		}
	}

	// "Just now" becomes "1 min ago" without a reload, and "today" stays today
	// while the Dashboard is left open (D-27). Skipped while it's hidden.
	onMount(() => {
		const tickNow = () => {
			if (!document.hidden) now = Date.now();
		};
		const clock = setInterval(tickNow, 60_000);
		window.addEventListener('focus', tickNow);
		return () => {
			clearInterval(clock);
			window.removeEventListener('focus', tickNow);
		};
	});

	onMount(() => {
		const slowTimer = setTimeout(() => (slow = true), 150);
		void load().finally(() => {
			loaded = true;
			clearTimeout(slowTimer);
		});
		void loadSettings().then((saved) => (settings = saved));
		void takeView().finally(() => (viewKnown = true));
		void updateStatus().then((status) => (update = status));
		void dailyStatus().then((status) => (daily = status));
		const stops = [
			onSettingsChanged((changes) => Object.assign(settings, changes)),
			onUpdateStatus((status) => (update = status)),
			onDailyStatus((status) => (daily = status)),
			// Quit and Restart to update: save what's typed in the pane first.
			// Rust waits for every window's answer, up to 2 s (C-15).
			listen<number>('app:before-exit', ({ payload }) => {
				void saveContent.flush().finally(() => void invoke('exit_saved', { id: payload }));
			}),
			listen('dashboard:view', () => void takeView()),
			onNoteChanged((id) => {
				// Another window changed something: refresh the list, and the pane
				// if it shows that note.
				void load().then(() => {
					if (id === selectedId || id === 'all') void refreshPane();
				});
			}),
			appWindow.onFocusChanged(({ payload }) => {
				// Never hold unsaved text while another window might edit the note.
				if (!payload) void saveContent.flush();
			})
		];
		return () => {
			clearTimeout(slowTimer);
			void saveContent.flush();
			for (const stop of stops) void stop.then((unlisten) => unlisten());
		};
	});
</script>

<svelte:window {onkeydown} />

<div class="flex h-screen bg-canvas text-ink">
	<Sidebar
		{view}
		{collapsed}
		noteCount={notes.length}
		trashCount={trash.length}
		hotkey={settings.hotkey}
		hotkeyWorks={!hotkeyTaken}
		{update}
		backupFailed={daily.problem !== null}
		onview={showView}
		ontoggle={toggleSidebar}
		onnew={() => void invoke('create_note')}
		onupdate={() => void installUpdate()}
		onbackup={() => void showDailyBackup()}
		onhelp={() => (shortcutsOpen = true)} />
	<main class="mr-3 mb-3 flex min-w-0 flex-1 gap-3 pt-3">
		{#if !viewKnown}
			<!-- A moment: the tray may have asked for Settings. -->
		{:else if view === 'settings'}
			<SettingsView
				{settings}
				{update}
				{daily}
				onupdate={() => void installUpdate()}
				oncheck={(status: UpdateStatus) => (update = status)}
				onshortcuts={() => (shortcutsOpen = true)}
				onchange={(key, value) => void changeSetting(key, value)}
				onrestored={() => void load()} />
		{:else}
			<!-- @container: the search field folds by the card's width (SearchInput). -->
			<section
				class="@container relative flex min-w-0 flex-1 flex-col rounded-lg bg-surface shadow-card">
				<header
					class="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-hairline px-5 @max-[400px]:gap-3 @max-[400px]:px-4">
					<!-- Never truncated: the search field gives way first. -->
					<h1 class="shrink-0 type-title">{view === 'notes' ? 'Notes' : 'Trash'}</h1>
					<div class="flex min-w-0 flex-1 items-center justify-end gap-2">
						<SearchInput bind:value={query} bind:input={search} />
						{#if view === 'trash' && trash.length > 0}
							<Button variant="danger" onclick={() => (confirming = { kind: 'all' })}>
								Empty Trash
							</Button>
						{/if}
						{#if view === 'notes'}
							<Segmented
								label="Show"
								bind:value={show}
								options={[
									{ value: 'all', label: 'All' },
									{ value: 'visible', label: 'Visible' },
									{ value: 'hidden', label: 'Hidden' }
								]} />
							<ListMenu
								{sort}
								{color}
								onsort={setSort}
								oncolor={(next: NoteColor | null) => (color = next)} />
						{/if}
					</div>
				</header>
				{#if !loaded}
					{#if slow}
						<ul aria-hidden="true">
							{#each [0.4, 0.55, 0.3] as length, i (i)}
								<li class="flex h-13 items-center gap-3.5 border-b border-hairline pl-5">
									<span class="size-3 rounded-xs bg-fill"></span>
									<span class="h-3 rounded-xs bg-fill" style:width="{length * 100}%"></span>
								</li>
							{/each}
						</ul>
					{/if}
				{:else if rows.length > 0}
					<NoteList
						{rows}
						{selectedId}
						{compact}
						{now}
						inTrash={view === 'trash'}
						reorderable={view === 'notes' && sort === 'position'}
						onselect={select}
						onshow={(note: Note) => void bringToFront(note)}
						onvisible={(note: Note) => void toggleVisible(note)}
						onlayer={(note: Note) => void toggleLayer(note)}
						ontrash={(note: Note) => void moveToTrash(note)}
						onrestore={(note: Note) => void restoreFromTrash(note)}
						ondelete={(note: Note) => (confirming = { kind: 'one', note })}
						onmove={(id: string, to: number) => void move(id, to)} />
				{:else}
					<p class="m-auto flex items-center gap-1.5 px-6 text-center type-body text-ink-muted">
						{#if query.trim()}
							No notes match "{query.trim()}".
						{:else if view === 'trash'}
							Notes you move to the Trash appear here.
						{:else if notes.length === 0 && hotkeyTaken}
							Click New note to make your first note.
						{:else if notes.length === 0}
							Press <Kbd keys={keysOf(settings.hotkey)} /> to make your first note.
						{:else if color}
							No {show === 'all' ? '' : `${show} `}{color} notes.
						{:else}
							No {show} notes.
						{/if}
					</p>
				{/if}
				{#if trashed}
					{#key trashed.key}
						<Toast
							message="Moved to Trash"
							action="Undo"
							onaction={() => void undoTrash()}
							ondone={() => (trashed = null)} />
					{/key}
				{/if}
			</section>
			{#if selected}
				<NotePane
					bind:this={pane}
					note={selected}
					{revision}
					readonly={view === 'trash'}
					oncontent={contentChanged}
					onrestore={(snapshot: Snapshot) => void restoreStep(snapshot)}
					ontogglekind={() => void toggleKind()}
					onpickcolor={(color: NoteColor) => void pickColor(color)}
					onrename={(title: string) => void rename(title)}
					onhidecompleted={(hide: boolean) => void setHideCompleted(hide)}
					onfront={() => {
						if (selected) void bringToFront(selected);
					}}
					onhideuntil={(at: number) => {
						if (selected) void hideUntil(selected, at);
					}}
					onclose={closePaneToRow}
					onuntrash={() => {
						if (selected) void restoreFromTrash(selected);
					}} />
			{/if}
		{/if}
	</main>
</div>

<!-- The toast's announcement. A live region has to exist before its text
     changes, so this one is always here. -->
<p class="sr-only" role="status">{trashed ? 'Moved to Trash. Press Ctrl Z to undo.' : ''}</p>

<ShortcutsDialog
	open={shortcutsOpen}
	hotkey={settings.hotkey}
	onclose={() => (shortcutsOpen = false)} />

<Dialog
	open={confirming !== null}
	title={confirming?.kind === 'all' ? 'Empty the Trash?' : 'Delete this note forever?'}
	body={confirming?.kind === 'all'
		? `${trash.length === 1 ? 'The note' : `All ${trash.length} notes`} in the Trash will be deleted. This can't be undone.`
		: "It will be deleted, and this can't be undone."}
	confirm={confirming?.kind === 'all' ? 'Empty Trash' : 'Delete forever'}
	onconfirm={() => void confirmed()}
	oncancel={() => (confirming = null)} />
