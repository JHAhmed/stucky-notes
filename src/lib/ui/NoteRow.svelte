<script lang="ts">
	import { describeTime, firstLine, formatTime } from '../dashboard';
	import { layerAction, type Note } from '../notes';
	import IconButton from './IconButton.svelte';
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
		onselect,
		onshow,
		onvisible,
		onlayer,
		ontrash,
		onrestore,
		ondelete
	}: Props = $props();

	const line = $derived(firstLine(note));
	// DESIGN.md: a hidden note's title drops to ink-muted and its swatch to 45%.
	// Not an opacity on the text, which fell under 4.5:1.
	const hidden = $derived(!note.visible && !inTrash);
	const when = $derived(inTrash ? (note.deletedAt ?? note.editedAt) : note.editedAt);
	const time = $derived(formatTime(when, now));
	// What the time means, in full: the column's tooltip, and read with the row.
	const described = $derived(describeTime(inTrash ? 'Deleted' : 'Edited', when));
	const id = $props.id();
</script>

<!-- data-note-id: the Dashboard finds the row again to put focus on it. -->
<li
	data-note-id={note.id}
	class={[
		'relative flex h-13 items-center gap-1 border-b border-hairline pr-3 transition-colors duration-120 ease-out',
		// D-35: hover is lighter than selected, and selected has a bar at its
		// start edge, so a hovered row never looks like a second selection.
		// Contrast themes (D-20): Highlight and HighlightText say it instead.
		selected
			? 'bg-fill before:absolute before:inset-y-0 before:start-0 before:w-0.5 before:bg-accent forced-colors:bg-[color:Highlight] forced-colors:**:text-[color:HighlightText] forced-colors:before:hidden'
			: 'hover:bg-fill/60'
	]}>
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
	<span id="{id}-when" class="sr-only">{described}</span>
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
