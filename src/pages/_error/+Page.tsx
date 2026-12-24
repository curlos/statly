import { usePageContext } from 'vike-react/usePageContext';
import { navigate } from 'vike/client/router';
import { useEffect } from 'react';
import ErrorPage from '../../components/ErrorPage';

const Page = () => {
	const pageContext = usePageContext();

	useEffect(() => {
		if (pageContext.is404) {
			navigate('/stats/overview');
		}
	}, [pageContext.is404]);

	return <ErrorPage />;
};

export default Page;
