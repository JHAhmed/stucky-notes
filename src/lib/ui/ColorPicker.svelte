<script lang="ts">
	import type { NoteColor } from '../notes';
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import Popover from './Popover.svelte';
	import Swatches from './Swatches.svelte';
	import ColorSwatchIcon from '~icons/mage/color-swatch';

	type Props = { value: NoteColor; onpick: (color: NoteColor) => void };

	let { value, onpick }: Props = $props();
	let panel: HTMLElement | undefined = $state();

	function pick(color: NoteColor) {
		panel?.hidePopover();
		if (color !== value) onpick(color);
	}
</script>

<NoteHeaderButton label="Colour" popovertarget="color-picker" style="anchor-name: --color-button">
	<ColorSwatchIcon class="size-3.5" />
</NoteHeaderButton>

<Popover id="color-picker" anchor="--color-button" bind:element={panel}>
	<Swatches {value} onpick={pick} />
</Popover>
