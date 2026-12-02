<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		id: string;
		/** The CSS anchor-name of the button that opens it, e.g. "--color-button". */
		anchor: string;
		element?: HTMLElement;
		children: Snippet;
	};

	let { id, anchor, element = $bindable(), children }: Props = $props();
</script>

<!-- The browser's popover: it closes on Escape and on a click outside, and
     sits above everything. -->
<div
	bind:this={element}
	{id}
	popover="auto"
	class="popover m-0 scrollbar-app overflow-y-auto overscroll-contain rounded-lg bg-surface p-1.5 text-ink shadow-floating"
	style:position-anchor={anchor}>
	{@render children()}
</div>

<style>
	/* Below the button, right edges aligned (CSS anchor positioning). */
	.popover {
		inset: auto;
		top: anchor(bottom);
		right: anchor(right);
		margin-top: 4px;
		/* A note can be shorter than its menu: stop 8px from the window's
		   bottom (the paper's edge in a note) and scroll. The height stays the
		   popover's fit-content; bottom only sets the space it may stretch to.
		   The scroll and its scrollbar are the classes above. */
		bottom: 8px;
		max-height: -webkit-fill-available;
		max-height: stretch;
		/* A menu's scrollbar sits quieter than a page's: it's a short list. */
		--scrollbar-rest: 25%;
		/* DESIGN.md: 160ms fade plus 4px rise in, 100ms fade out. */
		transition:
			opacity 100ms ease-out,
			translate 100ms ease-out,
			display 100ms allow-discrete,
			overlay 100ms allow-discrete;
	}

	.popover:not(:popover-open) {
		opacity: 0;
		translate: 0 4px;
	}

	.popover:popover-open {
		transition-duration: 160ms;
	}

	@starting-style {
		.popover:popover-open {
			opacity: 0;
			translate: 0 4px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.popover,
		.popover:not(:popover-open) {
			translate: none;
		}
	}
</style>
