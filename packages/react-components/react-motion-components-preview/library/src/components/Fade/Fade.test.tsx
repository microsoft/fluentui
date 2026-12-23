import * as React from 'react';
import { Fade, FadeRelaxed, FadeSnappy } from './Fade';
import type { FadeInParams, FadeOutParams } from './fade-types';
import { render } from '@testing-library/react';
import { createMotionComponentVariant, motionTokens } from '@fluentui/react-motion';
import { mockAnimation } from '../../testing/testUtils';

describe('Fade motion component', () => {
  let originalAnimate: typeof HTMLElement.prototype.animate;
  let animateSpy: jest.Spied<typeof HTMLElement.prototype.animate>;
  const testElement = <div data-testid="fade-content">Test</div>;

  // JSDOM does not support the Web Animations API, so create a mock animate() before spying on it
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

  it('should render Fade with correct opacity keyframes, duration and easing (visible=false -> true -> false)', () => {
    const { rerender } = render(<Fade visible={false}>{testElement}</Fade>);

    // Testing fade in motion
    rerender(<Fade visible={true}>{testElement}</Fade>);
    expect(animateSpy).toHaveBeenCalledWith(
      [{ opacity: 0 }, { opacity: 1 }],
      expect.objectContaining({ duration: motionTokens.durationNormal, easing: motionTokens.curveEasyEase }),
    );

    // Testing fade out motion
    rerender(<Fade visible={false}>{testElement}</Fade>);
    expect(animateSpy).toHaveBeenCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({ duration: motionTokens.durationNormal, easing: motionTokens.curveEasyEase }),
    );
  });

  it('preserves custom opacity poses and independent exit timing', () => {
    const params = {
      fromOpacity: 0.2,
      inOpacity: 0.7,
      duration: 300,
      easing: 'ease-out',
      delay: 50,
      exitDuration: 150,
      exitEasing: 'ease-in',
      exitDelay: 25,
    };
    const { rerender } = render(
      <Fade {...params} visible={false}>
        {testElement}
      </Fade>,
    );
    rerender(
      <Fade {...params} visible>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 0.2 }, { opacity: 0.7 }],
      expect.objectContaining({ duration: 300, easing: 'ease-out', delay: 50, fill: 'both' }),
    );
    rerender(
      <Fade {...params} visible={false}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 0.7 }, { opacity: 0.2 }],
      expect.objectContaining({ duration: 150, easing: 'ease-in', delay: 25, fill: 'both' }),
    );
  });

  it('enters from the source pose and exits toward an independent destination', () => {
    const params = { fromOpacity: 0.2, inOpacity: 0.7, toOpacity: 0.4 };
    const { rerender } = render(
      <Fade {...params} visible={false}>
        {testElement}
      </Fade>,
    );
    rerender(
      <Fade {...params} visible>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.2 }, { opacity: 0.7 }], expect.any(Object));
    rerender(
      <Fade {...params} visible={false}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.7 }, { opacity: 0.4 }], expect.any(Object));
  });

  it.each([Fade.In, FadeSnappy.In, FadeRelaxed.In])(
    'plays .In from authored fromOpacity to default present opacity with ordinary timing',
    Motion => {
      render(
        <Motion fromOpacity={0.2} duration={123} easing="ease-in" delay={25}>
          {testElement}
        </Motion>,
      );
      expect(animateSpy).toHaveBeenLastCalledWith(
        [{ opacity: 0.2 }, { opacity: 1 }],
        expect.objectContaining({ duration: 123, easing: 'ease-in', delay: 25 }),
      );
    },
  );

  it.each([Fade.Out, FadeSnappy.Out, FadeRelaxed.Out])(
    'plays .Out from default present opacity to authored toOpacity with ordinary timing',
    Motion => {
      render(
        <Motion toOpacity={0.2} duration={123} easing="ease-in" delay={25}>
          {testElement}
        </Motion>,
      );
      expect(animateSpy).toHaveBeenLastCalledWith(
        [{ opacity: 1 }, { opacity: 0.2 }],
        expect.objectContaining({ duration: 123, easing: 'ease-in', delay: 25 }),
      );
    },
  );

  it('preserves directional defaults, explicit zero timing, and filters widened exit/pose keys on .In/.Out', () => {
    const { unmount } = render(<Fade.In>{testElement}</Fade.In>);
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 0 }, { opacity: 1 }],
      expect.objectContaining({ duration: motionTokens.durationNormal, easing: motionTokens.curveEasyEase }),
    );
    unmount();
    const { unmount: unmountOut } = render(<Fade.Out>{testElement}</Fade.Out>);
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({ duration: motionTokens.durationNormal, easing: motionTokens.curveEasyEase }),
    );
    unmountOut();
    const { unmount: unmountZero } = render(
      <Fade.Out duration={0} easing="ease-in" delay={0}>
        {testElement}
      </Fade.Out>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 1 }, { opacity: 0 }],
      expect.objectContaining({ duration: 0, easing: 'ease-in', delay: 0 }),
    );
    unmountZero();

    // Widened objects carrying root-only or exit* keys must be filtered out by the directional adapters
    const widenedIn = {
      fromOpacity: 0.25,
      inOpacity: 0.75,
      toOpacity: 0.1,
      duration: 150,
      exitDuration: 999,
      exitEasing: 'steps(2)',
      exitDelay: 888,
    } as FadeInParams;
    const { unmount: unmountWidenedIn } = render(<Fade.In {...widenedIn}>{testElement}</Fade.In>);
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 0.25 }, { opacity: 1 }],
      expect.objectContaining({ duration: 150, easing: motionTokens.curveEasyEase }),
    );
    unmountWidenedIn();

    const widenedOut = {
      fromOpacity: 0.25,
      inOpacity: 0.75,
      toOpacity: 0.15,
      duration: 175,
      easing: 'ease-out',
      delay: 10,
      exitDuration: 999,
      exitEasing: 'steps(2)',
      exitDelay: 888,
    } as FadeOutParams;
    render(<Fade.Out {...widenedOut}>{testElement}</Fade.Out>);
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 1 }, { opacity: 0.15 }],
      expect.objectContaining({ duration: 175, easing: 'ease-out', delay: 10 }),
    );
  });

  it('applies runtime > motionVariant > presenceDefaults precedence on createMotionComponentVariant(Fade.Out, ...)', () => {
    const FadeOutFast = createMotionComponentVariant(FadeSnappy.Out, {
      duration: 90,
      toOpacity: 0.3,
    });

    const { unmount } = render(<FadeOutFast>{testElement}</FadeOutFast>);
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 1 }, { opacity: 0.3 }],
      expect.objectContaining({ duration: 90, easing: motionTokens.curveEasyEase }),
    );
    unmount();

    const { unmount: unmountUndefined } = render(
      <FadeOutFast duration={undefined} toOpacity={undefined}>
        {testElement}
      </FadeOutFast>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 1 }, { opacity: 0.3 }],
      expect.objectContaining({ duration: 90, easing: motionTokens.curveEasyEase }),
    );
    unmountUndefined();

    render(
      <FadeOutFast duration={45} toOpacity={0.05}>
        {testElement}
      </FadeOutFast>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ opacity: 1 }, { opacity: 0.05 }],
      expect.objectContaining({ duration: 45, easing: motionTokens.curveEasyEase }),
    );
  });

  it('enforces strict directional prop contracts and rejects removed props', () => {
    <Fade fromOpacity={0.2} inOpacity={0.8} toOpacity={0.1}>
      {testElement}
    </Fade>;
    <Fade.In fromOpacity={0.2}>{testElement}</Fade.In>;
    <Fade.Out toOpacity={0.2}>{testElement}</Fade.Out>;
    // @ts-expect-error inOpacity is root-only
    <Fade.In inOpacity={0.8}>{testElement}</Fade.In>;
    // @ts-expect-error toOpacity is omitted on .In
    <Fade.In toOpacity={0.8}>{testElement}</Fade.In>;
    // @ts-expect-error exitDuration is omitted on .In
    <Fade.In exitDuration={100}>{testElement}</Fade.In>;
    // @ts-expect-error exitEasing is omitted on .In
    <Fade.In exitEasing="linear">{testElement}</Fade.In>;
    // @ts-expect-error exitDelay is omitted on .In
    <Fade.In exitDelay={50}>{testElement}</Fade.In>;
    // @ts-expect-error inOpacity is root-only on .Out
    <Fade.Out inOpacity={0.8}>{testElement}</Fade.Out>;
    // @ts-expect-error fromOpacity is omitted on .Out
    <Fade.Out fromOpacity={0.2}>{testElement}</Fade.Out>;
    // @ts-expect-error exitDuration is omitted on .Out (use duration)
    <Fade.Out exitDuration={100}>{testElement}</Fade.Out>;
    // @ts-expect-error exitEasing is omitted on .Out (use easing)
    <Fade.Out exitEasing="linear">{testElement}</Fade.Out>;
    // @ts-expect-error exitDelay is omitted on .Out (use delay)
    <Fade.Out exitDelay={50}>{testElement}</Fade.Out>;
    // @ts-expect-error variants retain strict directional .In contract
    <FadeSnappy.In toOpacity={0.8}>{testElement}</FadeSnappy.In>;
    // @ts-expect-error variants retain strict directional .Out contract
    <FadeSnappy.Out inOpacity={0.8}>{testElement}</FadeSnappy.Out>;
    // @ts-expect-error variants omit exitDuration on .Out
    <FadeSnappy.Out exitDuration={100}>{testElement}</FadeSnappy.Out>;
    // @ts-expect-error variants omit fromOpacity on .Out
    <FadeRelaxed.Out fromOpacity={0.2}>{testElement}</FadeRelaxed.Out>;
    // @ts-expect-error fromOpacity replaces outOpacity
    <Fade outOpacity={0.2}>{testElement}</Fade>;
  });

  it('should render Snappy variant of Fade component with correct opacity keyframes, duration and easing', () => {
    const { rerender } = render(<FadeSnappy visible={false}>{testElement}</FadeSnappy>);

    rerender(<FadeSnappy visible={true}>{testElement}</FadeSnappy>);

    expect(animateSpy).toHaveBeenCalledWith(
      [{ opacity: 0 }, { opacity: 1 }],
      expect.objectContaining({ duration: motionTokens.durationFast, easing: motionTokens.curveEasyEase }),
    );
  });

  it('should render Relaxed variant of Fade component with correct opacity keyframes, duration and easing', () => {
    const { rerender } = render(<FadeRelaxed visible={false}>{testElement}</FadeRelaxed>);

    rerender(<FadeRelaxed visible={true}>{testElement}</FadeRelaxed>);

    expect(animateSpy).toHaveBeenCalledWith(
      [{ opacity: 0 }, { opacity: 1 }],
      expect.objectContaining({ duration: motionTokens.durationGentle, easing: motionTokens.curveEasyEase }),
    );
  });
});
