<script lang="ts">
	import { onMount } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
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
		restoreNote,
		trashNote,
		updateNote,
		type Note,
		type NoteChanges,
		type NoteColor
	} from '#lib/notes.ts';
	import { closeNoteWindow, debounce, openNoteWindow } from '#lib/note-window.ts';
	import { convertContent } from '#lib/rows.ts';
	import { announceChange, onNoteChanged } from '#lib/sync.ts';
	import Kbd from '#lib/ui/Kbd.svelte';
	import NotePane from '#lib/ui/NotePane.svelte';
	import NoteRow from '#lib/ui/NoteRow.svelte';
	import SearchInput from '#lib/ui/SearchInput.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Sidebar from '#lib/ui/Sidebar.svelte';

	const appWindow = getCurrentWindow();
	let view: View = $state('notes');
	// Your own choice, remembered on this PC. Settings (chunk 8) has the real store.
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

	function onkeydown(event: KeyboardEvent) {
		if (event.ctrlKey && event.key.toLowerCase() === 'f') {
			event.preventDefault();
			search?.focus();
		} else if (event.key === 'Escape' && selectedId) {
			closePane();
		}
	}

	onMount(() => {
		void load();
		const stops = [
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
		onview={showView}
		ontoggle={toggleSidebar}
		onnew={() => void invoke('create_note')} />
	<main class="mr-2 mb-2 flex min-w-0 flex-1 gap-2 pt-2">
		<section class="flex min-w-0 flex-1 flex-col rounded-lg bg-surface shadow-card">
			<header
				class="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-hairline px-4">
				<h1 class="type-title">{view === 'notes' ? 'Notes' : 'Trash'}</h1>
				<div class="flex items-center gap-2">
					<SearchInput bind:value={query} bind:input={search} />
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
							ondelete={() => {}} />
					{/each}
				</ul>
			{:else}
				<p class="m-auto flex items-center gap-1.5 px-6 text-center type-body text-ink-muted">
					{#if query.trim()}
						No notes match "{query.trim()}".
					{:else if view === 'trash'}
						Notes you move to the Trash appear here.
					{:else if notes.length === 0}
						Press <Kbd keys={['Ctrl', 'Alt', 'N']} /> to make your first note.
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
	</main>
</div>
