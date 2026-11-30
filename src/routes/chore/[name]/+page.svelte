<script lang="ts">
	import { onMount } from 'svelte';
	import { getCurrentWindow } from '@tauri-apps/api/window';
	import { db } from '#lib/db.ts';
	import { listNotes, showAllNotes } from '#lib/notes.ts';
	import { openNoteWindows } from '#lib/note-window.ts';
	import { announceChange } from '#lib/sync.ts';
	import type { PageProps } from './$types';

	// A hidden window Rust opens to do database work, since Rust never touches
	// the database. It does one job, then destroys itself.
	let { params }: PageProps = $props();

	async function run() {
		try {
			if (params.name === 'show-all') {
				await showAllNotes(db);
				// Any id: the storage page and Dashboard refresh on every change.
				await announceChange('all');
			}
			// restore and show-all both end by opening every visible note.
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
