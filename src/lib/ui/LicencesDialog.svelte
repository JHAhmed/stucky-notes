<script lang="ts">
	import IconButton from './IconButton.svelte';
	import MultiplyIcon from '~icons/mage/multiply';

	type Props = {
		open: boolean;
		onclose: () => void;
	};

	let { open, onclose }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();
	let text: string | null = $state(null);
	let failed = $state(false);

	// Written by scripts/licences.ts and shipped with the app's own files, so
	// reading it needs no permission. Fetched the first time it's opened.
	async function load() {
		try {
			const response = await fetch('/licenses/third-party.txt');
			if (!response.ok) throw new Error(String(response.status));
			text = await response.text();
		} catch {
			failed = true;
		}
	}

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
		if (open && !dialog?.open) {
			dialog?.showModal();
			if (text === null) void load();
		}
		if (!open && dialog?.open) dialog.close();
	});
</script>

<!-- 640px wide; the text scrolls. Escape stops here, so the Dashboard
     doesn't also close its note pane. -->
<dialog
	bind:this={dialog}
	aria-labelledby="licences-title"
	{onclick}
	onkeydown={(event) => {
		if (event.key === 'Escape') event.stopPropagation();
	}}
	onclose={() => {
		if (open) onclose();
	}}
	class="m-auto flex h-[calc(100vh-96px)] w-[640px] max-w-[calc(100vw-32px)] flex-col rounded-xl bg-surface text-ink shadow-floating not-open:hidden backdrop:bg-scrim">
	<header class="flex items-center justify-between gap-4 px-5 pt-4 pb-3">
		<h2 id="licences-title" class="type-headline">Third-party licences</h2>
		<IconButton label="Close" onclick={onclose}><MultiplyIcon class="size-4" /></IconButton>
	</header>

	<div class="scrollbar-app min-h-0 flex-1 overflow-auto border-t border-hairline px-5 py-3">
		{#if failed}
			<p class="type-body text-danger">Couldn't read the licences file.</p>
		{:else if text === null}
			<p class="type-body text-ink-muted">Loading…</p>
		{:else}
			<pre class="type-caption font-mono whitespace-pre-wrap text-ink-muted">{text}</pre>
		{/if}
	</div>
</dialog>
