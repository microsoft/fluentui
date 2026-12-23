import * as React from 'react';
import { render } from '@testing-library/react';
import { createPresenceComponentVariant, motionTokens } from '@fluentui/react-motion';
import { expectPresenceMotionFunction, expectPresenceMotionArray, mockAnimation } from '../../testing/testUtils';
import { Collapse, CollapseSnappy, CollapseRelaxed, CollapseDelayed } from './Collapse';

describe('Collapse', () => {
  let originalAnimate: typeof HTMLElement.prototype.animate;
  let animateSpy: jest.Spied<typeof HTMLElement.prototype.animate>;
  const children = React.createElement('div', {}, 'Test');

  beforeAll(() => {
    originalAnimate = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = () => mockAnimation();
  });

  beforeEach(() => {
    animateSpy = jest.spyOn(HTMLElement.prototype, 'animate');
  });

  afterEach(() => {
    animateSpy.mockRestore();
  });

  afterAll(() => {
    HTMLElement.prototype.animate = originalAnimate;
  });

  it('stores its motion definition as a static function', () => {
    expectPresenceMotionFunction(Collapse);
  });

  it('generates a motion definition from the static function', () => {
    expectPresenceMotionArray(Collapse);
  });

  it('mirrors fromSize on exit when toSize is omitted and supports asymmetric toSize', () => {
    const { rerender } = render(
      React.createElement(Collapse, { visible: false, fromSize: '12px', animateOpacity: false, children }),
    );
    rerender(React.createElement(Collapse, { visible: true, fromSize: '12px', animateOpacity: false, children }));
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '12px', overflowY: 'hidden' },
        { maxHeight: '0px', offset: 0.9999, overflowY: 'hidden' },
        { maxHeight: 'unset', overflowY: 'unset' },
      ],
      expect.objectContaining({ duration: motionTokens.durationNormal, easing: motionTokens.curveEasyEaseMax }),
    );

    animateSpy.mockClear();
    rerender(React.createElement(Collapse, { visible: false, fromSize: '12px', animateOpacity: false, children }));
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '0px', overflowY: 'hidden' },
        { maxHeight: '12px', overflowY: 'hidden' },
      ],
      expect.objectContaining({ duration: motionTokens.durationNormal, easing: motionTokens.curveEasyEaseMax }),
    );

    animateSpy.mockClear();
    rerender(
      React.createElement(Collapse, {
        visible: true,
        fromSize: '12px',
        toSize: '24px',
        animateOpacity: false,
        children,
      }),
    );
    animateSpy.mockClear();
    rerender(
      React.createElement(Collapse, {
        visible: false,
        fromSize: '12px',
        toSize: '24px',
        animateOpacity: false,
        children,
      }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '0px', overflowY: 'hidden' },
        { maxHeight: '24px', overflowY: 'hidden' },
      ],
      expect.any(Object),
    );
  });

  const CustomVariant = createPresenceComponentVariant(Collapse, { fromSize: '8px', toSize: '16px' });

  describe.each([true, false])('directional playback with animateOpacity=%s', animateOpacity => {
    it.each([Collapse.In, CollapseSnappy.In, CollapseRelaxed.In, CustomVariant.In])(
      'plays .In from authored fromSize with ordinary timing',
      Motion => {
        render(
          React.createElement(Motion, {
            fromSize: '10px',
            duration: 123,
            easing: 'linear',
            delay: 25,
            animateOpacity,
            children,
          }),
        );
        const timing = expect.objectContaining({ duration: 123, easing: 'linear', delay: 25 });
        expect(animateSpy).toHaveBeenCalledTimes(animateOpacity ? 3 : 2);
        expect(animateSpy).toHaveBeenCalledWith(
          [
            { maxHeight: '10px', overflowY: 'hidden' },
            { maxHeight: '0px', offset: 0.9999, overflowY: 'hidden' },
            { maxHeight: 'unset', overflowY: 'unset' },
          ],
          timing,
        );
        if (animateOpacity) {
          expect(animateSpy).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 1 }], timing);
        }
      },
    );

    it.each([Collapse.Out, CollapseSnappy.Out, CollapseRelaxed.Out, CustomVariant.Out])(
      'plays .Out to authored toSize with ordinary timing',
      Motion => {
        render(
          React.createElement(Motion, {
            toSize: '24px',
            duration: 123,
            easing: 'linear',
            delay: 25,
            animateOpacity,
            children,
          }),
        );
        const timing = expect.objectContaining({ duration: 123, easing: 'linear', delay: 25 });
        expect(animateSpy).toHaveBeenCalledTimes(animateOpacity ? 3 : 2);
        expect(animateSpy).toHaveBeenCalledWith(
          [
            { maxHeight: '0px', overflowY: 'hidden' },
            { maxHeight: '24px', overflowY: 'hidden' },
          ],
          timing,
        );
        if (animateOpacity) {
          expect(animateSpy).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0 }], timing);
        }
      },
    );
  });

  it('preserves explicit zero timing and filters widened exit/pose keys on .Out', () => {
    const { unmount } = render(
      React.createElement(Collapse.Out, {
        toSize: '16px',
        duration: 0,
        easing: 'ease-in',
        delay: 0,
        animateOpacity: false,
        children,
      }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '0px', overflowY: 'hidden' },
        { maxHeight: '16px', overflowY: 'hidden' },
      ],
      expect.objectContaining({ duration: 0, easing: 'ease-in', delay: 0 }),
    );
    unmount();

    animateSpy.mockClear();
    render(
      React.createElement(Collapse.Out, {
        ...({
          toSize: '16px',
          fromSize: '99px',
          duration: 123,
          easing: 'linear',
          delay: 25,
          exitDuration: 0,
          exitEasing: 'ease-in',
          exitDelay: 0,
          exitSizeDuration: 1,
          exitOpacityDuration: 1,
          exitStaggerDelay: 1,
          animateOpacity: false,
        } as Record<string, unknown>),
        children,
      }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '0px', overflowY: 'hidden' },
        { maxHeight: '16px', overflowY: 'hidden' },
      ],
      expect.objectContaining({ duration: 123, easing: 'linear', delay: 25 }),
    );
  });

  it('preserves CollapseDelayed granular exit defaults against broad duration and accepts directional overrides including zero', () => {
    // Broad duration does not override granular variant exitSizeDuration/exitOpacityDuration defaults
    const { unmount: unmountBroad } = render(
      React.createElement(CollapseDelayed.Out, {
        toSize: '16px',
        duration: 500,
        children,
      }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '0px', overflowY: 'hidden' },
        { maxHeight: '16px', overflowY: 'hidden' },
      ],
      expect.objectContaining({ duration: motionTokens.durationNormal }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({ duration: motionTokens.durationSlower }),
    );
    unmountBroad();

    // Directional sizeDuration, opacityDuration, and staggerDelay map to exit* on .Out
    animateSpy.mockClear();
    const { unmount: unmountGranular } = render(
      React.createElement(CollapseDelayed.Out, {
        toSize: '16px',
        sizeDuration: 45,
        opacityDuration: 15,
        staggerDelay: 30,
        delay: 10,
        children,
      }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '0px', overflowY: 'hidden' },
        { maxHeight: '16px', overflowY: 'hidden' },
      ],
      expect.objectContaining({ duration: 45, delay: 40 }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({ duration: 15, delay: 10 }),
    );
    unmountGranular();

    // Explicit zero directional values are preserved rather than falling back to defaults
    animateSpy.mockClear();
    const { unmount: unmountZero } = render(
      React.createElement(CollapseDelayed.Out, {
        toSize: '16px',
        sizeDuration: 0,
        opacityDuration: 0,
        staggerDelay: 0,
        delay: 5,
        children,
      }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '0px', overflowY: 'hidden' },
        { maxHeight: '16px', overflowY: 'hidden' },
      ],
      expect.objectContaining({ duration: 0, delay: 5 }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({ duration: 0, delay: 5 }),
    );
    unmountZero();

    // Base Collapse: exitSizeDuration defaults to exitDuration, not enter sizeDuration
    animateSpy.mockClear();
    const { rerender } = render(
      React.createElement(Collapse, {
        visible: true,
        sizeDuration: 350,
        exitDuration: 140,
        animateOpacity: false,
        children,
      }),
    );
    rerender(
      React.createElement(Collapse, {
        visible: false,
        sizeDuration: 350,
        exitDuration: 140,
        animateOpacity: false,
        children,
      }),
    );
    expect(animateSpy).toHaveBeenCalledWith(
      [
        { maxHeight: '0px', overflowY: 'hidden' },
        { maxHeight: '0px', overflowY: 'hidden' },
      ],
      expect.objectContaining({ duration: 140 }),
    );
  });

  it('enforces strict directional prop contracts and rejects removed props', () => {
    React.createElement(Collapse, { fromSize: '10px', toSize: '24px', children });
    React.createElement(Collapse.In, {
      fromSize: '10px',
      sizeDuration: 100,
      opacityDuration: 50,
      staggerDelay: 10,
      children,
    });
    React.createElement(Collapse.Out, {
      toSize: '24px',
      sizeDuration: 100,
      opacityDuration: 50,
      staggerDelay: 10,
      children,
    });
    // @ts-expect-error toSize is omitted on .In
    React.createElement(Collapse.In, { toSize: '24px', children });
    // @ts-expect-error exitDuration is omitted on .In
    React.createElement(Collapse.In, { exitDuration: 100, children });
    // @ts-expect-error exitEasing is omitted on .In
    React.createElement(Collapse.In, { exitEasing: 'linear', children });
    // @ts-expect-error exitDelay is omitted on .In
    React.createElement(Collapse.In, { exitDelay: 25, children });
    // @ts-expect-error exitSizeDuration is omitted on .In
    React.createElement(Collapse.In, { exitSizeDuration: 100, children });
    // @ts-expect-error exitOpacityDuration is omitted on .In
    React.createElement(Collapse.In, { exitOpacityDuration: 100, children });
    // @ts-expect-error exitStaggerDelay is omitted on .In
    React.createElement(Collapse.In, { exitStaggerDelay: 25, children });
    // @ts-expect-error fromSize is omitted on .Out
    React.createElement(Collapse.Out, { fromSize: '10px', children });
    // @ts-expect-error exitDuration is omitted on .Out (use duration)
    React.createElement(Collapse.Out, { exitDuration: 100, children });
    // @ts-expect-error exitEasing is omitted on .Out (use easing)
    React.createElement(Collapse.Out, { exitEasing: 'linear', children });
    // @ts-expect-error exitDelay is omitted on .Out (use delay)
    React.createElement(Collapse.Out, { exitDelay: 25, children });
    // @ts-expect-error exitSizeDuration is omitted on .Out (use sizeDuration)
    React.createElement(Collapse.Out, { exitSizeDuration: 100, children });
    // @ts-expect-error exitOpacityDuration is omitted on .Out (use opacityDuration)
    React.createElement(Collapse.Out, { exitOpacityDuration: 100, children });
    // @ts-expect-error exitStaggerDelay is omitted on .Out (use staggerDelay)
    React.createElement(Collapse.Out, { exitStaggerDelay: 25, children });
    // @ts-expect-error variants retain strict directional .In contract
    React.createElement(CollapseSnappy.In, { toSize: '24px', children });
    // @ts-expect-error variants retain strict directional .Out contract
    React.createElement(CollapseDelayed.Out, { fromSize: '10px', children });
    // @ts-expect-error variants omit exitSizeDuration on .Out
    React.createElement(CollapseDelayed.Out, { exitSizeDuration: 45, children });
    // @ts-expect-error custom variants retain strict directional .In contract
    React.createElement(CustomVariant.In, { exitDuration: 100, children });
    // @ts-expect-error fromSize/toSize replace outSize
    React.createElement(Collapse, { outSize: '10px', children });
    // @ts-expect-error outSize is rejected on .In
    React.createElement(Collapse.In, { outSize: '10px', children });
    // @ts-expect-error outSize is rejected on .Out
    React.createElement(Collapse.Out, { outSize: '10px', children });
  });
});
