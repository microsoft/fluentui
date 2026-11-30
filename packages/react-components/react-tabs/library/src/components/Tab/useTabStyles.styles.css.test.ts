import type { TabState } from './Tab.types';
import {
  tabClassNames,
  useTabButtonStyles_unstable,
  useTabContentStyles_unstable,
  useTabIndicatorStyles_unstable,
  useTabStyles_unstable,
} from './useTabStyles.styles.css';

jest.mock(
  './Tab.module.css',
  () =>
    new Proxy(
      {},
      { get: (_target, key) => (typeof key === 'string' && key !== '__esModule' ? `css-${key}` : undefined) },
    ),
);

jest.mock('./useTabAnimatedIndicator.styles.css', () => ({
  // eslint-disable-next-line @typescript-eslint/naming-convention
  useTabAnimatedIndicatorStyles_unstable: (state: unknown) => state,
}));

const createState = (overrides: Partial<TabState> = {}): TabState =>
  ({
    appearance: 'transparent',
    disabled: false,
    selected: true,
    size: 'medium',
    vertical: false,
    root: { className: 'caller-root' },
    content: { className: 'caller-content' },
    ...overrides,
  } as unknown as TabState);

const classList = (className: string | undefined) => (className ?? '').split(' ').filter(Boolean);

describe('Tab style helpers (CSS Modules)', () => {
  it('styles a separate button slot without touching the root', () => {
    const state = createState();
    const button = { className: 'caller-button' } as TabState['root'];

    useTabButtonStyles_unstable(state, button);

    expect(classList(button.className)).toEqual([
      'css-button',
      'css-horizontal',
      'css-focusBase',
      'css-transparent',
      'css-selected',
      'caller-button',
    ]);
    expect(state.root.className).toBe('caller-root');
  });

  it('keeps indicator styles on the root only', () => {
    const state = createState();

    useTabIndicatorStyles_unstable(state);

    expect(classList(state.root.className)).toEqual([
      tabClassNames.root,
      'css-root',
      'css-horizontal',
      'css-pendingBase',
      'css-activeBase',
      'css-activeSelected',
      'caller-root',
    ]);
    expect(state.content.className).toBe('caller-content');
  });

  it('keeps content styles on the content slots only', () => {
    const state = createState();

    useTabContentStyles_unstable(state);

    expect(state.root.className).toBe('caller-root');
    expect(classList(state.content.className)).toEqual([
      tabClassNames.content,
      'css-content',
      'css-contentNoIconBefore',
      'caller-content',
    ]);
  });

  it('applies all helpers to the root without duplicate layout classes', () => {
    const state = createState({ size: 'large', vertical: true });

    useTabStyles_unstable(state);

    const classes = classList(state.root.className);
    expect(classes).toEqual(expect.arrayContaining(['css-button', 'css-vertical', 'css-large', 'css-pendingBase']));
    expect(classes.filter(c => c === 'css-vertical')).toHaveLength(1);
    expect(classes[classes.length - 1]).toBe('caller-root');
  });
});
