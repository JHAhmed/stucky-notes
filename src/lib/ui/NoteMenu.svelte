<script lang="ts">
	import type { Component } from 'svelte';
	import type { NoteColor } from '../notes';
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import Popover from './Popover.svelte';
	import Swatches from './Swatches.svelte';
	import CopyIcon from '~icons/mage/copy';
	import DashboardIcon from '~icons/mage/dashboard';
	import DotsHorizontalIcon from '~icons/mage/dots-horizontal';
	import EditIcon from '~icons/mage/edit';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import TrashIcon from '~icons/mage/trash';

	// Each item shows only if the place using the menu passes it.
	type Props = {
		/** The note's colour: the swatches open the menu (the header has no
		 *  colour button of its own). */
		color?: { value: NoteColor; onpick: (color: NoteColor) => void };
		/** Whether the note has a title, and opening its field: "Add title" or
		 *  "Rename". The way in from the keyboard, and for a note with no title
		 *  to double-click (O-01). */
		title?: { has: boolean; onedit: () => void };
		/** Checklists only: whether ticked items are hidden, and the switch. */
		completed?: { hidden: boolean; ontoggle: () => void };
		onduplicate?: () => void;
		ondashboard?: () => void;
		ontrash?: () => void;
	};

	let { color, title, completed, onduplicate, ondashboard, ontrash }: Props = $props();

	let panel: HTMLElement | undefined = $state();

	// Close the menu, then act.
	function pick(action: () => void) {
		panel?.hidePopover();
		action();
	}
</script>

{#snippet item(Icon: Component, label: string, action: () => void)}
	<!-- DESIGN.md popover menu items: 32px, rounded fill on hover. -->
	<button
		type="button"
		class="flex h-8 w-full items-center gap-2 rounded-sm px-2 type-body whitespace-nowrap transition-colors duration-120 ease-out hover:bg-fill"
		onclick={() => pick(action)}>
		<Icon class="size-4 text-ink-subtle" />
		{label}
	</button>
{/snippet}

<NoteHeaderButton label="More actions" popovertarget="note-menu" style="anchor-name: --menu-button">
	<DotsHorizontalIcon class="size-3.5" />
</NoteHeaderButton>

<Popover id="note-menu" anchor="--menu-button" bind:element={panel}>
	{#if color}
		{@const current = color}
		<!-- Colour first, under a label, then a hairline before the actions. -->
		<div class="flex flex-col gap-2 px-2 pt-1.5 pb-2.5">
			<span class="type-label text-ink-muted">Colour</span>
			<Swatches
				value={current.value}
				onpick={(picked: NoteColor) => {
					panel?.hidePopover();
					if (picked !== current.value) current.onpick(picked);
				}} />
		</div>
		<div class="mx-0.5 mb-1.5 border-t border-hairline"></div>
	{/if}
	{#if title}
		{@render item(EditIcon, title.has ? 'Rename' : 'Add title', title.onedit)}
	{/if}
	{#if completed}
		{#if completed.hidden}
			{@render item(EyeIcon, 'Show completed', completed.ontoggle)}
		{:else}
			{@render item(EyeOffIcon, 'Hide completed', completed.ontoggle)}
		{/if}
	{/if}
	{#if onduplicate}
		{@render item(CopyIcon, 'Duplicate', onduplicate)}
	{/if}
	{#if ondashboard}
		{@render item(DashboardIcon, 'Show in Dashboard', ondashboard)}
	{/if}
	{#if ontrash}
		{@render item(TrashIcon, 'Move to Trash', ontrash)}
	{/if}
</Popover>
