// @ts-check

const fs = require('fs');
const path = require('path');

/**
 * Origins, besides the preview's own, that may control production previews.
 * react.fluentui.dev composes the separately hosted charts Storybook through `refs`.
 */
const DEFAULT_CONTROLLER_ORIGINS = ['https://react.fluentui.dev'];

/**
 * Returns an inline script for Storybook's `previewHead` that stops production previews from acting on channel
 * messages sent by anything other than the immediate parent on the preview's own or an allowed controller origin.
 * Prepend it to the existing head so it runs before Storybook registers its channel listener.
 *
 * @example
 * ```js
 * module.exports = {
 *   previewHead: head => getPreviewChannelGuardHead() + head,
 * };
 * ```
 *
 * @param {string[]} [controllerOrigins] - origins, besides the preview's own, that may control production previews
 * @returns {string}
 */
function getPreviewChannelGuardHead(controllerOrigins = DEFAULT_CONTROLLER_ORIGINS) {
  for (const origin of controllerOrigins) {
    if (!isOrigin(origin)) {
      throw new Error(
        `Invalid preview controller origin "${origin}". Use a bare origin such as "https://example.com".`,
      );
    }
  }

  const source = fs.readFileSync(path.join(__dirname, 'preview-channel-guard.browser.js'), 'utf8');
  const args = JSON.stringify(controllerOrigins).replace(/</g, '\\u003c');
  return `<script>\n(function (module) {\n${source}\ninstallPreviewChannelGuard(window, ${args});\n})();\n</script>\n`;
}

/**
 * @param {string} value
 * @returns {boolean} whether `value` is exactly an HTTP(S) origin as reported by `MessageEvent.origin`
 */
function isOrigin(value) {
  try {
    return /^https?:\/\//.test(value) && new URL(value).origin === value;
  } catch {
    return false;
  }
}

module.exports = { getPreviewChannelGuardHead };
