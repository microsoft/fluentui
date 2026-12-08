// @ts-check
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const { workspaceRoot } = require('@nx/devkit');

const { getPreviewChannelGuardHead } = require('./preview-channel-guard');

/** @typedef {{ source: unknown, origin: string, data: unknown }} MessageInit */
/** @typedef {(event: MessageInit & { stopImmediatePropagation(): void }) => void} MessageListener */

/** @type {{ capture: MessageListener[], bubble: MessageListener[] }} */
const mockListeners = { capture: [], bubble: [] };
const mockBrowser = {
  CONFIG_TYPE: 'PRODUCTION',
  INSECURE_IFRAME_MESSAGING: false,
  location: { origin: 'https://preview.example', search: '' },
  document: { referrer: '', querySelectorAll: jest.fn(() => []) },
  parent: {},
  console: { warn: jest.fn() },
  /**
   * @param {string} _type
   * @param {MessageListener} listener
   * @param {boolean} [capture]
   */
  addEventListener: (_type, listener, capture) => {
    (capture ? mockListeners.capture : mockListeners.bubble).push(listener);
  },
};

jest.mock('@storybook/global', () => ({ global: mockBrowser }));
const mockLogger = { warn: jest.fn(), error: jest.fn() };
jest.mock('storybook/internal/client-logger', () => ({
  logger: mockLogger,
  pretty: { debug: jest.fn(), error: jest.fn() },
}));

const browser = mockBrowser;
const { PostMessageTransport } = jest.requireActual('storybook/internal/channels');
const logger = mockLogger;

/**
 * Dispatches a message like a browser does at its target: capture listeners first, then bubble listeners.
 * @param {MessageInit} init
 */
function dispatch(init) {
  let stopped = false;
  const event = {
    ...init,
    stopImmediatePropagation: () => {
      stopped = true;
    },
  };
  for (const listener of [...mockListeners.capture, ...mockListeners.bubble]) {
    if (stopped) {
      return;
    }
    listener(event);
  }
}

/** @param {string[]} [controllerOrigins] */
function installGuard(controllerOrigins) {
  const [, script] = /** @type {RegExpMatchArray} */ (
    getPreviewChannelGuardHead(controllerOrigins).match(/^<script>([\s\S]*)<\/script>\n$/)
  );
  vm.runInNewContext(script, { window: browser });
}

function createTransport() {
  const transport = new PostMessageTransport({ page: 'preview' });
  const handler = jest.fn();
  transport.setHandler(handler);
  return handler;
}

/** @param {string[]} [controllerOrigins] */
function createGuardedPreview(controllerOrigins) {
  installGuard(controllerOrigins);
  return createTransport();
}

const envelope = () => ({
  key: 'storybook-channel',
  event: { type: 'updateStoryArgs', args: [{ storyId: 'example', updatedArgs: { label: 'Updated' } }] },
});
const encodings = [
  { name: 'object', encode: envelope },
  { name: 'JSON', encode: () => JSON.stringify(envelope()) },
  {
    name: 'escaped JSON',
    encode: () => JSON.stringify(envelope()).replace('storybook-channel', '\\u0073torybook-channel'),
  },
  {
    name: 'Telejson reference',
    encode: () => JSON.stringify({ ...envelope(), channelKey: 'storybook-channel', key: '_duplicate_["channelKey"]' }),
  },
  {
    name: 'Telejson error',
    encode: () =>
      JSON.stringify({ __isConvertedError__: true, errorProperties: { message: 'Example', ...envelope() } }),
  },
];

describe('production preview channel guard', () => {
  beforeEach(() => {
    mockListeners.capture = [];
    mockListeners.bubble = [];
    browser.CONFIG_TYPE = 'PRODUCTION';
    browser.INSECURE_IFRAME_MESSAGING = false;
    browser.location.origin = 'https://preview.example';
  });

  it.each(encodings)('authorizes $name messages before Storybook deserializes them', ({ encode }) => {
    const handler = createGuardedPreview();

    dispatch({ source: browser.parent, origin: 'https://untrusted.example', data: encode() });
    expect(handler).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
    expect(browser.console.warn).toHaveBeenCalledTimes(1);
    expect(browser.console.warn).toHaveBeenCalledWith(
      'Ignored Storybook channel message from an unauthorized preview controller: https://untrusted.example',
    );

    for (const origin of [browser.location.origin, 'https://react.fluentui.dev']) {
      dispatch({ source: browser.parent, origin, data: encode() });
    }
    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'updateStoryArgs', source: 'https://react.fluentui.dev' }),
    );
    expect(browser.console.warn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['an unrelated same-origin window', () => ({}), 'https://preview.example'],
    ['an unrelated approved-origin window', () => ({}), 'https://react.fluentui.dev'],
    ['a missing source', () => null, 'https://preview.example'],
    ['an opaque origin', () => browser.parent, 'null'],
    ['a lookalike origin', () => browser.parent, 'https://react.fluentui.dev.untrusted.example'],
  ])('rejects messages from %s', (_name, source, origin) => {
    const handler = createGuardedPreview();
    dispatch({ source: source(), origin, data: envelope() });
    dispatch({ source: source(), origin, data: JSON.stringify(envelope()) });
    expect(handler).not.toHaveBeenCalled();
    expect(browser.console.warn).toHaveBeenCalledTimes(1);
  });

  it('protects Storybook listeners registered before the guard', () => {
    const handler = createTransport();
    installGuard();
    dispatch({ source: browser.parent, origin: 'https://untrusted.example', data: envelope() });
    expect(handler).not.toHaveBeenCalled();
  });

  it('does not let the insecure iframe messaging option disable the production policy', () => {
    browser.INSECURE_IFRAME_MESSAGING = true;
    const handler = createGuardedPreview();
    dispatch({ source: browser.parent, origin: 'https://untrusted.example', data: envelope() });
    expect(handler).not.toHaveBeenCalled();
  });

  it('rejects an opaque preview even when the sender has the same opaque origin', () => {
    browser.location.origin = 'null';
    const handler = createGuardedPreview();
    dispatch({ source: browser.parent, origin: 'null', data: envelope() });
    expect(handler).not.toHaveBeenCalled();
  });

  it('only authorizes the configured controller origins', () => {
    const handler = createGuardedPreview(['https://controller.example']);
    dispatch({ source: browser.parent, origin: 'https://react.fluentui.dev', data: envelope() });
    expect(handler).not.toHaveBeenCalled();
    dispatch({ source: browser.parent, origin: 'https://controller.example', data: envelope() });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('preserves the development localhost policy', () => {
    browser.CONFIG_TYPE = 'DEVELOPMENT';
    const handler = createGuardedPreview();
    dispatch({ source: {}, origin: 'http://localhost:6006', data: envelope() });
    dispatch({ source: browser.parent, origin: 'https://untrusted.example', data: envelope() });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(browser.console.warn).not.toHaveBeenCalled();
  });

  it('does not suppress messages consumed by other protocols', () => {
    const handler = createGuardedPreview();
    const otherListener = jest.fn();
    browser.addEventListener('message', otherListener);
    const events = [
      { source: browser.parent, origin: 'https://website.example', data: '[iFrameSizer]preview:0:0:init' },
      { source: {}, origin: 'null', data: { source: 'fluentui-playground', type: 'ready', token: 'example' } },
      { source: {}, origin: 'https://website.example', data: JSON.stringify({ type: 'resize', height: 10 }) },
      { source: {}, origin: 'https://website.example', data: '{"unterminated": storybook-channel' },
    ];
    for (const event of events) {
      dispatch(event);
    }
    expect(handler).not.toHaveBeenCalled();
    expect(otherListener).toHaveBeenCalledTimes(events.length);
    expect(browser.console.warn).not.toHaveBeenCalled();
  });

  it.each(['https://example.com/', 'https://example.com:443', 'https://', 'example.com', 'null', 'ftp://example.com'])(
    'rejects the invalid controller origin %s',
    origin => {
      expect(() => getPreviewChannelGuardHead([origin])).toThrow(`Invalid preview controller origin "${origin}"`);
    },
  );
});

describe('Storybook configs', () => {
  const previewHeadGuard = /previewHead\s*:\s*\(?\s*head\s*\)?\s*=>\s*getPreviewChannelGuardHead\(\)\s*\+/;

  /**
   * @param {string} file - workspace-relative config path
   * @param {Set<string>} [seen]
   * @returns {boolean}
   */
  function hasPreviewChannelGuard(file, seen = new Set()) {
    if (seen.has(file)) {
      return false;
    }
    seen.add(file);

    const source = fs.readFileSync(path.join(workspaceRoot, file), 'utf8');
    if (source.includes('previewHead')) {
      return previewHeadGuard.test(source);
    }

    // A config without its own previewHead must spread a guarded config.
    const inheritedConfig = /(?:const|import)\s+(\w+)\s*(?:=\s*require\(|from)\s*['"]([^'"]*\/\.storybook\/main)['"]/g;
    /** @type {RegExpExecArray | null} */
    let match;
    while ((match = inheritedConfig.exec(source))) {
      const [, name, request] = match;
      if (!new RegExp(`\\.\\.\\.${name}\\s*,`).test(source)) {
        continue;
      }
      const base = path.join(path.dirname(file), request);
      const resolved = ['.js', '.cjs', '.mjs', '.ts']
        .map(extension => base + extension)
        .find(candidate => fs.existsSync(path.join(workspaceRoot, candidate)));
      if (resolved && hasPreviewChannelGuard(resolved, seen)) {
        return true;
      }
    }
    return false;
  }

  const configs = execFileSync('git', ['ls-files', '-z', '--', ':(glob)**/.storybook/main.*'], {
    cwd: workspaceRoot,
    encoding: 'utf8',
  })
    .split('\0')
    .filter(file => /\.[cm]?[jt]s$/.test(file));

  it('finds the workspace Storybook configs', () => {
    expect(configs).toContain('.storybook/main.js');
    expect(configs.length).toBeGreaterThan(7);
  });

  it.each(configs)('%s installs the preview channel guard first', file => {
    expect(hasPreviewChannelGuard(file)).toBe(true);
  });
});
