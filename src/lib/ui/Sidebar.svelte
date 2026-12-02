<script lang="ts">
	import type { View } from '../dashboard';
	import { keysOf } from '../hotkey';
	import type { UpdateStatus } from '../updates';
	import Button from './Button.svelte';
	import IconButton from './IconButton.svelte';
	import Kbd from './Kbd.svelte';
	import NavItem from './NavItem.svelte';
	import ExclamationTriangleIcon from '~icons/mage/exclamation-triangle';
	import LayoutLeftIcon from '~icons/mage/layout-left';
	import NoteTextIcon from '~icons/mage/note-text';
	import PlusIcon from '~icons/mage/plus';
	import QuestionIcon from '~icons/mage/question-mark-circle';
	import RefreshIcon from '~icons/mage/refresh';
	import SettingsIcon from '~icons/mage/settings';
	import TrashIcon from '~icons/mage/trash';

	type Props = {
		view: View;
		collapsed: boolean;
		noteCount: number;
		trashCount: number;
		/** The new-note accelerator, such as 'Ctrl+Alt+KeyN'. */
		hotkey: string;
		/** False while another app holds those keys: they aren't shown. */
		hotkeyWorks: boolean;
		update: UpdateStatus;
		/** The last daily backup didn't work. */
		backupFailed: boolean;
		onview: (view: View) => void;
		ontoggle: () => void;
		onnew: () => void;
		/** Restart to install the waiting update. */
		onupdate: () => void;
		/** Opens the daily backup's row in Settings, which says why. */
		onbackup: () => void;
		/** Opens the shortcuts dialog, which lists what the app can do. */
		onhelp: () => void;
	};

	let {
		view,
		collapsed,
		noteCount,
		trashCount,
		hotkey,
		hotkeyWorks,
		update,
		backupFailed,
		onview,
		ontoggle,
		onnew,
		onupdate,
		onbackup,
		onhelp
	}: Props = $props();
	const keys = $derived(keysOf(hotkey));
	const ready = $derived(update.state === 'ready' ? update.version : null);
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

	<div class="mt-auto flex flex-col gap-2">
		<!-- {#if dev && !collapsed}
			<div class="flex gap-3 px-2.5 type-caption">
				<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/design')}>
					Design
				</a>
				<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/storage')}>
					Storage
				</a>
			</div>
		{/if} -->
		{#if backupFailed && collapsed}
			<IconButton label="Daily backup failed" class="self-center" onclick={onbackup}>
				<ExclamationTriangleIcon class="size-4 text-danger" />
			</IconButton>
		{:else if backupFailed}
			<Button onclick={onbackup}>
				<ExclamationTriangleIcon class="size-4 text-danger" /> Daily backup failed
			</Button>
		{/if}
		{#if ready && collapsed}
			<IconButton label="Restart to update to {ready}" class="self-center" onclick={onupdate}>
				<RefreshIcon class="size-4 text-accent-ink" />
			</IconButton>
		{:else if ready}
			<!-- A downloaded update, so it doesn't wait for a Quit you may never do. -->
			<div class="flex flex-col gap-1.5">
				<p class="px-2.5 type-caption text-ink-muted">Version {ready} is ready</p>
				<Button onclick={onupdate}>
					<RefreshIcon class="size-4" /> Restart to update
				</Button>
			</div>
		{/if}
		{#if collapsed}
			<IconButton label="Help and shortcuts (Ctrl+/)" class="self-center" onclick={onhelp}>
				<QuestionIcon class="size-4" />
			</IconButton>
			<Button
				variant="primary"
				size="lg"
				square
				class="self-center"
				aria-label="New note"
				title={hotkeyWorks ? `New note (${keys.join(' ')})` : 'New note'}
				onclick={onnew}>
				<PlusIcon class="size-4" />
			</Button>
		{:else}
			<!-- Help on the left, the hotkey centred: an empty box on the right
			     balances the button. -->
			<div class="flex items-center justify-between">
				<IconButton label="Help and shortcuts (Ctrl+/)" onclick={onhelp}>
					<QuestionIcon class="size-4" />
				</IconButton>
				{#if hotkeyWorks}<Kbd {keys} />{/if}
				<span class="size-7" aria-hidden="true"></span>
			</div>
			<Button variant="primary" size="lg" onclick={onnew}>
				<PlusIcon class="size-4" /> New note
			</Button>
		{/if}
	</div>
</aside>
