import * as React from 'react';
import { act, render } from '@testing-library/react';
import { createMotionComponent, MotionBehaviourProvider, motionTokens } from '@fluentui/react-motion';
import type { MotionImperativeRef } from '@fluentui/react-motion';
import { Provider_unstable } from '@fluentui/react-shared-contexts';
import { Skeleton } from '../Skeleton/Skeleton';
import { SkeletonItem } from './SkeletonItem';
import { useSkeletonItemBase_unstable } from './useSkeletonItem';
import { renderSkeletonItem_unstable } from './renderSkeletonItem';
import { isConformant } from '../../testing/isConformant';

function createMockAnimation() {
  const anim = {
    persist: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    cancel: jest.fn(() => {
      anim.playState = 'idle';
      anim.oncancel?.();
    }),
    finish: jest.fn(() => {
      throw new Error('InvalidStateError: cannot finish infinite animation');
    }),
    playState: 'running' as AnimationPlayState,
    playbackRate: 1,
    onfinish: null as null | (() => void),
    oncancel: null as null | (() => void),
  };
  return anim;
}

describe('SkeletonItem', () => {
  isConformant({
    Component: SkeletonItem,
    displayName: 'SkeletonItem',
  });

  it('renders a default state', () => {
    const result = render(<SkeletonItem>Default SkeletonItem</SkeletonItem>);
    expect(result.container).toMatchSnapshot();
  });

  describe('skeletonMotion slot and WAAPI animations', () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const originalAnimate = Element.prototype.animate;
    let animateCalls: Array<{
      element: Element;
      keyframes: Keyframe[];
      options: KeyframeEffectOptions;
      animation: ReturnType<typeof createMockAnimation>;
    }>;

    beforeEach(() => {
      // Enable real WAAPI path inside useAnimateAtoms (non-test NODE_ENV uses Element.prototype.animate)
      process.env.NODE_ENV = 'production';
      animateCalls = [];
      Element.prototype.animate = jest.fn(function (
        this: Element,
        keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
        options?: number | KeyframeAnimationOptions,
      ) {
        const animation = createMockAnimation();
        animateCalls.push({
          element: this,
          keyframes: keyframes as Keyframe[],
          options: options as KeyframeEffectOptions,
          animation,
        });
        return animation as unknown as Animation;
      });
    });

    afterEach(() => {
      if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalNodeEnv;
      }
      Element.prototype.animate = originalAnimate;
    });

    it('animates the aria-hidden overlay span with default LTR wave keyframes and preserves root children', () => {
      const { container, getByTestId } = render(
        <SkeletonItem>
          <span data-testid="user-child">Custom content</span>
        </SkeletonItem>,
      );

      const rootEl = container.firstElementChild as HTMLElement;
      const overlayEl = rootEl.querySelector('[data-fui-skeleton-overlay]');

      expect(getByTestId('user-child')).toBeDefined();
      expect(overlayEl).not.toBeNull();
      expect(overlayEl?.getAttribute('aria-hidden')).toBe('true');
      expect(rootEl.lastElementChild).toBe(overlayEl);

      expect(animateCalls).toHaveLength(1);
      expect(animateCalls[0].element).toBe(overlayEl);
      expect(animateCalls[0].keyframes).toEqual([
        { transform: 'translateX(-100%)' },
        { transform: 'translateX(100%)' },
      ]);
      expect(animateCalls[0].options).toMatchObject({
        duration: 3000,
        easing: 'ease-in-out',
        iterations: Infinity,
      });
    });

    it('mirrors wave sweep direction in RTL', () => {
      render(
        <Provider_unstable value={{ dir: 'rtl', targetDocument: document }}>
          <SkeletonItem />
        </Provider_unstable>,
      );

      expect(animateCalls).toHaveLength(1);
      expect(animateCalls[0].keyframes).toEqual([
        { transform: 'translateX(100%)' },
        { transform: 'translateX(-100%)' },
      ]);
      expect(animateCalls[0].options).toMatchObject({
        duration: 3000,
        easing: 'ease-in-out',
        iterations: Infinity,
      });
    });

    it('animates pulse with per-interval keyframe easing and linear effect easing', () => {
      const { container } = render(
        <Skeleton animation="pulse">
          <SkeletonItem />
        </Skeleton>,
      );

      const overlayEl = container.querySelector('[data-fui-skeleton-overlay]');
      expect(overlayEl).not.toBeNull();

      expect(animateCalls).toHaveLength(1);
      expect(animateCalls[0].element).toBe(overlayEl);
      expect(animateCalls[0].keyframes).toEqual([
        { opacity: 1, easing: 'ease-in-out' },
        { opacity: 0.4, easing: 'ease-in-out' },
        { opacity: 1 },
      ]);
      expect(animateCalls[0].options).toMatchObject({
        duration: 1000,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
      });
    });

    it('accepts direct duration and easing params and imperativeRef controls for wave and pulse', () => {
      const waveRef = React.createRef<MotionImperativeRef>();
      const pulseRef = React.createRef<MotionImperativeRef>();

      render(
        <>
          <SkeletonItem
            animation="wave"
            skeletonMotion={{ duration: 1800, easing: motionTokens.curveLinear, imperativeRef: waveRef }}
          />
          <SkeletonItem
            animation="pulse"
            skeletonMotion={{ duration: 2000, easing: motionTokens.curveEasyEaseMax, imperativeRef: pulseRef }}
          />
        </>,
      );

      expect(animateCalls).toHaveLength(2);
      expect(animateCalls[0].options).toMatchObject({
        duration: 1800,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
      });
      expect(animateCalls[1].keyframes).toEqual([
        { opacity: 1, easing: motionTokens.curveEasyEaseMax },
        { opacity: 0.4, easing: motionTokens.curveEasyEaseMax },
        { opacity: 1 },
      ]);
      expect(animateCalls[1].options).toMatchObject({
        duration: 2000,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
      });

      waveRef.current?.setPlayState('paused');
      waveRef.current?.setPlaybackRate(0.5);
      expect(animateCalls[0].animation.pause).toHaveBeenCalledTimes(1);
      expect(animateCalls[0].animation.playbackRate).toBe(0.5);

      pulseRef.current?.setPlayState('paused');
      pulseRef.current?.setPlayState('running');
      expect(animateCalls[1].animation.pause).toHaveBeenCalledTimes(1);
      expect(animateCalls[1].animation.play).toHaveBeenCalledTimes(1);
    });

    it('reconfigures wave dir, duration, and easing without remounting root or losing imperative state', () => {
      const imperativeRef = React.createRef<MotionImperativeRef>();
      let childMountCount = 0;

      const TrackedChild = () => {
        React.useEffect(() => {
          childMountCount++;
        }, []);
        return <span data-testid="tracked-child" />;
      };

      const { container, rerender } = render(
        <Provider_unstable value={{ dir: 'ltr', targetDocument: document }}>
          <SkeletonItem skeletonMotion={{ duration: 3000, easing: 'ease-in-out', imperativeRef }}>
            <TrackedChild />
          </SkeletonItem>
        </Provider_unstable>,
      );

      const initialRootEl = container.firstElementChild;
      const initialOverlayEl = container.querySelector('[data-fui-skeleton-overlay]');
      expect(childMountCount).toBe(1);
      expect(animateCalls).toHaveLength(1);

      imperativeRef.current?.setPlaybackRate(0.25);
      imperativeRef.current?.setPlayState('paused');

      rerender(
        <Provider_unstable value={{ dir: 'rtl', targetDocument: document }}>
          <SkeletonItem skeletonMotion={{ duration: 1500, easing: motionTokens.curveLinear, imperativeRef }}>
            <TrackedChild />
          </SkeletonItem>
        </Provider_unstable>,
      );

      expect(container.firstElementChild).toBe(initialRootEl);
      expect(container.querySelector('[data-fui-skeleton-overlay]')).toBe(initialOverlayEl);
      expect(childMountCount).toBe(1);
      expect(animateCalls[0].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls).toHaveLength(2);
      expect(animateCalls[1].keyframes).toEqual([
        { transform: 'translateX(100%)' },
        { transform: 'translateX(-100%)' },
      ]);
      expect(animateCalls[1].options).toMatchObject({
        duration: 1500,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
      });
      expect(animateCalls[1].animation.playbackRate).toBe(0.25);
      expect(animateCalls[1].animation.pause).toHaveBeenCalledTimes(1);
    });

    it('reconfigures pulse params and dynamically switches between wave and pulse without remounting root', () => {
      const { container, rerender } = render(
        <SkeletonItem animation="pulse" skeletonMotion={{ duration: 1000, easing: 'ease-in-out' }} />,
      );

      const initialRootEl = container.firstElementChild;
      expect(animateCalls).toHaveLength(1);

      rerender(
        <SkeletonItem animation="pulse" skeletonMotion={{ duration: 2400, easing: motionTokens.curveEasyEaseMax }} />,
      );

      expect(container.firstElementChild).toBe(initialRootEl);
      expect(animateCalls[0].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls).toHaveLength(2);
      expect(animateCalls[1].options).toMatchObject({ duration: 2400 });
      expect(animateCalls[1].keyframes).toEqual([
        { opacity: 1, easing: motionTokens.curveEasyEaseMax },
        { opacity: 0.4, easing: motionTokens.curveEasyEaseMax },
        { opacity: 1 },
      ]);

      // Switch animation mode from pulse to wave without remounting root
      rerender(<SkeletonItem animation="wave" />);

      expect(container.firstElementChild).toBe(initialRootEl);
      expect(animateCalls[1].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls).toHaveLength(3);
      expect(animateCalls[2].keyframes).toEqual([
        { transform: 'translateX(-100%)' },
        { transform: 'translateX(100%)' },
      ]);
    });

    it('uses static non-filling keyframes under prefers-reduced-motion and reconfigures on live toggle', () => {
      const mediaListeners: Array<(event: MediaQueryListEvent) => void> = [];
      const targetDocument = {
        defaultView: {
          matchMedia: () =>
            ({
              matches: true,
              addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
                mediaListeners.push(cb);
              },
              removeEventListener: jest.fn(),
            } as unknown as MediaQueryList),
        },
      } as unknown as Document;

      render(
        <Provider_unstable value={{ dir: 'rtl', targetDocument }}>
          <SkeletonItem animation="wave" />
          <SkeletonItem animation="pulse" />
        </Provider_unstable>,
      );

      expect(animateCalls).toHaveLength(2);
      // RTL wave rests off-screen at translateX(100%) with fill: 'none'
      expect(animateCalls[0].keyframes).toEqual([{ transform: 'translateX(100%)' }, { transform: 'translateX(100%)' }]);
      expect(animateCalls[0].options).toMatchObject({ duration: 1, iterations: 1, fill: 'none' });

      // Pulse rests at opacity: 1 with fill: 'none'
      expect(animateCalls[1].keyframes).toEqual([{ opacity: 1 }, { opacity: 1 }]);
      expect(animateCalls[1].options).toMatchObject({ duration: 1, iterations: 1, fill: 'none' });

      // Live toggle off reduced motion reconfigures both to full infinite animations
      animateCalls.length = 0;
      act(() => {
        mediaListeners.forEach(cb => cb({ matches: false } as MediaQueryListEvent));
      });

      expect(animateCalls).toHaveLength(2);
      expect(animateCalls[0].keyframes).toEqual([
        { transform: 'translateX(100%)' },
        { transform: 'translateX(-100%)' },
      ]);
      expect(animateCalls[0].options).toMatchObject({ duration: 3000, iterations: Infinity });
      expect(animateCalls[1].keyframes).toEqual([
        { opacity: 1, easing: 'ease-in-out' },
        { opacity: 0.4, easing: 'ease-in-out' },
        { opacity: 1 },
      ]);
      expect(animateCalls[1].options).toMatchObject({ duration: 1000, iterations: Infinity });
    });

    it('mounts safely inside MotionBehaviourProvider value="skip" and resumes when toggled back to default', async () => {
      const onMotionFinish = jest.fn();
      const onMotionCancel = jest.fn();

      const { rerender } = render(
        <MotionBehaviourProvider value="skip">
          <SkeletonItem skeletonMotion={{ onMotionFinish, onMotionCancel }} />
        </MotionBehaviourProvider>,
      );

      await act(async () => {
        await new Promise<void>(process.nextTick);
      });

      expect(animateCalls).toHaveLength(1);
      expect(animateCalls[0].animation.finish).not.toHaveBeenCalled();
      expect(animateCalls[0].animation.cancel).toHaveBeenCalledTimes(1);
      expect(onMotionFinish).toHaveBeenCalledTimes(1);
      expect(onMotionCancel).not.toHaveBeenCalled();

      rerender(
        <MotionBehaviourProvider value="default">
          <SkeletonItem skeletonMotion={{ onMotionFinish, onMotionCancel }} />
        </MotionBehaviourProvider>,
      );

      expect(animateCalls).toHaveLength(2);
      expect(animateCalls[1].animation.cancel).not.toHaveBeenCalled();
      expect(animateCalls[1].options).toMatchObject({ duration: 3000, iterations: Infinity });
    });

    it('disables motion when skeletonMotion is null while preserving static overlay DOM structure', () => {
      const { container: waveNullContainer } = render(<SkeletonItem animation="wave" skeletonMotion={null} />);
      const { container: pulseNullContainer } = render(<SkeletonItem animation="pulse" skeletonMotion={null} />);
      const { container: translucentPulseNullContainer } = render(
        <SkeletonItem animation="pulse" appearance="translucent" skeletonMotion={null} />,
      );

      // motionSlot(null, ...) bypasses the motion component and renders the overlay span statically
      expect(animateCalls).toHaveLength(0);
      expect(waveNullContainer.querySelector('[data-fui-skeleton-overlay]')).not.toBeNull();
      expect(pulseNullContainer.querySelector('[data-fui-skeleton-overlay]')).not.toBeNull();
      expect(translucentPulseNullContainer.querySelector('[data-fui-skeleton-overlay]')).not.toBeNull();
    });

    it('supports replacing the motion component via slot children render function', () => {
      const CustomMotion = createMotionComponent({
        keyframes: [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }],
        duration: 750,
        iterations: Infinity,
      });

      const { container } = render(
        <SkeletonItem
          skeletonMotion={{
            children: (_, motionProps) => <CustomMotion {...motionProps} />,
          }}
        />,
      );

      const overlayEl = container.querySelector('[data-fui-skeleton-overlay]');
      expect(overlayEl).not.toBeNull();
      expect(animateCalls).toHaveLength(1);
      expect(animateCalls[0].element).toBe(overlayEl);
      expect(animateCalls[0].keyframes).toEqual([{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }]);
      expect(animateCalls[0].options).toMatchObject({ duration: 750, iterations: Infinity });
    });

    it('mounts and cleans up 100 SkeletonItems without error', () => {
      const { unmount } = render(
        <Skeleton>
          {Array.from({ length: 100 }, (_, index) => (
            <SkeletonItem key={index} />
          ))}
        </Skeleton>,
      );

      expect(animateCalls).toHaveLength(100);

      unmount();

      for (const call of animateCalls) {
        expect(call.animation.cancel).toHaveBeenCalledTimes(1);
      }
    });
  });
});

describe('SkeletonItem DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <SkeletonItem
        animation="pulse"
        appearance="translucent"
        shape="circle"
        size={32}
        skeletonMotion={{ duration: 1200 }}
      />,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual(['class']);
  });
});

describe('useSkeletonItemBase_unstable headless isolation', () => {
  it('renders root-only DOM with no skeletonMotion slot or overlay element', () => {
    const HeadlessSkeletonItem = () => {
      const state = useSkeletonItemBase_unstable({}, React.createRef());
      expect('skeletonMotion' in state).toBe(false);
      return renderSkeletonItem_unstable(state);
    };

    const { container } = render(<HeadlessSkeletonItem />);
    const rootEl = container.firstElementChild as HTMLElement;
    expect(rootEl).not.toBeNull();
    expect(rootEl.children).toHaveLength(0);
    expect(container.querySelector('[data-fui-skeleton-overlay]')).toBeNull();
  });
});
