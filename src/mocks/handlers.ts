import { http, HttpResponse } from 'msw';
import { makeProject, makeUser, makeUserSettings } from '../test-utils/fixtures';

export const API_URL = 'http://statly.test';

// The answers almost every test needs. A test changes one with server.use(http.get(...)).
export const handlers = [
	http.get(`${API_URL}/users/logged-in-user`, () => HttpResponse.json(makeUser())),
	http.get(`${API_URL}/user-settings`, () => HttpResponse.json(makeUserSettings())),
	http.get(`${API_URL}/projects`, () => HttpResponse.json([makeProject()])),
	http.get(`${API_URL}/projects/project-groups`, () => HttpResponse.json([])),
	http.get(`${API_URL}/sync/metadata`, () => HttpResponse.json({})),
];
