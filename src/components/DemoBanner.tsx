import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import useResizeObserver from '../hooks/useResizeObserver';
import { handleLogout } from '../utils/logout.utils';

// Tells full-height pages how much room the banner takes, so it doesn't make them scroll
const setBannerHeight = (height: number | Record<string, number>) =>
	document.documentElement.style.setProperty('--demo-banner-height', `${height}px`);

// The line at the top of every page in demo mode
const DemoBanner = () => {
	const dispatch = useDispatch();
	const bannerRef = useRef<HTMLDivElement>(null);
	useResizeObserver(bannerRef, setBannerHeight, 'height');

	// Give the room back when the demo ends
	useEffect(
		() => () => {
			document.documentElement.style.removeProperty('--demo-banner-height');
		},
		[]
	);

	return (
		<div ref={bannerRef} role="status" className="bg-color-gray-300 text-center text-[14px] py-1 px-4">
			You're in demo mode. Changes to settings only affect your browser.{' '}
			<button type="button" className="underline font-semibold" onClick={() => handleLogout(dispatch, '/signup')}>
				Sign up to connect your own TickTick
			</button>
		</div>
	);
};

export default DemoBanner;
