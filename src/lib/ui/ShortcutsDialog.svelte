<script lang="ts">
	import { keysOf } from '../hotkey';
	import { shortcutGroups } from '../shortcuts';
	import IconButton from './IconButton.svelte';
	import Kbd from './Kbd.svelte';
	import MultiplyIcon from '~icons/mage/multiply';

	type Props = {
		open: boolean;
		/** The new-note accelerator, such as 'Ctrl+Alt+KeyN'. */
		hotkey: string;
		onclose: () => void;
	};

	let { open, hotkey, onclose }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();
	const groups = $derived(shortcutGroups(keysOf(hotkey)));

	// A click on the scrim lands on the dialog element itself, outside its box.
	function onclick(event: MouseEvent) {
		if (!dialog || event.target !== dialog) return;
		const box = dialog.getBoundingClientRect();
		const inside =
			event.clientX >= box.left &&
			event.clientX <= box.right &&
			event.clientY >= box.top &&
			event.clientY <= box.bottom;
		if (!inside) onclose();
	}

	// showModal() gives focus trapping, Escape to close and the ::backdrop scrim.
	$effect(() => {
		if (open && !dialog?.open) dialog?.showModal();
		if (!open && dialog?.open) dialog.close();
	});
</script>

<!-- 480px wide; the body scrolls when the window is short. -->
<dialog
	bind:this={dialog}
	aria-labelledby="shortcuts-title"
	{onclick}
	onclose={() => {
		if (open) onclose();
	}}
	class="m-auto flex max-h-[calc(100vh-96px)] w-[480px] max-w-[calc(100vw-32px)] flex-col rounded-xl bg-surface text-ink shadow-floating not-open:hidden backdrop:bg-scrim">
	<header class="flex items-center justify-between gap-4 px-5 pt-4 pb-3">
		<h2 id="shortcuts-title" class="type-headline">Keyboard shortcuts</h2>
		<IconButton label="Close" onclick={onclose}><MultiplyIcon class="size-4" /></IconButton>
	</header>

	<div class="scrollbar-app min-h-0 flex-1 divide-y divide-hairline overflow-auto px-5">
		{#each groups as group (group.label)}
			<section class="flex flex-col py-3">
				<h3 class="pb-1 type-label text-ink-muted">{group.label}</h3>
				{#each group.shortcuts as shortcut (shortcut.action)}
					<div class="flex min-h-8 items-center justify-between gap-4 py-1">
						<div class="flex flex-col">
							<span class="type-body">{shortcut.action}</span>
							{#if shortcut.detail}
								<span class="type-caption text-ink-subtle">{shortcut.detail}</span>
							{/if}
						</div>
						<span class="flex shrink-0 items-center gap-1.5 type-caption text-ink-subtle">
							{#each shortcut.combos as combo, i (i)}
								{#if i > 0}or{/if}
								<Kbd keys={combo} />
							{/each}
							{#if shortcut.then}{shortcut.then}{/if}
						</span>
					</div>
				{/each}
			</section>
		{/each}
	</div>

	<footer class="flex items-center justify-between gap-4 border-t border-hairline px-5 py-3">
		<span class="flex items-center gap-1.5 type-caption text-ink-muted">
			Press <Kbd keys={['Ctrl', '/']} /> in the Dashboard to open this
		</span>
	</footer>
</dialog>
