import type { Page } from '@playwright/test';

// The menu on the right side of every page, and the account settings opened from it.
export class MainMenu {
	constructor(private page: Page) {}

	get userButton() {
		return this.page.getByRole('button', { name: /^User menu for/ });
	}

	async open() {
		await this.page.getByRole('button', { name: 'Open main menu' }).click();
	}

	async logOut() {
		await this.open();
		await this.userButton.click();
		await this.page.getByRole('menuitem', { name: 'Log Out' }).click();
	}

	async openSettings() {
		await this.open();
		await this.userButton.click();
		await this.page.getByRole('menuitem', { name: 'Settings' }).click();
	}

	async openPasswordForm() {
		await this.openSettings();
		await this.page.getByRole('button', { name: 'Edit Profile' }).click();
		await this.page.getByRole('tab', { name: 'Password' }).click();
	}

	async openManageData() {
		await this.openSettings();
		await this.page.getByRole('tab', { name: 'Manage Data' }).click();
	}

	async openDeleteData() {
		await this.openManageData();
		await this.page.getByRole('tab', { name: 'Delete Data' }).click();
	}

	// Picks backup files in the import section, like choosing them in the file window.
	async importFiles(files: string[]) {
		await this.openManageData();
		const chooser = this.page.waitForEvent('filechooser');
		await this.page.getByRole('button', { name: /^Import All Data/ }).click();
		await (await chooser).setFiles(files);
	}
}
