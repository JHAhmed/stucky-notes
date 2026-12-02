<script lang="ts">
	import { onMount } from 'svelte';
	import { getCurrentWindow } from '@tauri-apps/api/window';
	import { db } from '#lib/db.ts';
	import { listNotes, showAllNotes, wakeDueNotes } from '#lib/notes.ts';
	import { openNoteWindows, scheduleWake } from '#lib/note-window.ts';
	import { announceChange } from '#lib/sync.ts';
	import type { PageProps } from './$types';

	// A hidden window Rust opens to do database work, since Rust never touches
	// the database. It does one job, then destroys itself.
	let { params }: PageProps = $props();

	async function run() {
		try {
			// wake: Rust's timer says a "Hide until…" time came (R-09). restore
			// (launch) wakes what came due while the app was closed, opens the
			// other visible notes, then hands Rust the times still to come.
			if (params.name === 'wake' || params.name === 'restore') {
				const woken = await wakeDueNotes(db);
				if (woken.length > 0) {
					await announceChange('all');
					await openNoteWindows(woken, { wake: true });
				}
				if (params.name === 'wake') return;
				const notes = await listNotes(db);
				const others = notes.filter((note) => note.visible && !woken.includes(note.id));
				await openNoteWindows(others.map((note) => note.id));
				for (const note of notes) if (note.wakeAt !== null) await scheduleWake(note.wakeAt);
				return;
			}
			if (params.name === 'show-all') {
				await showAllNotes(db);
				// Any id: the storage page and Dashboard refresh on every change.
				await announceChange('all');
			}
			// show-all ends by opening every visible note.
			const notes = await listNotes(db);
			await openNoteWindows(notes.filter((note) => note.visible).map((note) => note.id));
		} finally {
			await getCurrentWindow().destroy();
		}
	}

	onMount(() => {
		void run();
	});
</script>
