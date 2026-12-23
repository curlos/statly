import classNames from 'classnames';
import { useThemeContext } from '../../contexts/useThemeContext';
import { useEditUserSettingsMutation, useGetUserSettingsQuery } from '../../services/resources/userSettingsApi';
import Icon from '../Icon';
import { UI_THEMES } from './uiThemes';

// The picture of each theme by file name, made by `npm run theme-previews`
const PREVIEWS = import.meta.glob<string>('../../assets/themes/previews/*.webp', {
	eager: true,
	query: '?url',
	import: 'default',
});

const UiThemeList = () => {
	const { data: fetchedUserSettings } = useGetUserSettingsQuery();
	const { userSettings } = fetchedUserSettings || {};
	const [editUserSettings] = useEditUserSettingsMutation();

	const { chosenColorObj, uiTheme } = useThemeContext();
	const { borderColor, textColor } = chosenColorObj;

	const handleChangeUiTheme = async (key: string) => {
		localStorage.setItem('ui-theme', key);
		await editUserSettings({ theme: { ...userSettings?.theme, uiTheme: key } });
	};

	return (
		<div className="flex flex-col items-center gap-4">
			<p className="text-color-gray-25 text-[14px] text-center">
				Restyle the whole site. Themes use their own colors and fonts. Your theme color, font, and color mode
				come back when you switch to Minimal.
			</p>
			<div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
				{UI_THEMES.map(({ key, label }) => {
					const isSelected = uiTheme === key;

					return (
						<button
							key={key}
							type="button"
							aria-pressed={isSelected}
							className={classNames(
								'flex flex-col text-left rounded-lg overflow-hidden cursor-pointer border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
								isSelected ? borderColor : 'border-color-gray-300'
							)}
							onClick={() => !isSelected && handleChangeUiTheme(key)}
						>
							<img
								src={PREVIEWS[`../../assets/themes/previews/${key}.webp`]}
								alt=""
								width={600}
								height={330}
								className="w-full h-auto"
							/>
							<span className="flex items-center justify-between w-full px-3 py-2 text-[14px] font-bold bg-color-gray-300">
								<span>{label}</span>
								{isSelected && (
									<span className="flex items-center gap-1 text-[12px]">
										<Icon
											name="check_circle"
											fill={1}
											customClass={classNames('!text-[18px]', textColor)}
											aria-hidden={true}
										/>
										Selected
									</span>
								)}
							</span>
						</button>
					);
				})}
			</div>
		</div>
	);
};

export default UiThemeList;
