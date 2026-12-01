import { applyVisibility, DATA_POSITIONING_ESCAPED, DATA_POSITIONING_HIDDEN } from './visibility';

const mockRect = (element: HTMLElement, left: number, top: number, width: number, height: number) => {
  element.getBoundingClientRect = () =>
    ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height } as DOMRect);
};

describe('applyVisibility', () => {
  let target: HTMLElement;
  let container: HTMLElement;

  beforeEach(() => {
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1000, configurable: true });
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 700, configurable: true });
    target = document.createElement('button');
    container = document.createElement('div');
    document.body.append(target, container);
  });

  afterEach(() => {
    target.remove();
    container.remove();
  });

  it('marks a target and a container that are outside of the viewport', () => {
    mockRect(target, 450, -100, 100, 40);
    mockRect(container, 400, -60, 200, 100);

    applyVisibility(container, target, null, false);

    expect(container).toHaveAttribute(DATA_POSITIONING_HIDDEN);
    expect(container).not.toHaveAttribute(DATA_POSITIONING_ESCAPED);

    mockRect(target, 450, 300, 100, 40);
    mockRect(container, 400, 740, 200, 100);

    applyVisibility(container, target, null, false);

    expect(container).not.toHaveAttribute(DATA_POSITIONING_HIDDEN);
    expect(container).toHaveAttribute(DATA_POSITIONING_ESCAPED);
  });

  it('dispatches completion with physical sides and logical alignments', () => {
    const onPositioningEnd = jest.fn();
    container.addEventListener('fui-positioningend', onPositioningEnd);
    mockRect(target, 450, 300, 100, 40);
    mockRect(container, 250, 300, 200, 100);

    applyVisibility(container, target, { position: 'before', align: 'end', placement: 'before-bottom' }, false);
    // Floating UI alignments are logical
    applyVisibility(container, target, { position: 'below', align: 'start', placement: 'below-start' }, true);
    applyVisibility(container, target, { position: 'above', align: 'center', placement: 'above' }, true);

    expect(onPositioningEnd.mock.calls.map(([event]) => event.detail)).toEqual([
      { placement: 'left-end', escaped: false, referenceHidden: false },
      { placement: 'bottom-end', escaped: false, referenceHidden: false },
      { placement: 'top', escaped: false, referenceHidden: false },
    ]);
    expect(onPositioningEnd.mock.calls.every(([event]) => event.target === container)).toBe(true);
  });

  it('does not call onPositioningEnd without a placement', () => {
    const onPositioningEnd = jest.fn();
    container.addEventListener('fui-positioningend', onPositioningEnd);

    applyVisibility(container, target, null, false);

    expect(onPositioningEnd).not.toHaveBeenCalled();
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

      applyVisibility(container, target, null, false);

      expect(container).toHaveAttribute(DATA_POSITIONING_HIDDEN);
    });

    it('is clipped by an ancestor of the slot it is assigned to', () => {
      const clip = document.createElement('div');
      clipBox(clip, 0, 0, 100, 100);
      clip.append(document.createElement('slot'));
      wrapper.attachShadow({ mode: 'open' }).append(clip);
      wrapper.append(target);

      applyVisibility(container, target, null, false);

      expect(container).toHaveAttribute(DATA_POSITIONING_HIDDEN);
    });

    it('is not clipped by an ancestor that a fixed target escapes', () => {
      clipBox(wrapper, 0, 0, 100, 100);
      target.style.position = 'fixed';
      wrapper.append(target);

      applyVisibility(container, target, null, false);

      expect(container).not.toHaveAttribute(DATA_POSITIONING_HIDDEN);

      // A transformed ancestor is the containing block of the fixed target, it clips it
      wrapper.style.transform = 'translateX(0)';
      applyVisibility(container, target, null, false);

      expect(container).toHaveAttribute(DATA_POSITIONING_HIDDEN);
    });

    it('is not clipped by a boxless ancestor', () => {
      clipBox(wrapper, 0, 0, 0, 0);
      wrapper.style.display = 'contents';
      wrapper.append(target);

      applyVisibility(container, target, null, false);

      expect(container).not.toHaveAttribute(DATA_POSITIONING_HIDDEN);
    });

    it('is clipped by an empty clip that it spans', () => {
      // The target straddles both the zero-width ancestor and the empty intersection of the ancestors
      clipBox(wrapper, 350, 0, 0, 700);
      wrapper.append(target);

      applyVisibility(container, target, null, false);

      expect(container).toHaveAttribute(DATA_POSITIONING_HIDDEN);

      const inner = document.createElement('div');
      clipBox(wrapper, 0, 0, 350, 700);
      clipBox(inner, 350, 0, 100, 700);
      inner.append(target);
      wrapper.append(inner);

      applyVisibility(container, target, null, false);

      expect(container).toHaveAttribute(DATA_POSITIONING_HIDDEN);
    });

    it('is hidden when it is not rendered', () => {
      applyVisibility(container, target, null, false, true);

      expect(container).toHaveAttribute(DATA_POSITIONING_HIDDEN);
      expect(container).not.toHaveAttribute(DATA_POSITIONING_ESCAPED);
    });
  });
});
