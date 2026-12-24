import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { isFromServer } from '../utils/helpers.utils';
import { isGuestToken } from '../utils/guest.utils';
import type { RootState } from '../types/redux';
import type { User } from '../types/models';

interface UserState {
	user: User | null;
	token: string | null;
	isLoggedIn: boolean | null;
}

const initialState: UserState = {
	user: null,
	token: isFromServer() ? null : localStorage.getItem('token'),
	isLoggedIn: isFromServer() ? null : localStorage.getItem('token') ? true : false,
};

const userSlice = createSlice({
	name: 'user',
	initialState,
	reducers: {
		loginUserSuccess(state, action) {
			state.user = action.payload.user;
			state.token = action.payload.token;
			state.isLoggedIn = true;
			localStorage.setItem('token', action.payload.token);
		},
		// Replaces the login token of the same user
		updateToken(state, action: PayloadAction<string>) {
			state.token = action.payload;
			localStorage.setItem('token', action.payload);
		},
		logoutUser(state) {
			state.user = null;
			state.token = null;
			state.isLoggedIn = false;
		},
	},
});

// Selector to access the user object
export const selectUserToken = (state: RootState) => state.user.token;
export const selectUser = (state: RootState) => state.user.user;
export const selectIsGuest = (state: RootState) => isGuestToken(state.user.token);

export const { loginUserSuccess, updateToken, logoutUser } = userSlice.actions;
export default userSlice.reducer;
