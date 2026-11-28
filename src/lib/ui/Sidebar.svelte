<script lang="ts">
	import { dev } from '$app/env';
	import { resolve } from '$app/paths';
	import type { View } from '../dashboard';
	import { keysOf } from '../hotkey';
	import Button from './Button.svelte';
	import IconButton from './IconButton.svelte';
	import Kbd from './Kbd.svelte';
	import NavItem from './NavItem.svelte';
	import LayoutLeftIcon from '~icons/mage/layout-left';
	import NoteTextIcon from '~icons/mage/note-text';
	import PlusIcon from '~icons/mage/plus';
	import SettingsIcon from '~icons/mage/settings';
	import TrashIcon from '~icons/mage/trash';

	type Props = {
		view: View;
		collapsed: boolean;
		noteCount: number;
		trashCount: number;
		/** The new-note accelerator, such as 'Ctrl+Alt+KeyN'. */
		hotkey: string;
		onview: (view: View) => void;
		ontoggle: () => void;
		onnew: () => void;
	};

	let { view, collapsed, noteCount, trashCount, hotkey, onview, ontoggle, onnew }: Props = $props();
	const keys = $derived(keysOf(hotkey));
</script>

<!-- DESIGN.md: 208px on the canvas, or a 56px rail of square buttons. -->
<aside class={['flex shrink-0 flex-col gap-6 pt-3 pb-4', collapsed ? 'w-14 px-2' : 'w-52 px-3']}>
	<div class={['flex h-8 items-center', collapsed ? 'justify-center' : 'justify-between pl-2.5']}>
		{#if !collapsed}<span class="type-wordmark-sm">Stucky</span>{/if}
		<IconButton
			label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
			aria-expanded={!collapsed}
			onclick={ontoggle}>
			<LayoutLeftIcon class="size-4" />
		</IconButton>
	</div>

	<nav class="flex flex-col gap-1">
		<NavItem
			label="Notes"
			icon={NoteTextIcon}
			selected={view === 'notes'}
			count={noteCount}
			{collapsed}
			onclick={() => onview('notes')} />
		<NavItem
			label="Trash"
			icon={TrashIcon}
			selected={view === 'trash'}
			count={trashCount}
			{collapsed}
			onclick={() => onview('trash')} />
		<NavItem
			label="Settings"
			icon={SettingsIcon}
			selected={view === 'settings'}
			{collapsed}
			onclick={() => onview('settings')} />
	</nav>

	<div class="mt-auto flex flex-col gap-2.5">
		{#if dev && !collapsed}
			<div class="flex gap-3 px-2.5 type-caption">
				<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/design')}>
					Design
				</a>
				<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/storage')}>
					Storage
				</a>
			</div>
		{/if}
		{#if collapsed}
			<Button
				variant="primary"
				size="lg"
				square
				class="self-center"
				aria-label="New note"
				title="New note ({keys.join(' ')})"
				onclick={onnew}>
				<PlusIcon class="size-4" />
			</Button>
		{:else}
			<Button variant="primary" size="lg" onclick={onnew}>
				<PlusIcon class="size-4" /> New note
			</Button>
			<div class="flex justify-center"><Kbd {keys} /></div>
		{/if}
	</div>
</aside>
