import type { PositioningOptions, PositioningPlacement } from '../types';
import { computePosition } from './computePosition';
import { createComputePosition } from './createComputePosition';
import { arrowFeature } from './features/arrowFeature';
import { autoSizeFeature } from './features/autoSizeFeature';
import { coverTargetFeature } from './features/coverTargetFeature';
import { flipFeature } from './features/flipFeature';
import { hideFeature } from './features/hideFeature';
import { matchTargetSizeFeature } from './features/matchTargetSizeFeature';
import { shiftFeature } from './features/shiftFeature';
import type { PositioningFeature } from './features/types';

// Supply layout measurements (which jsdom lacks), not a mock of the positioning or geometry helpers.
function setup() {
  const container = document.createElement('div');
  const arrow = container.appendChild(document.createElement('div'));
  const targetRect = { x: 100, y: 100, width: 40, height: 30 };
  const target = {
    getBoundingClientRect: () => ({
      ...targetRect,
      left: targetRect.x,
      top: targetRect.y,
      right: targetRect.x + targetRect.width,
      bottom: targetRect.y + targetRect.height,
    }),
  };
  document.body.appendChild(container);
  jest.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(300);
  jest.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(300);
  jest.spyOn(container, 'offsetWidth', 'get').mockImplementation(() => parseFloat(container.style.width) || 20);
  jest.spyOn(container, 'offsetHeight', 'get').mockImplementation(() => parseFloat(container.style.height) || 10);
  jest.spyOn(arrow, 'offsetWidth', 'get').mockReturnValue(4);
  jest.spyOn(arrow, 'offsetHeight', 'get').mockReturnValue(4);

  const place = (
    features: readonly PositioningFeature[] | undefined,
    options: PositioningOptions = {},
    placement: PositioningPlacement = 'bottom',
    withArrow = false,
  ) =>
    createComputePosition(features)(target, container, {
      strategy: 'fixed',
      placement,
      options,
      arrow: withArrow ? arrow : null,
    });
  return { container, targetRect, place, target, arrow };
}

describe('createComputePosition', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('places and offsets the container without features', async () => {
    const { place, targetRect } = setup();
    // Overflows the bottom right corner of the viewport, but nothing flips or shifts it
    targetRect.x = 290;
    targetRect.y = 280;

    await expect(place(undefined, { offset: 4 })).resolves.toEqual({
      x: 300,
      y: 314,
      placement: 'bottom',
      arrow: undefined,
      escaped: false,
      referenceHidden: false,
      intersecting: false,
    });
  });

  it('flips and shifts with the core features like computePosition', async () => {
    const { place, targetRect, target, container } = setup();
    targetRect.x = 290;
    targetRect.y = 280;

    await expect(place([flipFeature])).resolves.toMatchObject({ x: 300, y: 270, placement: 'top' });
    await expect(place([shiftFeature])).resolves.toMatchObject({ x: 280, y: 310, placement: 'bottom' });
    const core = await place([flipFeature, shiftFeature]);
    expect(core).toMatchObject({ x: 280, y: 270, placement: 'top' });
    await expect(computePosition(target, container, { strategy: 'fixed', placement: 'bottom' })).resolves.toEqual(core);
  });

  it('runs the steps of the features in their order, regardless of the order that they are passed in', async () => {
    const { place, targetRect } = setup();
    targetRect.x = 290;
    targetRect.y = 280;
    const options: PositioningOptions = { offset: 4, coverTarget: true, autoSize: true };
    const features = [matchTargetSizeFeature, coverTargetFeature, flipFeature, shiftFeature, autoSizeFeature];

    await expect(place([...features].reverse(), options)).resolves.toEqual(await place(features, options));
  });

  it('covers the target only with the coverTarget feature', async () => {
    const { place } = setup();

    await expect(place([], { coverTarget: true })).resolves.toMatchObject({ y: 130 });
    await expect(place([coverTargetFeature], { coverTarget: true })).resolves.toMatchObject({ y: 100 });
  });

  it('matches the width of the target only with the matchTargetSize feature', async () => {
    const { place, container } = setup();

    await place([], { matchTargetSize: 'width' });
    expect(container.style.width).toBe('');

    await place([matchTargetSizeFeature], { matchTargetSize: 'width' });
    expect(container.style.getPropertyValue('--fui-match-target-size')).toBe('40px');
    expect(container.style.width).toBe('var(--fui-match-target-size)');
  });

  it('sizes the container only with the autoSize feature', async () => {
    const { place, container } = setup();

    await place([], { autoSize: 'height' });
    expect(container.style.maxHeight).toBe('');

    await place([autoSizeFeature], { autoSize: 'height' });
    expect(container.style.maxHeight).toBe('170px');
    expect(container.style.boxSizing).toBe('border-box');
  });

  it('positions the arrow only with the arrow feature', async () => {
    const { place } = setup();

    await expect(place([], {}, 'bottom', true)).resolves.toMatchObject({ arrow: undefined });
    await expect(place([arrowFeature], {}, 'bottom', true)).resolves.toMatchObject({ arrow: { x: 8 } });
  });

  it('reports visibility only with the hide feature', async () => {
    const { place, targetRect } = setup();
    targetRect.x = 400;
    const hidden = { escaped: true, referenceHidden: true, intersecting: false };

    await expect(place([])).resolves.toMatchObject({ escaped: false, referenceHidden: false, intersecting: false });
    await expect(place([hideFeature])).resolves.toMatchObject(hidden);
    await expect(place([flipFeature, shiftFeature, hideFeature])).resolves.toMatchObject({ referenceHidden: true });
  });

  it('sizes the container from its unshifted position on the alignment axis without the shift feature', async () => {
    const { place, targetRect, container } = setup();
    jest.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(100);
    targetRect.x = 90;
    container.style.width = '50px';

    // Only the 10px between the start of the container and the end of the boundary are available
    await expect(place([autoSizeFeature], { autoSize: 'width' }, 'bottom-start')).resolves.toMatchObject({ x: 90 });
    expect(container.style.maxWidth).toBe('10px');
    expect(container.style.width).toBe('10px');
  });

  it('does not shrink a start-aligned container to nothing when the target is partially clipped', async () => {
    const { place, targetRect, container } = setup();
    jest.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(100);
    targetRect.x = -4;

    await expect(place([autoSizeFeature], { autoSize: 'width' }, 'bottom-start')).resolves.toMatchObject({ x: -4 });
    expect(container.style.maxWidth).toBe('100px');
    expect(container.style.width).toBe('');
  });

  it('allows a start-aligned container to grow up to the end of the boundary', async () => {
    const { place, targetRect, container } = setup();
    jest.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(100);
    targetRect.x = 10;

    await expect(place([autoSizeFeature], { autoSize: 'width' }, 'bottom-start')).resolves.toMatchObject({ x: 10 });
    expect(container.style.maxWidth).toBe('90px');
    expect(container.style.width).toBe('');
  });

  it('sizes a centered container without space to 0 rather than a negative size', async () => {
    const { place, targetRect, container } = setup();
    jest.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(100);
    jest.spyOn(container, 'offsetWidth', 'get').mockReturnValue(60);
    targetRect.x = 90;

    // Centered below the target (90..130), the container (80..140) overflows the end of the boundary by 40px
    await expect(place([autoSizeFeature], { autoSize: 'width' })).resolves.toMatchObject({ x: 80 });
    expect(container.style.maxWidth).toBe('0px');
    expect(container.style.width).toBe('0px');
  });

  it('sizes a shifted container in a boundary narrower than its padding to 0 rather than a negative size', async () => {
    const { place, targetRect, container } = setup();
    jest.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(10);
    targetRect.x = 0;
    targetRect.width = 10;

    // The 10px wide boundary minus 8px of padding on each side leaves -6px
    await place([shiftFeature, autoSizeFeature], { autoSize: 'width', overflowBoundaryPadding: 8 });
    expect(container.style.maxWidth).toBe('0px');
    expect(container.style.width).toBe('0px');
  });

  it('measures the rects and the coordinate space before the measure hooks', async () => {
    const { place, container } = setup();
    const measured: Array<{ width: number; x: number }> = [];
    let remeasured = false;
    const measuring: PositioningFeature = () => ({
      measure: context => {
        measured.push({ width: context.floating.width, x: context.space.x });
      },
      base: context => {
        if (!remeasured) {
          remeasured = true;
          container.style.width = '30px';
          context.remeasure();
        }
      },
    });

    await place([measuring]);
    expect(measured).toEqual([
      { width: 20, x: 0 },
      { width: 30, x: 0 },
    ]);
  });

  it('runs every hook in the last pass when a feature keeps restarting', async () => {
    const { place, targetRect } = setup();
    targetRect.x = 400;
    const restart = jest.fn(() => true);
    const restarting: PositioningFeature = () => ({ base: restart });

    await expect(place([restarting, hideFeature])).resolves.toMatchObject({
      escaped: true,
      referenceHidden: true,
      intersecting: false,
    });
    // The initial pass and the 51 resets
    expect(restart).toHaveBeenCalledTimes(52);
  });

  it('resolves to null when the computation is stopped', async () => {
    const { target, container } = setup();
    const feature = jest.fn(() => ({ base: jest.fn() }));

    await expect(
      createComputePosition([feature])(target, container, {
        strategy: 'fixed',
        placement: 'bottom',
        stopped: () => true,
      }),
    ).resolves.toBeNull();
  });

  it('does not set up the features of a computation that is already stopped', async () => {
    const { target, container } = setup();
    container.style.width = '120px';

    await expect(
      createComputePosition([autoSizeFeature])(target, container, {
        strategy: 'fixed',
        placement: 'bottom',
        options: { autoSize: 'width' },
        stopped: () => true,
      }),
    ).resolves.toBeNull();
    expect(container.style.width).toBe('120px');
  });

  it('uses a fresh offset delta for every computation', async () => {
    const { place } = setup();
    const mutating: PositioningFeature = () => ({
      base: context => {
        context.delta.x = 99;
      },
    });
    let delta;
    const reading: PositioningFeature = () => ({
      base: context => {
        delta = { ...context.delta };
      },
    });

    await place([mutating]);
    await place([reading]);
    expect(delta).toEqual({ x: 0, y: 0 });
  });
});
