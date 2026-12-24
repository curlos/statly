import { render, renderHook } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { Provider } from 'react-redux';
import { ApplyDefaultDateRangeProvider } from '../contexts/ApplyDefaultDateRangeContext';
import { FontLoadingProvider } from '../contexts/useFontLoadingContext';
import { SearchParamsProvider } from '../contexts/useSearchParamsContext';
import { ThemeProvider } from '../contexts/useThemeContext';
import { UserSettingsProvider } from '../pages/focus-records/useUserSettingsContext';
import { loginUserSuccess } from '../slices/userSlice';
import store from '../store/store';
import { makeUser } from './fixtures';
import { setTestUrl } from './testUrl';

export const makeToken = (payload: object) => `header.${btoa(JSON.stringify(payload))}.signature`;
export const USER_TOKEN = makeToken({ userId: 'user-1' });
export const GUEST_TOKEN = makeToken({ userId: 'user-1', isGuest: true });

export const logIn = (token = USER_TOKEN) => store.dispatch(loginUserSuccess({ user: makeUser(), token }));

interface Options {
	url?: string;
	// Logged in as a normal user by default. Pass GUEST_TOKEN for a guest, or null for logged out.
	token?: string | null;
}

// The same providers, in the same order, as the logged-in app (pages/+Wrapper.tsx).
// eslint-disable-next-line react-refresh/only-export-components
const AllProviders = ({ children }: { children: ReactNode }) => (
	<Provider store={store}>
		<FontLoadingProvider>
			<SearchParamsProvider>
				<ThemeProvider>
					<UserSettingsProvider>
						<ApplyDefaultDateRangeProvider>{children}</ApplyDefaultDateRangeProvider>
					</UserSettingsProvider>
				</ThemeProvider>
			</SearchParamsProvider>
		</FontLoadingProvider>
	</Provider>
);

const prepare = ({ url = '/', token = USER_TOKEN }: Options) => {
	setTestUrl(url);
	if (token) logIn(token);
};

export const renderWithApp = (ui: ReactElement, options: Options = {}) => {
	prepare(options);
	return render(ui, { wrapper: AllProviders });
};

export const renderHookWithApp = <T,>(hook: () => T, options: Options = {}) => {
	prepare(options);
	return renderHook(hook, { wrapper: AllProviders });
};
