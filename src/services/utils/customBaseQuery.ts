import { fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { logoutUser, updateToken } from '../../slices/userSlice';
import { showToast } from '../../slices/toastSlice';
import {
	GUEST_DISABLED_MESSAGE,
	getGuestRequestAction,
	getNewerToken,
	isGuestToken,
	saveGuestSettingsPatch,
	withGuestRingsHeader,
} from '../../utils/guest.utils';

interface RootState {
	user: {
		token?: string | null;
		isLoggedIn?: boolean | null;
	};
}

interface ViteImportMeta {
	readonly env: {
		readonly VITE_SERVER_URL: string;
	};
}

// Public endpoints that don't require authentication
const PUBLIC_ENDPOINTS = new Set(['/users/register', '/users/login', '/users/guest']);

const isInvalidToken = (error?: FetchBaseQueryError) =>
	error?.status === 401 && (error.data as { message?: string } | undefined)?.message === 'Invalid token';

const isPublicEndpoint = (url: string): boolean => {
	// Extract pathname (remove query params if present)
	const pathname = url.split('?')[0];
	// Normalize by ensuring leading slash
	const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
	return PUBLIC_ENDPOINTS.has(normalizedPath);
};

export const createAuthenticatedBaseQuery = (): BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> => {
	// Create the base query instance
	const baseQuery = fetchBaseQuery({
		baseUrl: (import.meta as unknown as ViteImportMeta).env.VITE_SERVER_URL,
		prepareHeaders: (headers, { getState }) => {
			const state = getState() as RootState;
			const token = state.user.token;
			if (token) {
				headers.set('authorization', `Bearer ${token}`);
			}
			return headers;
		},
	});

	// Return wrapper that checks authentication
	return async (args, api, extraOptions) => {
		const state = api.getState() as RootState;
		const token = state.user.token;

		// Extract URL from args
		const url = typeof args === 'string' ? args : args.url;

		if (isPublicEndpoint(url)) {
			return await baseQuery(args, api, extraOptions);
		}

		// Guests share one account so nothing they do is ever sent to be saved. Their settings changes are kept in their own browser instead.
		const isGuest = isGuestToken(token);
		const method = typeof args === 'string' ? 'GET' : args.method || 'GET';
		const body = typeof args === 'string' ? undefined : args.body;
		const guestAction = isGuest ? getGuestRequestAction(method, url, body) : 'allow';

		if (guestAction === 'save-locally') {
			saveGuestSettingsPatch(body as Record<string, unknown>);
			return { data: { guestLocal: true } };
		}

		if (guestAction === 'block') {
			api.dispatch(showToast(GUEST_DISABLED_MESSAGE));
			return {
				error: {
					status: 'CUSTOM_ERROR',
					error: 'Guest mode',
					data: {
						message: GUEST_DISABLED_MESSAGE,
					},
				} as FetchBaseQueryError,
			};
		}

		if (isGuest) {
			args = withGuestRingsHeader(args);
		}

		// Allow if: public endpoint OR has token
		if (token) {
			let result = await baseQuery(args, api, extraOptions);

			// The password was changed in another tab, so this one goes on with the new token too
			const newerToken = isInvalidToken(result.error) && getNewerToken(token);
			if (newerToken) {
				api.dispatch(updateToken(newerToken));
				result = await baseQuery(args, api, extraOptions);
			}

			// Check for auth errors that require logout
			if (result.error) {
				const errorData = result.error.data as { message?: string } | undefined;
				const is401InvalidToken = isInvalidToken(result.error);
				const is404UserNotFound = result.error.status === 404 && errorData?.message === 'User not found';

				// Logout only for: 401 with "Invalid token" OR 404 with "User not found". The reason we need to kick them out is because the logout button doesn't show up when this happens and the user would have to either log back in or sign up with a new account anyways.
				if (is401InvalidToken || is404UserNotFound) {
					// Dispatch logout action to clear Redux state
					api.dispatch(logoutUser());

					// Clear localStorage and sessionStorage, unless another tab has since logged in as someone else
					const savedToken = localStorage.getItem('token');
					if (!savedToken || savedToken === (newerToken || token)) localStorage.clear();
					sessionStorage.clear();

					// Redirect to login page
					window.location.href = '/login';

					// Return custom error to prevent error modal from showing
					return {
						error: {
							status: 'CUSTOM_ERROR',
							error: is404UserNotFound ? 'User not found' : 'Session expired',
							data: {
								message: is404UserNotFound
									? 'Your account was not found. Please log in again.'
									: 'Your session has expired. Please log in again.',
							},
						} as FetchBaseQueryError,
					};
				}
			}

			return result;
		}

		// Return custom error for unauthenticated requests to protected endpoints
		return {
			error: {
				status: 'CUSTOM_ERROR',
				error: 'Authentication required',
				data: {
					message: 'User is not logged in. Request skipped.',
				},
			} as FetchBaseQueryError,
		};
	};
};
