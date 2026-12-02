<script lang="ts">
	import { describeTime, formatTime, noteName } from '../dashboard';
	import { layerAction, type Note } from '../notes';
	import { describeWake } from '../wake';
	import IconButton from './IconButton.svelte';
	import AlarmClockIcon from '~icons/mage/alarm-clock';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import NoteTextIcon from '~icons/mage/note-text';
	import PinFillIcon from '~icons/mage/pin-fill';
	import ReloadReverseIcon from '~icons/mage/reload-reverse';
	import StackIcon from '~icons/mage/stack';
	import TrashIcon from '~icons/mage/trash';
	import Trash2Icon from '~icons/mage/trash-2';

	type Props = {
		note: Note;
		selected: boolean;
		// Trash rows restore or delete; note rows show/hide or trash.
		inTrash: boolean;
		compact: boolean;
		now: number;
		/** Your order: a grip to drag the row by (L-02). */
		grip?: boolean;
		onselect: () => void;
		/** A double-click: the note's window, forward. */
		onshow: () => void;
		onvisible: () => void;
		/** Between on top and on the desktop. */
		onlayer: () => void;
		ontrash: () => void;
		onrestore: () => void;
		ondelete: () => void;
	};

	let {
		note,
		selected,
		inTrash,
		compact,
		now,
		grip = false,
		onselect,
		onshow,
		onvisible,
		onlayer,
		ontrash,
		onrestore,
		ondelete
	}: Props = $props();

	const line = $derived(noteName(note));
	// DESIGN.md: a hidden note's title drops to ink-muted and its swatch to 45%.
	// Not an opacity on the text, which fell under 4.5:1.
	const hidden = $derived(!note.visible && !inTrash);
	const when = $derived(inTrash ? (note.deletedAt ?? note.editedAt) : note.editedAt);
	const time = $derived(formatTime(when, now));
	// What the time means, in full: the column's tooltip, and read with the row.
	const described = $derived(describeTime(inTrash ? 'Deleted' : 'Edited', when));
	// "Hide until…" (R-09): when a hidden note comes back. A shown note's
	// leftover time means nothing (showing it cancels the wait).
	const waking = $derived(hidden && note.wakeAt !== null ? describeWake(note.wakeAt, now) : '');
	const id = $props.id();
</script>

<!-- data-note-id: the Dashboard finds the row again to put focus on it. -->
<li
	data-note-id={note.id}
	class={[
		'group relative flex h-13 items-center gap-1 border-b border-hairline pr-3 transition-colors duration-120 ease-out',
		// Lifted while dragged (L-02): the floating level, above the other rows.
		'data-dragging:z-2 data-dragging:bg-surface data-dragging:shadow-floating',
		// D-35: hover is lighter than selected, and selected has a bar at its
		// start edge, so a hovered row never looks like a second selection.
		// Contrast themes (D-20): Highlight and HighlightText say it instead.
		selected
			? 'bg-fill before:absolute before:inset-y-0 before:start-0 before:w-0.5 before:bg-accent forced-colors:bg-[color:Highlight] forced-colors:**:text-[color:HighlightText] forced-colors:before:hidden'
			: 'hover:bg-fill/60'
	]}>
	{#if grip}
		<!-- Mouse only, like the resize grip: Alt+Up and Alt+Down move a row from
		     the keyboard. In the row's start padding, so the name keeps its width. -->
		<span
			data-grip
			aria-hidden="true"
			title="Drag to reorder"
			class="absolute inset-y-0 start-1 z-1 flex w-3 cursor-grab items-center text-ink-subtle opacity-0 transition-opacity duration-120 ease-out group-hover:opacity-100 group-data-dragging:cursor-grabbing group-data-dragging:opacity-100">
			<!-- Mage's dots, in two columns: Mage has no six-dot grip. -->
			<svg
				viewBox="0 0 24 24"
				class="size-3"
				fill="none"
				stroke="currentColor"
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round">
				<path
					d="M9 5.92A.96.96 0 1 0 9 4a.96.96 0 0 0 0 1.92m0 7.04a.96.96 0 1 0 0-1.92a.96.96 0 0 0 0 1.92M9 20a.96.96 0 1 0 0-1.92a.96.96 0 0 0 0 1.92" />
				<path
					d="M15 5.92A.96.96 0 1 0 15 4a.96.96 0 0 0 0 1.92m0 7.04a.96.96 0 1 0 0-1.92a.96.96 0 0 0 0 1.92M15 20a.96.96 0 1 0 0-1.92a.96.96 0 0 0 0 1.92" />
			</svg>
		</span>
	{/if}
	<button
		type="button"
		aria-pressed={selected}
		aria-describedby="{id}-when"
		class="flex h-full min-w-0 flex-1 items-center gap-3.5 pr-2 pl-5 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring focus-visible:outline-solid"
		onclick={(event) => {
			// A double-click's second press would close the pane its first opened.
			if (event.detail < 2) onselect();
		}}
		ondblclick={() => {
			if (!inTrash) onshow();
		}}>
		<span
			class={[
				'size-3 shrink-0 rounded-xs ring-1 ring-(--ring) forced-color-adjust-none',
				hidden && 'opacity-45'
			]}
			style:background="var(--paper-{note.color})"
			style:--ring="var(--swatch-ring-{note.color})"></span>
		<span class="shrink-0 text-ink-subtle">
			{#if note.kind === 'checklist'}<ChecklistNoteIcon class="size-4" />{:else}<NoteTextIcon
					class="size-4" />{/if}
		</span>
		<span
			class={[
				'min-w-0 flex-1 truncate type-body',
				!line ? 'text-ink-subtle' : hidden ? 'text-ink-muted' : 'text-ink'
			]}>
			{line || 'Empty note'}
		</span>
		{#if waking}
			<span class="shrink-0 text-ink-subtle" title={waking} aria-hidden="true">
				<AlarmClockIcon class="size-3.5" />
			</span>
		{/if}
		{#if !compact}
			<span
				class="w-18 shrink-0 text-right type-caption text-ink-subtle tabular-nums"
				title={described}
				aria-hidden="true">
				{time}
			</span>
		{/if}
	</button>
	<!-- Outside the button, so it describes the row without joining its name. -->
	<span id="{id}-when" class="sr-only">{described}{waking ? `. ${waking}` : ''}</span>
	{#if inTrash}
		<IconButton label="Restore" onclick={onrestore}>
			<ReloadReverseIcon class="size-4" />
		</IconButton>
		<IconButton label="Delete forever" tone="danger" onclick={ondelete}>
			<Trash2Icon class="size-4" />
		</IconButton>
	{:else}
		<IconButton label={note.visible ? 'Hide' : 'Show'} onclick={onvisible}>
			{#if note.visible}<EyeIcon class="size-4" />{:else}<EyeOffIcon class="size-4" />{/if}
		</IconButton>
		<!-- Like the eye: the icon is where the note is, the name what a click does. -->
		<IconButton label={layerAction(note.layer)} onclick={onlayer}>
			{#if note.layer === 'top'}
				<PinFillIcon class="size-4 text-accent-ink" />
			{:else}
				<StackIcon class="size-4" />
			{/if}
		</IconButton>
		<IconButton label="Move to Trash" onclick={ontrash}><TrashIcon class="size-4" /></IconButton>
	{/if}
</li>
