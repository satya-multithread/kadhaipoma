// Expo's own preset, plus one web-only fix for the CometChat React UI Kit (see the plugin).
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [require.resolve('babel-preset-expo', { paths: [require.resolve('expo/package.json')] })],
    plugins: ['./scripts/babel-plugin-cometchat-web.js'],
  };
};
