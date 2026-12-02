import type { MeasurePlacementOptions } from './measurePlacement';
import { createPlacementMeasure } from './measurePlacement';

const mockRect = (element: HTMLElement, left: number, top: number, width: number, height: number) => {
  element.getBoundingClientRect = () =>
    ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height } as DOMRect);
};

// jsdom has no layout and returns no client rects; mock whether an element is rendered.
const setRendered = (element: HTMLElement, rendered: boolean) => {
  element.getClientRects = () => (rendered ? [element.getBoundingClientRect()] : []) as unknown as DOMRectList;
};

describe('createPlacementMeasure', () => {
  let target: HTMLElement;
  let container: HTMLElement;

  const measure = (options: Partial<MeasurePlacementOptions> = {}) =>
    createPlacementMeasure(container, target, { position: 'above', crossAxis: 0, strategy: 'fixed', ...options });

  beforeEach(() => {
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1000, configurable: true });
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 700, configurable: true });
    target = document.createElement('button');
    container = document.createElement('div');
    document.body.append(target, container);
    setRendered(target, true);
    setRendered(container, true);
  });

  afterEach(() => {
    target.remove();
    container.remove();
    Reflect.deleteProperty(document.documentElement, 'clientWidth');
    Reflect.deleteProperty(document.documentElement, 'clientHeight');
  });

  it('does not measure a container that is not rendered', () => {
    setRendered(container, false);

    expect(measure()()).toBeNull();
  });

  it('marks a target and a container that are outside of the viewport', () => {
    const update = measure();
    mockRect(target, 450, -100, 100, 40);
    mockRect(container, 400, -60, 200, 100);

    expect(update()).toMatchObject({ referenceHidden: true, escaped: false });

    mockRect(target, 450, 300, 100, 40);
    mockRect(container, 400, 740, 200, 100);

    expect(update()).toMatchObject({ referenceHidden: false, escaped: true });
  });

  it('does not report hidden elements without a layout viewport', () => {
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 0, configurable: true });
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 0, configurable: true });
    mockRect(target, 450, -100, 100, 40);
    mockRect(container, 400, -60, 200, 100);

    expect(measure()()).toMatchObject({ referenceHidden: false, escaped: false });
  });

  it.each([
    ['ltr', [250, 240, 200, 100], 'left-end'],
    ['ltr', [450, 340, 200, 100], 'bottom-start'],
    // The alignment of `above` and `below` placements is logical
    ['rtl', [450, 340, 200, 100], 'bottom-end'],
    ['rtl', [400, 200, 200, 100], 'top'],
  ] as const)('measures the placement in %s at %j as %s', (direction, [left, top, width, height], placement) => {
    container.style.direction = direction;
    mockRect(target, 450, 300, 100, 40);
    mockRect(container, left, top, width, height);

    expect(measure()()).toMatchObject({ placement });
  });

  it.each([
    ['below', 'start', 'ltr', 'bottom-start'],
    ['below', 'start', 'rtl', 'bottom-start'],
    ['before', 'top', 'rtl', 'right-start'],
  ] as const)(
    'uses the configured %s-%s placement for a covered target in %s',
    (position, align, direction, placement) => {
      container.style.direction = direction;
      mockRect(target, 450, 300, 100, 40);
      mockRect(container, 450, 340, 100, 40);

      expect(measure({ position, align, coverTarget: true })()).toMatchObject({ placement });
    },
  );

  it('reports the target as hidden with the last placement when only the target stops rendering', () => {
    const update = measure();
    mockRect(target, 450, 300, 100, 40);
    mockRect(container, 450, 340, 60, 40);
    expect(update()).toMatchObject({ placement: 'bottom-start', referenceHidden: false });

    setRendered(target, false);

    expect(update()).toMatchObject({ placement: 'bottom-start', referenceHidden: true });
  });

  it('reports the configured placement of a target that is hidden from the start', () => {
    setRendered(target, false);

    expect(measure({ position: 'after', align: 'bottom' })()).toMatchObject({
      placement: 'right-end',
      referenceHidden: true,
    });
  });

  describe('placement detection', () => {
    // The configured placement, `right`, is reported when no side can be detected
    const place = (targetRect: number[], containerRect: number[], options: Partial<MeasurePlacementOptions> = {}) => {
      mockRect(target, ...(targetRect as [number, number, number, number]));
      mockRect(container, ...(containerRect as [number, number, number, number]));
      return measure({ position: 'after', ...options })()?.placement;
    };

    it.each([
      ['above and centered', [100, 200, 100, 40], [125, 150, 50, 40], 'top'],
      ['below and aligned to the start', [100, 100, 100, 40], [100, 150, 60, 50], 'bottom-start'],
      ['before and aligned to the bottom', [200, 100, 100, 100], [100, 120, 95, 80], 'left-end'],
      ['after and centered', [100, 100, 100, 100], [210, 120, 80, 60], 'right'],
      ['overlapping, without a side', [100, 100, 100, 100], [150, 150, 100, 100], 'right'],
      ['above within the tolerance of 2px', [100, 200, 100, 40], [125, 150, 50, 51.5], 'top'],
      ['above beyond the tolerance', [100, 200, 100, 40], [125, 150, 50, 55], 'right'],
      ['below and scaled to a point', [100, 100, 100, 40], [150, 165, 0, 0], 'bottom'],
      ['above a 0x0 point anchor', [100, 200, 0, 0], [75, 150, 50, 40], 'top'],
    ])('detects a container %s', (_, targetRect, containerRect, placement) => {
      expect(place(targetRect, containerRect)).toBe(placement);
    });

    it.each([
      [{}, 'bottom'],
      [{ position: 'below', align: 'end' }, 'bottom-end'],
      // The configured alignment of `after` aligns vertically, not the measured `bottom`
      [{ position: 'after', align: 'bottom' }, 'bottom'],
    ] as const)('keeps the configured alignment %j of a container as wide as the target', (options, placement) => {
      expect(place([100, 100, 100, 40], [100, 150, 100, 50], options)).toBe(placement);
    });

    it('keeps the configured alignment of a container as wide as the target and moved by the cross axis offset', () => {
      expect(place([100, 100, 100, 40], [104, 150, 100, 50], { position: 'below', align: 'end', crossAxis: 4 })).toBe(
        'bottom-end',
      );
    });

    it('aligns a narrower container with one edge flush, even if the other edge differs by the cross axis offset', () => {
      expect(place([100, 100, 100, 40], [100, 150, 80, 50], { position: 'below', crossAxis: 20 })).toBe('bottom-start');
    });

    it('aligns an edge that the cross axis offset moves', () => {
      expect(place([100, 100, 100, 40], [104, 150, 60, 50], { crossAxis: 4 })).toBe('bottom-start');
      expect(place([100, 100, 100, 40], [104, 150, 60, 50])).toBe('bottom');
    });
  });

  describe('clipping ancestors', () => {
    const clipBox = (element: HTMLElement, left: number, top: number, width: number, height: number) => {
      element.style.overflow = 'hidden';
      mockRect(element, left, top, width, height);
      Object.defineProperty(element, 'clientWidth', { value: width, configurable: true });
      Object.defineProperty(element, 'clientHeight', { value: height, configurable: true });
    };
    let wrapper: HTMLElement;

    beforeEach(() => {
      wrapper = document.createElement('div');
      document.body.append(wrapper);
      mockRect(target, 300, 300, 100, 40);
      mockRect(container, 300, 340, 100, 40);
    });

    afterEach(() => {
      wrapper.remove();
    });

    it('is clipped by a shadow host', () => {
      clipBox(wrapper, 0, 0, 100, 100);
      wrapper.attachShadow({ mode: 'open' }).append(target);

      expect(measure()()).toMatchObject({ referenceHidden: true });
    });

    it('is clipped by an ancestor of the slot it is assigned to', () => {
      const clip = document.createElement('div');
      clipBox(clip, 0, 0, 100, 100);
      clip.append(document.createElement('slot'));
      wrapper.attachShadow({ mode: 'open' }).append(clip);
      wrapper.append(target);

      expect(measure()()).toMatchObject({ referenceHidden: true });
    });

    it('is not clipped by an ancestor that a fixed target escapes', () => {
      clipBox(wrapper, 0, 0, 100, 100);
      target.style.position = 'fixed';
      wrapper.append(target);

      expect(measure()()).toMatchObject({ referenceHidden: false });

      // A transformed ancestor is the containing block of the fixed target, it clips it
      wrapper.style.transform = 'translateX(0)';

      expect(measure()()).toMatchObject({ referenceHidden: true });
    });

    it('is not clipped by a boxless ancestor', () => {
      clipBox(wrapper, 0, 0, 0, 0);
      wrapper.style.display = 'contents';
      wrapper.append(target);

      expect(measure()()).toMatchObject({ referenceHidden: false });
    });

    it('is clipped by an empty clip that it spans', () => {
      // The target straddles both the zero-width ancestor and the empty intersection of the ancestors
      clipBox(wrapper, 350, 0, 0, 700);
      wrapper.append(target);

      expect(measure()()).toMatchObject({ referenceHidden: true });

      const inner = document.createElement('div');
      clipBox(wrapper, 0, 0, 350, 700);
      clipBox(inner, 350, 0, 100, 700);
      inner.append(target);
      wrapper.append(inner);

      expect(measure()()).toMatchObject({ referenceHidden: true });
    });
  });
});
