// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { renderPage } from 'vike/server';

// We use JSDoc instead of TypeScript because Vercel seems buggy with /api/**/*.ts files

// Removes the tags that make the browser download every font of every theme up front, since the CSS already loads the ones in use.
const removeFontPreloads = (html) => html.replace(/<link rel="preload"[^>]* as="font"[^>]*>/g, '');

/**
 * @param {import('@vercel/node').VercelRequest} req
 * @param {import('@vercel/node').VercelResponse} res
 */
export default async function handler(req, res) {
	try {
		const { url } = req;
		console.log('Request to url:', url);
		if (url === undefined) throw new Error('req.url is undefined');

		const pageContextInit = { urlOriginal: url };
		const pageContext = await renderPage(pageContextInit);
		const { httpResponse } = pageContext;

		if (!httpResponse) {
			res.statusCode = 404;
			res.end();
			return;
		}

		const { body, statusCode, headers } = httpResponse;

		res.statusCode = statusCode;
		headers.forEach(([name, value]) => res.setHeader(name, value));
		res.end(removeFontPreloads(body));
	} catch (error) {
		console.log('Something crashed!')
	}
}
