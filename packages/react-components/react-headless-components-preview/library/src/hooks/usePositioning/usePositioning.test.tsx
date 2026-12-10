import * as React from 'react';
import { act, render } from '@testing-library/react';
import {
  arrowFeature,
  autoSizeFeature,
  coverTargetFeature,
  createPositionManagerBase,
  flipFeature,
  hideFeature,
  matchTargetSizeFeature,
  PositioningConfigurationProvider,
  shiftFeature,
} from '@fluentui/react-positioning';
import type { PositioningFeature } from '@fluentui/react-positioning';
import type { IdPrefixProvider } from '@fluentui/react-utilities';
import { useCssPositioning, usePositioning } from './usePositioning';
import { PositioningEngineProvider } from './PositioningEngineContext';
import {
  corePositioningFeatures,
  createFullPositioningEngine,
  createJsPositioningFallback,
  measurePlacementPlugin,
  useJsPositioning,
  usePositioningWithFallback,
} from './jsPositioning';
import { snapshot } from './utils/snapshot';
import { getPlacementString } from './utils/placement';
import type { UsePositioningReturn } from './types';

type UsePositioningOptions = Parameters<typeof usePositioning>[0];

jest.mock('@fluentui/react-positioning', () => {
  const actual = jest.requireActual('@fluentui/react-positioning');
  return {
    ...actual,
    createPositionManagerBase: jest.fn((options: Parameters<typeof actual.createPositionManagerBase>[0]) => {
      const manager = actual.createPositionManagerBase(options);
      return { updatePosition: jest.fn(manager.updatePosition), dispose: jest.fn(manager.dispose) };
    }),
  };
});

const createPositionManagerMock = createPositionManagerBase as jest.Mock;

/** All the opt-in parts, with which `usePositioning()` positions as before they were split from it */
const FullEngine = ({ children }: { children?: React.ReactNode }) => (
  <PositioningEngineProvider {...createFullPositioningEngine()}>{children}</PositioningEngineProvider>
);

beforeEach(() => {
  createPositionManagerMock.mockClear();
});

// jsdom doesn't implement `CSS.supports()`. Only anchor positioning is supported, other features (e.g. selectors that
// `@fluentui/react-positioning` checks) are not.
const supportsAnchorPositioning = (condition: string) => condition.includes('anchor-name');

// These tests cover the CSS anchor positioning path
beforeAll(() => {
  Object.defineProperty(globalThis, 'CSS', {
    value: { supports: supportsAnchorPositioning },
    configurable: true,
    writable: true,
  });
});

afterAll(() => {
  Reflect.deleteProperty(globalThis, 'CSS');
});

function mountHook(
  options: UsePositioningOptions = {},
  wrapper?: React.JSXElementConstructor<{ children: React.ReactNode }>,
) {
  const resultRef = React.createRef<{ current: UsePositioningReturn }>();
  const Capture = () => {
    const result = usePositioning(options);
    (resultRef as unknown as { current: UsePositioningReturn }).current = result;
    return null;
  };
  const view = render(
    <FullEngine>
      <Capture />
    </FullEngine>,
    { wrapper },
  );
  return {
    get current() {
      return (resultRef as unknown as { current: UsePositioningReturn }).current;
    },
    rerender: (next: UsePositioningOptions) => {
      options = next;
      view.rerender(
        <FullEngine>
          <Capture />
        </FullEngine>,
      );
    },
    unmount: view.unmount,
  };
}

describe('usePositioning', () => {
  it('returns targetRef and containerRef refs', () => {
    const result = mountHook();

    expect(result.current.targetRef).toEqual({ current: null });
    expect(result.current.containerRef).toEqual({ current: null });
  });

  it('targetRef writes anchor-name onto the trigger element once a container is attached', () => {
    const result = mountHook();
    const node = document.createElement('div');

    act(() => {
      result.current.targetRef.current = node;
      result.current.containerRef.current = document.createElement('div');
    });

    expect(node.style.getPropertyValue('anchor-name')).toMatch(/^--popover-anchor-/);
  });

  it('does not touch the trigger while no container is attached (closed overlay)', () => {
    const result = mountHook();
    const node = document.createElement('div');

    act(() => {
      result.current.targetRef.current = node;
    });

    expect(node.style.getPropertyValue('anchor-name')).toBe('');
  });

  it('releases a trigger removed while the overlay is closed', () => {
    const result = mountHook();
    const node = document.createElement('div');
    const container = document.createElement('div');

    // Open: anchor-name is written onto the trigger.
    act(() => {
      result.current.targetRef.current = node;
      result.current.containerRef.current = container;
    });
    expect(node.style.getPropertyValue('anchor-name')).toMatch(/^--popover-anchor-/);

    // Close, then remove the trigger: its anchor-name is cleaned up instead of lingering on the detached node.
    act(() => {
      result.current.containerRef.current = null;
    });
    act(() => {
      result.current.targetRef.current = null;
    });
    expect(node.style.getPropertyValue('anchor-name')).toBe('');
  });

  it('appends to anchor-name so multiple instances can share one trigger', () => {
    // Two popovers (e.g. a Tooltip and a Menu) attached to the same trigger.
    const first = mountHook();
    const second = mountHook();
    const node = document.createElement('div');

    act(() => {
      first.current.targetRef.current = node;
      second.current.targetRef.current = node;
      first.current.containerRef.current = document.createElement('div');
      second.current.containerRef.current = document.createElement('div');
    });

    const names = node.style
      .getPropertyValue('anchor-name')
      .split(',')
      .map(name => name.trim())
      .filter(Boolean);

    // Both instances contribute their own anchor name; neither clobbers the other.
    expect(names).toHaveLength(2);
    expect(names[0]).not.toBe(names[1]);
    names.forEach(name => expect(name).toMatch(/^--popover-anchor-/));
  });

  it('preserves a pre-existing author-set anchor-name', () => {
    const result = mountHook();
    const node = document.createElement('div');
    node.style.setProperty('anchor-name', '--app-anchor');

    act(() => {
      result.current.targetRef.current = node;
      result.current.containerRef.current = document.createElement('div');
    });

    const names = node.style
      .getPropertyValue('anchor-name')
      .split(',')
      .map(name => name.trim());

    expect(names).toContain('--app-anchor');
    expect(names.some(name => /^--popover-anchor-/.test(name))).toBe(true);
  });

  it('gives separately bundled copies distinct anchor names', () => {
    // Each copy has its own modules (and contexts), like two independently bundled apps on one page
    const loadBundle = () => {
      let bundle!: { usePositioning: typeof usePositioning; IdPrefixProvider: typeof IdPrefixProvider };
      jest.isolateModules(() => {
        jest.doMock('react', () => React);
        bundle = {
          usePositioning: jest.requireActual('./usePositioning').usePositioning,
          IdPrefixProvider: jest.requireActual('@fluentui/react-utilities').IdPrefixProvider,
        };
      });
      return bundle;
    };
    const mountBundle = (prefix: string) => {
      const bundle = loadBundle();
      const target = document.createElement('button');
      const Capture = () => {
        const { targetRef, containerRef } = bundle.usePositioning({});
        React.useEffect(() => {
          targetRef.current = target;
          containerRef.current = document.createElement('div');
        }, [targetRef, containerRef]);
        return null;
      };
      render(
        <bundle.IdPrefixProvider value={prefix}>
          <Capture />
        </bundle.IdPrefixProvider>,
      );
      return target.style.getPropertyValue('anchor-name');
    };

    // Each bundle has its own counter, the token of each copy keeps the names apart
    const names = ['app-one-', 'app two:', 'app-one-'].map(mountBundle);
    expect(new Set(names).size).toBe(names.length);
    names.forEach(name => expect(name).toMatch(/^--popover-anchor-[a-z0-9]+-1$/));
  });

  it('containerRef writes position-anchor and position-area matching the props', () => {
    const result = mountHook({ position: 'below', align: 'start' });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node.style.getPropertyValue('position-anchor')).toMatch(/^--popover-anchor-/);
    expect(node).toHaveStyle({ positionArea: 'block-end span-inline-end' });
  });

  it('containerRef writes position: absolute by default and clears the UA inset/margin defaults', () => {
    const result = mountHook();
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveStyle({
      position: 'fixed',
      top: 'auto',
      right: 'auto',
      bottom: 'auto',
      left: 'auto',
      margin: '0px',
    });
  });

  it('containerRef honors strategy: "absolute"', () => {
    const result = mountHook({ strategy: 'absolute' });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveStyle({ position: 'absolute' });
  });

  it('containerRef writes data-placement matching (position, align)', () => {
    const result = mountHook({ position: 'below', align: 'start' });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveAttribute('data-placement', 'below-start');
  });

  it('containerRef sets position-try-fallbacks to the default flip chain', () => {
    const result = mountHook();
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveStyle({ positionTryFallbacks: 'flip-block, flip-inline, flip-block flip-inline' });
  });

  it('containerRef uses custom fallbackPositions verbatim when provided', () => {
    const result = mountHook({ fallbackPositions: ['below-start', 'after'] });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveStyle({ positionTryFallbacks: 'block-end span-inline-end, inline-end' });
  });

  it('containerRef removes position-try-fallbacks when pinned', () => {
    const result = mountHook({ pinned: true });
    const node = document.createElement('div');
    node.style.setProperty('position-try-fallbacks', 'flip-block');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node.style.getPropertyValue('position-try-fallbacks')).toBe('');
  });

  it('containerRef writes cover self-alignment when coverTarget is true', () => {
    const result = mountHook({ coverTarget: true, position: 'above', align: 'start' });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveStyle({ positionArea: 'center', alignSelf: 'end', justifySelf: 'start' });
  });

  it('containerRef writes place-self: anchor-center for center alignment (crbug 438334710 workaround)', () => {
    const result = mountHook({ position: 'above', align: 'center' });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveStyle({ placeSelf: 'anchor-center' });
  });

  it('containerRef does not write place-self for non-center alignments', () => {
    const result = mountHook({ position: 'above', align: 'start' });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node.style.getPropertyValue('place-self')).toBe('');
    expect(node.style.getPropertyValue('justify-self')).toBe('');
    expect(node.style.getPropertyValue('align-self')).toBe('');
  });

  it('containerRef writes matchTargetSize width via anchor-size()', () => {
    const result = mountHook({ matchTargetSize: 'width' });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveStyle({ width: 'anchor-size(width)' });
  });

  it('containerRef applies offset as symmetric logical margins so flips keep their gap', () => {
    const result = mountHook({ position: 'below', offset: { mainAxis: 8, crossAxis: 4 } });
    const node = document.createElement('div');

    act(() => {
      result.current.containerRef.current = node;
    });

    expect(node).toHaveStyle({
      marginBlockStart: '8px',
      marginBlockEnd: '8px',
      marginInlineStart: '4px',
      marginInlineEnd: '4px',
    });
  });

  describe('imperative ref', () => {
    it('exposes a callable updatePosition()', () => {
      const positioningRef = React.createRef<{
        updatePosition: () => void;
        setTarget: (el: HTMLElement | null) => void;
      }>();
      mountHook({
        positioningRef: positioningRef as unknown as UsePositioningOptions['positioningRef'],
      });

      expect(positioningRef.current).not.toBeNull();
      expect(() => positioningRef.current?.updatePosition()).not.toThrow();
    });
  });
});
/** The indexes of the calls that position in JavaScript: CSS anchor positioning creates managers that measure */
const jsCalls = () =>
  createPositionManagerMock.mock.calls.flatMap(([options], index) => (options.measure ? [] : [index]));
/** The options of the managers that position in JavaScript */
const jsManagers = () => jsCalls().map(index => createPositionManagerMock.mock.calls[index][0]);
/** The options of the latest position manager that positions in JavaScript */
const lastManager = () => jsManagers()[jsManagers().length - 1] as Parameters<typeof createPositionManagerBase>[0];
const lastManagerOptions = () => lastManager().options as UsePositioningOptions;
/** The latest position manager that positions in JavaScript */
const lastManagerInstance = () => {
  const calls = jsCalls();
  return createPositionManagerMock.mock.results[calls[calls.length - 1]].value as {
    updatePosition: jest.Mock;
    dispose: jest.Mock;
  };
};

/** Function options are compared by type */
const withAnyFunctions = (options: object) =>
  Object.fromEntries(
    Object.entries(options).map(([key, value]) => [key, typeof value === 'function' ? expect.any(Function) : value]),
  );

// Floating UI computes the position asynchronously
const flushPositioning = () =>
  act(async () => {
    await new Promise<void>(resolve => {
      setTimeout(resolve);
    });
  });

const mockRect = (
  element: { getBoundingClientRect: () => unknown },
  rect: { left: number; top: number; width: number; height: number },
) => {
  element.getBoundingClientRect = () =>
    ({ ...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height } as DOMRect);
  if ('getClientRects' in element) {
    (element as HTMLElement).getClientRects = () => [element.getBoundingClientRect()] as unknown as DOMRectList;
  }
};

describe('usePositioning without CSS anchor positioning', () => {
  beforeAll(() => {
    // `anchor-name` and `position-area` are not supported
    Object.defineProperty(globalThis, 'CSS', { value: { supports: () => false }, configurable: true, writable: true });
  });

  afterAll(() => {
    Reflect.deleteProperty(globalThis, 'CSS');
  });

  it('does not write anchor positioning styles', () => {
    const result = mountHook({ position: 'below', align: 'start' });
    const target = document.createElement('div');
    const container = document.createElement('div');

    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });

    expect(target.style.getPropertyValue('anchor-name')).toBe('');
    expect(container.style.getPropertyValue('position-anchor')).toBe('');
    expect(container.style.getPropertyValue('position-area')).toBe('');
    expect(container.style.getPropertyValue('position-try-fallbacks')).toBe('');
    expect(container).toHaveAttribute('data-placement', 'below-start');
  });

  it('positions with usePositioning() from @fluentui/react-positioning', async () => {
    const onPositioningEnd = jest.fn();
    const result = mountHook({ position: 'below', align: 'start', offset: 8, onPositioningEnd });
    const target = document.createElement('div');
    const container = document.createElement('div');
    document.body.append(target, container);

    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    expect(lastManagerOptions()).toMatchObject({ position: 'below', align: 'start', offset: 8 });

    await flushPositioning();

    expect(container).toHaveStyle({ position: 'fixed' });
    expect(container).toHaveAttribute('data-popper-placement', 'bottom-start');
    expect(onPositioningEnd).toHaveBeenCalledWith(
      expect.objectContaining({ detail: expect.objectContaining({ placement: 'bottom-start' }) }),
    );

    target.remove();
    container.remove();
  });

  it.each([
    ['ltr', 'bottom-start', 'below-start'],
    ['rtl', 'bottom-start', 'below-end'],
    ['rtl', 'left-end', 'before-bottom'],
    ['ltr', 'right', 'after'],
  ])('mirrors the resolved %s placement %s in data-placement as %s', async (direction, placement, expected) => {
    const result = mountHook({ position: 'above' });
    const target = document.createElement('div');
    const container = document.createElement('div');
    container.style.direction = direction;
    document.body.append(target, container);

    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    await flushPositioning();
    expect(container).toHaveAttribute('data-placement', 'above');

    // Geometry can't tell offsets apart, the placement that the engine resolved is mirrored instead: it is written
    // with the placement attribute of the manager, before the completion is dispatched
    act(() => {
      lastManager().setAttribute!(container, 'data-popper-placement', placement);
    });
    expect(container).toHaveAttribute('data-popper-placement', placement);
    expect(container).toHaveAttribute('data-placement', expected);

    target.remove();
    container.remove();
  });

  it('updates the position with updatePosition()', () => {
    const positioningRef = React.createRef<{ updatePosition: () => void }>();
    const result = mountHook({ positioningRef: positioningRef as unknown as UsePositioningOptions['positioningRef'] });
    act(() => {
      result.current.targetRef.current = document.createElement('div');
      result.current.containerRef.current = document.createElement('div');
    });
    const { updatePosition } = lastManagerInstance();

    positioningRef.current?.updatePosition();

    expect(updatePosition).toHaveBeenCalledTimes(1);
  });
});

describe('usePositioning with options that need JavaScript', () => {
  beforeAll(() => {
    Object.defineProperty(globalThis, 'CSS', {
      value: { supports: supportsAnchorPositioning },
      configurable: true,
      writable: true,
    });
  });

  afterAll(() => {
    Reflect.deleteProperty(globalThis, 'CSS');
  });

  const mountWithTargets = (
    options: UsePositioningOptions,
    wrapper?: React.JSXElementConstructor<{ children: React.ReactNode }>,
  ) => {
    const result = mountHook(options, wrapper);
    const target = document.createElement('div');
    const container = document.createElement('div');

    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });

    return { result, target, container };
  };

  it('delegates the resolved above default with the headless strategy', async () => {
    const { target, container } = mountWithTargets({ autoSize: true });
    document.body.append(target, container);
    await flushPositioning();

    expect(lastManagerOptions()).toMatchObject({ position: 'above', strategy: 'fixed' });
    expect(container).toHaveAttribute('data-popper-placement', 'top');
    target.remove();
    container.remove();
  });

  it('removes exact shared anchor names on handoff and unmount, not prefixes', async () => {
    const { result, target } = mountWithTargets({});
    const ownName = target.style.getPropertyValue('anchor-name');
    const otherName = `${ownName}0`;
    target.style.setProperty('anchor-name', `${otherName}, ${ownName}, --consumer`);

    result.rerender({ autoSize: true });
    await flushPositioning();
    expect(target.style.getPropertyValue('anchor-name')).toBe(`${otherName}, --consumer`);

    result.rerender({});
    expect(target.style.getPropertyValue('anchor-name')).toBe(`${otherName}, --consumer, ${ownName}`);
    result.unmount();
    expect(target.style.getPropertyValue('anchor-name')).toBe(`${otherName}, --consumer`);
  });

  it('releases CSS anchor width before JS target sizing, and restores it on the reverse handoff', async () => {
    const { result, target, container } = mountWithTargets({ matchTargetSize: 'width' });
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 100, height: 100 });
    // jsdom doesn't parse anchor-size(); the browser regression verifies the CSS width itself.
    const setProperty = jest.spyOn(container.style, 'setProperty');

    result.rerender({ matchTargetSize: 'width', offset: () => 4 });
    await flushPositioning();
    expect(container.style.width).toBe('var(--fui-match-target-size)');
    expect(container.style.getPropertyValue('--fui-match-target-size')).toBe('100px');

    result.rerender({ matchTargetSize: 'width' });
    expect(setProperty).toHaveBeenCalledWith('width', 'anchor-size(width)');
    expect(container.style.getPropertyValue('--fui-match-target-size')).toBe('');
    result.unmount();
    expect(container.style.width).toBe('');
    target.remove();
    container.remove();
  });

  it.each([true, 'height', 'width'] as const)(
    'restores consumer sizing and overflow after autoSize %s on handoff and unmount',
    async autoSize => {
      const result = mountHook({ autoSize });
      const target = document.createElement('div');
      const container = document.createElement('div');
      container.style.cssText =
        'width:25px;height:30px;max-width:300px;max-height:400px;box-sizing:content-box;overflow-x:scroll;overflow-y:hidden;transform:scale(1)';
      const original = [
        'width',
        'height',
        'max-width',
        'max-height',
        'box-sizing',
        'overflow-x',
        'overflow-y',
        'transform',
      ];
      const values = original.map(property => container.style.getPropertyValue(property));
      document.body.append(target, container);
      mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
      mockRect(container, { left: 450, top: 340, width: 25, height: 30 });
      act(() => {
        result.current.targetRef.current = target;
        result.current.containerRef.current = container;
      });
      await flushPositioning();
      expect(container.style.boxSizing).toBe('border-box');

      result.rerender({});
      expect(original.map(property => container.style.getPropertyValue(property))).toEqual(values);

      result.rerender({ autoSize });
      await flushPositioning();
      result.unmount();
      expect(original.map(property => container.style.getPropertyValue(property))).toEqual(values);
      target.remove();
      container.remove();
    },
  );

  it('preserves newer consumer sizing overrides instead of restoring over them', async () => {
    const { result, target, container } = mountWithTargets({ autoSize: true });
    document.body.append(target, container);
    await flushPositioning();
    container.style.setProperty('height', '123px', 'important');
    container.style.setProperty('overflow-x', 'hidden');

    result.rerender({});

    expect(container.style.height).toBe('123px');
    expect(container.style.getPropertyPriority('height')).toBe('important');
    expect(container.style.overflowX).toBe('hidden');
    target.remove();
    container.remove();
  });

  it.each([
    [{}, 'top'],
    [{ coverTarget: true }, 'top'],
    [{ position: 'below', align: 'start', coverTarget: true }, 'bottom-start'],
    [{ position: 'below', align: 'end', offset: -20 }, 'bottom-end'],
  ] as const)('dispatches CSS completion once to the container and callback with %j', async (options, placement) => {
    const onPositioningEnd = jest.fn();
    const listener = jest.fn();
    const positioningRef = React.createRef<{ updatePosition: () => void }>();
    const { target, container } = mountWithTargets({
      ...options,
      onPositioningEnd,
      positioningRef: positioningRef as UsePositioningOptions['positioningRef'],
    });
    container.addEventListener('fui-positioningend', listener);
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    // Overlapping rectangles cannot detect a placement.
    mockRect(container, { left: 450, top: 310, width: 200, height: 100 });
    act(() => positioningRef.current?.updatePosition());
    await flushPositioning();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(onPositioningEnd).toHaveBeenCalledTimes(1);
    const event = listener.mock.calls[0][0];
    expect(event.target).toBe(container);
    expect(event.detail.placement).toBe(placement);
    expect(onPositioningEnd).toHaveBeenCalledWith(event);
    target.remove();
    container.remove();
  });

  it('returns an arrowRef', () => {
    const result = mountHook({});

    expect(result.current.arrowRef).toEqual({ current: null });
  });

  it('uses CSS for options that CSS can handle', () => {
    const { target, container } = mountWithTargets({
      position: 'below',
      offset: 4,
      arrowPadding: 8,
      matchTargetSize: 'width',
      fallbackPositions: ['above'],
      autoSize: false,
    });

    expect(jsManagers()).toHaveLength(0);
    expect(target.style.getPropertyValue('anchor-name')).toMatch(/^--popover-anchor-/);
    expect(container).toHaveStyle({ positionArea: 'block-end' });
  });

  const withConfiguration =
    (configure: React.ComponentProps<typeof PositioningConfigurationProvider>['value']) =>
    ({ children }: { children: React.ReactNode }) =>
      (
        <FullEngine>
          <PositioningConfigurationProvider value={configure}>{children}</PositioningConfigurationProvider>
        </FullEngine>
      );

  it.each([
    ['autoSize', { autoSize: 'height' }],
    ['a function offset', { offset: () => 4 }],
    ['a boundary', { overflowBoundary: 'window' }],
  ] as const)('positions in JavaScript when the positioning configuration adds %s', (_, added) => {
    const configure = jest.fn(({ options }) => ({ ...options, ...added }));
    const result = mountHook({ position: 'below' }, withConfiguration(configure));
    const target = document.createElement('div');
    const container = document.createElement('div');
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });

    // The engine that the configuration selects positions with its result, and doesn't apply it again
    expect(lastManagerOptions()).toMatchObject({ position: 'below', ...withAnyFunctions(added) });
    expect(configure).toHaveBeenCalledTimes(1);
    expect(container.style.getPropertyValue('position-anchor')).toBe('');
    expect(target.style.getPropertyValue('anchor-name')).toBe('');
    expect(configure).toHaveBeenCalledWith(
      expect.objectContaining({ container, arrow: null, options: expect.objectContaining({ position: 'below' }) }),
    );
  });

  it('positions in JavaScript when the positioning configuration only adds unstable_disableTether', () => {
    const configure = jest.fn(({ options }) => ({ ...options, ['unstable_disableTether']: 'all' as const }));
    const { target, container } = mountWithTargets({ position: 'below' }, withConfiguration(configure));

    expect(lastManagerOptions()).toMatchObject({ ['unstable_disableTether']: 'all' });
    expect(container.style.getPropertyValue('position-anchor')).toBe('');
    expect(target.style.getPropertyValue('anchor-name')).toBe('');
  });

  it('applies the configuration to the attributes of the committed container', () => {
    // The configuration reads an attribute that changes in the same commit as the options
    const configure = jest.fn(({ container, options }) =>
      container.dataset.compact === 'true' ? options : { ...options, autoSize: 'height' as const },
    );
    const target = document.createElement('div');
    const Test = ({ compact, position }: { compact: boolean; position: 'above' | 'below' }) => {
      const { targetRef, containerRef } = usePositioning({ position });
      return (
        <>
          <div ref={targetRef} />
          <div ref={containerRef} data-compact={String(compact)} data-testid="container" />
        </>
      );
    };
    const view = render(<Test compact position="above" />, { wrapper: withConfiguration(configure) });
    const container = view.getByTestId('container');
    expect(jsManagers()).toHaveLength(0);
    expect(container.style.getPropertyValue('position-area')).toBe('block-start');

    view.rerender(<Test compact={false} position="below" />);

    expect(configure).toHaveBeenLastCalledWith(
      expect.objectContaining({ container, options: expect.objectContaining({ position: 'below' }) }),
    );
    expect(lastManagerOptions()).toMatchObject({ position: 'below', autoSize: 'height' });
    expect(container.style.getPropertyValue('position-anchor')).toBe('');
    expect(container.style.getPropertyValue('position-area')).toBe('');
    target.remove();
  });

  it('does not position before the configuration is applied, nor write for options that it removes', () => {
    const configure = jest.fn(({ options }) => ({ ...options, autoSize: undefined }));
    const result = mountHook({ autoSize: true }, withConfiguration(configure));
    const target = document.createElement('div');
    const container = document.createElement('div');
    container.style.cssText = 'position: relative; inset: 1px; margin: 2px; max-height: 50px';
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });

    // The raw options need JavaScript, the configured ones don't
    expect(jsManagers()).toHaveLength(0);
    expect(container.style.getPropertyValue('position-area')).not.toBe('');

    result.rerender({ autoSize: true, enabled: false });

    const { position, marginTop, marginLeft, maxHeight, boxSizing, overflowY } = container.style;
    const inset = container.style.getPropertyValue('inset');
    expect({ position, inset, marginTop, marginLeft, maxHeight, boxSizing, overflowY }).toEqual({
      position: 'relative',
      inset: '1px',
      marginTop: '2px',
      marginLeft: '2px',
      maxHeight: '50px',
      boxSizing: '',
      overflowY: '',
    });
    expect(container.style.getPropertyValue('position-area')).toBe('');
  });

  it('positions with CSS from the options of the positioning configuration', () => {
    const configure = ({ options }: { options: UsePositioningOptions }) => ({
      ...options,
      position: 'after' as const,
      align: 'bottom' as const,
      offset: 6,
      strategy: undefined,
    });
    const result = mountHook({ position: 'below' }, withConfiguration(configure));
    const target = document.createElement('div');
    const container = document.createElement('div');
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });

    expect(jsManagers()).toHaveLength(0);
    expect(container).toHaveAttribute('data-placement', 'after-bottom');
    expect(container.style.getPropertyValue('position-area')).toBe('inline-end span-block-start');
    expect(container.style.getPropertyValue('margin-inline-start')).toBe('6px');
    expect(container.style.position).toBe('absolute');
  });

  it.each([
    [{ position: 'above', align: 'start' }, 'before', 'before', 'inline-start'],
    [{ position: 'above' }, 'before', 'before', 'inline-start'],
    [{ position: 'before', align: 'start' }, 'below', 'below', 'block-end'],
    [{ position: 'before', align: 'start' }, 'after', 'after-top', 'inline-end span-block-end'],
  ] as const)(
    'aligns %o as the JavaScript engine does when the configuration changes only the position to %s',
    (input, position, placement, positionArea) => {
      const configure = ({ options }: { options: UsePositioningOptions }) => ({ ...options, position });
      const { container } = mountWithTargets(input, withConfiguration(configure));

      expect(jsManagers()).toHaveLength(0);
      expect(container).toHaveAttribute('data-placement', placement);
      expect(container.style.getPropertyValue('position-area')).toBe(positionArea);
    },
  );

  it.each([
    ['CSS', {}],
    ['JavaScript', { autoSize: true }],
  ])('positions with %s with a literal absolute strategy of the positioning configuration', async (_name, extra) => {
    const configure = jest.fn(({ options }) => ({ ...options, strategy: 'absolute' as const }));
    const { target, container } = mountWithTargets({ position: 'below', ...extra }, withConfiguration(configure));
    document.body.append(target, container);
    await flushPositioning();

    expect(configure).toHaveBeenCalledWith(
      expect.objectContaining({ options: expect.objectContaining({ strategy: 'fixed' }) }),
    );
    if (jsManagers().length) {
      expect(lastManager().strategy).toBe('absolute');
    }
    expect(container.style.position).toBe('absolute');
    target.remove();
    container.remove();
  });

  it.each([0, {}, { top: 0, end: 0, bottom: 0, start: 0 }, { bottom: undefined }])(
    'uses CSS for zero flip boundary padding %j',
    flipBoundaryPadding => {
      const { target } = mountWithTargets({ flipBoundaryPadding });

      expect(jsManagers()).toHaveLength(0);
      expect(target.style.getPropertyValue('anchor-name')).toMatch(/^--popover-anchor-/);
    },
  );

  it.each([
    [{ position: 'above' }, 'top-start'],
    [{ align: 'end' }, 'bottom-end'],
    [{ offset: 8 }, 'bottom-start'],
    [{ offset: { mainAxis: 8, crossAxis: 4 } }, 'bottom-start'],
    [{ coverTarget: true }, 'bottom-start'],
  ] as const)('completes CSS option updates once after styles are applied: %j', async (next, placement) => {
    const onPositioningEnd = jest.fn();
    const listener = jest.fn();
    const options: UsePositioningOptions = { position: 'below', align: 'start', onPositioningEnd };
    const result = mountHook(options);
    const target = document.createElement('div');
    const container = document.createElement('div');
    container.addEventListener('fui-positioningend', listener);
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    // Simulate CSS layout from the applied styles, without size/intersection notifications.
    container.getBoundingClientRect = () =>
      ({
        left: 450,
        right: 650,
        top: container.style.getPropertyValue('position-area').startsWith('block-start') ? 200 : 340,
        bottom: container.style.getPropertyValue('position-area').startsWith('block-start') ? 300 : 440,
        width: 200,
        height: 100,
      } as DOMRect);
    container.getClientRects = () => [container.getBoundingClientRect()] as unknown as DOMRectList;
    // Overlap makes the configured alignment observable, instead of deriving it from mocked geometry.
    if ('align' in next) {
      mockRect(container, { left: 450, top: 310, width: 200, height: 100 });
    }
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    await flushPositioning();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(onPositioningEnd).toHaveBeenCalledTimes(1);
    listener.mockClear();
    onPositioningEnd.mockClear();

    result.rerender({ ...options, ...next });
    await flushPositioning();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(onPositioningEnd).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].detail.placement).toBe(placement);
    expect(onPositioningEnd).toHaveBeenCalledWith(listener.mock.calls[0][0]);

    // Fresh option objects and callback-driven rerenders must not schedule another completion.
    result.rerender({ ...options, ...next });
    await flushPositioning();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(onPositioningEnd).toHaveBeenCalledTimes(1);
    result.unmount();
    target.remove();
    container.remove();
  });

  it.each([
    ['autoSize', { autoSize: true }],
    ['autoSize: "height"', { autoSize: 'height' as const }],
    ['a function offset', { offset: () => 4 }],
    ['a flip boundary', { flipBoundary: 'window' as const }],
    ['numeric flip boundary padding', { flipBoundaryPadding: 100 }],
    ['object flip boundary padding', { flipBoundaryPadding: { bottom: 100 } }],
    ['logical flip boundary padding', { flipBoundaryPadding: { start: 8 } }],
    ['an overflow boundary', { overflowBoundary: 'scrollParent' as const }],
    ['an overflow padding', { overflowBoundaryPadding: 8 }],
    ['shiftToCoverTarget', { shiftToCoverTarget: true }],
  ])('positions in JavaScript with %s', (_name, extra) => {
    const { target, container } = mountWithTargets({ position: 'below', align: 'start', ...extra });

    expect(lastManagerOptions()).toMatchObject(withAnyFunctions(extra));
    expect(target.style.getPropertyValue('anchor-name')).toBe('');
    expect(container.style.getPropertyValue('position-anchor')).toBe('');
    expect(container.style.getPropertyValue('position-area')).toBe('');
  });

  it('positions with the latest function offset', () => {
    const configure = jest.fn(({ options }) => options);
    const offset = (value: number) => () => value;
    const { result } = mountWithTargets({ offset: offset(4) }, withConfiguration(configure));
    expect((lastManagerOptions().offset as () => number)()).toBe(4);
    const previous = lastManagerInstance();

    result.rerender({ offset: offset(8) });

    expect(previous.dispose).toHaveBeenCalled();
    expect((lastManagerOptions().offset as () => number)()).toBe(8);
    expect(configure).toHaveBeenCalledTimes(2);
  });

  it('does not position a keyed replacement of the container with the configuration of the previous one', () => {
    const margins: string[] = [];
    const configure = jest.fn(({ container, options }) => {
      margins.push(container.style.margin);
      return container.dataset.javascript === 'true' ? { ...options, autoSize: 'height' as const } : options;
    });
    const Test = ({ javascript, enabled = true }: { javascript: boolean; enabled?: boolean }) => {
      const { targetRef, containerRef } = usePositioning({ position: 'below', enabled });
      return (
        <>
          <div ref={targetRef} />
          <div
            key={String(javascript)}
            ref={containerRef}
            data-javascript={String(javascript)}
            data-testid="container"
            style={{ margin: '3px' }}
          />
        </>
      );
    };
    const view = render(<Test javascript />, { wrapper: withConfiguration(configure) });
    expect(jsManagers().length).toBeGreaterThan(0);
    expect(view.getByTestId('container').style.position).toBe('fixed');
    margins.length = 0;

    view.rerender(<Test javascript={false} />);
    const container = view.getByTestId('container');

    // The configuration of the replacement sees its own styles, nothing positioned it with the previous configuration
    expect(margins).toEqual(['3px']);
    expect(jsManagers()).toHaveLength(1);
    expect(container.style.getPropertyValue('position-area')).toBe('block-end');

    view.rerender(<Test javascript={false} enabled={false} />);

    const { margin, position, top, left } = container.style;
    expect({ margin, position, top, left }).toEqual({ margin: '3px', position: '', top: '', left: '' });
  });

  it('keeps a consumer margin changed with a keyed replacement of the trigger on a handoff from JavaScript', async () => {
    const Test = ({ javascript, enabled = true }: { javascript: boolean; enabled?: boolean }) => {
      const { targetRef, containerRef } = usePositioning({
        position: 'below',
        offset: javascript ? () => 0 : 0,
        enabled,
      });
      return (
        <>
          <div key={String(javascript)} ref={targetRef} data-testid="target" />
          <div ref={containerRef} data-testid="container" style={{ margin: javascript ? '3px' : '5px' }} />
        </>
      );
    };
    const view = render(<Test javascript />, { wrapper: FullEngine });
    const container = view.getByTestId('container');
    await flushPositioning();
    expect(container.style.margin).toBe('0px');

    // The trigger, the options and the consumer margin change in one commit
    view.rerender(<Test javascript={false} />);
    await flushPositioning();

    expect(container.style.getPropertyValue('position-area')).toBe('block-end');
    expect(view.getByTestId('target').style.getPropertyValue('anchor-name')).not.toBe('');
    expect(jsManagers()).toHaveLength(1);
    expect(lastManagerInstance().dispose).toHaveBeenCalled();

    view.rerender(<Test javascript={false} enabled={false} />);

    expect(container.style.margin).toBe('5px');
    expect(container.style.position).toBe('');
  });

  it.each([
    ['CSS', {}],
    ['JavaScript', { autoSize: 'height' }],
  ] as Array<[string, { autoSize?: 'height' }]>)(
    'positions above in %s when the positioning configuration replaces the options without a position',
    (_, added) => {
      const { container } = mountWithTargets(
        { position: 'below', align: 'start' },
        withConfiguration(() => ({ pinned: true, ...added })),
      );

      if (added.autoSize) {
        expect(lastManagerOptions()).toMatchObject({ position: 'above' });
      } else {
        expect(jsManagers()).toHaveLength(0);
      }
      expect(container).toHaveAttribute('data-placement', 'above');
      expect(container.style.getPropertyValue('position-area')).toBe(added.autoSize ? '' : 'block-start');
    },
  );

  it.each([
    ['above', 'start', 'start'],
    ['below', 'top', 'start'],
    ['before', 'start', 'top'],
    ['after', 'end', 'bottom'],
    ['after', 'bottom', 'bottom'],
    ['before', 'center', 'center'],
  ] as const)('passes %s-%s to @fluentui/react-positioning as %s', (position, align, expected) => {
    mountWithTargets({ position, align, autoSize: true });

    expect(lastManagerOptions()).toMatchObject({ position, align: expected, strategy: 'fixed' });
  });

  it('keeps a consumer side changed after CSS positioning when it is disabled', () => {
    const result = mountHook({ position: 'below' });
    const target = document.createElement('div');
    const container = document.createElement('div');
    container.style.top = '5px';
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    expect(container.style.top).toBe('auto');
    container.style.top = '9px';

    result.rerender({ position: 'below', enabled: false });

    expect(container.style.top).toBe('9px');
    expect(container.style.left).toBe('');
  });

  it('keeps a consumer width changed after a completed autoSize: "height" update', async () => {
    const positioningRef = React.createRef<{ updatePosition: () => void }>();
    const ref = positioningRef as UsePositioningOptions['positioningRef'];
    const result = mountHook({ autoSize: 'height', positioningRef: ref });
    const target = document.createElement('div');
    const container = document.createElement('div');
    container.style.width = '100px';
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 100, height: 600 });
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    await flushPositioning();
    container.style.width = '200px';
    act(() => positioningRef.current?.updatePosition());
    await flushPositioning();

    result.rerender({ autoSize: 'height', positioningRef: ref, enabled: false });

    expect(container.style.width).toBe('200px');
    target.remove();
    container.remove();
  });

  it('restores the offsets of the arrow when JavaScript stops positioning', async () => {
    const result = mountHook({ position: 'below' });
    const target = document.createElement('div');
    const container = document.createElement('div');
    const arrow = container.appendChild(document.createElement('div'));
    arrow.style.left = '3px';
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 100, height: 100 });
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
      result.current.arrowRef.current = arrow;
    });
    await flushPositioning();
    expect(arrow.style.left).not.toBe('3px');

    result.rerender({ position: 'below', enabled: false });

    expect(arrow.style.left).toBe('3px');
    expect(arrow.style.top).toBe('');
    target.remove();
    container.remove();
  });

  it('resets the user agent insets of top layer elements in JavaScript, and restores them', async () => {
    const result = mountHook({ autoSize: true });
    const target = document.createElement('div');
    const container = document.createElement('div');
    // As the user agent styles of `[popover]` and `<dialog>`
    container.style.cssText = 'right: 0px; bottom: 0px';
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 100, height: 100 });
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    await flushPositioning();
    expect(container.style.right).toBe('auto');
    expect(container.style.bottom).toBe('auto');

    result.rerender({ autoSize: true, enabled: false });

    expect(container.style.right).toBe('0px');
    expect(container.style.bottom).toBe('0px');
    target.remove();
    container.remove();
  });

  it('keeps a consumer style changed after CSS positioning when an update completes before it is disabled', async () => {
    const positioningRef = React.createRef<{ updatePosition: () => void }>();
    const ref = positioningRef as UsePositioningOptions['positioningRef'];
    const result = mountHook({ position: 'below', positioningRef: ref });
    const target = document.createElement('div');
    const container = document.createElement('div');
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 60, height: 100 });
    const listener = jest.fn();
    container.addEventListener('fui-positioningend', listener);
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    container.style.marginTop = '7px';
    act(() => positioningRef.current?.updatePosition());
    await flushPositioning();
    expect(listener).toHaveBeenCalled();

    result.rerender({ position: 'below', positioningRef: ref, enabled: false });

    expect(container.style.marginTop).toBe('7px');
    target.remove();
    container.remove();
  });

  it('keeps a consumer style changed while JavaScript has no target when it is disabled', () => {
    const result = mountHook({ autoSize: true });
    const container = document.createElement('div');
    act(() => {
      result.current.containerRef.current = container;
    });
    container.style.top = '5px';

    result.rerender({ autoSize: true, enabled: false });

    expect(container.style.top).toBe('5px');
  });

  it('keeps a style that a consumer removed after CSS positioning when it is disabled', () => {
    const result = mountHook({ position: 'below' });
    const target = document.createElement('div');
    const container = document.createElement('div');
    container.style.top = '5px';
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    container.style.removeProperty('top');

    result.rerender({ position: 'below', enabled: false });

    expect(container.style.top).toBe('');
  });

  it('keeps a consumer inset changed after a JavaScript update when it is disabled', async () => {
    const positioningRef = React.createRef<{ updatePosition: () => void }>();
    const ref = positioningRef as UsePositioningOptions['positioningRef'];
    const result = mountHook({ autoSize: true, positioningRef: ref });
    const target = document.createElement('div');
    const container = document.createElement('div');
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 100, height: 100 });
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    container.style.right = '4px';
    act(() => positioningRef.current?.updatePosition());
    await flushPositioning();

    result.rerender({ autoSize: true, positioningRef: ref, enabled: false });

    expect(container.style.right).toBe('4px');
    target.remove();
    container.remove();
  });

  it('keeps an inset that a consumer removed while JavaScript has no target when it is disabled', () => {
    const result = mountHook({ autoSize: true });
    const container = document.createElement('div');
    container.style.right = '5px';
    act(() => {
      result.current.containerRef.current = container;
    });
    container.style.removeProperty('right');

    result.rerender({ autoSize: true, enabled: false });

    expect(container.style.right).toBe('');
  });

  it('restores the position when JavaScript with an absolute strategy is disabled before its first update completes', async () => {
    const result = mountHook({ autoSize: true, strategy: 'absolute' });
    const target = document.createElement('div');
    const container = document.createElement('div');
    document.body.append(target, container);
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    // The first update writes the strategy before it measures
    await Promise.resolve();
    expect(container.style.position).toBe('absolute');

    result.rerender({ autoSize: true, strategy: 'absolute', enabled: false });
    await flushPositioning();

    expect(container.style.position).toBe('');
    target.remove();
    container.remove();
  });

  it('keeps a consumer margin changed before the first JavaScript update completes when it is disabled', () => {
    const result = mountHook({ autoSize: true });
    const target = document.createElement('div');
    const container = document.createElement('div');
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    expect(container.style.marginTop).toBe('0px');
    container.style.marginTop = '7px';

    result.rerender({ autoSize: true, enabled: false });

    expect(container.style.marginTop).toBe('7px');
  });

  it('keeps a consumer transform and arrow offset changed before the first JavaScript update completes when it is disabled', async () => {
    const result = mountHook({ autoSize: true });
    const target = document.createElement('div');
    const container = document.createElement('div');
    const arrow = container.appendChild(document.createElement('div'));
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 100, height: 100 });
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
      result.current.arrowRef.current = arrow;
    });
    container.style.transform = 'scale(2)';
    arrow.style.left = '5px';

    result.rerender({ autoSize: true, enabled: false });
    await flushPositioning();

    expect(container.style.transform).toBe('scale(2)');
    expect(arrow.style.left).toBe('5px');
    target.remove();
    container.remove();
  });

  it.each([
    ['overflow-x', 'hidden', { autoSize: 'width' }],
    ['width', '80px', { matchTargetSize: 'width', offset: () => 0 }],
  ] as const)(
    'keeps a consumer %s that a JavaScript update does not overwrite when it is disabled',
    async (property, value, options) => {
      const positioningRef = React.createRef<{ updatePosition: () => void }>();
      const ref = positioningRef as UsePositioningOptions['positioningRef'];
      const result = mountHook({ ...options, positioningRef: ref });
      const target = document.createElement('div');
      const container = document.createElement('div');
      document.body.append(target, container);
      mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
      // Wider than the viewport: the engine measures the layout width
      Object.defineProperty(container, 'offsetWidth', { value: 2000 });
      mockRect(container, { left: 0, top: 340, width: 2000, height: 100 });
      act(() => {
        result.current.targetRef.current = target;
        result.current.containerRef.current = container;
      });
      await flushPositioning();
      expect(container.style.getPropertyValue(property)).not.toBe('');
      container.style.setProperty(property, value);
      act(() => positioningRef.current?.updatePosition());
      await flushPositioning();

      result.rerender({ ...options, positioningRef: ref, enabled: false });

      expect(container.style.getPropertyValue(property)).toBe(value);
      target.remove();
      container.remove();
    },
  );

  it('keeps a max-width that a consumer removed after a completed autoSize update when it is disabled', async () => {
    const result = mountHook({ autoSize: 'width' });
    const target = document.createElement('div');
    const container = document.createElement('div');
    container.style.maxWidth = '300px';
    document.body.append(target, container);
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 0, top: 340, width: 2000, height: 100 });
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    await flushPositioning();
    expect(container.style.maxWidth).not.toBe('300px');
    container.style.removeProperty('max-width');

    result.rerender({ autoSize: 'width', enabled: false });

    expect(container.style.maxWidth).toBe('');
    target.remove();
    container.remove();
  });

  it.each([
    ['changes', '7px'],
    ['removes', ''],
  ] as const)(
    'keeps a margin that a consumer %s between JavaScript updates when it is disabled',
    async (_, consumerMargin) => {
      const positioningRef = React.createRef<{ updatePosition: () => void }>();
      const ref = positioningRef as UsePositioningOptions['positioningRef'];
      const result = mountHook({ autoSize: true, positioningRef: ref });
      const target = document.createElement('div');
      const container = document.createElement('div');
      container.style.marginTop = '3px';
      document.body.append(target, container);
      mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
      mockRect(container, { left: 450, top: 340, width: 100, height: 100 });
      act(() => {
        result.current.targetRef.current = target;
        result.current.containerRef.current = container;
      });
      await flushPositioning();
      container.style.marginTop = consumerMargin;
      act(() => positioningRef.current?.updatePosition());
      await flushPositioning();

      result.rerender({ autoSize: true, positioningRef: ref, enabled: false });

      expect(container.style.marginTop).toBe(consumerMargin);
      target.remove();
      container.remove();
    },
  );

  it('does not write the insets while JavaScript has no target', () => {
    const result = mountHook({ autoSize: true });
    const container = document.createElement('div');
    container.style.top = '12px';
    act(() => {
      result.current.containerRef.current = container;
    });
    expect(container.style.top).toBe('12px');
    expect(container.style.left).toBe('');

    result.rerender({ autoSize: true, enabled: false });

    expect(container.style.top).toBe('12px');
    expect(container.style.left).toBe('');
  });

  it('positions in JavaScript when there is an arrow', () => {
    const { result, target, container } = mountWithTargets({ position: 'below' });
    expect(container).toHaveStyle({ positionArea: 'block-end' });

    act(() => {
      result.current.arrowRef.current = document.createElement('div');
    });

    expect(jsManagers().length).toBeGreaterThan(0);
    expect(target.style.getPropertyValue('anchor-name')).toBe('');
    expect(container.style.getPropertyValue('position-area')).toBe('');
    expect(container.style.getPropertyValue('margin-block-start')).toBe('');
  });

  it('positions next to a virtual element in JavaScript', () => {
    const virtualElement = { getBoundingClientRect: () => ({ left: 450, top: 300, width: 0, height: 0 } as DOMRect) };
    const { container } = mountWithTargets({ position: 'below', target: virtualElement });

    expect(lastManager().target).toBe(virtualElement);
    expect(container.style.getPropertyValue('position-area')).toBe('');
  });

  it('positions next to a virtual element set with setTarget() in JavaScript, and goes back to CSS', async () => {
    const positioningRef = React.createRef<{ setTarget: (target: unknown) => void }>();
    const { target, container } = mountWithTargets({
      position: 'below',
      positioningRef: positioningRef as unknown as UsePositioningOptions['positioningRef'],
    });
    document.body.append(target, container);
    const virtualElement = { getBoundingClientRect: () => ({ left: 450, top: 300, width: 0, height: 0 } as DOMRect) };

    act(() => {
      positioningRef.current?.setTarget(virtualElement);
    });
    await flushPositioning();

    expect(lastManager().target).toBe(virtualElement);
    expect(container).toHaveAttribute('data-popper-placement');
    expect(container.style.getPropertyValue('transform')).not.toBe('');

    act(() => {
      positioningRef.current?.setTarget(null);
    });

    // The styles of @fluentui/react-positioning are removed
    expect(jsManagers()).toHaveLength(1);
    expect(lastManagerInstance().dispose).toHaveBeenCalled();
    expect(container).not.toHaveAttribute('data-popper-placement');
    expect(container.style.getPropertyValue('transform')).toBe('');
    expect(container).toHaveStyle({ position: 'fixed', top: 'auto', left: 'auto', positionArea: 'block-end' });
    expect(target.style.getPropertyValue('anchor-name')).toMatch(/^--popover-anchor-/);

    target.remove();
    container.remove();
  });

  it('calls onPositioningEnd with the placement that the browser picked', async () => {
    const onPositioningEnd = jest.fn();
    const result = mountHook({ position: 'below', align: 'start', onPositioningEnd });
    const target = document.createElement('div');
    const container = document.createElement('div');
    document.body.append(target, container);
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1000, configurable: true });
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 700, configurable: true });
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 200, height: 100 });

    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(jsManagers()).toHaveLength(0);
    expect(onPositioningEnd).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { placement: 'bottom-start', escaped: false, referenceHidden: false },
      }),
    );

    target.remove();
    container.remove();
  });

  it('does not position when it is disabled', () => {
    const { target, container } = mountWithTargets({ position: 'below', enabled: false });

    expect(jsManagers()).toHaveLength(0);
    expect(target.style.getPropertyValue('anchor-name')).toBe('');
    expect(container.style.getPropertyValue('position-area')).toBe('');
    expect(container.style.getPropertyValue('position')).toBe('');
  });

  it('restores the container and the trigger when CSS positioning is disabled without unmounting', () => {
    const result = mountHook({ position: 'below', align: 'start', offset: 4 });
    const target = document.createElement('div');
    const container = document.createElement('div');
    container.style.cssText = 'position:relative;top:5px;margin-left:3px';
    const original = container.style.cssText;
    act(() => {
      result.current.targetRef.current = target;
      result.current.containerRef.current = container;
    });
    expect(container.style.getPropertyValue('position-anchor')).not.toBe('');
    // The observer didn't write it, the consumer did
    container.setAttribute('data-popper-reference-hidden', '');

    result.rerender({ position: 'below', align: 'start', offset: 4, enabled: false });

    expect(container.style.cssText).toBe(original);
    expect(container.hasAttribute('data-placement')).toBe(false);
    expect(container.getAttribute('data-popper-reference-hidden')).toBe('');
    expect(target.style.getPropertyValue('anchor-name')).toBe('');
  });

  it.each([
    ['CSS', {}],
    ['JS', { offset: () => 0 }],
  ] as const)(
    'keeps a data-placement that the consumer changed when %s positioning is disabled',
    async (_, options) => {
      const { result, target, container } = mountWithTargets({ ...options, position: 'below' });
      document.body.append(target, container);
      mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
      mockRect(container, { left: 450, top: 340, width: 100, height: 100 });
      await flushPositioning();
      expect(container).toHaveAttribute('data-placement');
      container.setAttribute('data-placement', 'consumer');

      result.rerender({ ...options, position: 'below', enabled: false });

      expect(container.getAttribute('data-placement')).toBe('consumer');
      target.remove();
      container.remove();
    },
  );

  it.each([
    ['matchTargetSize', { matchTargetSize: 'width' }, ['width', '--fui-match-target-size']],
    ['autoSize', { autoSize: true }, ['max-height', 'box-sizing']],
  ] as const)(
    'restores what the JS engine wrote for %s when the option is removed and keeps it when it is added back',
    async (_, option, properties) => {
      const offset = () => 0;
      const { result, target, container } = mountWithTargets({ ...option, offset });
      document.body.append(target, container);
      mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
      // Narrower than the target, and taller than the viewport
      mockRect(container, { left: 450, top: 340, width: 50, height: 600 });
      const read = () => properties.map(property => container.style.getPropertyValue(property));
      result.rerender({ ...option, offset });
      await flushPositioning();
      const written = read();
      expect(written.every(Boolean)).toBe(true);

      result.rerender({ offset });
      await flushPositioning();
      expect(read()).toEqual(properties.map(() => ''));
      expect(container.style.position).toBe('fixed');

      result.rerender({ ...option, offset });
      await flushPositioning();
      expect(read()).toEqual(written);
      target.remove();
      container.remove();
    },
  );

  it.each([{}, { enabled: false }])(
    'restores what the JS engine wrote with options of the positioning configuration when it hands off with %j',
    async next => {
      // Only the function offset needs JavaScript, without it the configuration doesn't add autoSize
      const Provider = ({ children }: { children: React.ReactNode }) => (
        <PositioningConfigurationProvider
          value={({ options }) => (typeof options.offset === 'function' ? { ...options, autoSize: 'height' } : options)}
        >
          {children}
        </PositioningConfigurationProvider>
      );
      const result = mountHook({ offset: () => 0 }, Provider);
      const target = document.createElement('div');
      const container = document.createElement('div');
      document.body.append(target, container);
      mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
      mockRect(container, { left: 450, top: 340, width: 100, height: 600 });
      act(() => {
        result.current.targetRef.current = target;
        result.current.containerRef.current = container;
      });
      await flushPositioning();
      expect(container.style.maxHeight).not.toBe('');
      expect(container.style.boxSizing).toBe('border-box');

      result.rerender(next);

      expect(container.style.maxHeight).toBe('');
      expect(container.style.boxSizing).toBe('');
      expect(container.style.height).toBe('');
      expect(container.style.overflowY).toBe('');
      target.remove();
      container.remove();
    },
  );

  it('keeps consumer styles that the JS engine does not write after a completed update', async () => {
    const positioningRef = React.createRef<{ updatePosition: () => void }>();
    const ref = positioningRef as UsePositioningOptions['positioningRef'];
    const { result, target, container } = mountWithTargets({ offset: () => 0, positioningRef: ref });
    container.style.height = '73px';
    document.body.append(target, container);
    await flushPositioning();
    container.style.height = '123px';
    act(() => {
      positioningRef.current?.updatePosition();
    });
    await flushPositioning();

    result.rerender({ positioningRef: ref });

    expect(container.style.height).toBe('123px');
    expect(container.style.getPropertyValue('position-anchor')).not.toBe('');
    target.remove();
    container.remove();
  });

  it.each([['transform', { useTransform: false }, 'scale(1)', 'scale(1.2)']] as const)(
    'keeps consumer %s changes that the JS engine did not write after a completed update',
    async (property, options, initial, changed) => {
      const positioningRef = React.createRef<{ updatePosition: () => void }>();
      const ref = positioningRef as UsePositioningOptions['positioningRef'];
      const result = mountHook({ ...options, offset: () => 0, positioningRef: ref });
      const target = document.createElement('div');
      const container = document.createElement('div');
      container.style.setProperty(property, initial);
      document.body.append(target, container);
      mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
      mockRect(container, { left: 450, top: 340, width: 50, height: 100 });
      act(() => {
        result.current.targetRef.current = target;
        result.current.containerRef.current = container;
      });
      await flushPositioning();
      container.style.setProperty(property, changed);
      act(() => {
        positioningRef.current?.updatePosition();
      });
      await flushPositioning();

      result.rerender({ ...options, positioningRef: ref, enabled: false });

      expect(container.style.getPropertyValue(property)).toBe(changed);
      expect(container.style.position).toBe('');
      target.remove();
      container.remove();
    },
  );

  it.each(['handoff', 'disable', 'unmount'] as const)(
    'does not write the sizing of an autoSize calculation that is pending on %s',
    async cleanup => {
      const result = mountHook({ autoSize: true, offset: () => 0 });
      const target = document.createElement('div');
      const container = document.createElement('div');
      container.style.height = '600px';
      document.body.append(target, container);
      mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
      mockRect(container, { left: 450, top: 340, width: 100, height: 600 });
      act(() => {
        result.current.targetRef.current = target;
        result.current.containerRef.current = container;
      });

      // The debounced update starts in a microtask: it resets the sizing synchronously, then measures and writes after
      // awaiting more microtasks
      for (let i = 0; i < 3 && container.style.height === '600px'; i++) {
        await Promise.resolve();
      }
      expect(container.style.height).toBe('');
      expect(container.style.maxHeight).toBe('');
      if (cleanup === 'unmount') {
        result.unmount();
      } else {
        result.rerender(cleanup === 'disable' ? { enabled: false } : {});
      }
      await flushPositioning();

      expect(container.style.maxHeight).toBe('');
      expect(container.style.boxSizing).toBe('');
      expect(container.style.overflowY).toBe('');
      expect(container.style.height).toBe('600px');
      // CSS anchor positioning writes it too once it positions the container
      if (cleanup !== 'handoff') {
        expect(container).not.toHaveAttribute('data-popper-placement');
      }
      target.remove();
      container.remove();
    },
  );

  it('does not position when it is disabled and needs JavaScript', () => {
    mountWithTargets({ position: 'below', autoSize: true, enabled: false });

    expect(jsManagers()).toHaveLength(0);
  });
});

describe('getPlacementString', () => {
  it('returns the bare position for center alignment', () => {
    expect(getPlacementString('above', 'center')).toBe('above');
    expect(getPlacementString('below', 'center')).toBe('below');
  });

  it('returns position-align for non-center alignments', () => {
    expect(getPlacementString('above', 'start')).toBe('above-start');
    expect(getPlacementString('below', 'end')).toBe('below-end');
    expect(getPlacementString('before', 'start')).toBe('before-top');
    expect(getPlacementString('after', 'end')).toBe('after-bottom');
  });
});

describe('usePositioning opt-in plugins', () => {
  const setCssSupport = (supported: boolean) =>
    Object.defineProperty(globalThis, 'CSS', {
      value: { supports: supported ? supportsAnchorPositioning : () => false },
      configurable: true,
      writable: true,
    });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'CSS');
    document.body.innerHTML = '';
  });

  /** Mounts a positioning hook without the full engine, with the passed elements attached */
  const mount = (
    options: UsePositioningOptions,
    {
      hook = usePositioning,
      wrapper,
      arrow,
    }: { hook?: typeof usePositioning; wrapper?: typeof FullEngine; arrow?: boolean } = {},
  ) => {
    let latest = options;
    const resultRef: { current?: UsePositioningReturn } = {};
    const Capture = () => {
      resultRef.current = hook(latest);
      return null;
    };
    const view = render(<Capture />, { wrapper });
    const target = document.createElement('div');
    const container = document.createElement('div');
    const arrowEl = arrow ? document.createElement('div') : null;
    document.body.append(target, container);
    if (arrowEl) {
      container.append(arrowEl);
    }
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1000, configurable: true });
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 700, configurable: true });
    mockRect(target, { left: 450, top: 300, width: 100, height: 40 });
    mockRect(container, { left: 450, top: 340, width: 200, height: 100 });
    act(() => {
      resultRef.current!.targetRef.current = target;
      resultRef.current!.containerRef.current = container;
      if (arrowEl) {
        resultRef.current!.arrowRef.current = arrowEl;
      }
    });
    return {
      target,
      container,
      arrow: arrowEl,
      rerender: (next: UsePositioningOptions) => {
        latest = next;
        view.rerender(<Capture />);
      },
      unmount: view.unmount,
    };
  };

  /** Positions in JavaScript with the passed features: CSS anchor positioning isn't supported */
  const withFeatures = (features: readonly PositioningFeature[]) => ({
    fallback: createJsPositioningFallback({ features }),
  });

  describe('without plugins', () => {
    it('positions with CSS anchor positioning only', () => {
      setCssSupport(true);
      const { target, container } = mount({ position: 'below', align: 'start', offset: 4, matchTargetSize: 'width' });

      expect(createPositionManagerMock).not.toHaveBeenCalled();
      expect(container).toHaveStyle({ position: 'fixed', top: 'auto', positionArea: 'block-end span-inline-end' });
      expect(container.style.getPropertyValue('margin-block-start')).toBe('4px');
      expect(container.style.getPropertyValue('position-try-fallbacks')).toBe(
        'flip-block, flip-inline, flip-block flip-inline',
      );
      expect(container).toHaveAttribute('data-placement', 'below-start');
      expect(container.style.getPropertyValue('position-anchor')).toBe(target.style.getPropertyValue('anchor-name'));
    });

    it('ignores the options that need JavaScript, e.g. an arrow', () => {
      setCssSupport(true);
      const { container, arrow } = mount({ position: 'below', autoSize: true }, { arrow: true });

      expect(createPositionManagerMock).not.toHaveBeenCalled();
      expect(container.style.getPropertyValue('position-area')).toBe('block-end');
      expect(arrow!.style.cssText).toBe('');
    });

    it('only writes data-placement when CSS anchor positioning is not supported', () => {
      setCssSupport(false);
      const { target, container } = mount({ position: 'above', align: 'end' });

      expect(createPositionManagerMock).not.toHaveBeenCalled();
      expect(container.style.cssText).toBe('');
      expect(target.style.getPropertyValue('anchor-name')).toBe('');
      expect(container).toHaveAttribute('data-placement', 'above-end');
    });

    it.each(['disable', 'unmount'] as const)('removes what it wrote on %s', cleanup => {
      setCssSupport(true);
      const { target, container, rerender, unmount } = mount({ position: 'below' });
      container.setAttribute('data-popper-reference-hidden', '');
      expect(container.style.cssText).not.toBe('');

      if (cleanup === 'unmount') {
        unmount();
      } else {
        rerender({ position: 'below', enabled: false });
      }

      expect(container.style.cssText).toBe('');
      expect(container).not.toHaveAttribute('data-placement');
      // It wasn't written by the hook
      expect(container).toHaveAttribute('data-popper-reference-hidden', '');
      expect(target.style.getPropertyValue('anchor-name')).toBe('');
    });

    it('removes a style that it overwrote, which the snapshot plugin restores', () => {
      setCssSupport(true);
      const css = mount({ position: 'below' });
      css.container.style.position = 'relative';
      css.rerender({ position: 'below', strategy: 'absolute' });
      expect(css.container.style.position).toBe('absolute');
      css.rerender({ position: 'below', enabled: false });
      expect(css.container.style.position).toBe('');
    });
    it('keeps the styles that a consumer changed since it wrote them, and removes the others', () => {
      setCssSupport(true);
      const { container, rerender } = mount({ position: 'below' });
      container.style.position = 'relative';

      rerender({ position: 'below', enabled: false });

      expect(container.style.position).toBe('relative');
      expect(container.style.top).toBe('');
      expect(container.style.getPropertyValue('position-area')).toBe('');
      expect(container.style.getPropertyValue('position-anchor')).toBe('');
    });

    it('keeps a margin longhand that a consumer changed since it wrote the margin shorthand', () => {
      setCssSupport(true);
      const { container, rerender } = mount({ position: 'below' });
      container.style.marginLeft = '5px';

      rerender({ position: 'below', enabled: false });

      expect(container.style.marginLeft).toBe('5px');
    });

    it('keeps a declaration whose priority a consumer changed since it wrote it', () => {
      setCssSupport(true);
      const { container, rerender } = mount({ position: 'below' });
      expect(container.style.position).toBe('fixed');
      container.style.setProperty('position', 'fixed', 'important');

      rerender({ position: 'below', enabled: false });

      expect(container.style.getPropertyValue('position')).toBe('fixed');
      expect(container.style.getPropertyPriority('position')).toBe('important');
    });

    it('keeps a data-placement that a consumer changed since it wrote it', () => {
      setCssSupport(true);
      const { container, rerender } = mount({ position: 'below' });
      expect(container).toHaveAttribute('data-placement', 'below');
      container.setAttribute('data-placement', 'custom');

      rerender({ position: 'below', enabled: false });

      expect(container).toHaveAttribute('data-placement', 'custom');
    });

    it('keeps the visibility attributes when no plugin measures the container', () => {
      setCssSupport(false);
      const { container, rerender } = mount({
        position: 'below',
        engine: { measurePlacement: measurePlacementPlugin },
      });
      expect(createPositionManagerMock).not.toHaveBeenCalled();
      container.setAttribute('data-popper-escaped', '');

      rerender({ position: 'below', enabled: false, engine: { measurePlacement: measurePlacementPlugin } });

      expect(container).not.toHaveAttribute('data-placement');
      expect(container).toHaveAttribute('data-popper-escaped', '');
    });
  });

  describe('snapshot', () => {
    it('restores the styles and attributes that the container had, keeping what a consumer changed since', () => {
      setCssSupport(true);
      const { container, rerender } = mount({ position: 'below', engine: { snapshot } });
      rerender({ position: 'below', enabled: false, engine: { snapshot } });
      container.style.cssText = 'position: relative; top: 5px';
      container.setAttribute('data-placement', 'custom');
      rerender({ position: 'below', engine: { snapshot } });
      expect(container.style.position).toBe('fixed');
      expect(container).toHaveAttribute('data-placement', 'below');
      // Changed by a consumer after positioning
      container.style.top = '9px';

      rerender({ position: 'below', enabled: false, engine: { snapshot } });

      expect(container.style.position).toBe('relative');
      expect(container.style.top).toBe('9px');
      expect(container.style.getPropertyValue('position-area')).toBe('');
      expect(container).toHaveAttribute('data-placement', 'custom');
    });
  });

  describe('measurePlacement', () => {
    it('measures the placement and visibility of a container that CSS positions', async () => {
      setCssSupport(true);
      const onPositioningEnd = jest.fn();
      const { target, container } = mount({
        position: 'below',
        align: 'start',
        onPositioningEnd,
        engine: { measurePlacement: measurePlacementPlugin },
      });
      // The browser flipped the container above the target, which is scrolled out of view
      mockRect(target, { left: 450, top: -100, width: 100, height: 40 });
      mockRect(container, { left: 450, top: -200, width: 200, height: 100 });
      await flushPositioning();

      expect(createPositionManagerMock).toHaveBeenCalledWith(
        expect.objectContaining({ measure: expect.any(Function) }),
      );
      expect(createPositionManagerMock.mock.calls[0][0].compute).toBeUndefined();
      expect(container.style.getPropertyValue('position-area')).toBe('block-end span-inline-end');
      expect(container).toHaveAttribute('data-placement', 'above-start');
      expect(container).toHaveAttribute('data-popper-reference-hidden');
      expect(container).toHaveAttribute('data-popper-escaped');
      expect(onPositioningEnd).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: { placement: 'top-start', escaped: true, referenceHidden: true },
        }),
      );
    });

    it('removes the visibility attributes that it wrote when it is disabled', async () => {
      setCssSupport(true);
      const engine = { measurePlacement: measurePlacementPlugin };
      const { target, container, rerender } = mount({ position: 'below', engine });
      mockRect(target, { left: 450, top: -100, width: 100, height: 40 });
      mockRect(container, { left: 450, top: -200, width: 200, height: 100 });
      await flushPositioning();
      expect(container).toHaveAttribute('data-popper-escaped');
      expect(container).toHaveAttribute('data-popper-reference-hidden');

      rerender({ position: 'below', enabled: false, engine });

      expect(container).not.toHaveAttribute('data-placement');
      expect(container).not.toHaveAttribute('data-popper-escaped');
      expect(container).not.toHaveAttribute('data-popper-reference-hidden');
    });

    it('does not measure without the plugin', async () => {
      setCssSupport(true);
      const onPositioningEnd = jest.fn();
      const { container } = mount({ position: 'below', onPositioningEnd });
      await flushPositioning();

      expect(onPositioningEnd).not.toHaveBeenCalled();
      expect(container).not.toHaveAttribute('data-popper-placement');
    });

    it('keeps the visibility attributes of a consumer when it never measures the container', async () => {
      setCssSupport(true);
      const engine = { measurePlacement: measurePlacementPlugin };
      const { container, rerender } = mount({ position: 'below', enabled: false, engine });
      // A hidden container isn't measured
      container.getClientRects = () => [] as unknown as DOMRectList;
      container.setAttribute('data-popper-escaped', '');

      rerender({ position: 'below', engine });
      await flushPositioning();
      expect(createPositionManagerMock).toHaveBeenCalledWith(
        expect.objectContaining({ measure: expect.any(Function) }),
      );
      expect(container).toHaveAttribute('data-placement', 'below');

      rerender({ position: 'below', enabled: false, engine });

      expect(container).not.toHaveAttribute('data-placement');
      expect(container).toHaveAttribute('data-popper-escaped', '');
    });
  });

  describe('fallback', () => {
    const completion = (placement = 'bottom') =>
      new CustomEvent('fui-positioningend', { detail: { placement, escaped: false, referenceHidden: false } });

    it.each([
      ['before', 'the lightweight cleanup', undefined],
      ['after', 'the lightweight cleanup', undefined],
      ['before', 'the snapshot', snapshot],
      ['after', 'the snapshot', snapshot],
    ])(
      'keeps the visibility attributes that a consumer writes %s it positions, which a placement-only fallback does not write, with %s',
      (timing, _, snapshotPlugin) => {
        setCssSupport(false);
        const positioningRef = React.createRef<{ updatePosition: () => void }>();
        const engine: UsePositioningOptions['engine'] = {
          snapshot: snapshotPlugin,
          fallback: ({ container, setPlacement }) => ({
            // Completes without writing the attributes of the position manager
            updatePosition: () => {
              setPlacement('below');
              container.dispatchEvent(completion());
            },
            dispose: () => undefined,
          }),
        };
        const options = {
          position: 'above' as const,
          positioningRef: positioningRef as unknown as UsePositioningOptions['positioningRef'],
          engine,
        };
        const { container, rerender } = mount({ ...options, enabled: timing === 'after' });
        container.setAttribute('data-popper-escaped', 'custom');
        if (timing === 'before') {
          rerender(options);
        }

        act(() => positioningRef.current!.updatePosition());
        expect(container).toHaveAttribute('data-placement', 'below');

        rerender({ ...options, enabled: false });

        expect(container).not.toHaveAttribute('data-placement');
        expect(container).toHaveAttribute('data-popper-escaped', 'custom');
      },
    );

    it('calls onPositioningEnd with the attributes of a completion while the fallback starts, and removes them', () => {
      setCssSupport(false);
      const placements: (string | null)[] = [];
      const onPositioningEnd = jest.fn((event: Event) =>
        placements.push((event.target as HTMLElement).getAttribute('data-placement')),
      );
      const engine: UsePositioningOptions['engine'] = {
        fallback: ({ container, setPlacement, setAttribute }) => {
          setPlacement('above');
          setAttribute('data-popper-escaped', '');
          container.dispatchEvent(completion('top'));
          return { updatePosition: () => undefined, dispose: () => undefined };
        },
      };
      const options = { position: 'below' as const, onPositioningEnd, engine };
      const { container, rerender } = mount(options);

      expect(onPositioningEnd).toHaveBeenCalledTimes(1);
      expect(placements).toEqual(['above']);
      expect(container).toHaveAttribute('data-popper-escaped', '');

      rerender({ ...options, enabled: false });

      expect(container).not.toHaveAttribute('data-placement');
      expect(container).not.toHaveAttribute('data-popper-escaped');
    });

    it('applies an updatePosition() that onPositioningEnd requests while the fallback starts', () => {
      setCssSupport(false);
      const positioningRef = React.createRef<{ updatePosition: () => void }>();
      const updatePosition = jest.fn();
      const onPositioningEnd = jest.fn(() => positioningRef.current!.updatePosition());
      const engine: UsePositioningOptions['engine'] = {
        fallback: ({ container }) => {
          container.dispatchEvent(completion());
          return { updatePosition, dispose: () => undefined };
        },
      };
      mount({
        position: 'below',
        onPositioningEnd,
        positioningRef: positioningRef as unknown as UsePositioningOptions['positioningRef'],
        engine,
      });

      expect(onPositioningEnd).toHaveBeenCalledTimes(1);
      expect(updatePosition).toHaveBeenCalledTimes(1);
    });

    it('applies an updatePosition() that onPositioningEnd requests with a positioningRef passed as it is enabled', () => {
      setCssSupport(false);
      const updatePosition = jest.fn();
      const engine: UsePositioningOptions['engine'] = {
        fallback: ({ container }) => {
          container.dispatchEvent(completion());
          return { updatePosition, dispose: () => undefined };
        },
      };
      const { rerender } = mount({ position: 'below', enabled: false, engine });

      const positioningRef = React.createRef<{ updatePosition: () => void }>();
      const onPositioningEnd = jest.fn(() => positioningRef.current?.updatePosition());
      rerender({
        position: 'below',
        enabled: true,
        onPositioningEnd,
        positioningRef: positioningRef as unknown as UsePositioningOptions['positioningRef'],
        engine,
      });

      expect(onPositioningEnd).toHaveBeenCalledTimes(1);
      expect(updatePosition).toHaveBeenCalledTimes(1);
    });

    it('applies an updatePosition() that a callback positioningRef requests as it is enabled', () => {
      setCssSupport(false);
      const updatePosition = jest.fn();
      const engine: UsePositioningOptions['engine'] = {
        fallback: () => ({ updatePosition, dispose: () => undefined }),
      };
      const { rerender } = mount({ position: 'below', enabled: false, engine });

      const positioningRef = ((handle: { updatePosition: () => void } | null) =>
        handle?.updatePosition()) as unknown as UsePositioningOptions['positioningRef'];
      rerender({ position: 'below', enabled: true, positioningRef, engine });

      expect(updatePosition).toHaveBeenCalledTimes(1);
    });

    it('does not apply an updatePosition() requested while disabled once it is enabled', () => {
      setCssSupport(false);
      const updatePosition = jest.fn();
      const engine: UsePositioningOptions['engine'] = {
        fallback: () => ({ updatePosition, dispose: () => undefined }),
      };
      const positioningRef = React.createRef<{ updatePosition: () => void }>();
      const options = {
        position: 'below' as const,
        positioningRef: positioningRef as unknown as UsePositioningOptions['positioningRef'],
        engine,
      };
      const { rerender } = mount({ ...options, enabled: false });
      act(() => positioningRef.current!.updatePosition());
      // A callback ref that requests an update in a disabled commit
      rerender({
        ...options,
        enabled: false,
        positioningRef: ((handle: { updatePosition: () => void } | null) =>
          handle?.updatePosition()) as unknown as UsePositioningOptions['positioningRef'],
      });

      rerender({ ...options, enabled: true });

      expect(updatePosition).not.toHaveBeenCalled();
    });

    it('calls the methods of a class-based fallback instance with the instance', () => {
      setCssSupport(false);
      const positioningRef = React.createRef<{ updatePosition: () => void }>();
      class Positioner {
        public updates = 0;
        public disposed = false;
        public constructor(private readonly setPlacement: (placement: 'above') => void) {}
        public updatePosition() {
          this.updates++;
          this.setPlacement('above');
        }
        public dispose() {
          this.disposed = true;
        }
      }
      let positioner: Positioner | undefined;
      const engine: UsePositioningOptions['engine'] = {
        fallback: ({ setPlacement }) => (positioner = new Positioner(setPlacement)),
      };
      const options = {
        position: 'below' as const,
        positioningRef: positioningRef as unknown as UsePositioningOptions['positioningRef'],
        engine,
      };
      const { container, rerender } = mount(options);

      expect(() => act(() => positioningRef.current!.updatePosition())).not.toThrow();
      expect(positioner!.updates).toBe(1);
      expect(container).toHaveAttribute('data-placement', 'above');

      expect(() => rerender({ ...options, enabled: false })).not.toThrow();
      expect(positioner!.disposed).toBe(true);
      expect(container).not.toHaveAttribute('data-placement');
    });
  });

  describe('createJsPositioningFallback', () => {
    beforeEach(() => setCssSupport(false));

    it('positions in JavaScript with the core features by default', async () => {
      const onPositioningEnd = jest.fn();
      const { container } = mount({
        position: 'below',
        align: 'start',
        onPositioningEnd,
        engine: { fallback: createJsPositioningFallback() },
      });
      await flushPositioning();

      expect(createPositionManagerMock).toHaveBeenCalledWith(
        expect.objectContaining({ compute: expect.any(Function) }),
      );
      expect(createPositionManagerMock.mock.calls[0][0].measure).toBeUndefined();
      expect(container).toHaveStyle({ position: 'fixed' });
      expect(container.style.transform).not.toBe('');
      expect(container).toHaveAttribute('data-popper-placement', 'bottom-start');
      expect(container).toHaveAttribute('data-placement', 'below-start');
      expect(onPositioningEnd).toHaveBeenCalledTimes(1);
    });

    it('positions with CSS when it is supported and the options do not need JavaScript', () => {
      setCssSupport(true);
      const { container } = mount({ position: 'below', engine: { fallback: createJsPositioningFallback() } });

      expect(createPositionManagerMock).not.toHaveBeenCalled();
      expect(container.style.getPropertyValue('position-area')).toBe('block-end');
    });

    it('positions in JavaScript when CSS is supported but the options need JavaScript', () => {
      setCssSupport(true);
      const { container } = mount({
        position: 'below',
        offset: () => 4,
        engine: withFeatures(corePositioningFeatures),
      });

      expect(createPositionManagerMock).toHaveBeenCalledTimes(1);
      expect(container.style.getPropertyValue('position-area')).toBe('');
    });

    it.each([
      ['without', [flipFeature, shiftFeature], false],
      ['with', [flipFeature, shiftFeature, hideFeature], true],
    ])('computes the visibility %s hideFeature', async (_, features, hidden) => {
      const onPositioningEnd = jest.fn();
      const { target } = mount({ position: 'below', onPositioningEnd, engine: withFeatures(features) });
      mockRect(target, { left: 450, top: -100, width: 100, height: 40 });
      await flushPositioning();

      expect(onPositioningEnd).toHaveBeenCalledWith(
        expect.objectContaining({ detail: expect.objectContaining({ referenceHidden: hidden }) }),
      );
    });

    it.each([
      ['without', corePositioningFeatures, ''],
      ['with', [...corePositioningFeatures, autoSizeFeature], '360px'],
    ])('sizes the container %s autoSizeFeature', async (_, features, maxHeight) => {
      const { container } = mount({ position: 'below', autoSize: 'height', engine: withFeatures(features) });
      await flushPositioning();

      expect(container.style.maxHeight).toBe(maxHeight);
    });

    it.each([
      ['without', corePositioningFeatures, ''],
      ['with', [...corePositioningFeatures, matchTargetSizeFeature], '100px'],
    ])('matches the target width %s matchTargetSizeFeature', async (_, features, width) => {
      const { container } = mount({ position: 'below', matchTargetSize: 'width', engine: withFeatures(features) });
      await flushPositioning();

      expect(container.style.getPropertyValue('--fui-match-target-size')).toBe(width);
    });

    it('covers the target with coverTargetFeature', async () => {
      const transforms: string[] = [];
      for (const features of [corePositioningFeatures, [...corePositioningFeatures, coverTargetFeature]]) {
        const { container, unmount } = mount({ position: 'below', coverTarget: true, engine: withFeatures(features) });
        await flushPositioning();
        transforms.push(container.style.transform);
        unmount();
      }

      expect(transforms[0]).toMatch(/340px/);
      expect(transforms[1]).toMatch(/300px/);
    });

    it.each([
      ['without', corePositioningFeatures, ''],
      ['with', [...corePositioningFeatures, arrowFeature], '100px'],
    ])('positions the arrow %s arrowFeature', async (_, features, left) => {
      const { arrow, container } = mount({ position: 'below', engine: withFeatures(features) }, { arrow: true });
      Object.defineProperties(container, {
        offsetWidth: { value: 200 },
        offsetHeight: { value: 100 },
        clientWidth: { value: 200 },
      });
      mockRect(arrow!, { left: 0, top: 0, width: 0, height: 0 });
      await flushPositioning();

      expect(arrow!.style.left).toBe(left);
    });
  });

  describe('hooks', () => {
    it('useCssPositioning ignores the plugins of a provider', () => {
      setCssSupport(true);
      const { container } = mount({ position: 'below' }, { hook: useCssPositioning, wrapper: FullEngine, arrow: true });

      expect(createPositionManagerMock).not.toHaveBeenCalled();
      expect(container.style.getPropertyValue('position-area')).toBe('block-end');
    });

    it('useJsPositioning positions in JavaScript although CSS anchor positioning is supported', async () => {
      setCssSupport(true);
      const { target, container } = mount({ position: 'below', align: 'start' }, { hook: useJsPositioning });
      await flushPositioning();

      expect(createPositionManagerMock).toHaveBeenCalledTimes(1);
      expect(target.style.getPropertyValue('anchor-name')).toBe('');
      expect(container.style.getPropertyValue('position-area')).toBe('');
      expect(container).toHaveAttribute('data-popper-placement', 'bottom-start');
    });

    it('useJsPositioning keeps the fallback for a new array of the same features', () => {
      setCssSupport(false);
      const useHook = (options: UsePositioningOptions) => useJsPositioning(options, { features: [flipFeature] });
      const { rerender } = mount({ position: 'below' }, { hook: useHook });
      rerender({ position: 'below' });

      expect(createPositionManagerMock).toHaveBeenCalledTimes(1);
    });

    // `React.startTransition` is only available since React 18
    const itWithTransitions = typeof React.startTransition === 'function' ? it : it.skip;
    itWithTransitions(
      'useJsPositioning keeps the committed fallback when a render with other features is not committed',
      async () => {
        setCssSupport(false);
        let features: readonly PositioningFeature[] = [flipFeature];
        let suspended: Promise<never> | undefined;
        const useHook = (options: UsePositioningOptions) => {
          const result = useJsPositioning(options, { features });
          if (suspended) {
            throw suspended;
          }
          return result;
        };
        const Boundary = ({ children }: { children?: React.ReactNode }) => (
          <React.Suspense fallback={null}>{children}</React.Suspense>
        );
        const { container, rerender } = mount({ position: 'below' }, { hook: useHook, wrapper: Boundary });
        await flushPositioning();
        expect(createPositionManagerMock).toHaveBeenCalledTimes(1);

        // A transition that renders with other features suspends, so it isn't committed
        features = [shiftFeature];
        suspended = new Promise<never>(() => {
          // Never resolves
        });
        await act(async () => {
          React.startTransition(() => rerender({ position: 'below' }));
        });
        expect(createPositionManagerMock).toHaveBeenCalledTimes(1);

        // A new array of the committed features keeps the committed fallback
        features = [flipFeature];
        suspended = undefined;
        rerender({ position: 'below' });
        await flushPositioning();

        expect(createPositionManagerMock).toHaveBeenCalledTimes(1);
        expect(container).toHaveAttribute('data-popper-placement', 'bottom');
      },
    );

    it('useJsPositioning keeps rendering with inline feature functions', async () => {
      setCssSupport(false);
      const useHook = (options: UsePositioningOptions) =>
        useJsPositioning(options, { features: [context => flipFeature(context)] });
      const { container, rerender } = mount({ position: 'below' }, { hook: useHook });
      rerender({ position: 'below' });
      rerender({ position: 'below', align: 'start' });
      await flushPositioning();

      expect(container).toHaveAttribute('data-popper-placement', 'bottom-start');
    });

    it('createFullPositioningEngine returns a new configuration of the same plugins', () => {
      const engine = createFullPositioningEngine();
      engine.forceFallback = true;
      const next = createFullPositioningEngine();

      expect(next.forceFallback).toBeUndefined();
      expect(next.fallback).toBe(engine.fallback);
      expect(next.measurePlacement).toBe(engine.measurePlacement);
      expect(next.snapshot).toBe(engine.snapshot);
    });

    it('usePositioningWithFallback positions an arrow in JavaScript', async () => {
      setCssSupport(true);
      const { container } = mount({ position: 'below' }, { hook: usePositioningWithFallback, arrow: true });
      await flushPositioning();

      expect(createPositionManagerMock).toHaveBeenCalledTimes(1);
      expect(container).toHaveAttribute('data-popper-placement', 'bottom');
    });
  });
});
