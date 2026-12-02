<script lang="ts">
	import { onMount } from 'svelte';
	import { getVersion } from '@tauri-apps/api/app';
	import { invoke } from '@tauri-apps/api/core';
	import { openUrl } from '@tauri-apps/plugin-opener';
	import { checkForUpdates, type UpdateStatus } from '../updates';
	import Button from './Button.svelte';
	import LicencesDialog from './LicencesDialog.svelte';
	import SettingsGroup from './SettingsGroup.svelte';
	import SettingsRow from './SettingsRow.svelte';
	import GlobeIcon from '~icons/mage/globe';
	import InformationCircleIcon from '~icons/mage/information-circle';
	import MessageInfoIcon from '~icons/mage/message-info-round';
	import StarsIcon from '~icons/mage/stars-c';

	type Props = {
		update: UpdateStatus;
		/** Restart to install the waiting update. */
		onupdate: () => void;
		/** A check you asked for finished. */
		oncheck: (status: UpdateStatus) => void;
	};

	let { update, onupdate, oncheck }: Props = $props();

	const REPO = 'https://github.com/JHAhmed/stucky-notes';
	const SITE = 'https://stucky.wurks.studio';

	let version = $state('');
	let logError: string | null = $state(null);
	let licencesOpen = $state(false);

	const description = $derived.by(() => {
		switch (update.state) {
			case 'off':
				return "Dev builds don't update";
			case 'checking':
				return 'Checking for updates…';
			case 'upToDate':
				return 'Up to date';
			case 'ready':
				return `Version ${update.version} is ready. It installs when you restart or quit.`;
			default:
				return 'Checks for updates every few hours';
		}
	});

	async function check() {
		oncheck({ state: 'checking' });
		oncheck(await checkForUpdates());
	}

	async function openLogs() {
		try {
			await invoke('open_log_folder');
			logError = null;
		} catch (error) {
			logError = String(error);
		}
	}

	onMount(() => {
		void getVersion().then((v) => (version = v));
	});
</script>

<SettingsGroup label="About">
	<SettingsRow icon={InformationCircleIcon} name="Stucky Notes {version}" {description}>
		{#snippet message()}
			{#if update.state === 'failed'}
				<span class="type-caption text-danger">Couldn't check for updates. Are you online?</span>
			{:else if update.state === 'ready' && update.installFailed}
				<span class="type-caption text-danger">The update didn't install. Try again.</span>
			{/if}
		{/snippet}
		{#if update.state === 'ready'}
			<Button variant="primary" onclick={onupdate}>Restart to update</Button>
		{:else}
			<Button
				disabled={update.state === 'off' || update.state === 'checking'}
				onclick={() => void check()}>
				Check for updates
			</Button>
		{/if}
	</SettingsRow>
	<SettingsRow icon={GlobeIcon} name="Website" description="stucky.wurks.studio">
		<Button onclick={() => void openUrl(SITE)}>Open</Button>
	</SettingsRow>
	<SettingsRow icon={StarsIcon} name="What's new" description="Release notes for every version">
		<Button onclick={() => void openUrl(`${REPO}/releases`)}>Open</Button>
	</SettingsRow>
	<SettingsRow
		icon={MessageInfoIcon}
		name="Report a problem"
		description="Attaching the log file helps">
		{#snippet message()}
			{#if logError}<span class="type-caption text-danger">{logError}</span>{/if}
		{/snippet}
		<Button onclick={() => void openLogs()}>Log folder</Button>
		<Button onclick={() => void openUrl(`${REPO}/issues/new`)}>Report…</Button>
	</SettingsRow>
</SettingsGroup>

<p class="-mt-4 px-1 type-caption text-ink-subtle">
	Free software under the
	<button
		type="button"
		class="text-accent-ink underline underline-offset-2"
		onclick={() => void openUrl(`${REPO}/blob/main/LICENSE`)}>
		GPL-3.0 licence
	</button>, built on open-source packages under their own
	<button
		type="button"
		class="text-accent-ink underline underline-offset-2"
		onclick={() => (licencesOpen = true)}>
		licences
	</button>.
</p>

<LicencesDialog open={licencesOpen} onclose={() => (licencesOpen = false)} />
