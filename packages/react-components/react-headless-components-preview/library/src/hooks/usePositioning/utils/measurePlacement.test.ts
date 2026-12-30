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
    createPlacementMeasure(container, target, {
      position: 'above',
      mainAxis: 0,
      crossAxis: 0,
      strategy: 'fixed',
      ...options,
    });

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
    ['ltr', [250, 240, 200, 100], 'left-end', { position: 'before', align: 'bottom' }],
    ['ltr', [450, 340, 200, 100], 'bottom-start', { position: 'below', align: 'start' }],
    // The alignment of `above` and `below` placements is logical
    ['rtl', [450, 340, 200, 100], 'bottom-end', { position: 'below', align: 'start' }],
    ['rtl', [400, 200, 200, 100], 'top', {}],
  ] as const)(
    'measures the placement in %s at %j as %s',
    (direction, [left, top, width, height], placement, options) => {
      container.style.direction = direction;
      mockRect(target, 450, 300, 100, 40);
      mockRect(container, left, top, width, height);

      expect(measure(options)()).toMatchObject({ placement });
    },
  );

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
    const update = measure({ position: 'below', align: 'start' });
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
      ['after and centered', [100, 100, 100, 100], [210, 120, 80, 60], 'right'],
      ['overlapping, without a side', [100, 100, 100, 100], [150, 150, 100, 100], 'right'],
      ['above within the tolerance of 2px', [100, 200, 100, 40], [125, 150, 50, 51.5], 'top'],
      ['above beyond the tolerance', [100, 200, 100, 40], [125, 150, 50, 55], 'right'],
      ['below and scaled to a point', [100, 100, 100, 40], [150, 165, 0, 0], 'bottom'],
      ['above a 0x0 point anchor', [100, 200, 0, 0], [75, 150, 50, 40], 'top'],
    ])('detects a container %s', (_, targetRect, containerRect, placement) => {
      expect(place(targetRect, containerRect)).toBe(placement);
    });

    it('detects a container before and aligned to the bottom, or the only candidate on that side', () => {
      expect(place([200, 100, 100, 100], [100, 120, 95, 80], { align: 'bottom' })).toBe('left-end');
      // The flips of a centered `after` container only place it centered on the right or the left
      expect(place([200, 100, 100, 100], [100, 120, 95, 80])).toBe('left');
    });

    it.each([
      ['a candidate', ['before-top']],
      ['the configured axis', undefined],
    ] as const)('detects the side with %s of a container next to two sides of a 1px high target', (_, fallbacks) => {
      // Below the target as well, but neither the candidates nor the flips are below
      expect(
        place([100, 100, 100, 1], [200, 100, 60, 40], { align: 'top', fallbackPositions: fallbacks && [...fallbacks] }),
      ).toBe('right-start');
    });

    it('detects the configured placement of a container next to two sides when the fallback below does not align', () => {
      // A centered `below` container would start at 120px, this one is flush with the right and top edges
      expect(place([100, 100, 100, 1], [200, 100, 60, 40], { align: 'top', fallbackPositions: ['below'] })).toBe(
        'right-start',
      );
      // The same, with the candidates the other way around: the container isn't centered below the target
      expect(
        place([100, 100, 100, 1], [200, 100, 60, 40], {
          position: 'below',
          align: 'center',
          fallbackPositions: ['after-top'],
        }),
      ).toBe('right-start');
    });

    it.each([
      [{}, 'bottom'],
      [{ position: 'below', align: 'end' }, 'bottom-end'],
      // The configured alignment of `after` aligns vertically, not the measured `bottom`
      [{ position: 'after', align: 'bottom' }, 'bottom'],
    ] as const)('keeps the configured alignment %j of a container as wide as the target', (options, placement) => {
      expect(place([100, 100, 100, 40], [100, 150, 100, 50], options)).toBe(placement);
    });

    it('aligns a container as wide as the target by the edge that the cross axis offset moves inwards', () => {
      // `below-end` with a 4px offset would end at 196px, this one starts 4px after the target: it flipped to the start
      expect(place([100, 100, 100, 40], [104, 150, 100, 50], { position: 'below', align: 'end', crossAxis: 4 })).toBe(
        'bottom-start',
      );
      expect(place([100, 100, 100, 40], [96, 150, 100, 50], { position: 'below', align: 'end', crossAxis: 4 })).toBe(
        'bottom-end',
      );
    });

    it.each([
      // A flush edge isn't aligned when the cross axis offset would move it: `below-end` would end at 180px
      ['ltr', 'below', 'start', 20, [120, 140, 80, 40], ['below-end'], 'bottom-start'],
      ['ltr', 'below', 'start', 20, [100, 140, 80, 40], ['below-end'], 'bottom-end'],
      ['ltr', 'below', 'end', 20, [100, 140, 80, 40], ['below-start'], 'bottom-end'],
      // A negative offset moves the aligned edge outwards
      ['ltr', 'below', 'start', -20, [80, 140, 80, 40], ['below-end'], 'bottom-start'],
      ['ltr', 'below', 'start', -20, [140, 140, 80, 40], ['below-end'], 'bottom-end'],
      // The physical start of `below` is the logical end in RTL
      ['rtl', 'below', 'start', 20, [100, 140, 80, 40], ['below-end'], 'bottom-start'],
      ['rtl', 'below', 'start', 20, [120, 140, 80, 40], ['below-end'], 'bottom-end'],
      ['rtl', 'below', 'end', -20, [80, 140, 80, 40], ['below-start'], 'bottom-end'],
      // On the vertical sides, the offset moves the top and the bottom edges
      ['ltr', 'after', 'top', 10, [200, 110, 50, 30], ['after-bottom'], 'right-start'],
      ['ltr', 'after', 'top', 10, [200, 100, 50, 30], ['after-bottom'], 'right-end'],
      ['ltr', 'before', 'bottom', -10, [50, 120, 50, 30], ['before-top'], 'left-end'],
      ['ltr', 'before', 'bottom', -10, [50, 90, 50, 30], ['before-top'], 'left-start'],
    ] as const)(
      'in %s, detects a %s-%s container with a cross axis offset of %ipx at %j',
      (direction, position, align, crossAxis, rect, fallbacks, placement) => {
        container.style.direction = direction;
        expect(
          place([100, 100, 100, 40], [...rect], { position, align, crossAxis, fallbackPositions: [...fallbacks] }),
        ).toBe(placement);
      },
    );

    it.each([
      // The offset places the start of `above-start` at the start of the centered container: the earlier fallback fits
      ['narrower', [120, 50, 60, 40], 'top-start'],
      ['wider', [80, 50, 140, 40], 'top'],
    ])(
      'centers a %s container whose edges are as far from the target as the cross axis offset',
      (_, rect, placement) => {
        // A `below-end` container that flipped to a fallback above, the edges differ by 20px on both sides
        expect(
          place([100, 100, 100, 40], rect, {
            position: 'below',
            align: 'end',
            crossAxis: 20,
            fallbackPositions: ['above-start', 'above'],
          }),
        ).toBe(placement);
      },
    );

    it('keeps the alignment of a container that the cross axis offset moves to the center when nothing centers it', () => {
      // Start, end and center alignment all place the 60px wide container at 120-180px with a 20px cross axis offset
      const rect = [120, 50, 60, 40];
      const options = { position: 'below', align: 'end', crossAxis: 20 } as const;

      // The default flips only flip the alignment between start and end
      expect(place([100, 100, 100, 40], rect, options)).toBe('top-end');
      // A centered configured placement stays centered
      expect(place([100, 100, 100, 40], rect, { ...options, align: 'center' })).toBe('top');
    });

    it.each([
      [['above-start', 'after'], 'top-start'],
      [['above-start', 'after-top'], 'top-start'],
      [['above'], 'top'],
    ] as const)(
      'reports the only fallback above of %j that the cross axis offset moves to the center',
      (fallbacks, placement) => {
        expect(
          place([100, 100, 100, 40], [120, 50, 60, 40], {
            position: 'below',
            align: 'end',
            crossAxis: 20,
            fallbackPositions: [...fallbacks],
          }),
        ).toBe(placement);
      },
    );

    it('reports the configured placement of a pinned container', () => {
      // Pinned, there are no fallbacks: the start aligned container is 20px from the start of the target
      expect(
        place([100, 100, 100, 40], [120, 150, 60, 50], {
          position: 'below',
          align: 'start',
          crossAxis: 20,
          pinned: true,
        }),
      ).toBe('bottom-start');
      expect(place([100, 100, 100, 40], [100, 0, 60, 40], { position: 'below', align: 'start', pinned: true })).toBe(
        'bottom-start',
      );
    });

    it.each([
      ['start', [30, 100, 60, 50], 'left-start'],
      ['center', [30, 95, 60, 50], 'left'],
    ] as const)(
      'detects a pinned %s aligned below container that a vertical writing mode places on the left',
      (align, rect, placement) => {
        // `block-end` of a `vertical-rl` containing block is on the left
        expect(place([100, 100, 100, 40], [...rect], { position: 'below', align, pinned: true })).toBe(placement);
      },
    );

    it('keeps the configured alignment of a container as wide as the target, with and without a cross axis offset', () => {
      expect(place([100, 100, 100, 40], [100, 50, 100, 40], { position: 'below', align: 'end' })).toBe('top-end');
      expect(place([100, 100, 100, 40], [80, 50, 100, 40], { position: 'below', align: 'end', crossAxis: 20 })).toBe(
        'top-end',
      );
    });

    it.each([
      // A 40px tall container beside the 60px tall target, flush with its top or bottom edge: the 20px cross axis offset
      // of `below` is the horizontal margin, the vertical one is the main axis offset
      [
        'below',
        'start',
        { mainAxis: 0, crossAxis: 20 },
        [220, 100, 50, 40],
        ['after-top', 'after-bottom'],
        'right-start',
      ],
      [
        'below',
        'start',
        { mainAxis: 0, crossAxis: 20 },
        [220, 120, 50, 40],
        ['after-top', 'after-bottom'],
        'right-end',
      ],
      [
        'below',
        'start',
        { mainAxis: 6, crossAxis: 20 },
        [220, 114, 50, 40],
        ['after-top', 'after-bottom'],
        'right-end',
      ],
      // The 20px cross axis offset of `after` is the vertical margin, the horizontal one is the main axis offset
      [
        'after',
        'top',
        { mainAxis: 0, crossAxis: 20 },
        [100, 180, 40, 30],
        ['below-start', 'below-end'],
        'bottom-start',
      ],
      ['after', 'top', { mainAxis: 0, crossAxis: 20 }, [160, 180, 40, 30], ['below-start', 'below-end'], 'bottom-end'],
      ['after', 'top', { mainAxis: 6, crossAxis: 20 }, [154, 180, 40, 30], ['below-start', 'below-end'], 'bottom-end'],
    ] as const)(
      'aligns a %s-%s container %j that falls back to the other axis with the margin of that axis at %j',
      (position, align, offsets, rect, fallbacks, placement) => {
        expect(
          place([100, 100, 100, 60], [...rect], { position, align, ...offsets, fallbackPositions: [...fallbacks] }),
        ).toBe(placement);
      },
    );

    it('aligns an edge that the offset of its axis moves', () => {
      // The main axis offset of `after` is the horizontal margin
      expect(place([100, 100, 100, 40], [104, 150, 60, 50], { mainAxis: 4 })).toBe('bottom-start');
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
