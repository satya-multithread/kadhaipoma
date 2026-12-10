/**
 * app.json stays the source of truth. The web build for testers (npm run build:web) sets KP_WEB_EXPORT=1 and gets
 * a single-page web app that any host can serve as plain files. The phone app and `expo start` are unchanged
 * ("server" output keeps the dev-server horoscope gateway in app/api working in demo mode).
 */
module.exports = ({ config }) =>
  process.env.KP_WEB_EXPORT === '1' ? { ...config, web: { ...config.web, output: 'single' } } : config;
