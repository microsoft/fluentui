import * as React from 'react';
import { Fade, FadeRelaxed, FadeSnappy } from './Fade';
import { render } from '@testing-library/react';
import { motionTokens } from '@fluentui/react-motion';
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

  it('supports temporal fromOpacity/inOpacity/toOpacity including symmetric fallback and zero exit', () => {
    const { rerender } = render(
      <Fade visible={false} fromOpacity={0.2} inOpacity={0.8}>
        {testElement}
      </Fade>,
    );

    rerender(
      <Fade visible={true} fromOpacity={0.2} inOpacity={0.8}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.2 }, { opacity: 0.8 }], expect.any(Object));

    rerender(
      <Fade visible={false} fromOpacity={0.2} inOpacity={0.8}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.8 }, { opacity: 0.2 }], expect.any(Object));

    rerender(
      <Fade visible={true} fromOpacity={0.2} inOpacity={0.8} toOpacity={0}>
        {testElement}
      </Fade>,
    );
    rerender(
      <Fade visible={false} fromOpacity={0.2} inOpacity={0.8} toOpacity={0}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.8 }, { opacity: 0 }], expect.any(Object));
  });

  it('preserves legacy outOpacity behavior and precedence with temporal params', () => {
    const { rerender } = render(
      <Fade visible={false} outOpacity={0.3} inOpacity={0.9}>
        {testElement}
      </Fade>,
    );

    rerender(
      <Fade visible={true} outOpacity={0.3} inOpacity={0.9}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.3 }, { opacity: 0.9 }], expect.any(Object));

    rerender(
      <Fade visible={false} outOpacity={0.3} inOpacity={0.9}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.9 }, { opacity: 0.3 }], expect.any(Object));

    // fromOpacity wins enter while outOpacity still governs exit when toOpacity is omitted
    rerender(
      <Fade visible={true} fromOpacity={0.1} outOpacity={0.3} inOpacity={0.9}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.1 }, { opacity: 0.9 }], expect.any(Object));

    rerender(
      <Fade visible={false} fromOpacity={0.1} outOpacity={0.3} inOpacity={0.9}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.9 }, { opacity: 0.3 }], expect.any(Object));

    // toOpacity overrides outOpacity on exit (including falsy 0)
    rerender(
      <Fade visible={true} fromOpacity={0.1} outOpacity={0.3} toOpacity={0} inOpacity={0.9}>
        {testElement}
      </Fade>,
    );
    rerender(
      <Fade visible={false} fromOpacity={0.1} outOpacity={0.3} toOpacity={0} inOpacity={0.9}>
        {testElement}
      </Fade>,
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ opacity: 0.9 }, { opacity: 0 }], expect.any(Object));
  });
});
