import classNames from 'classnames';
import { useThemeContext } from '../contexts/useThemeContext';

interface StatlyLogoProps {
	customClassName?: string;
}

// The Statly logo in the user's theme color. The eye is black on dark themes and white on light ones, never see-through.
const StatlyLogo: React.FC<StatlyLogoProps> = ({ customClassName }) => {
	const { chosenColorObj, colorMode } = useThemeContext();

	return (
		<svg
			role="img"
			aria-label="Statly"
			className={classNames('w-[100px] h-[100px]', chosenColorObj.textColor, customClassName)}
			viewBox="5 4.5 55 55"
			xmlns="http://www.w3.org/2000/svg"
		>
			{/* Three bars */}
			<path
				fill="currentColor"
				d="M7 56V47Q7 45 9 45H19.6Q21.6 45 21.6 47V56zM24.7 56V37.5Q24.7 35.5 26.7 35.5H37.3Q39.3 35.5 39.3 37.5V56zM42.4 56V27Q42.4 25 44.4 25H52Q58 25 58 31V56z"
			/>
			{/* Eye */}
			<circle cx="51.2" cy="33.6" r="3" fill={colorMode === 'light' ? '#fff' : '#000'} />
			{/* Check mark */}
			<path
				fill="currentColor"
				stroke="currentColor"
				strokeWidth="3"
				strokeLinejoin="round"
				d="M16.09 20.11L27 31.02L44.41 13.61L40.59 9.79L27 23.38L19.91 16.29z"
			/>
		</svg>
	);
};

export default StatlyLogo;
