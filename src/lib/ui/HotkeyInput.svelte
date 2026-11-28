<script lang="ts">
	import { acceleratorFrom, heldKeys, keysOf } from '../hotkey';
	import Button from './Button.svelte';
	import IconButton from './IconButton.svelte';
	import Kbd from './Kbd.svelte';
	import MultiplyIcon from '~icons/mage/multiply';

	type Props = {
		accelerator: string;
		/** Asks Rust to swap the keys; resolves to false if Windows refused them. */
		onchange: (accelerator: string) => Promise<boolean>;
		/** Why the keys held now won't do, for the row to show. */
		hint?: string | null;
	};

	let { accelerator, onchange, hint = $bindable(null) }: Props = $props();

	let recording = $state(false);
	// The keys as you press them, and the full combination once there is one.
	let held: string[] = $state([]);
	let candidate: string | null = $state(null);
	let saving = $state(false);

	function start() {
		recording = true;
		held = [];
		candidate = null;
		hint = null;
	}

	function stop() {
		recording = false;
		hint = null;
	}

	async function confirm() {
		if (!candidate || saving) return;
		saving = true;
		const ok = candidate === accelerator || (await onchange(candidate));
		saving = false;
		if (ok) {
			stop();
		} else {
			// Windows said no: stay here to try other keys. The row says why.
			candidate = null;
			held = [];
		}
	}

	// While recording, every key press is ours: none reach the page.
	function onkeydown(event: KeyboardEvent) {
		if (!recording) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.repeat) return;
		if (event.key === 'Escape') return stop();
		if (event.key === 'Enter' && candidate) return void confirm();
		const next = acceleratorFrom(event);
		if (next) {
			candidate = next;
			held = keysOf(next);
			hint = null;
			return;
		}
		// Not a hotkey (yet): show what's held, and say why if a key came with it.
		candidate = null;
		held = heldKeys(event);
		const withKey = held.length > heldKeys(event, false).length;
		hint = event.metaKey
			? "The Windows key can't be used."
			: withKey
				? 'Hold Ctrl or Alt with it.'
				: null;
	}

	// Letting go of a modifier before the combination is complete.
	function onkeyup(event: KeyboardEvent) {
		if (!recording || candidate) return;
		event.preventDefault();
		held = heldKeys(event, false);
	}
</script>

<svelte:window onkeydowncapture={onkeydown} onkeyupcapture={onkeyup} />

<!-- DESIGN.md hotkey-input. At rest: the keys and Change. Recording: the keys
     you're holding, live; Confirm once they make a hotkey; the red × throws them away. -->
{#if recording}
	<span aria-live="polite" class="flex min-h-5 items-center">
		{#if held.length > 0}
			<Kbd keys={held} />
		{:else}
			<span class="type-body text-ink-muted">Press the new keys</span>
		{/if}
	</span>
	<Button variant="primary" disabled={!candidate || saving} onclick={() => void confirm()}>
		Confirm
	</Button>
	<IconButton label="Discard the new keys" tone="danger" onclick={stop}>
		<MultiplyIcon class="size-4" />
	</IconButton>
{:else}
	<Kbd keys={keysOf(accelerator)} />
	<Button onclick={start}>Change</Button>
{/if}
