<script lang="ts">
	import RowEditor from '../editor/RowEditor.svelte';
	import type { Note, NoteColor } from '../notes';
	import ColorPicker from './ColorPicker.svelte';
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import MultiplyIcon from '~icons/mage/multiply';
	import NoteTextIcon from '~icons/mage/note-text';

	type Props = {
		note: Note;
		// Bumped by the page to load content another window changed.
		revision: number;
		readonly: boolean;
		oncontent: (content: string) => void;
		ontogglekind: () => void;
		onpickcolor: (color: NoteColor) => void;
		onclose: () => void;
	};

	let { note, revision, readonly, oncontent, ontogglekind, onpickcolor, onclose }: Props = $props();
</script>

<!-- DESIGN.md note-editor-pane: a paper surface like a note window, 320px,
     with no drag region, pin or hide. -->
<aside
	aria-label="Note"
	class="flex w-80 shrink-0 flex-col overflow-hidden rounded-md bg-(--paper) text-note-ink shadow-note"
	style:--paper="var(--paper-{note.color})">
	<header class="flex h-5.5 shrink-0 items-center justify-between bg-note-header px-0.5">
		<div class="flex gap-0.5">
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
		<NoteHeaderButton label="Close" onclick={onclose}>
			<MultiplyIcon class="size-3.5" />
		</NoteHeaderButton>
	</header>
	<div class="scrollbar-note flex-1 overflow-auto px-3.5 pt-2 pb-3.5 type-note-body">
		{#key `${note.id}:${revision}`}
			<RowEditor kind={note.kind} content={note.content} {readonly} onchange={oncontent} />
		{/key}
	</div>
</aside>
