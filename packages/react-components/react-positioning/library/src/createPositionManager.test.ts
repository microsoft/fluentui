import { computePosition } from './utils/computePosition';
import type { ComputePositionResult } from './utils/computePosition';
import { createPositionManager } from './createPositionManager';
import { POSITIONING_END_EVENT } from './constants';
import type { OnPositioningEndEvent, PositioningPlacement } from './types';

jest.mock('./utils/computePosition', () => ({
  computePosition: jest.fn(),
}));

jest.mock('./utils/createResizeObserver', () => ({
  createResizeObserver: jest.fn((_: Window, callback: ResizeObserverCallback) => {
    resizeObserverCallback = callback;
    return { observe, unobserve, disconnect: jest.fn() };
  }),
}));

const computePositionMock = computePosition as jest.MockedFunction<typeof computePosition>;
const observe = jest.fn();
const unobserve = jest.fn();
let resizeObserverCallback: ResizeObserverCallback;
const notifyResize = (target?: Element, size = 1) =>
  resizeObserverCallback(
    [{ target, contentRect: { width: size, height: size } } as ResizeObserverEntry],
    {} as ResizeObserver,
  );

/**
 * Flush the microtask queue.
 * createPositionManager uses debounce (Promise.resolve().then → forceUpdate)
 * followed by computePosition(...).then → dispatch event, requiring multiple
 * microtask cycles to fully resolve.
 */
const flushMicrotasks = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise(process.nextTick);
  }
};

const flushFrame = () =>
  new Promise<void>(resolve => {
    window.requestAnimationFrame(() => resolve());
  });

function createTestElements() {
  const container = document.createElement('div');
  const target = document.createElement('button');

  document.body.appendChild(container);
  document.body.appendChild(target);

  return { container, target };
}

const mockVisibility = { intersecting: false, escaped: false, referenceHidden: false };

describe('createPositionManager', () => {
  beforeEach(() => {
    computePositionMock.mockReset();
    observe.mockReset();
    unobserve.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('listens to ancestor scrolls once and detaches when disposed', async () => {
    computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'bottom', ...mockVisibility });
    const { container, target } = createTestElements();
    const positioned = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, positioned);
    const scroller = document.body.appendChild(document.createElement('div'));
    scroller.style.overflowY = 'auto';
    scroller.appendChild(target);
    const add = jest.spyOn(scroller, 'addEventListener');
    const remove = jest.spyOn(scroller, 'removeEventListener');
    const manager = createPositionManager({
      container,
      target,
      arrow: null,
      strategy: 'fixed',
      options: { disableUpdateOnResize: true },
    });
    await flushMicrotasks();

    scroller.dispatchEvent(new Event('scroll'));
    await flushMicrotasks();
    document.body.dispatchEvent(new Event('scroll'));
    await flushMicrotasks();
    expect(positioned).toHaveBeenCalledTimes(3);
    expect(add).toHaveBeenCalledTimes(1);
    expect(add).toHaveBeenCalledWith('scroll', manager.updatePosition, { passive: true });

    manager.dispose();
    expect(remove).toHaveBeenCalledWith('scroll', manager.updatePosition);
    scroller.dispatchEvent(new Event('scroll'));
    document.body.dispatchEvent(new Event('scroll'));
    await flushMicrotasks();
    expect(positioned).toHaveBeenCalledTimes(3);
  });

  it('does not try to observe elements in documents without a window', async () => {
    const doc = document.implementation.createHTMLDocument();
    expect(doc.defaultView).toBeNull();
    const manager = createPositionManager({
      container: doc.createElement('div'),
      target: doc.createElement('button'),
      arrow: null,
      strategy: 'absolute',
    });
    manager.updatePosition();
    await flushMicrotasks();
    manager.dispose();
    expect(computePositionMock).not.toHaveBeenCalled();
  });

  it.each<PositioningPlacement>([
    'top',
    'top-start',
    'top-end',
    'right',
    'right-start',
    'right-end',
    'bottom',
    'bottom-start',
    'bottom-end',
    'left',
    'left-start',
    'left-end',
  ])('dispatches POSITIONING_END_EVENT with placement "%s"', async placement => {
    computePositionMock.mockResolvedValue({
      x: 10,
      y: 20,
      placement,
      ...mockVisibility,
    });

    const { container, target } = createTestElements();
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);

    createPositionManager({
      container,
      target,
      arrow: null,
      strategy: 'absolute',
      placement,
      options: { disableUpdateOnResize: true },
    });

    await flushMicrotasks();

    expect(listener).toHaveBeenCalledTimes(1);

    const event: OnPositioningEndEvent = listener.mock.calls[0][0];

    expect(event).toBeInstanceOf(CustomEvent);
    expect(event.type).toBe(POSITIONING_END_EVENT);
    expect(event.detail).toEqual({ placement, escaped: false, referenceHidden: false });
  });

  it('dispatches event with computed placement when middleware changes it', async () => {
    // Request 'top' but middleware flips to 'bottom'
    computePositionMock.mockResolvedValue({
      x: 10,
      y: 20,
      placement: 'bottom',
      ...mockVisibility,
    });

    const { container, target } = createTestElements();
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);

    createPositionManager({
      container,
      target,
      arrow: null,
      strategy: 'absolute',
      placement: 'top',
      options: { disableUpdateOnResize: true },
    });

    await flushMicrotasks();

    expect(listener).toHaveBeenCalledTimes(1);

    const event: OnPositioningEndEvent = listener.mock.calls[0][0];

    expect(event.detail.placement).toBe('bottom');
    expect(event.detail.escaped).toBe(false);
    expect(event.detail.referenceHidden).toBe(false);
  });

  it('dispatches event with hide middleware visibility flags', async () => {
    computePositionMock.mockResolvedValue({
      x: 10,
      y: 20,
      placement: 'bottom',
      ...mockVisibility,
      escaped: true,
      referenceHidden: true,
    });

    const { container, target } = createTestElements();
    const measurableRect = {
      top: 0,
      right: 10,
      bottom: 10,
      left: 0,
      width: 10,
      height: 10,
    } as DOMRect;
    jest.spyOn(container, 'getBoundingClientRect').mockReturnValue(measurableRect);
    jest.spyOn(target, 'getBoundingClientRect').mockReturnValue(measurableRect);
    jest.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(10);
    jest.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(10);
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);

    createPositionManager({
      container,
      target,
      arrow: null,
      strategy: 'absolute',
      placement: 'bottom',
      options: { disableUpdateOnResize: true },
    });

    await flushMicrotasks();

    const event: OnPositioningEndEvent = listener.mock.calls[0][0];
    expect(event.detail).toEqual({ placement: 'bottom', escaped: true, referenceHidden: true });
  });

  it('does not dispatch event after dispose', async () => {
    // Use a deferred promise so we can control when computePosition resolves
    let resolveCompute!: (value: Awaited<ReturnType<typeof computePosition>>) => void;

    computePositionMock.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveCompute = resolve;
        }),
    );

    const { container, target } = createTestElements();
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);

    const manager = createPositionManager({
      container,
      target,
      arrow: null,
      strategy: 'absolute',
      placement: 'bottom',
      options: { disableUpdateOnResize: true },
    });

    // Let debounce microtask fire so computePosition is called
    await flushMicrotasks();

    // Dispose before the promise resolves
    manager.dispose();

    // Now resolve the pending computePosition
    resolveCompute({
      x: 10,
      y: 20,
      placement: 'bottom',
      ...mockVisibility,
    });

    // Allow the .then() to run
    await flushMicrotasks();

    expect(listener).not.toHaveBeenCalled();
  });
  it('measures instead of computing and writing a position', async () => {
    const { container, target } = createTestElements();
    container.style.cssText = 'position: absolute; top: 5px';
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);
    const measure = jest.fn(() => ({
      x: 0,
      y: 0,
      placement: 'top-start' as PositioningPlacement,
      escaped: true,
      referenceHidden: false,
      intersecting: false,
    }));

    createPositionManager({ container, target, arrow: null, strategy: 'fixed', measure });
    await flushMicrotasks();

    expect(computePositionMock).not.toHaveBeenCalled();
    expect(measure).toHaveBeenCalledTimes(1);
    expect(container.style.cssText).toBe('position: absolute; top: 5px;');
    expect(container.getAttribute('data-popper-placement')).toBe('top-start');
    expect(container.hasAttribute('data-popper-escaped')).toBe(true);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { placement: 'top-start', escaped: true, referenceHidden: false } }),
    );
  });

  it('writes the styles that it starts with and of an update through setStyle', async () => {
    computePositionMock.mockResolvedValue({
      x: 10,
      y: 20,
      placement: 'bottom',
      ...mockVisibility,
      arrow: { x: 3, y: 4 },
    });
    const { container, target } = createTestElements();
    const arrow = container.appendChild(document.createElement('div'));
    const setStyle = jest.fn();

    createPositionManager({ container, target, arrow, strategy: 'absolute', setStyle });
    await flushMicrotasks();

    expect(setStyle.mock.calls).toEqual([
      [container, 'position', 'fixed'],
      [container, 'left', '0'],
      [container, 'top', '0'],
      [container, 'margin', '0'],
      [container, 'position', 'absolute'],
      [arrow, 'left', '3px'],
      [arrow, 'top', '4px'],
      [container, 'transform', expect.stringContaining('translate')],
    ]);
    // The computation writes through the passed setStyle, while it is the latest one
    const computeOptions = computePositionMock.mock.calls[0][2];
    computeOptions.setStyle!(container, 'max-height', '10px');
    expect(setStyle).toHaveBeenLastCalledWith(container, 'max-height', '10px');
  });

  it('skips an update that is not measured', async () => {
    const { container, target } = createTestElements();
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);

    createPositionManager({ container, target, arrow: null, strategy: 'fixed', measure: () => null });
    await flushMicrotasks();

    expect(listener).not.toHaveBeenCalled();
    expect(container.hasAttribute('data-popper-placement')).toBe(false);
  });

  it('observes the border box of measured elements', async () => {
    computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'bottom', ...mockVisibility });
    const { container, target } = createTestElements();

    createPositionManager({ container, target, arrow: null, strategy: 'fixed' });
    await flushMicrotasks();
    expect(observe.mock.calls).toEqual([
      [container, undefined],
      [target, undefined],
    ]);

    observe.mockReset();
    createPositionManager({ container, target, arrow: null, strategy: 'fixed', measure: () => null });
    await flushMicrotasks();
    expect(observe.mock.calls).toEqual([
      [container, { box: 'border-box' }],
      [target, { box: 'border-box' }],
    ]);
  });

  it('updates on the first resize notification only when the initial measure fails', async () => {
    const { container, target } = createTestElements();
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);
    const result = { x: 0, y: 0, placement: 'top' as PositioningPlacement, ...mockVisibility };
    const measure = jest.fn<ComputePositionResult | null, []>(() => null);

    const manager = createPositionManager({ container, target, arrow: null, strategy: 'fixed', measure });
    await flushMicrotasks();
    expect(measure).toHaveBeenCalledTimes(1);
    expect(listener).not.toHaveBeenCalled();

    measure.mockReturnValue(result);
    notifyResize();
    await flushMicrotasks();
    expect(measure).toHaveBeenCalledTimes(2);
    expect(container.getAttribute('data-popper-placement')).toBe('top');
    expect(listener).toHaveBeenCalledTimes(1);
    manager.dispose();

    measure.mockClear();
    createPositionManager({ container, target, arrow: null, strategy: 'fixed', measure });
    await flushMicrotasks();
    notifyResize();
    await flushMicrotasks();
    expect(measure).toHaveBeenCalledTimes(1);

    notifyResize();
    await flushMicrotasks();
    expect(measure).toHaveBeenCalledTimes(2);
  });

  it('does not observe the container during an update that a resize notification starts, until the next frame', async () => {
    computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'bottom', ...mockVisibility });
    const { container, target } = createTestElements();
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);

    const manager = createPositionManager({ container, target, arrow: null, strategy: 'fixed' });
    await flushMicrotasks();
    observe.mockClear();

    notifyResize(container);
    await flushMicrotasks();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(unobserve.mock.calls).toEqual([[container]]);
    expect(observe).not.toHaveBeenCalled();

    await flushFrame();
    expect(observe.mock.calls).toEqual([[container]]);

    // Observing it again reports the size that was reported before
    notifyResize(container);
    await flushMicrotasks();
    expect(listener).toHaveBeenCalledTimes(2);

    notifyResize(container, 2);
    await flushMicrotasks();
    expect(listener).toHaveBeenCalledTimes(3);
    manager.dispose();
  });

  it('updates when observing the container again reports a new size', async () => {
    computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'bottom', ...mockVisibility });
    const { container, target } = createTestElements();
    const listener = jest.fn();
    container.addEventListener(POSITIONING_END_EVENT, listener);

    const manager = createPositionManager({ container, target, arrow: null, strategy: 'fixed' });
    await flushMicrotasks();
    notifyResize(container);
    await flushMicrotasks();
    await flushFrame();
    expect(listener).toHaveBeenCalledTimes(2);

    // The update resized it
    notifyResize(container, 2);
    await flushMicrotasks();
    expect(listener).toHaveBeenCalledTimes(3);
    manager.dispose();
  });

  it('keeps a measured container observed', async () => {
    const measure = jest.fn(() => ({ x: 0, y: 0, placement: 'bottom' as PositioningPlacement, ...mockVisibility }));
    const { container, target } = createTestElements();

    const manager = createPositionManager({ container, target, arrow: null, strategy: 'fixed', measure });
    await flushMicrotasks();
    // The first notification doesn't update, as the container was measured before it
    notifyResize(container);
    notifyResize(container);
    await flushMicrotasks();
    expect(measure).toHaveBeenCalledTimes(2);
    expect(unobserve).not.toHaveBeenCalled();
    manager.dispose();
  });

  it('does not observe the container again once disposed', async () => {
    computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'bottom', ...mockVisibility });
    const { container, target } = createTestElements();
    const cancelAnimationFrame = jest.spyOn(window, 'cancelAnimationFrame');

    const manager = createPositionManager({ container, target, arrow: null, strategy: 'fixed' });
    await flushMicrotasks();
    observe.mockClear();
    notifyResize(container);
    manager.dispose();
    await flushFrame();

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1);
    expect(observe).not.toHaveBeenCalled();
  });
});
