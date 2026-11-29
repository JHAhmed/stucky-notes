<script lang="ts">
	import { onMount } from 'svelte';
	import { db } from '#lib/db.ts';
	import {
		createNote,
		deleteForever,
		emptyTrash,
		listNotes,
		listTrash,
		restoreNote,
		trashNote,
		updateNote,
		type Note
	} from '#lib/notes.ts';
	import PlusIcon from '~icons/mage/plus';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import TrashIcon from '~icons/mage/trash';
	import Trash2Icon from '~icons/mage/trash-2';
	import ReloadReverseIcon from '~icons/mage/reload-reverse';
	import Button from '#lib/ui/Button.svelte';
	import IconButton from '#lib/ui/IconButton.svelte';
	import { closeNoteWindow, openNoteWindow } from '#lib/note-window.ts';
	import { onNoteChanged } from '#lib/sync.ts';
	import { saveSetting } from '#lib/settings.ts';
	import { invoke } from '@tauri-apps/api/core';
	import ArrowUpRightIcon from '~icons/mage/arrow-up-right';

	let notes: Note[] = $state([]);
	let trash: Note[] = $state([]);
	let problem = $state('');

	// Run an optional action, then re-read both lists. Errors show on the page.
	async function run(action?: () => Promise<unknown>) {
		try {
			await action?.();
			notes = await listNotes(db);
			trash = await listTrash(db);
			problem = '';
		} catch (e) {
			problem = String(e);
		}
	}

	async function setVisible(note: Note, visible: boolean) {
		await updateNote(db, note.id, { visible });
		await (visible ? openNoteWindow(note.id) : closeNoteWindow(note.id));
	}

	async function moveToTrash(note: Note) {
		await closeNoteWindow(note.id);
		await trashNote(db, note.id);
	}

	onMount(() => {
		void run();
		// Re-read whenever a note window saves (edits, hide, Trash, colour).
		const stop = onNoteChanged(() => void run());
		return () => void stop.then((unlisten) => unlisten());
	});

	const time = (ms: number) => new Date(ms).toLocaleTimeString();
	const row =
		'-mx-3 flex h-11 items-center gap-3 border-t border-hairline px-3 transition-colors duration-120 ease-out hover:bg-fill';
</script>

<main class="mx-auto max-w-2xl space-y-6 p-6">
	<header class="flex items-center justify-between">
		<h1 class="type-title">Storage</h1>
		<div class="flex gap-2">
			<!-- First run again: clears the flag, so the welcome adds a new sample note. -->
			<Button
				onclick={() =>
					void run(async () => {
						await saveSetting('welcomed', false);
						await invoke('show_welcome');
					})}>
				Show welcome again
			</Button>
			<Button
				variant="primary"
				onclick={() =>
					void run(() =>
						createNote(db, { content: `Made at ${new Date().toLocaleTimeString()}` })
					)}>
				<PlusIcon class="size-4" /> New note
			</Button>
		</div>
	</header>

	{#if problem}
		<p class="type-body text-danger">{problem}</p>
	{/if}

	<section class="rounded-lg bg-surface px-5 py-3 shadow-card">
		<h2 class="py-2 type-label text-ink-muted">Notes ({notes.length})</h2>
		<ul>
			{#each notes as note (note.id)}
				<li class={row}>
					<span class="size-3 rounded-xs" style:background="var(--paper-{note.color})"></span>
					<span class={['flex-1 truncate type-body', !note.visible && 'opacity-45']}>
						{note.content || 'Empty note'}
					</span>
					<span class="type-caption text-ink-subtle tabular-nums">{time(note.updatedAt)}</span>
					{#if note.visible}
						<IconButton
							label="Open window"
							onclick={() => void run(() => openNoteWindow(note.id, true))}>
							<ArrowUpRightIcon class="size-4" />
						</IconButton>
					{/if}
					<IconButton
						label={note.visible ? 'Hide' : 'Show'}
						onclick={() => void run(() => setVisible(note, !note.visible))}>
						{#if note.visible}<EyeIcon class="size-4" />{:else}<EyeOffIcon class="size-4" />{/if}
					</IconButton>
					<IconButton label="Move to Trash" onclick={() => void run(() => moveToTrash(note))}>
						<TrashIcon class="size-4" />
					</IconButton>
				</li>
			{:else}
				<li class="border-t border-hairline py-3 type-body text-ink-muted">No notes yet.</li>
			{/each}
		</ul>
	</section>

	<section class="rounded-lg bg-surface px-5 py-3 shadow-card">
		<div class="flex items-center justify-between py-2">
			<h2 class="type-label text-ink-muted">Trash ({trash.length})</h2>
			<Button
				variant="danger"
				disabled={trash.length === 0}
				onclick={() => void run(() => emptyTrash(db))}>
				Empty Trash
			</Button>
		</div>
		<ul>
			{#each trash as note (note.id)}
				<li class={row}>
					<span class="size-3 rounded-xs" style:background="var(--paper-{note.color})"></span>
					<span class="flex-1 truncate type-body">{note.content || 'Empty note'}</span>
					<IconButton label="Restore" onclick={() => void run(() => restoreNote(db, note.id))}>
						<ReloadReverseIcon class="size-4" />
					</IconButton>
					<IconButton
						label="Delete forever"
						tone="danger"
						onclick={() => void run(() => deleteForever(db, note.id))}>
						<Trash2Icon class="size-4" />
					</IconButton>
				</li>
			{/each}
		</ul>
	</section>
</main>
