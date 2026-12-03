<script lang="ts">
	import { onMount } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
	import { availableMonitors } from '@tauri-apps/api/window';
	import { dayStamp, makeBackup } from '#lib/backup.ts';
	import { db } from '#lib/db.ts';
	import { listEverything, listNotes, setPlaces, showAllNotes, wakeDueNotes } from '#lib/notes.ts';
	import { openNoteWindows, savedPlacement, scheduleWake, toScreen } from '#lib/note-window.ts';
	import { tidyNotes } from '#lib/placement.ts';
	import { announceChange } from '#lib/sync.ts';
	import type { PageProps } from './$types';

	// A hidden window Rust opens to do database work, since Rust never touches
	// the database. It does one job, then says how it went.
	let { params }: PageProps = $props();

	async function work() {
		// wake: Rust's timer says a "Hide until…" time came (R-09).
		if (params.name === 'wake') {
			const woken = await wakeDueNotes(db);
			if (woken.length === 0) return;
			await announceChange('all');
			await openNoteWindows(woken, { wake: true });
			return;
		}
		// restore (launch): opens the visible notes, then the ones that came due
		// while the app was closed, so they end up in front (A-03). Then it hands
		// Rust the times still to come.
		if (params.name === 'restore') {
			const woken = await wakeDueNotes(db);
			const notes = await listNotes(db);
			const others = notes.filter((note) => note.visible && !woken.includes(note.id));
			if (woken.length > 0) await announceChange('all');
			await openNoteWindows(others.map((note) => note.id));
			await openNoteWindows(woken, { wake: true });
			for (const note of notes) if (note.wakeAt !== null) await scheduleWake(note.wakeAt);
			return;
		}
		// tidy (R-11): the shown notes into columns on each screen, saved as
		// each note's place and home. Each open note hears the change and
		// moves there itself, as it does after a restore (C-27).
		if (params.name === 'tidy') {
			const shown = (await listNotes(db)).filter((note) => note.visible);
			const placed = shown.flatMap((note) => {
				const rect = savedPlacement(note);
				return rect ? [{ id: note.id, rect }] : [];
			});
			const screens = (await availableMonitors()).map(toScreen);
			await setPlaces(db, tidyNotes(placed, screens));
			await announceChange('all');
			return;
		}
		// backup (R-04): Rust says a daily backup is due. It names, writes and
		// rotates the files (src-tauri/src/daily.rs). With no notes there's
		// nothing to keep, and an empty file would push a good one out.
		if (params.name === 'backup') {
			const notes = await listEverything(db);
			if (notes.length === 0) return;
			const now = new Date();
			await invoke('save_daily_backup', {
				contents: makeBackup(notes, now.getTime()),
				day: dayStamp(now),
				offset: now.getTimezoneOffset()
			});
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
	}

	// Rust closes this window, and logs the error (src-tauri/src/chores.rs).
	// Should that call fail too, its time limit ends the chore.
	async function run() {
		const error = await work().then(
			() => null,
			(reason: unknown) => String(reason)
		);
		await invoke('finish_chore', { error });
	}

	onMount(() => {
		void run();
	});
</script>
