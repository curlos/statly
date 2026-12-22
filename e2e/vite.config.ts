import { mergeConfig, type PluginOption } from 'vite';
import appConfig from '../vite.config';

const isChecker = (plugin: PluginOption) =>
	!!plugin && 'name' in plugin && (plugin.name as string).startsWith('vite-plugin-checker');

// The app's own config, except that editing a file during a run can't reload the page or cover it with an error.
export default mergeConfig(
	{ ...appConfig, plugins: appConfig.plugins?.filter((plugin) => !isChecker(plugin)) },
	{
		cacheDir: 'node_modules/.vite-e2e',
		server: { hmr: false, watch: null },
	}
);
