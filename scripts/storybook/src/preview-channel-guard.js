// @ts-check

const fs = require('fs');
const path = require('path');

/**
 * Returns an inline script for Storybook's `previewHead` that stops production previews from acting on channel
 * messages unless they come from the immediate parent on the preview's own origin or `https://react.fluentui.dev`,
 * which composes the charts Storybook through `refs`. Other messages, such as iframe-resizer and Playground
 * messages, are untouched, and development previews keep Storybook's own policy.
 *
 * Prepend it to the existing head so it runs before Storybook registers its channel listener:
 * `previewHead: head => getPreviewChannelGuardHead() + head`.
 *
 * @returns {string}
 */
function getPreviewChannelGuardHead() {
  return fs.readFileSync(path.join(__dirname, 'preview-channel-guard.html'), 'utf8');
}

module.exports = { getPreviewChannelGuardHead };
