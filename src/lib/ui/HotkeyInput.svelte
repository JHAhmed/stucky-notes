<script lang="ts">
	import { acceleratorFrom, keysOf } from '../hotkey';
	import Button from './Button.svelte';
	import Kbd from './Kbd.svelte';

	type Props = {
		accelerator: string;
		/** Called with the new keys; the page asks Rust to register them. */
		onchange: (accelerator: string) => void;
	};

	let { accelerator, onchange }: Props = $props();
	let recording = $state(false);

	// While recording, every key press is ours: none reach the page.
	function onkeydown(event: KeyboardEvent) {
		if (!recording) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.key === 'Escape') {
			recording = false;
			return;
		}
		const next = acceleratorFrom(event);
		if (!next) return;
		recording = false;
		if (next !== accelerator) onchange(next);
	}
</script>

<svelte:window onkeydowncapture={onkeydown} />

{#if recording}
	<span class="type-body text-ink-muted">Press the new keys</span>
{:else}
	<Kbd keys={keysOf(accelerator)} />
{/if}
<Button onclick={() => (recording = !recording)}>{recording ? 'Cancel' : 'Change'}</Button>
