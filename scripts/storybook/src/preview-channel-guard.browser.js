// @ts-check
// Inlined unchanged into Storybook preview HTML by `getPreviewChannelGuardHead()`. It is read as text rather than
// required, so loaders and instrumentation never rewrite it; keep it self-contained ES2019 browser code.

/**
 * Stops production previews from acting on Storybook channel messages sent by anything other than the immediate
 * parent on an authorized, non-opaque origin. It must run before Storybook registers its own listener, so
 * unauthorized channel messages are dropped before Storybook deserializes them. Other messages, such as
 * iframe-resizer and Playground messages, are untouched, and development previews keep Storybook's own policy.
 *
 * @param {any} win - preview window
 * @param {string[]} controllerOrigins - origins, besides the preview's own, that may control the preview
 */
function installPreviewChannelGuard(win, controllerOrigins) {
  const channelKey = 'storybook-channel';
  const warnedOrigins = new Set();

  win.addEventListener(
    'message',
    /** @param {any} event */
    event => {
      if (win.CONFIG_TYPE !== 'PRODUCTION') {
        return;
      }

      const origin = event.origin;
      if (
        event.source === win.parent &&
        origin !== 'null' &&
        (origin === win.location.origin || controllerOrigins.indexOf(origin) !== -1)
      ) {
        return;
      }

      const data = event.data;
      let isChannelMessage = false;
      if (typeof data === 'string') {
        try {
          // Re-serializing normalizes JSON escapes. Storybook's parser can only copy values that already exist in
          // the message, so a message that resolves to the channel key must contain it somewhere.
          isChannelMessage = JSON.stringify(JSON.parse(data)).indexOf(channelKey) !== -1;
        } catch {
          // Storybook cannot deserialize it either.
        }
      } else {
        isChannelMessage = data !== null && typeof data === 'object' && data.key === channelKey;
      }
      if (!isChannelMessage) {
        return;
      }

      event.stopImmediatePropagation();
      if (!warnedOrigins.has(origin)) {
        warnedOrigins.add(origin);
        win.console.warn('Ignored Storybook channel message from an unauthorized preview controller: ' + origin);
      }
    },
    // Capture listeners on the target run before Storybook's bubble-phase listener.
    true,
  );
}

// Exported for type-checking and linting. The inline wrapper passes no `module`, so this is a no-op in previews.
if (typeof module !== 'undefined') {
  module.exports = { installPreviewChannelGuard };
}
