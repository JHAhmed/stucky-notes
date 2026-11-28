<script lang="ts">
	import { onMount } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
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
		type Note
	} from '#lib/notes.ts';
	import { closeNoteWindow, openNoteWindow } from '#lib/note-window.ts';
	import { announceChange, onNoteChanged } from '#lib/sync.ts';
	import Kbd from '#lib/ui/Kbd.svelte';
	import NoteRow from '#lib/ui/NoteRow.svelte';
	import SearchInput from '#lib/ui/SearchInput.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Sidebar from '#lib/ui/Sidebar.svelte';

	let view: View = $state('notes');
	// Your own choice, remembered on this PC. Settings (chunk 8) has the real store.
	let collapsedByYou = $state(readCollapsed());
	let paneOpen = $state(false);
	const width = $derived(innerWidth.current ?? 1040);
	const collapsed = $derived(sidebarCollapsed(collapsedByYou, paneOpen, width));

	let notes: Note[] = $state([]);
	let trash: Note[] = $state([]);
	let show: Show = $state('all');
	let query = $state('');
	let search: HTMLInputElement | undefined = $state();
	let now = $state(Date.now());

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
		[notes, trash] = await Promise.all([listNotes(db), listTrash(db)]);
		now = Date.now();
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
		}
	}

	onMount(() => {
		void load();
		const stop = onNoteChanged(() => void load());
		return () => void stop.then((unlisten) => unlisten());
	});
</script>

<svelte:window {onkeydown} />

<div class="flex h-screen bg-canvas text-ink">
	<Sidebar
		{view}
		{collapsed}
		noteCount={notes.length}
		trashCount={trash.length}
		onview={(next: View) => (view = next)}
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
							selected={false}
							inTrash={view === 'trash'}
							onselect={() => {}}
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
	</main>
</div>
