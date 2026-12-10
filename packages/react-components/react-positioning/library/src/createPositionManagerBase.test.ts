import { createPositionManagerBase } from './createPositionManagerBase';
import {
  DATA_POSITIONING_ESCAPED,
  DATA_POSITIONING_HIDDEN,
  DATA_POSITIONING_INTERSECTING,
  DATA_POSITIONING_PLACEMENT,
  POSITIONING_END_EVENT,
} from './constants';
import type { ComputePositionFn, ComputePositionOptions, ComputePositionResult } from './utils/features/types';

const flushMicrotasks = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise(process.nextTick);
  }
};

const result: ComputePositionResult = {
  x: 10,
  y: 20,
  placement: 'top',
  escaped: false,
  referenceHidden: false,
  intersecting: false,
};

function setup() {
  const container = document.body.appendChild(document.createElement('div'));
  const target = document.body.appendChild(document.createElement('button'));
  const positioned = jest.fn();
  container.addEventListener(POSITIONING_END_EVENT, positioned);
  return { container, target, positioned };
}

describe('createPositionManagerBase', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('positions the container with the passed compute function', async () => {
    const { container, target, positioned } = setup();
    const compute = jest.fn().mockResolvedValue(result);
    const options = { offset: 4 };

    const manager = createPositionManagerBase({
      container,
      target,
      arrow: null,
      strategy: 'fixed',
      options,
      placement: 'top',
      compute,
    });
    await flushMicrotasks();

    expect(compute).toHaveBeenCalledTimes(1);
    expect(compute).toHaveBeenCalledWith(
      target,
      container,
      expect.objectContaining({ strategy: 'fixed', placement: 'top', options, stopped: expect.any(Function) }),
    );
    expect(container.style.transform).toBe('translate(10px, 20px)');
    expect(container.getAttribute(DATA_POSITIONING_PLACEMENT)).toBe('top');
    expect(positioned).toHaveBeenCalledTimes(1);
    manager.dispose();
    expect(compute.mock.calls[0][2].stopped()).toBe(true);
  });

  it('applies only the latest computation when an earlier one completes later', async () => {
    const { container, target, positioned } = setup();
    const resolvers: Array<(value: ComputePositionResult) => void> = [];
    const compute = jest.fn(
      () =>
        new Promise<ComputePositionResult | null>(resolve => {
          resolvers.push(resolve);
        }),
    );

    const manager = createPositionManagerBase({ container, target, arrow: null, strategy: 'fixed', compute });
    await flushMicrotasks();
    manager.updatePosition();
    await flushMicrotasks();
    expect(compute).toHaveBeenCalledTimes(2);
    const [first, second] = compute.mock.calls.map(
      call => (call as unknown as Parameters<ComputePositionFn>)[2] as Required<ComputePositionOptions>,
    );
    expect(first.stopped()).toBe(true);
    expect(second.stopped()).toBe(false);

    second.setStyle(container, 'max-height', '120px');
    resolvers[1]({ ...result, x: 30, y: 40, placement: 'bottom' });
    await flushMicrotasks();
    // The earlier computation can't overwrite the styles of the later one
    first.setStyle(container, 'max-height', '999px');
    resolvers[0](result);
    await flushMicrotasks();

    expect(container.style.maxHeight).toBe('120px');
    expect(container.style.transform).toBe('translate(30px, 40px)');
    expect(container.getAttribute(DATA_POSITIONING_PLACEMENT)).toBe('bottom');
    expect(positioned).toHaveBeenCalledTimes(1);
    expect(positioned.mock.calls[0][0].detail.placement).toBe('bottom');
    manager.dispose();
  });

  it('measures the container with the passed measure function instead of positioning it', async () => {
    const { container, target, positioned } = setup();
    const compute = jest.fn();
    const measure = jest.fn(() => result);

    const manager = createPositionManagerBase({ container, target, arrow: null, strategy: 'fixed', measure, compute });
    await flushMicrotasks();

    expect(measure).toHaveBeenCalledTimes(1);
    expect(compute).not.toHaveBeenCalled();
    // A measured container isn't written
    expect(container.getAttribute('style')).toBeNull();
    expect(container.getAttribute(DATA_POSITIONING_PLACEMENT)).toBe('top');
    expect(positioned).toHaveBeenCalledTimes(1);
    manager.dispose();
  });

  it('writes the placement and visibility attributes with the passed setAttribute before the completion', async () => {
    const { container, target, positioned } = setup();
    const measure = jest.fn(() => ({ ...result, escaped: true, intersecting: true }));
    const setAttribute = jest.fn<void, [HTMLElement, string, string | null]>(() => {
      expect(positioned).not.toHaveBeenCalled();
    });

    const manager = createPositionManagerBase({
      container,
      target,
      arrow: null,
      strategy: 'fixed',
      measure,
      setAttribute,
    });
    await flushMicrotasks();

    expect(setAttribute.mock.calls).toEqual([
      [container, DATA_POSITIONING_PLACEMENT, 'top'],
      [container, DATA_POSITIONING_INTERSECTING, ''],
      [container, DATA_POSITIONING_ESCAPED, ''],
    ]);
    // Written only by the passed function
    expect(container.hasAttribute(DATA_POSITIONING_PLACEMENT)).toBe(false);
    expect(positioned).toHaveBeenCalledTimes(1);
    manager.dispose();
  });

  it('writes the visibility attributes only when their presence changes', async () => {
    const { container, target } = setup();
    // An existing value of a present flag is kept
    container.setAttribute(DATA_POSITIONING_INTERSECTING, 'custom');
    const measure = jest.fn(() => ({ ...result, intersecting: true }));
    const setAttribute = jest.fn<void, [HTMLElement, string, string | null]>((element, name, value) =>
      value === null ? element.removeAttribute(name) : element.setAttribute(name, value),
    );

    const manager = createPositionManagerBase({
      container,
      target,
      arrow: null,
      strategy: 'fixed',
      measure,
      setAttribute,
    });
    await flushMicrotasks();

    expect(setAttribute.mock.calls).toEqual([[container, DATA_POSITIONING_PLACEMENT, 'top']]);
    expect(container.getAttribute(DATA_POSITIONING_INTERSECTING)).toBe('custom');

    setAttribute.mockClear();
    measure.mockReturnValue({ ...result, placement: 'bottom', escaped: true });
    manager.updatePosition();
    await flushMicrotasks();

    expect(setAttribute.mock.calls).toEqual([
      [container, DATA_POSITIONING_PLACEMENT, 'bottom'],
      [container, DATA_POSITIONING_INTERSECTING, null],
      [container, DATA_POSITIONING_ESCAPED, ''],
    ]);

    setAttribute.mockClear();
    manager.updatePosition();
    await flushMicrotasks();

    // Unchanged flags aren't written again, the placement still is
    expect(setAttribute.mock.calls).toEqual([[container, DATA_POSITIONING_PLACEMENT, 'bottom']]);
    expect(container.hasAttribute(DATA_POSITIONING_INTERSECTING)).toBe(false);
    expect(container.getAttribute(DATA_POSITIONING_ESCAPED)).toBe('');
    expect(container.hasAttribute(DATA_POSITIONING_HIDDEN)).toBe(false);
    manager.dispose();
  });

  it('does not position the container without compute and measure functions', async () => {
    const { container, target, positioned } = setup();
    container.style.cssText = 'position: absolute; left: 5px; top: 6px; margin: 7px;';
    const styles = container.getAttribute('style');
    const addListener = jest.spyOn(window, 'addEventListener');

    const manager = createPositionManagerBase({ container, target, arrow: null, strategy: 'fixed' });
    manager.updatePosition();
    await flushMicrotasks();

    // Neither the initial styles nor the position are written, and nothing is observed
    expect(container.getAttribute('style')).toBe(styles);
    expect(container.hasAttribute(DATA_POSITIONING_PLACEMENT)).toBe(false);
    expect(positioned).not.toHaveBeenCalled();
    expect(addListener).not.toHaveBeenCalled();
    manager.dispose();
    expect(container.getAttribute('style')).toBe(styles);
    addListener.mockRestore();
  });
});
