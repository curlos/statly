import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { expect, type APIRequestContext } from '@playwright/test';
import { BACKEND_URL } from './urls';

export interface Account {
	name: string;
	email: string;
	password: string;
	token: string;
}

// The demo account's data as a backup file: 488 focus records, 414 tasks and 6 projects.
export const BACKUP_FILE = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	'../../../statly-backend/src/test-utils/fixtures/test-account-backup.json'
);

let count = 0;

// Different every time, so tests never share an account.
export const makeLogin = () => ({
	name: 'John Smith',
	email: `e2e-${Date.now()}-${process.pid}-${++count}@example.com`,
	password: 'Test1234!',
});

// Signs up through the backend directly, for tests that aren't about signing up.
export const createAccount = async (request: APIRequestContext): Promise<Account> => {
	const login = makeLogin();
	const response = await request.post(`${BACKEND_URL}/users/register`, { data: login });
	expect(response.ok(), 'signing up a test account').toBe(true);
	return { ...login, token: (await response.json()).token };
};

// Fills an account by uploading a backup, the same way the app's import does.
export const importBackup = async (request: APIRequestContext, { token }: Account, backup: string | object) => {
	const buffer = typeof backup === 'string' ? fs.readFileSync(backup) : Buffer.from(JSON.stringify(backup));
	const response = await request.post(`${BACKEND_URL}/import/backup`, {
		headers: { authorization: `Bearer ${token}` },
		multipart: { fileToImport: { name: 'backup.json', mimeType: 'application/json', buffer } },
	});
	expect(response.ok(), 'importing a backup').toBe(true);
	expect((await response.json()).summary.totalFailed, 'documents that failed to import').toBe(0);
};
