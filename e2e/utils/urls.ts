// Not the ports used for development (5173 and 8888), so the tests can run at the same time and never touch that data.
export const APP_PORT = 5273;
export const BACKEND_PORT = 8988;
export const APP_URL = `http://localhost:${APP_PORT}`;
export const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;
