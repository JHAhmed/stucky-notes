<script lang="ts">
	import { isTextField } from '../browser-keys';
	import { describeTime } from '../dashboard';
	import RowEditor from '../editor/RowEditor.svelte';
	import type { Caret, EditorHandle } from '../editor/handle';
	import { historyFor, type Snapshot } from '../editor/history';
	import type { Note, NoteColor } from '../notes';
	import Button from './Button.svelte';
	import ColorPicker from './ColorPicker.svelte';
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import NoteMenu from './NoteMenu.svelte';
	import NoteTitle from './NoteTitle.svelte';
	import { onHeaderSpace } from './note-header';
	import ArrowUpRightSquareIcon from '~icons/mage/arrow-up-right-square';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import MultiplyIcon from '~icons/mage/multiply';
	import NoteTextIcon from '~icons/mage/note-text';

	type Props = {
		note: Note;
		// Bumped by the page to load content another window changed.
		revision: number;
		readonly: boolean;
		oncontent: (content: string) => void;
		/** Undo or redo picked a step: load its content and kind. */
		onrestore: (snapshot: Snapshot) => void;
		ontogglekind: () => void;
		onpickcolor: (color: NoteColor) => void;
		/** A new title, trimmed; '' removes it (O-01). */
		onrename: (title: string) => void;
		/** Hide or show a checklist's ticked items: the note's own setting. */
		onhidecompleted: (hide: boolean) => void;
		/** The note's window, forward (shown first if it was hidden). */
		onfront: () => void;
		/** "Hide until…" (R-09): hide the note until `at` (ms). */
		onhideuntil: (at: number) => void;
		onclose: () => void;
		/** Read-only (the Trash): Restore, from the pane's own line. */
		onuntrash?: () => void;
	};

	let {
		note,
		revision,
		readonly,
		oncontent,
		onrestore,
		ontogglekind,
		onpickcolor,
		onrename,
		onhidecompleted,
		onfront,
		onhideuntil,
		onclose,
		onuntrash
	}: Props = $props();
	let editor: EditorHandle | undefined = $state();
	// The title's text field is open (a double-click, or More actions).
	let editingTitle = $state(false);

	// For the page, to keep the caret when it remounts the editor.
	export const caret = () => editor?.caret() ?? null;
	export const placeCaret = (at: Caret) => editor?.placeCaret(at);

	// Ctrl+Z in the pane's header (after a kind switch) undoes in the note, if
	// there's anything to undo; otherwise the Dashboard may use the key.
	function onkeydown(event: KeyboardEvent) {
		if (event.defaultPrevented || !event.ctrlKey || event.altKey || readonly) return;
		if (event.code !== 'KeyZ' && event.code !== 'KeyY') return;
		// The title's field, or "Hide until…"'s: they undo their own typing (A-08).
		if (isTextField(event.target)) return;
		const redo = event.code === 'KeyY' || event.shiftKey;
		if (redo ? editor?.redo() : editor?.undo()) event.preventDefault();
	}

	// A press on the paper outside the text puts the caret in the nearest row.
	function onPaperMousedown(event: MouseEvent) {
		if (event.button !== 0 || readonly) return;
		if ((event.target as Element).closest('[data-row-id], button, a')) return;
		event.preventDefault();
		editor?.focusNear(event.clientX, event.clientY);
	}
</script>

<!-- DESIGN.md note-editor-pane: a paper surface like a note window, 320px,
     with no drag region, pin or hide. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<aside
	aria-label="Note"
	{onkeydown}
	class="flex w-80 shrink-0 flex-col overflow-hidden rounded-md bg-(--paper) text-note-ink shadow-note selection-note"
	style:--paper="var(--paper-{note.color})">
	<!-- A double-click on the header's free space opens the title, as on the
	     note (O-01). -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<header
		ondblclick={(event) => {
			if (!readonly && onHeaderSpace(event)) editingTitle = true;
		}}
		class="grid h-5 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-1 bg-note-header px-0.5">
		<div class="flex gap-1 justify-self-start">
			{#if !readonly}
				<NoteHeaderButton
					label={note.kind === 'text' ? 'Switch to checklist' : 'Switch to text'}
					onclick={ontogglekind}>
					{#if note.kind === 'text'}
						<NoteTextIcon class="size-3.5" />
					{:else}
						<ChecklistNoteIcon class="size-3.5" />
					{/if}
				</NoteHeaderButton>
				<ColorPicker value={note.color} onpick={onpickcolor} />
			{/if}
		</div>
		<!-- The title, centred as on the note (O-01). In the Trash it shows but
		     can't be renamed. -->
		<div class="flex min-w-0 justify-center">
			{#if readonly}
				<span class="truncate type-note-title text-note-ink">{note.title}</span>
			{:else}
				<NoteTitle
					title={note.title}
					bind:editing={editingTitle}
					{onrename}
					ondone={() => editor?.placeCaret({ index: 0, offset: 0 })} />
			{/if}
		</div>
		<div class="flex gap-1 justify-self-end">
			{#if !readonly}
				<NoteHeaderButton label="Bring to front" onclick={onfront}>
					<ArrowUpRightSquareIcon class="size-3.5" />
				</NoteHeaderButton>
				<NoteMenu
					title={{ has: note.title !== '', onedit: () => (editingTitle = true) }}
					completed={note.kind === 'checklist'
						? {
								hidden: note.hideCompleted,
								ontoggle: () => onhidecompleted(!note.hideCompleted)
							}
						: undefined}
					{onhideuntil} />
			{/if}
			<NoteHeaderButton label="Close" onclick={onclose}>
				<MultiplyIcon class="size-3.5" />
			</NoteHeaderButton>
		</div>
	</header>
	{#if readonly}
		<!-- Why typing does nothing here, and the way out (D-42). -->
		<div
			class="flex shrink-0 items-center justify-between gap-3 border-b border-note-ink/10 px-3.5 py-2.5">
			<div class="min-w-0 type-caption">
				<p class="font-medium">In the Trash. Restore it to edit.</p>
				{#if note.deletedAt !== null}
					<p>{describeTime('Deleted', note.deletedAt)}</p>
				{/if}
			</div>
			{#if onuntrash}<Button onclick={onuntrash}>Restore</Button>{/if}
		</div>
	{/if}
	<!-- A press on the paper is the mouse-only way to reach a row the keyboard
	     reaches with the arrows. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class={[
			'scrollbar-note flex-1 scroll-fade overflow-auto px-3.5 pt-2 pb-3.5 type-note-body',
			!readonly && 'cursor-text'
		]}
		onmousedown={onPaperMousedown}>
		{#key `${note.id}:${revision}`}
			<RowEditor
				bind:this={editor}
				kind={note.kind}
				content={note.content}
				{readonly}
				onchange={oncontent}
				history={readonly ? undefined : historyFor(note.id)}
				{onrestore}
				hideCompleted={note.hideCompleted}
				onshowcompleted={() => onhidecompleted(false)} />
		{/key}
	</div>
</aside>
