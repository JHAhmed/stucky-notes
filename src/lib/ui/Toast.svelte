<script lang="ts">
	import { onMount } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, fly } from 'svelte/transition';
	import Button from './Button.svelte';

	type Props = {
		message: string;
		action: string;
		onaction: () => void;
		/** Time's up, or the toast was dismissed. */
		ondone: () => void;
		ms?: number;
	};

	let { message, action, onaction, ondone, ms = 3000 }: Props = $props();

	let timer: ReturnType<typeof setTimeout> | undefined;
	let hovered = false;
	let focused = false;

	function start() {
		clearTimeout(timer);
		timer = setTimeout(ondone, ms);
	}

	// It waits while you're over it or on its button, then gets its full time again.
	function pause() {
		clearTimeout(timer);
	}

	function resume() {
		if (!hovered && !focused) start();
	}

	onMount(() => {
		start();
		return () => clearTimeout(timer);
	});
</script>

<!-- DESIGN.md toast: a floating surface at the bottom centre of the content
     card, 160ms fade plus 4px rise in, 100ms fade out. The page announces the
     message in its own live region, which exists before the toast does. -->
<div
	role="group"
	aria-label={message}
	class="absolute bottom-4 left-1/2 flex h-11 -translate-x-1/2 items-center gap-4 rounded-lg bg-surface pr-1.5 pl-4 type-body text-ink shadow-floating"
	in:fly|global={{ y: prefersReducedMotion.current ? 0 : 4, duration: 160, easing: cubicOut }}
	out:fade|global={{ duration: 100 }}
	onpointerenter={() => {
		hovered = true;
		pause();
	}}
	onpointerleave={() => {
		hovered = false;
		resume();
	}}
	onfocusin={() => {
		focused = true;
		pause();
	}}
	onfocusout={() => {
		focused = false;
		resume();
	}}>
	<span class="whitespace-nowrap">{message}</span>
	<Button onclick={onaction}>{action}</Button>
</div>
