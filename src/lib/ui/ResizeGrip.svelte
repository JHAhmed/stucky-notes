<script lang="ts">
	import type { ClassValue } from 'svelte/elements';
	import ArrowDownRightIcon from '~icons/mage/arrow-down-right';

	type Props = {
		/** The page starts the native resize (startResizeDragging). */
		onresize: () => void;
		class?: ClassValue;
	};

	let { onresize, class: className }: Props = $props();

	function onpointerdown(event: PointerEvent) {
		if (event.button !== 0) return;
		// A press here resizes; it shouldn't also place the caret in the text.
		event.preventDefault();
		onresize();
	}
</script>

<!-- DESIGN.md resize grip (D-30): a 16px square in the paper's bottom-right
     corner with a 12px arrow in note ink at 40%. Mouse only, like the window's
     own border, so screen readers and Tab skip it. -->
<div
	aria-hidden="true"
	class={['grid size-4 cursor-nwse-resize place-items-center text-note-ink/40', className]}
	{onpointerdown}>
	<ArrowDownRightIcon class="size-3" />
</div>
