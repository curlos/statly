import { useThemeContext } from '../../contexts/useThemeContext';
import { useEditUserSettingsMutation, useGetUserSettingsQuery } from '../../services/resources/userSettingsApi';
import CustomRadioButton from '../CustomRadioButton';
import useDebouncedCallback from '../../hooks/useDebouncedCallback';
import { FONT_FAMILIES, FONT_USED_IN } from './fontFamilies';

const FontFamilyList = () => {
	// RTK Query - User Settings
	const [editUserSettings] = useEditUserSettingsMutation();

	// RTK Query - User Settings
	const { data: fetchedUserSettings } = useGetUserSettingsQuery();
	const { userSettings } = fetchedUserSettings || {};

	const handleChangeFontFamily = useDebouncedCallback(
		async (fontFamilyKey: string) => {
			const payload = {
				theme: {
					...userSettings?.theme,
					fontFamily: fontFamilyKey,
				},
			};

			await editUserSettings(payload).unwrap();
			localStorage.setItem('font-family', fontFamilyKey);
		},
		500,
		true
	);

	const themeContext = useThemeContext();
	const { selectedFontFamilyKey } = themeContext;

	return (
		<fieldset className="border-0 p-0 m-0">
			<legend className="sr-only">Font Family</legend>
			{FONT_FAMILIES.map((fontFamilyKey) => {
				const isDefault = fontFamilyKey === 'Default';

				return (
					<div key={fontFamilyKey} style={{ fontFamily: isDefault ? undefined : `'${fontFamilyKey}'` }}>
						<CustomRadioButton
							key={fontFamilyKey + 'radio'}
							label={
								FONT_USED_IN[fontFamilyKey]
									? `${fontFamilyKey} (${FONT_USED_IN[fontFamilyKey].join(', ')})`
									: fontFamilyKey
							}
							name="fontFamily"
							value={fontFamilyKey}
							checked={selectedFontFamilyKey === fontFamilyKey}
							onChange={() => handleChangeFontFamily(fontFamilyKey)}
							customOuterCircleClasses="!w-[20px] !h-[20px]"
							customInnerCircleClasses="!w-[10px] !h-[10px]"
						/>
					</div>
				);
			})}
		</fieldset>
	);
};

export default FontFamilyList;
