import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import Sidebar from './Sidebar.svelte';

async function show(collapsed: boolean, backupFailed: boolean) {
	const onbackup = vi.fn();
	const nothing = () => {};
	await render(Sidebar, {
		view: 'notes',
		collapsed,
		noteCount: 0,
		trashCount: 0,
		hotkey: 'Ctrl+Alt+KeyN',
		hotkeyWorks: true,
		update: { state: 'unknown' },
		backupFailed,
		onview: nothing,
		ontoggle: nothing,
		onnew: nothing,
		onupdate: nothing,
		onbackup,
		onhelp: nothing
	});
	return onbackup;
}

for (const collapsed of [false, true]) {
	it(`says the daily backup failed, ${collapsed ? 'collapsed' : 'open'}`, async () => {
		const onbackup = await show(collapsed, true);
		await page.getByRole('button', { name: 'Daily backup failed' }).click();
		expect(onbackup).toHaveBeenCalledOnce();
	});
}

it('says nothing while backups work', async () => {
	await show(false, false);
	expect(page.getByRole('button', { name: 'Daily backup failed' }).elements()).toHaveLength(0);
});
