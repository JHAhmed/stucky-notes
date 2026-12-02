<script lang="ts">
	import { invoke } from '@tauri-apps/api/core';
	import { revealItemInDir } from '@tauri-apps/plugin-opener';
	import {
		dayStamp,
		makeBackup,
		markdownFiles,
		mergeBackup,
		parseBackup,
		restorePreview,
		restoreSummary
	} from '../backup';
	import { chooseDailyFolder, stopDailyBackups, type DailyStatus } from '../daily-backup';
	import { db } from '../db';
	import { openNoteWindows } from '../note-window';
	import { listEverything, listNotes, restoreNotes, type Note } from '../notes';
	import { announceChange } from '../sync';
	import Button from './Button.svelte';
	import DailyBackupRow from './DailyBackupRow.svelte';
	import Dialog from './Dialog.svelte';
	import SettingsGroup from './SettingsGroup.svelte';
	import SettingsRow from './SettingsRow.svelte';
	import FileDownloadIcon from '~icons/mage/file-download';
	import FileUploadIcon from '~icons/mage/file-upload';

	// Other windows hear the restore's announcement; this one doesn't hear its
	// own, so the page reloads its list through this.
	let { onrestored, daily }: { onrestored: () => void; daily: DailyStatus } = $props();

	// What a button did last, shown under its row. A path gets a "Show" link.
	type Outcome = { ok: true; text: string; path?: string } | { ok: false; text: string };
	type Action = 'export' | 'backup' | 'daily' | 'restore';

	let outcomes: Partial<Record<Action, Outcome>> = $state({});
	// One file dialog at a time.
	let busy = $state(false);
	// A restore waiting for the dialog's answer: the backup's notes, and the
	// counts the dialog shows. The merge is worked out again on confirm (C-27).
	type Pending = { notes: Note[]; skipped: number; added: number; updated: number };
	let pending: Pending | null = $state(null);

	const ALREADY_HERE = 'Everything in this backup is already here.';
	const plural = (n: number) => (n === 1 ? '1 note' : `${n} notes`);
	const two = (n: number) => String(n).padStart(2, '0');

	// Runs one button's work, and shows its error under the row if it fails.
	async function run(action: Action, work: () => Promise<Outcome | null>) {
		busy = true;
		try {
			const outcome = await work();
			if (outcome) outcomes[action] = outcome;
		} catch (error) {
			const text = error instanceof Error ? error.message : String(error);
			outcomes[action] = { ok: false, text };
		} finally {
			busy = false;
		}
	}

	// Rust shows the pickers and returns null when you cancel them.
	const exportMarkdown = () =>
		run('export', async () => {
			const files = markdownFiles(await listNotes(db));
			const now = new Date();
			const stamp = `${dayStamp(now)} ${two(now.getHours())}${two(now.getMinutes())}`;
			const folder = await invoke<string | null>('export_markdown', { files, stamp });
			return folder ? { ok: true, text: `Exported ${plural(files.length)}`, path: folder } : null;
		});

	const backUp = () =>
		run('backup', async () => {
			const notes = await listEverything(db);
			const path = await invoke<string | null>('save_backup', {
				contents: makeBackup(notes, Date.now()),
				fileName: `stucky-notes-backup-${dayStamp(new Date())}.json`
			});
			return path ? { ok: true, text: `Backed up ${plural(notes.length)}`, path } : null;
		});

	// Rust announces the new status, so success has nothing to say here.
	function changeDaily(work: () => Promise<void>) {
		delete outcomes.daily;
		return run('daily', async () => {
			await work();
			return null;
		});
	}

	const chooseBackup = () =>
		run('restore', async () => {
			const text = await invoke<string | null>('open_backup');
			if (text === null) return null;
			const { notes, skipped } = parseBackup(text);
			const { write, added, updated } = mergeBackup(await listEverything(db), notes);
			if (write.length === 0) return { ok: true, text: ALREADY_HERE };
			pending = { notes, skipped, added, updated };
			return null;
		});

	const confirmBody = $derived.by(() =>
		pending ? restorePreview(pending.added, pending.updated) : ''
	);

	function restore() {
		const chosen = pending;
		// Cleared first, so the dialog's close doesn't count as a cancel.
		pending = null;
		if (!chosen) return;
		void run('restore', async () => {
			// Against the notes as they are now: you may have edited one while
			// the dialog was open. restoreNotes checks again as it writes.
			const merge = mergeBackup(await listEverything(db), chosen.notes);
			if (merge.write.length === 0) return { ok: true, text: ALREADY_HERE };
			await restoreNotes(db, merge.write);
			// Every window reloads what it shows.
			await announceChange('all');
			onrestored();
			// Restored notes come back as they were: visible ones open.
			const failed = await openNoteWindows(
				merge.write.filter((note) => note.visible && note.deletedAt === null).map((note) => note.id)
			);
			return {
				ok: true,
				text: restoreSummary({
					added: merge.added,
					updated: merge.updated,
					skipped: chosen.skipped,
					unopened: failed
				})
			};
		});
	}
</script>

{#snippet outcome(action: Action)}
	{@const result = outcomes[action]}
	{#if result?.ok}
		<span class="flex flex-wrap gap-x-2 type-caption text-ink-muted">
			{result.text}
			{#if result.path}
				{@const path = result.path}
				<button
					type="button"
					class="text-accent-ink underline underline-offset-2"
					onclick={() => void revealItemInDir(path)}>
					{action === 'export' ? 'Show folder' : 'Show file'}
				</button>
			{/if}
		</span>
	{:else if result}
		<span class="type-caption text-danger">{result.text}</span>
	{/if}
{/snippet}

<SettingsGroup label="Backup">
	<SettingsRow
		icon={FileDownloadIcon}
		name="Export as Markdown"
		description="Every note as a .md file, in a folder you pick. Notes in the Trash aren't included.">
		{#snippet message()}{@render outcome('export')}{/snippet}
		<Button disabled={busy} onclick={() => void exportMarkdown()}>Export…</Button>
	</SettingsRow>
	<SettingsRow
		icon={FileDownloadIcon}
		name="Back up"
		description="All your notes, including the Trash, in one file you can restore from">
		{#snippet message()}{@render outcome('backup')}{/snippet}
		<Button disabled={busy} onclick={() => void backUp()}>Back up…</Button>
	</SettingsRow>
	<DailyBackupRow
		status={daily}
		{busy}
		error={outcomes.daily?.text}
		onchoose={() => void changeDaily(chooseDailyFolder)}
		onstop={() => void changeDaily(stopDailyBackups)} />
	<SettingsRow
		icon={FileUploadIcon}
		name="Restore"
		description="Adds notes from a backup. If a note is in both, the newer copy is kept.">
		{#snippet message()}{@render outcome('restore')}{/snippet}
		<Button disabled={busy} onclick={() => void chooseBackup()}>Restore…</Button>
	</SettingsRow>
</SettingsGroup>

<Dialog
	open={pending !== null}
	title="Restore from this backup?"
	body={confirmBody}
	confirm="Restore"
	danger={false}
	onconfirm={restore}
	oncancel={() => (pending = null)} />
