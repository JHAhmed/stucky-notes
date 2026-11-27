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

	onMount(() => {
		void run();
	});

	const time = (ms: number) => new Date(ms).toLocaleTimeString();
	const iconButton = 'grid size-7 place-items-center rounded-sm hover:bg-fill';
</script>

<main class="mx-auto max-w-2xl space-y-6 p-6">
	<header class="flex items-center justify-between">
		<h1 class="type-title">Storage</h1>
		<button
			class="flex h-8 items-center gap-1.5 rounded-md border border-accent-edge bg-linear-to-b from-accent to-accent-bottom px-3 type-button text-on-accent shadow-primary"
			onclick={() =>
				void run(() => createNote(db, { content: `Made at ${new Date().toLocaleTimeString()}` }))}
		>
			<PlusIcon class="size-4" /> New note
		</button>
	</header>

	{#if problem}
		<p class="type-body text-danger">{problem}</p>
	{/if}

	<section class="rounded-lg bg-surface px-5 py-3 shadow-card">
		<h2 class="py-2 type-label text-ink-muted">Notes ({notes.length})</h2>
		<ul>
			{#each notes as note (note.id)}
				<li class="flex h-11 items-center gap-3 border-t border-hairline">
					<span class="size-3 rounded-xs" style:background="var(--paper-{note.color})"></span>
					<span class={['flex-1 truncate type-body', !note.visible && 'opacity-45']}>
						{note.content || 'Empty note'}
					</span>
					<span class="type-caption text-ink-subtle tabular-nums">{time(note.updatedAt)}</span>
					<button
						class={[iconButton, 'text-ink-subtle']}
						aria-label={note.visible ? 'Hide' : 'Show'}
						onclick={() => void run(() => updateNote(db, note.id, { visible: !note.visible }))}
					>
						{#if note.visible}<EyeIcon class="size-4" />{:else}<EyeOffIcon class="size-4" />{/if}
					</button>
					<button
						class={[iconButton, 'text-ink-subtle']}
						aria-label="Move to Trash"
						onclick={() => void run(() => trashNote(db, note.id))}
					>
						<TrashIcon class="size-4" />
					</button>
				</li>
			{:else}
				<li class="border-t border-hairline py-3 type-body text-ink-muted">No notes yet.</li>
			{/each}
		</ul>
	</section>

	<section class="rounded-lg bg-surface px-5 py-3 shadow-card">
		<div class="flex items-center justify-between py-2">
			<h2 class="type-label text-ink-muted">Trash ({trash.length})</h2>
			<button
				class="h-8 rounded-md border border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom px-3 type-button text-danger shadow-raised disabled:opacity-50"
				disabled={trash.length === 0}
				onclick={() => void run(() => emptyTrash(db))}
			>
				Empty Trash
			</button>
		</div>
		<ul>
			{#each trash as note (note.id)}
				<li class="flex h-11 items-center gap-3 border-t border-hairline">
					<span class="size-3 rounded-xs" style:background="var(--paper-{note.color})"></span>
					<span class="flex-1 truncate type-body">{note.content || 'Empty note'}</span>
					<button
						class={[iconButton, 'text-ink-subtle']}
						aria-label="Restore"
						onclick={() => void run(() => restoreNote(db, note.id))}
					>
						<ReloadReverseIcon class="size-4" />
					</button>
					<button
						class={[iconButton, 'text-danger']}
						aria-label="Delete forever"
						onclick={() => void run(() => deleteForever(db, note.id))}
					>
						<Trash2Icon class="size-4" />
					</button>
				</li>
			{/each}
		</ul>
	</section>
</main>
