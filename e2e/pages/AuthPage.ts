import type { Page } from '@playwright/test';

// The login and signup forms.
export class AuthPage {
	constructor(private page: Page) {}

	get error() {
		return this.page.getByRole('alert').filter({ hasText: /\S/ });
	}

	async signUp({ name, email, password }: { name: string; email: string; password: string }) {
		await this.page.goto('/signup');
		await this.page.getByLabel('Name', { exact: true }).fill(name);
		await this.page.getByLabel('Email').fill(email);
		await this.page.getByLabel('Password', { exact: true }).fill(password);
		await this.page.getByLabel('Confirm Password').fill(password);
		await this.page.getByRole('button', { name: 'Sign Up' }).click();
	}

	async logIn({ email, password }: { email: string; password: string }) {
		await this.page.goto('/login');
		await this.page.getByLabel('Email').fill(email);
		await this.page.getByLabel('Password').fill(password);
		await this.page.getByRole('button', { name: 'Log In' }).click();
	}
}
