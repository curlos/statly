import FocusSection from './FocusSection/FocusSection';
import OverviewSection from './OverviewSection/OverviewSection';
import TaskSection from './TaskSection/TaskSection';
import TopBar from './TopBar';
import { usePageContext } from 'vike-react/usePageContext';
import AppliedFilterItemList from '../../focus-records/AppliedFilterItemList';

const StatsPage = () => {
	const pageContext = usePageContext();
	const location = pageContext.urlParsed;

	return (
		<div className="max-w-screen min-h-screen bg-color-gray-700 py-8 overflow-x-clip">
			<div className="container">
				<header>
					<TopBar />
				</header>

				<main id="main-content" tabIndex={-1} className="outline-none">
					<div className="mt-3 hidden md:block">
						<AppliedFilterItemList />
					</div>

					<div className="mt-5">
						{location.pathname.includes('/overview') && <OverviewSection />}
						{location.pathname.includes('/task') && <TaskSection />}
						{location.pathname.includes('/focus') && <FocusSection />}
					</div>
				</main>
			</div>
		</div>
	);
};

export default StatsPage;
