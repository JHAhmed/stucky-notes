<script lang="ts">
	import Button from './Button.svelte';

	type Props = {
		open: boolean;
		title: string;
		body: string;
		confirm: string;
		/** Red for what can't be undone (the default); primary otherwise. */
		danger?: boolean;
		onconfirm: () => void;
		// Cancel, Escape, or the dialog closing any other way.
		oncancel: () => void;
	};

	let { open, title, body, confirm, danger = true, onconfirm, oncancel }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();
	// Screen readers announce the dialog by its title and read the body (C-28).
	const id = $props.id();

	// showModal() gives focus trapping, Escape to cancel and the ::backdrop scrim.
	$effect(() => {
		if (open && !dialog?.open) dialog?.showModal();
		if (!open && dialog?.open) dialog.close();
	});
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="{id}-title"
	aria-describedby="{id}-body"
	onclose={() => {
		if (open) oncancel();
	}}
	class="m-auto w-96 rounded-xl bg-surface p-5 text-ink shadow-floating backdrop:bg-scrim">
	<h2 id="{id}-title" class="type-headline">{title}</h2>
	<p id="{id}-body" class="mt-2 type-body text-ink-muted">{body}</p>
	<div class="mt-5 flex justify-end gap-2">
		<Button onclick={oncancel}>Cancel</Button>
		<Button variant={danger ? 'danger' : 'primary'} onclick={onconfirm}>{confirm}</Button>
	</div>
</dialog>
