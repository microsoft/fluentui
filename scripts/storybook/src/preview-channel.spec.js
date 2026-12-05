const fs = require('fs');
const path = require('path');
const vm = require('vm');

const mockBrowser = {
  CONFIG_TYPE: 'PRODUCTION',
  INSECURE_IFRAME_MESSAGING: false,
  location: { origin: 'https://preview.example', search: '' },
  document: { referrer: '', querySelectorAll: jest.fn(() => []) },
  parent: {},
  addEventListener: jest.fn(),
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

function createReceiver() {
  const transport = new PostMessageTransport({ page: 'preview' });
  const handler = jest.fn();
  transport.setHandler(handler);
  const [, receive] = browser.addEventListener.mock.calls.at(-1);
  return { receive, handler };
}

describe('production preview channel', () => {
  beforeEach(() => {
    browser.CONFIG_TYPE = 'PRODUCTION';
    browser.INSECURE_IFRAME_MESSAGING = false;
    browser.location.origin = 'https://preview.example';
  });

  it.each(encodings)('authorizes $name messages before deserialization', ({ encode }) => {
    const { receive, handler } = createReceiver();

    receive({ source: browser.parent, origin: 'https://untrusted.example', data: encode() });
    expect(handler).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();

    for (const origin of [browser.location.origin, 'https://react.fluentui.dev']) {
      receive({ source: browser.parent, origin, data: encode() });
    }
    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'updateStoryArgs', source: 'https://react.fluentui.dev' }),
    );
  });

  it.each([
    ['unrelated same-origin window', () => ({}), 'https://preview.example'],
    ['unrelated approved-origin window', () => ({}), 'https://react.fluentui.dev'],
    ['missing source', () => null, 'https://preview.example'],
    ['opaque origin', () => browser.parent, 'null'],
    ['lookalike origin', () => browser.parent, 'https://react.fluentui.dev.untrusted.example'],
  ])('rejects an %s', (_name, source, origin) => {
    const { receive, handler } = createReceiver();
    receive({ source: source(), origin, data: envelope() });
    expect(handler).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  it('does not let the insecure development option disable the production policy', () => {
    browser.INSECURE_IFRAME_MESSAGING = true;
    const { receive, handler } = createReceiver();
    receive({ source: browser.parent, origin: 'https://untrusted.example', data: envelope() });
    expect(handler).not.toHaveBeenCalled();
  });

  it('rejects an opaque preview even when the sender has the same opaque origin', () => {
    browser.location.origin = 'null';
    const { receive, handler } = createReceiver();
    receive({ source: browser.parent, origin: 'null', data: envelope() });
    expect(handler).not.toHaveBeenCalled();
  });

  it('preserves the development localhost policy', () => {
    browser.CONFIG_TYPE = 'DEVELOPMENT';
    const { receive, handler } = createReceiver();
    receive({ source: {}, origin: 'http://localhost:6006', data: envelope() });
    receive({ source: browser.parent, origin: 'https://untrusted.example', data: envelope() });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not suppress messages consumed by other protocols', () => {
    const { receive, handler } = createReceiver();
    const otherListener = jest.fn();
    const events = [
      { source: browser.parent, origin: 'https://website.example', data: '[iFrameSizer]preview:0:0:init' },
      { source: {}, origin: 'null', data: { source: 'fluentui-playground', type: 'ready', token: 'example' } },
    ];
    for (const event of events) {
      receive(event);
      otherListener(event);
    }
    expect(handler).not.toHaveBeenCalled();
    expect(otherListener).toHaveBeenCalledTimes(events.length);
  });
});

describe.each([
  ['channels/index.cjs', 'E', true],
  ['channels/index.js', 'b', false],
  ['preview/runtime.js', 'k', false],
  ['manager/globals-runtime.js', 'J', false],
])('shipped %s transport', (entry, globalName, commonjs) => {
  it('enforces the same policy in the bundled entry point', () => {
    const packageRoot = path.resolve(path.dirname(require.resolve('storybook')), '..');
    const source = fs.readFileSync(path.join(packageRoot, 'dist', entry), 'utf8');
    const method = source.match(/ {2}isAllowedSender\(\w+\) \{[\s\S]*?\n {2}\}/)?.[0];
    expect(method).toBeDefined();
    const check = vm.runInNewContext(`({${method}}).isAllowedSender`, {
      [globalName]: commonjs ? { global: browser } : browser,
    });
    browser.CONFIG_TYPE = 'PRODUCTION';
    browser.location.origin = 'https://preview.example';
    const transport = {
      config: { page: 'preview' },
      insecureIframeMessaging: true,
      warnOnceAboutRejectedSender: jest.fn(),
    };

    expect(check.call(transport, { source: browser.parent, origin: 'https://untrusted.example' })).toBe(false);
    expect(check.call(transport, { source: {}, origin: browser.location.origin })).toBe(false);
    expect(check.call(transport, { source: browser.parent, origin: browser.location.origin })).toBe(true);
    expect(check.call(transport, { source: browser.parent, origin: 'https://react.fluentui.dev' })).toBe(true);
  });
});
