import * as React from 'react';
import { render } from '@testing-library/react';
import { motionTokens } from '@fluentui/react-motion';
import { tokens } from '@fluentui/react-theme';
import { DirectionalSlideIn, DirectionalSlideOut } from './calendarMotions';
import type { AnimationDirection } from './constants';

describe('DirectionalSlideIn', () => {
  it('renders its children with default props', () => {
    const { getByTestId } = render(
      <DirectionalSlideIn>
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    expect(getByTestId('child').textContent).toBe('content');
  });

  it.each<[AnimationDirection, boolean]>([
    ['vertical', false],
    ['vertical', true],
    ['horizontal', false],
    ['horizontal', true],
  ])('renders children with animationDirection=%s, animateBackwards=%s', (animationDirection, animateBackwards) => {
    const { getByTestId } = render(
      <DirectionalSlideIn animationDirection={animationDirection} animateBackwards={animateBackwards}>
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    expect(getByTestId('child')).toBeTruthy();
  });

  it('accepts custom duration and easing', () => {
    const { getByTestId } = render(
      <DirectionalSlideIn duration={500} easing="linear">
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    expect(getByTestId('child')).toBeTruthy();
  });

  it('forwards its ref to the child element', () => {
    const ref = React.createRef<HTMLElement>();
    const { getByTestId } = render(
      <DirectionalSlideIn ref={ref}>
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    expect(ref.current).toBe(getByTestId('child'));
  });

  it('does not introduce a wrapper DOM element around the child', () => {
    const { container, getByTestId } = render(
      <DirectionalSlideIn>
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    expect(container.firstElementChild).toBe(getByTestId('child'));
  });

  it('preserves child DOM identity when replayKey changes (does not remount)', () => {
    const { getByTestId, rerender } = render(
      <DirectionalSlideIn replayKey="a">
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    const childBefore = getByTestId('child');

    rerender(
      <DirectionalSlideIn replayKey="b">
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    const childAfter = getByTestId('child');

    expect(childAfter).toBe(childBefore);
  });

  it('preserves child DOM identity across replayKey changes within the same direction', () => {
    const { getByTestId, rerender } = render(
      <DirectionalSlideIn animateBackwards={false} replayKey="a">
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    const childBefore = getByTestId('child');

    rerender(
      <DirectionalSlideIn animateBackwards={false} replayKey="b">
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );

    expect(getByTestId('child')).toBe(childBefore);
  });

  it('remounts the child when animateBackwards flips so the new slide direction takes effect', () => {
    const { getByTestId, rerender } = render(
      <DirectionalSlideIn animateBackwards={false} replayKey="a">
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );
    const childBefore = getByTestId('child');

    rerender(
      <DirectionalSlideIn animateBackwards={true} replayKey="b">
        <div data-testid="child">content</div>
      </DirectionalSlideIn>,
    );

    expect(getByTestId('child')).not.toBe(childBefore);
  });
});

describe('DirectionalSlideOut', () => {
  const originalAnimate = HTMLElement.prototype.animate;
  let animateSpy: jest.Mock;

  beforeEach(() => {
    animateSpy = jest.fn(() => ({
      cancel: jest.fn(),
      finish: jest.fn(),
      finished: Promise.resolve(),
      onfinish: null,
      persist: jest.fn(),
      play: jest.fn(),
      pause: jest.fn(),
      playbackRate: 1,
      playState: 'finished',
    }));
    HTMLElement.prototype.animate = animateSpy;
  });

  afterEach(() => {
    HTMLElement.prototype.animate = originalAnimate;
  });

  it.each<['first' | 'last', boolean, string]>([
    ['first', false, `0px calc(-1 * ${tokens.spacingHorizontalXL})`],
    ['last', true, `0px ${tokens.spacingHorizontalXL}`],
  ])('animates fadeOut and slideOut for edge=%s, animateBackwards=%s', (edge, animateBackwards, expectedTranslate) => {
    render(
      <DirectionalSlideOut edge={edge} animationDirection="vertical" animateBackwards={animateBackwards}>
        <div data-testid="row">row</div>
      </DirectionalSlideOut>,
    );

    expect(animateSpy).toHaveBeenCalledTimes(2);
    expect(animateSpy).toHaveBeenNthCalledWith(1, [{ opacity: 1 }, { opacity: 0 }], {
      duration: motionTokens.durationSlower,
      easing: motionTokens.curveDecelerateMax,
      delay: 0,
      fill: 'both',
    });
    expect(animateSpy).toHaveBeenNthCalledWith(2, [{ translate: '0px 0px' }, { translate: expectedTranslate }], {
      duration: motionTokens.durationSlower,
      easing: motionTokens.curveDecelerateMax,
      delay: 0,
      fill: 'forwards',
    });
  });

  it.each<['first' | 'last', AnimationDirection, boolean | undefined]>([
    ['first', 'vertical', undefined],
    ['first', 'vertical', true],
    ['last', 'vertical', false],
    ['first', 'horizontal', false],
    ['last', 'horizontal', true],
  ])(
    'does not animate when edge=%s, animationDirection=%s, animateBackwards=%s',
    (edge, animationDirection, animateBackwards) => {
      render(
        <DirectionalSlideOut edge={edge} animationDirection={animationDirection} animateBackwards={animateBackwards}>
          <div data-testid="row">row</div>
        </DirectionalSlideOut>,
      );

      expect(animateSpy).not.toHaveBeenCalled();
    },
  );
});
