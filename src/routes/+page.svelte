<script lang="ts">
	import { onMount } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
	import { listen } from '@tauri-apps/api/event';
	import { getCurrentWindow } from '@tauri-apps/api/window';
	import { innerWidth } from 'svelte/reactivity/window';
	import { db } from '#lib/db.ts';
	import {
		compactRows,
		filterNotes,
		sidebarCollapsed,
		type Show,
		type View
	} from '#lib/dashboard.ts';
	import {
		listNotes,
		listTrash,
		deleteForever,
		emptyTrash,
		restoreNote,
		trashNote,
		updateNote,
		type Note,
		type NoteChanges,
		type NoteColor
	} from '#lib/notes.ts';
	import { closeNoteWindow, debounce, openNoteWindow } from '#lib/note-window.ts';
	import { keysOf } from '#lib/hotkey.ts';
	import { convertContent } from '#lib/rows.ts';
	import {
		DEFAULT_SETTINGS,
		loadSettings,
		onSettingsChanged,
		saveSetting,
		type EditableSetting,
		type Settings
	} from '#lib/settings.ts';
	import { announceChange, onNoteChanged } from '#lib/sync.ts';
	import Button from '#lib/ui/Button.svelte';
	import Dialog from '#lib/ui/Dialog.svelte';
	import Kbd from '#lib/ui/Kbd.svelte';
	import NotePane from '#lib/ui/NotePane.svelte';
	import NoteRow from '#lib/ui/NoteRow.svelte';
	import SearchInput from '#lib/ui/SearchInput.svelte';
	import SettingsView from '#lib/ui/SettingsView.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Sidebar from '#lib/ui/Sidebar.svelte';

	const appWindow = getCurrentWindow();
	let view: View = $state('notes');
	let settings: Settings = $state({ ...DEFAULT_SETTINGS });
	// Your own choice, remembered on this PC.
	let collapsedByYou = $state(readCollapsed());
	const width = $derived(innerWidth.current ?? 1040);

	let notes: Note[] = $state([]);
	let trash: Note[] = $state([]);
	let show: Show = $state('all');
	let query = $state('');
	let search: HTMLInputElement | undefined = $state();
	let now = $state(Date.now());

	let selectedId: string | null = $state(null);
	// Bumped to remount the pane's editor with content another window saved.
	let revision = $state(0);
	let focused = $state(true);
	// Text typed in the pane and not saved yet. It carries its note's id, so a
	// reload or a new selection before the save can't lose or misplace it.
	let draft: { id: string; content: string } | null = null;

	const selected = $derived(
		(view === 'notes' ? notes : trash).find((note) => note.id === selectedId)
	);
	const paneOpen = $derived(selected !== undefined);
	const collapsed = $derived(sidebarCollapsed(collapsedByYou, paneOpen, width));

	const rows = $derived(
		view === 'notes' ? filterNotes(notes, show, query) : filterNotes(trash, 'all', query)
	);
	const compact = $derived(compactRows(width, paneOpen));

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
		const { id, content } = draft;
		draft = null;
		void persist(id, { content });
	}, 300);

	function select(note: Note) {
		saveContent.flush();
		selectedId = selectedId === note.id ? null : note.id;
	}

	function closePane() {
		saveContent.flush();
		selectedId = null;
	}

	function showView(next: View) {
		closePane();
		view = next;
	}

	// The tray's Settings item asks Rust for a view; Rust holds it until we take it.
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
		const kind = selected.kind === 'text' ? 'checklist' : 'text';
		selected.content = convertContent(selected.content, selected.kind, kind);
		selected.kind = kind;
		revision += 1;
		// The converted content goes in this write.
		saveContent.cancel();
		draft = null;
		await persist(selected.id, { kind, content: selected.content });
	}

	async function pickColor(color: NoteColor) {
		if (!selected) return;
		selected.color = color;
		await persist(selected.id, { color });
	}

	// Show opens the note's window and brings it forward; Hide closes it.
	async function toggleVisible(note: Note) {
		const visible = !note.visible;
		await updateNote(db, note.id, { visible });
		await (visible ? openNoteWindow(note.id, true) : closeNoteWindow(note.id));
		await announceChange(note.id);
		await load();
	}

	async function moveToTrash(note: Note) {
		if (note.id === selectedId) closePane();
		await closeNoteWindow(note.id);
		await trashNote(db, note.id);
		await announceChange(note.id);
		await load();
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
		if (target.kind === 'one') {
			if (target.note.id === selectedId) closePane();
			await deleteForever(db, target.note.id);
		} else {
			closePane();
			await emptyTrash(db);
		}
		await announceChange('all');
		await load();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.ctrlKey && event.key.toLowerCase() === 'f') {
			event.preventDefault();
			search?.focus();
		} else if (event.key === 'Escape' && selectedId && !confirming) {
			// With the dialog open, Escape only cancels the dialog.
			closePane();
		}
	}

	onMount(() => {
		void load();
		void loadSettings().then((saved) => (settings = saved));
		void takeView();
		const stops = [
			onSettingsChanged((changes) => Object.assign(settings, changes)),
			listen('dashboard:view', () => void takeView()),
			onNoteChanged(() => {
				// Another window changed something: refresh the list, and the pane
				// too unless you're typing in it (the focused window edits).
				void load().then(() => {
					if (!focused) revision += 1;
				});
			}),
			appWindow.onFocusChanged(({ payload }) => {
				focused = payload;
				// Never hold unsaved text while another window might edit the note.
				if (!payload) saveContent.flush();
			})
		];
		return () => {
			saveContent.flush();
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
		onview={showView}
		ontoggle={toggleSidebar}
		onnew={() => void invoke('create_note')} />
	<main class="mr-3 mb-3 flex min-w-0 flex-1 gap-3 pt-3">
		{#if view === 'settings'}
			<SettingsView
				{settings}
				onchange={(key, value) => void changeSetting(key, value)}
				onrestored={() => void load()} />
		{:else}
			<section class="flex min-w-0 flex-1 flex-col rounded-lg bg-surface shadow-card">
				<header
					class="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-hairline px-5">
					<h1 class="type-title">{view === 'notes' ? 'Notes' : 'Trash'}</h1>
					<div class="flex items-center gap-2">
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
						{/if}
					</div>
				</header>
				{#if rows.length > 0}
					<ul class="min-h-0 flex-1 overflow-auto">
						{#each rows as note (note.id)}
							<NoteRow
								{note}
								{compact}
								{now}
								selected={note.id === selectedId}
								inTrash={view === 'trash'}
								onselect={() => select(note)}
								onvisible={() => void toggleVisible(note)}
								ontrash={() => void moveToTrash(note)}
								onrestore={() => void restore(note)}
								ondelete={() => (confirming = { kind: 'one', note })} />
						{/each}
					</ul>
				{:else}
					<p class="m-auto flex items-center gap-1.5 px-6 text-center type-body text-ink-muted">
						{#if query.trim()}
							No notes match "{query.trim()}".
						{:else if view === 'trash'}
							Notes you move to the Trash appear here.
						{:else if notes.length === 0}
							Press <Kbd keys={keysOf(settings.hotkey)} /> to make your first note.
						{:else}
							No {show} notes.
						{/if}
					</p>
				{/if}
			</section>
			{#if selected}
				<NotePane
					note={selected}
					{revision}
					readonly={view === 'trash'}
					oncontent={contentChanged}
					ontogglekind={() => void toggleKind()}
					onpickcolor={(color: NoteColor) => void pickColor(color)}
					onclose={closePane} />
			{/if}
		{/if}
	</main>
</div>

<Dialog
	open={confirming !== null}
	title={confirming?.kind === 'all' ? 'Empty the Trash?' : 'Delete this note forever?'}
	body={confirming?.kind === 'all'
		? `${trash.length === 1 ? 'The note' : `All ${trash.length} notes`} in the Trash will be deleted. This can't be undone.`
		: "It will be deleted, and this can't be undone."}
	confirm={confirming?.kind === 'all' ? 'Empty Trash' : 'Delete forever'}
	onconfirm={() => void confirmed()}
	oncancel={() => (confirming = null)} />
