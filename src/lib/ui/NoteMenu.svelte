<script lang="ts">
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import Popover from './Popover.svelte';
	import DotsHorizontalIcon from '~icons/mage/dots-horizontal';
	import TrashIcon from '~icons/mage/trash';

	type Props = { ontrash: () => void };

	let { ontrash }: Props = $props();

	let panel: HTMLElement | undefined = $state();

	function trash() {
		panel?.hidePopover();
		ontrash();
	}
</script>

<NoteHeaderButton label="More" popovertarget="note-menu" style="anchor-name: --menu-button">
	<DotsHorizontalIcon class="size-3.5" />
</NoteHeaderButton>

<Popover id="note-menu" anchor="--menu-button" bind:element={panel}>
	<!-- DESIGN.md popover menu items: 32px, rounded fill on hover. -->
	<button
		type="button"
		class="flex h-8 w-full items-center gap-2 rounded-sm px-2 type-body whitespace-nowrap transition-colors duration-120 ease-out hover:bg-fill"
		onclick={trash}
	>
		<TrashIcon class="size-4 text-ink-subtle" /> Move to Trash
	</button>
</Popover>
