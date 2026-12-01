<script lang="ts">
	import { onDestroy } from 'svelte';
	import { invoke } from '@tauri-apps/api/core';
	import {
		acceleratorFrom,
		heldKeys,
		keysOf,
		modifierOf,
		withHeld,
		type Modifier
	} from '../hotkey';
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
	// The modifier keys down right now, tracked from their own presses (see withHeld).
	// Nothing renders it directly, so it needn't be reactive.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const modifiers = new Set<Modifier>();
	const NONE = { code: '', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false };

	// While recording, the hotkey is off: registered, Windows would take the
	// current keys for a new note and they'd never reach the recorder (N-12).
	function start() {
		void invoke('pause_hotkey');
		recording = true;
		held = [];
		candidate = null;
		hint = null;
		modifiers.clear();
	}

	function stop() {
		if (recording) void invoke('resume_hotkey');
		recording = false;
		hint = null;
	}

	onDestroy(stop);

	async function confirm() {
		if (!candidate || saving) return;
		saving = true;
		const ok = candidate === accelerator || (await onchange(candidate));
		saving = false;
		if (ok) {
			stop();
		} else {
			// Windows said no: stay here to try other keys. The row says why.
			// Refusing put the old hotkey back, so switch it off again.
			void invoke('pause_hotkey');
			candidate = null;
			held = [];
		}
	}

	// While recording, every key press is ours: none reach the page.
	function onkeydown(event: KeyboardEvent) {
		if (!recording) return;
		event.preventDefault();
		event.stopPropagation();
		const modifier = modifierOf(event.code);
		if (modifier) modifiers.add(modifier);
		if (event.repeat) return;
		if (event.key === 'Escape') return stop();
		if (event.key === 'Enter' && candidate) return void confirm();
		const press = withHeld(event, modifiers);
		const next = acceleratorFrom(press);
		if (next) {
			candidate = next;
			held = keysOf(next);
			hint = null;
			return;
		}
		// Not a hotkey (yet): show what's held, and say why if a key came with it.
		candidate = null;
		held = heldKeys(press);
		const withKey = held.length > heldKeys(press, false).length;
		hint = press.metaKey
			? "The Windows key can't be used."
			: withKey
				? 'Hold two of Ctrl, Alt and Shift with it.'
				: null;
	}

	// Letting go of a modifier before the combination is complete.
	function onkeyup(event: KeyboardEvent) {
		const modifier = modifierOf(event.code);
		if (modifier) modifiers.delete(modifier);
		if (!recording || candidate) return;
		event.preventDefault();
		held = heldKeys(withHeld(NONE, modifiers), false);
	}
</script>

<!-- A key let go in another window never reaches us, so forget them all on blur,
     and stop recording. -->
<svelte:window
	onkeydowncapture={onkeydown}
	onkeyupcapture={onkeyup}
	onblur={() => {
		modifiers.clear();
		// Away from the window, the recorder can't hear keys: give the hotkey back.
		stop();
	}} />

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
	<Button disabled={!candidate || saving} onclick={() => void confirm()}>Confirm</Button>
	<IconButton label="Discard the new keys" tone="danger" onclick={stop}>
		<MultiplyIcon class="size-4" />
	</IconButton>
{:else}
	<Kbd keys={keysOf(accelerator)} />
	<Button onclick={start}>Change</Button>
{/if}
