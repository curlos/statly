# Statly (frontend)

An analytics app for your completed tasks and focus sessions. React, Vite, Vike (server-side rendering), TypeScript, Redux Toolkit with RTK Query, and Tailwind. The API is in the `statly-backend` repo.

- `src/pages/`: one folder per page
- `src/components/`, `src/hooks/`, `src/utils/`, `src/contexts/`: shared code
- `src/services/resources/`: the API calls (RTK Query)
- `src/themes/`: the UI themes; read `src/themes/README.md` before changing or adding one

Commands: `npm run dev` (port 5173), `npm run check` (Prettier, ESLint, types), `npm test` (Vitest; one file: `npx vitest run <path>`), `npm run e2e` (Playwright browser tests; needs `statly-backend` next to this folder), `npm run build`.

## Branches
- `main` is the live site: every push to it goes online. Never commit, merge or push to it.
- `develop` is the next version of Statly. Work is done on a branch started from `develop` and merged back into it.

## How to work here
1. Read the relevant files first, then show a short plan with a todo list. Wait for approval before changing code.
2. Keep every change as small and simple as possible, and reuse the patterns and utilities that already exist.
3. Give each function, route or larger block a one-line comment that says what it does. No long explanations.
4. New behavior gets tests, next to the existing ones, including error and edge cases.
5. While working, run only the tests for what changed. Before a commit, run `npm run check`, `npm test` and `npm run build`.
6. Never use the live database for development or tests: use a local MongoDB.
7. Never commit keys, tokens, `.env` files or anyone's personal data.
8. Only add fonts, icons and images that are free to use on a website, and note where they came from.
9. At the end, summarize what changed, what was tested and what wasn't.
