import { setupServer } from 'msw/node';
import { handlers } from './handlers';

// Answers the app's requests in tests. Any request without a handler fails the test (see setupTests.ts).
export const server = setupServer(...handlers);
