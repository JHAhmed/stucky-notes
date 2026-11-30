<script lang="ts">
	import { tick } from 'svelte';
	import RowEditor from '#lib/editor/RowEditor.svelte';
	import type { EditorHandle } from '#lib/editor/handle.ts';
	import { historyFor, type Snapshot } from '#lib/editor/history.ts';
	import type { NoteKind } from '#lib/notes.ts';
	import { switchKind, type KindSwitch } from '#lib/rows.ts';

	// The note editor on its own, in a browser, without the database or Tauri:
	// for trying keys like undo. Nothing here is saved.
	let kind: NoteKind = $state('checklist');
	let content = $state(
		'- [ ] Milk\n  - [ ] Oat\n  - [x] Whole\n- [x] Bread\n  - [x] Rye\n- [ ] Eggs\n- [x] Jam'
	);
	let hideCompleted = $state(true);
	let revision = $state(0);
	let lastSwitch: KindSwitch | null = null;
	let editor: EditorHandle | undefined = $state();
	const history = historyFor('dev-editor');

	function toggleKind() {
		const next = switchKind('dev-editor', content, kind, lastSwitch);
		history.record({ content, kind, caret: editor?.caret() ?? null }, next, {
			type: 'edit',
			row: -1,
			at: Date.now()
		});
		lastSwitch = next.last;
		content = next.content;
		kind = next.kind;
		revision += 1;
	}

	async function restore(snapshot: Snapshot) {
		content = snapshot.content;
		kind = snapshot.kind;
		lastSwitch = null;
		revision += 1;
		await tick();
		if (snapshot.caret) editor?.placeCaret(snapshot.caret);
	}

	// As in the note window: Ctrl+Z outside the text goes to the editor.
	function onkeydown(event: KeyboardEvent) {
		if (event.defaultPrevented || !event.ctrlKey || event.altKey) return;
		if (event.code !== 'KeyZ' && event.code !== 'KeyY') return;
		event.preventDefault();
		if (event.code === 'KeyY' || event.shiftKey) editor?.redo();
		else editor?.undo();
	}

	// What another window saving the note looks like from here.
	function changeElsewhere() {
		content += '\nAdded by another window';
		revision += 1;
	}
</script>

<svelte:window {onkeydown} />

<div class="flex min-h-screen gap-6 bg-canvas p-6 text-ink">
	<div
		class="w-80 rounded-md bg-(--paper) p-3.5 type-note-body text-note-ink shadow-note selection-note"
		style:--paper="var(--paper-yellow)">
		{#key revision}
			<RowEditor
				bind:this={editor}
				{kind}
				{content}
				onchange={(next: string) => (content = next)}
				{history}
				onrestore={(snapshot: Snapshot) => void restore(snapshot)}
				{hideCompleted}
				onshowcompleted={() => (hideCompleted = false)} />
		{/key}
	</div>
	<div class="flex flex-col gap-3 type-caption">
		<button type="button" class="underline" onclick={toggleKind}>
			Switch to {kind === 'text' ? 'checklist' : 'text'}
		</button>
		<button type="button" class="underline" onclick={() => (hideCompleted = !hideCompleted)}>
			{hideCompleted ? 'Show' : 'Hide'} completed
		</button>
		<button type="button" class="underline" onclick={changeElsewhere}>
			Change it from elsewhere
		</button>
		<pre id="content" class="rounded-sm bg-surface p-2">{content}</pre>
	</div>
</div>
