// Shown instead of a blank screen when the app breaks. It doesn't use the app's settings or data, since those could be what broke, only the color the theme left on the page.
const ErrorPage: React.FC = () => (
	<div
		role="alert"
		className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center bg-color-gray-700 text-white"
	>
		<img src="/favicon.svg" alt="Statly logo" className="w-[80px] h-[80px]" />
		<h1 className="text-[24px] font-bold">Something went wrong</h1>
		<p className="max-w-[400px]">Reloading the page usually fixes this.</p>
		<button
			type="button"
			className="bg-[var(--theme-color,#ffba20)] text-[var(--theme-on-color,#000000)] rounded-xl px-6 py-2"
			onClick={() => window.location.reload()}
		>
			Reload
		</button>
	</div>
);

export default ErrorPage;
