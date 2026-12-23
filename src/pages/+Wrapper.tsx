import '../index.css';
import '../App.css';
import '../fonts';
import '../themes/hades.css';
import '../themes/p3r.css';
import '../themes/p4.css';
import '../themes/p5.css';
import '../themes/cyberpunk.css';
import '../themes/ff7r.css';
import '../themes/mgs.css';
import '../themes/rdr2.css';
import '../themes/bf1.css';
import '../themes/warzone.css';
import '../themes/hades2.css';
import '../themes/sotn.css';
import '../themes/mario-wonder.css';
import '../themes/pokemon-rse.css';
import '../themes/pokemon-plat.css';
import '../themes/dk-bananza.css';
import '../themes/ink-marker.css';
import 'material-symbols';

import { Provider, useSelector, useDispatch } from 'react-redux';
import store from '../store/store';
import GlobalModalList from '../components/Modal/GlobalModalList';
import { ThemeProvider, useThemeContext } from '../contexts/useThemeContext';
import { SearchParamsProvider } from '../contexts/useSearchParamsContext';
import { UserSettingsProvider } from './focus-records/useUserSettingsContext';
import { ApplyDefaultDateRangeProvider } from '../contexts/ApplyDefaultDateRangeContext';
import { usePageContext } from 'vike-react/usePageContext';
import { selectUserToken, selectIsGuest, loginUserSuccess } from '../slices/userSlice';
import { navigate } from 'vike/client/router';
import { useAutoSync } from '../hooks/useAutoSync';
import { handleLogout } from '../utils/logout.utils';
import { FontLoadingProvider } from '../contexts/useFontLoadingContext';
import { useGetLoggedInUserQuery } from '../services/resources/usersApi';
import Toast from '../components/Toast';
import GuestTooltip from '../components/GuestTooltip';
import CopicFilterDefs from '../components/CopicFilterDefs';
import DkFilterDefs from '../components/DkFilterDefs';
import { useEffect } from 'react';
import { ErrorBoundary } from '@sentry/react';
import ErrorPage from '../components/ErrorPage';
import { startErrorReporting } from '../utils/errorReporting';

startErrorReporting();

const globalClasses = 'text-white select-none';

interface WrapperProps {
	children: React.ReactNode;
}

export const Wrapper: React.FC<WrapperProps> = ({ children }) => {
	return (
		<ErrorBoundary fallback={<ErrorPage />}>
			<Provider store={store}>
				<FontLoadingProvider>
					<ProviderList>{children}</ProviderList>
				</FontLoadingProvider>
			</Provider>
		</ErrorBoundary>
	);
};

interface ProviderListProps {
	children: React.ReactNode;
}

const ProviderList: React.FC<ProviderListProps> = ({ children }) => {
	const pageContext = usePageContext();
	const pageRoute = pageContext?.urlParsed?.pathname;
	const isLoggedIn = useSelector(selectUserToken);
	const dispatch = useDispatch();

	// Fetch user data if token exists but user data is not loaded
	const { data: userData } = useGetLoggedInUserQuery();

	useEffect(() => {
		if (userData && isLoggedIn) {
			dispatch(loginUserSuccess({ user: userData, token: isLoggedIn }));
		}
	}, [userData, isLoggedIn, dispatch]);

	const isOnLoginOrSignupPage = pageRoute === '/login' || pageRoute === '/signup' || pageRoute === '/demo';

	if (!isLoggedIn) {
		// If not on login/signup page, navigate there
		if (!isOnLoginOrSignupPage) {
			navigate('/login');
			// Keep rendering with providers during transition to prevent context errors
			// Fall through to the main return at the bottom
		} else {
			// On login/signup page: render without providers
			return (
				<ThemeProvider>
					<div className={globalClasses}>
						{children}

						{/* Modals */}
						<GlobalModalList isAuthPage={true} />
					</div>
				</ThemeProvider>
			);
		}
	}

	// Logged in OR transitioning to login: render with all providers
	return (
		<SearchParamsProvider>
			<ThemeProvider>
				<UserSettingsProvider>
					<ApplyDefaultDateRangeProvider>
						<LoggedInBase children={children} />
					</ApplyDefaultDateRangeProvider>
				</UserSettingsProvider>
			</ThemeProvider>
		</SearchParamsProvider>
	);
};

interface LoggedInBaseProps {
	children: React.ReactNode;
}

const LoggedInBase: React.FC<LoggedInBaseProps> = ({ children }) => {
	const themeContext = useThemeContext();
	const { selectedFontFamilyKey, uiTheme } = themeContext;

	const isGuest = useSelector(selectIsGuest);
	const dispatch = useDispatch();

	useAutoSync();

	const globalStyle = {
		// Game UI themes (e.g. Hades) set their own fonts.
		fontFamily:
			selectedFontFamilyKey !== 'Default' && (uiTheme === 'default' || uiTheme === 'ink-marker')
				? `'${selectedFontFamilyKey}'`
				: '',
	};

	return (
		<div className={globalClasses} style={globalStyle}>
			{isGuest && (
				<div role="status" className="bg-color-gray-300 text-center text-[14px] py-1 px-4">
					You're in demo mode. Changes to settings only affect your browser.{' '}
					<button
						type="button"
						className="underline font-semibold"
						onClick={() => handleLogout(dispatch, '/signup')}
					>
						Sign up to connect your own TickTick
					</button>
				</div>
			)}

			{children}

			{/* Modals */}
			<GlobalModalList />

			{/* Toast notifications */}
			<Toast />

			{/* Says why something is turned off, when the mouse is over it in demo mode */}
			{isGuest && <GuestTooltip />}

			{/* Copic marker texture filter for charts in the Ink & Marker UI theme */}
			{uiTheme === 'ink-marker' && <CopicFilterDefs />}

			{/* Hand-drawn border filter for the Donkey Kong Bananza UI theme */}
			{uiTheme === 'dk-bananza' && <DkFilterDefs />}
		</div>
	);
};
