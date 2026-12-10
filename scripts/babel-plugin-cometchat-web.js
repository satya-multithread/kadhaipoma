/**
 * Web build only matters here: the CometChat React UI Kit (@cometchat/chat-uikit-react) splits a few bubbles into
 * lazy chunks with import(). Metro then sees the kit's shared code used by two lazy bundles and moves the whole kit
 * into __common.js, which every page loads at start (about 3 MB more for families who never open a chat).
 * Turning the kit's own import() calls into require() keeps all of it inside the one chunk that loads when a
 * conversation opens (components/FamilyChat.web.tsx). Nothing else is touched; phones never bundle this kit.
 */
module.exports = function cometchatWebSync({ types: t }) {
  return {
    name: 'cometchat-web-sync-imports',
    visitor: {
      CallExpression(path, state) {
        const file = (state.filename || '').split('\\').join('/');
        if (!file.includes('/@cometchat/chat-uikit-react/dist/')) return;
        if (path.node.callee.type !== 'Import' || path.node.arguments.length !== 1) return;
        const required = t.callExpression(t.identifier('require'), [path.node.arguments[0]]);
        const resolved = t.callExpression(t.memberExpression(t.identifier('Promise'), t.identifier('resolve')), []);
        path.replaceWith(
          t.callExpression(t.memberExpression(resolved, t.identifier('then')), [
            t.arrowFunctionExpression([], required),
          ]),
        );
      },
    },
  };
};
