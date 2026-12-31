import * as React from 'react';
import { act, render } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { MotionBehaviourProvider, motionTokens } from '@fluentui/react-motion';
import type { MotionImperativeRef } from '@fluentui/react-motion';
import { Provider_unstable } from '@fluentui/react-shared-contexts';
import { Spinner } from './Spinner';
import { isConformant } from '../../testing/isConformant';
import { useSpinnerBase_unstable } from './useSpinner';
import { renderSpinner_unstable } from './renderSpinner';
import { spinnerClassNames } from './useSpinnerStyles.styles';

function createMockAnimation() {
  const anim = {
    persist: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    cancel: jest.fn(() => {
      anim.oncancel?.();
    }),
    finish: jest.fn(() => {
      throw new Error('InvalidStateError: cannot finish infinite animation');
    }),
    playbackRate: 1,
    onfinish: null as null | (() => void),
    oncancel: null as null | (() => void),
  };
  return anim;
}

describe('Spinner', () => {
  isConformant({
    Component: Spinner,
    displayName: 'Spinner',
    testOptions: {
      'has-static-classnames': [
        {
          props: {
            label: 'Test Label',
          },
        },
      ],
    },
  });

  it('has role progressbar', () => {
    const result = render(<Spinner label="Default Spinner" />);
    expect(result.queryByRole('progressbar')).toBeDefined();
  });

  it('renders Spinner with a label', () => {
    const result = render(<Spinner label="Loading" />);
    expect(result.getByText('Loading')).toBeDefined();
    expect(result.getByRole('progressbar')).toBeDefined();
  });

  it('doesnt render svg when slot is null', () => {
    const result = render(<Spinner spinner={null} />);
    expect(result.container.getElementsByClassName('fui-Spinner__Progressbar')).toBeNull;
  });

  it('doesnt render svg when spinner styles is overridden', () => {
    const testId = 'test-id';
    const result = render(<Spinner id={testId} spinner={{ style: { visibility: 'hidden' } }} />);
    expect(result.getByRole('progressbar').getAttribute('id')).toEqual('test-id');
  });

  it('doesnt render Spinner or its label instantaneously when delay is added', () => {
    const result = render(<Spinner delay={1000} />);
    expect(result.container.getElementsByClassName('fui-Spinner__Progressbar')).toBeNull;
    expect(result.container.getElementsByClassName('fui-Spinner__label')).toBeNull;
  });

  it('renders span as a root slot tag', () => {
    const result = render(<Spinner as="span" />);
    expect(result.getByRole('progressbar').tagName).toBe('SPAN');
  });

  describe('spinnerMotion slot and WAAPI animations', () => {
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

    it('renders default lead and trail arc spans inside spinnerTail and animates all 4 elements with per-keyframe easing', () => {
      const { container } = render(<Spinner />);
      const spinnerEl = container.querySelector(`.${spinnerClassNames.spinner}`);
      const tailEl = container.querySelector(`.${spinnerClassNames.spinnerTail}`);
      const leadArcEl = container.querySelector('[data-fui-spinner-arc="lead"]');
      const trailArcEl = container.querySelector('[data-fui-spinner-arc="trail"]');

      expect(spinnerEl).not.toBeNull();
      expect(tailEl).not.toBeNull();
      expect(leadArcEl).not.toBeNull();
      expect(trailArcEl).not.toBeNull();

      expect(animateCalls).toHaveLength(4);
      expect(animateCalls[0].element).toBe(spinnerEl);
      expect(animateCalls[0].keyframes).toEqual([{ rotate: '0deg' }, { rotate: '360deg' }]);
      expect(animateCalls[0].options).toMatchObject({
        duration: 1500,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
      });

      expect(animateCalls[1].element).toBe(tailEl);
      expect(animateCalls[1].keyframes).toEqual([
        { rotate: '-135deg', easing: motionTokens.curveEasyEase },
        { rotate: '0deg', easing: motionTokens.curveEasyEase },
        { rotate: '225deg' },
      ]);
      expect(animateCalls[1].options).toMatchObject({
        duration: 1500,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
      });

      expect(animateCalls[2].element).toBe(leadArcEl);
      expect(animateCalls[2].keyframes).toEqual([
        { rotate: '0deg', easing: motionTokens.curveEasyEase },
        { rotate: '105deg', easing: motionTokens.curveEasyEase },
        { rotate: '0deg' },
      ]);

      expect(animateCalls[3].element).toBe(trailArcEl);
      expect(animateCalls[3].keyframes).toEqual([
        { rotate: '0deg', easing: motionTokens.curveEasyEase },
        { rotate: '225deg', easing: motionTokens.curveEasyEase },
        { rotate: '0deg' },
      ]);
    });

    it('negates rotation angles in RTL direction', () => {
      render(
        <Provider_unstable value={{ dir: 'rtl', targetDocument: document }}>
          <Spinner />
        </Provider_unstable>,
      );

      expect(animateCalls).toHaveLength(4);
      expect(animateCalls[0].keyframes).toEqual([{ rotate: '0deg' }, { rotate: '-360deg' }]);
      expect(animateCalls[1].keyframes).toEqual([
        { rotate: '135deg', easing: motionTokens.curveEasyEase },
        { rotate: '0deg', easing: motionTokens.curveEasyEase },
        { rotate: '-225deg' },
      ]);
      expect(animateCalls[2].keyframes).toEqual([
        { rotate: '0deg', easing: motionTokens.curveEasyEase },
        { rotate: '-105deg', easing: motionTokens.curveEasyEase },
        { rotate: '0deg' },
      ]);
      expect(animateCalls[3].keyframes).toEqual([
        { rotate: '0deg', easing: motionTokens.curveEasyEase },
        { rotate: '-225deg', easing: motionTokens.curveEasyEase },
        { rotate: '0deg' },
      ]);
    });

    it('uses 0deg static keyframes for tail and arcs in reduced motion and reconfigures on live preference change', () => {
      let mediaChangeListener: ((event: MediaQueryListEvent) => void) | undefined;
      const targetDocument = {
        defaultView: {
          matchMedia: () =>
            ({
              matches: true,
              addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
                mediaChangeListener = cb;
              },
              removeEventListener: jest.fn(),
            } as unknown as MediaQueryList),
        },
      } as unknown as Document;

      render(
        <Provider_unstable value={{ dir: 'ltr', targetDocument }}>
          <Spinner />
        </Provider_unstable>,
      );

      expect(animateCalls).toHaveLength(4);
      // Outer ring rotates slowly (1800ms)
      expect(animateCalls[0].keyframes).toEqual([{ rotate: '0deg' }, { rotate: '360deg' }]);
      expect(animateCalls[0].options).toMatchObject({ duration: 1800, iterations: Infinity });
      // Tail and arcs stay at 0deg (not 225deg)
      for (const call of animateCalls.slice(1)) {
        expect(call.keyframes).toEqual([{ rotate: '0deg' }, { rotate: '0deg' }]);
        expect(call.options).toMatchObject({ duration: 1, iterations: 1 });
      }

      // Live toggle off reduced motion reconfigures back to full pulsing animation
      animateCalls.length = 0;
      act(() => {
        mediaChangeListener?.({ matches: false } as MediaQueryListEvent);
      });

      expect(animateCalls).toHaveLength(4);
      expect(animateCalls[0].options).toMatchObject({ duration: 1500, iterations: Infinity });
      expect(animateCalls[1].keyframes).toEqual([
        { rotate: '-135deg', easing: motionTokens.curveEasyEase },
        { rotate: '0deg', easing: motionTokens.curveEasyEase },
        { rotate: '225deg' },
      ]);
      expect(animateCalls[1].options).toMatchObject({ duration: 1500, iterations: Infinity });
    });

    it('mounts safely inside MotionBehaviourProvider value="skip" without throwing on infinite animations', async () => {
      const onMotionFinish = jest.fn();
      const onMotionCancel = jest.fn();

      render(
        <MotionBehaviourProvider value="skip">
          <Spinner spinnerMotion={{ onMotionFinish, onMotionCancel }} />
        </MotionBehaviourProvider>,
      );

      await act(async () => {
        await new Promise<void>(process.nextTick);
      });

      expect(animateCalls).toHaveLength(4);
      for (const call of animateCalls) {
        expect(call.animation.finish).not.toHaveBeenCalled();
        expect(call.animation.cancel).toHaveBeenCalledTimes(1);
      }
      expect(onMotionFinish).toHaveBeenCalledTimes(1);
      expect(onMotionCancel).not.toHaveBeenCalled();
    });

    it('accepts direct duration and easing params on spinnerMotion and controls all 4 animations via imperativeRef', () => {
      const imperativeRef = React.createRef<MotionImperativeRef>();

      render(
        <Spinner
          spinnerMotion={{
            duration: 3000,
            easing: motionTokens.curveEasyEaseMax,
            imperativeRef,
          }}
        />,
      );

      expect(animateCalls).toHaveLength(4);
      expect(animateCalls[0].options).toMatchObject({ duration: 3000, easing: motionTokens.curveLinear });
      expect(animateCalls[1].keyframes).toEqual([
        { rotate: '-135deg', easing: motionTokens.curveEasyEaseMax },
        { rotate: '0deg', easing: motionTokens.curveEasyEaseMax },
        { rotate: '225deg' },
      ]);
      expect(animateCalls[1].options).toMatchObject({ duration: 3000 });

      imperativeRef.current?.setPlayState('paused');
      imperativeRef.current?.setPlaybackRate(0.5);
      for (const call of animateCalls) {
        expect(call.animation.pause).toHaveBeenCalledTimes(1);
        expect(call.animation.playbackRate).toBe(0.5);
      }
    });

    it('disables motion when spinnerMotion is null while preserving DOM structure', () => {
      const { container } = render(<Spinner spinnerMotion={null} />);

      expect(animateCalls).toHaveLength(0);
      expect(container.querySelector(`.${spinnerClassNames.spinner}`)).not.toBeNull();
      expect(container.querySelector(`.${spinnerClassNames.spinnerTail}`)).not.toBeNull();
      expect(container.querySelectorAll('[data-fui-spinner-arc]')).toHaveLength(2);
    });

    it('preserves custom spinnerTail children without injecting default arc spans', () => {
      const { container, getByTestId } = render(
        <Spinner spinnerTail={{ children: <svg data-testid="custom-tail-icon" /> }} />,
      );

      expect(getByTestId('custom-tail-icon')).toBeDefined();
      expect(container.querySelectorAll('[data-fui-spinner-arc]')).toHaveLength(0);
      // Only outer spinner and spinnerTail are animated; missing arc spans are omitted cleanly
      expect(animateCalls).toHaveLength(2);
    });

    it('does not render spinner or start animations when shouldRenderSpinner is false (delay)', () => {
      const { container } = render(<Spinner delay={5000} />);

      expect(container.querySelector(`.${spinnerClassNames.spinner}`)).toBeNull();
      expect(container.querySelectorAll('[data-fui-spinner-arc]')).toHaveLength(0);
      expect(animateCalls).toHaveLength(0);
    });

    it('reconfigures dir, duration, and easing without remounting spinner DOM or losing imperative state', () => {
      const imperativeRef = React.createRef<MotionImperativeRef>();
      let childMountCount = 0;

      const TrackedTailChild = () => {
        React.useEffect(() => {
          childMountCount++;
        }, []);
        return <span data-testid="tracked-tail" />;
      };

      const { container, rerender } = render(
        <Provider_unstable value={{ dir: 'ltr' }}>
          <Spinner
            spinnerMotion={{ duration: 1500, easing: motionTokens.curveEasyEase, imperativeRef }}
            spinnerTail={{ children: <TrackedTailChild /> }}
          />
        </Provider_unstable>,
      );

      const initialSpinnerEl = container.querySelector(`.${spinnerClassNames.spinner}`);
      expect(childMountCount).toBe(1);
      expect(animateCalls).toHaveLength(2);

      imperativeRef.current?.setPlaybackRate(0.5);
      imperativeRef.current?.setPlayState('paused');

      rerender(
        <Provider_unstable value={{ dir: 'rtl' }}>
          <Spinner
            spinnerMotion={{ duration: 3000, easing: motionTokens.curveEasyEaseMax, imperativeRef }}
            spinnerTail={{ children: <TrackedTailChild /> }}
          />
        </Provider_unstable>,
      );

      expect(container.querySelector(`.${spinnerClassNames.spinner}`)).toBe(initialSpinnerEl);
      expect(childMountCount).toBe(1);
      // Previous 2 animations cancelled, 2 new animations started with RTL angles, 3000ms, and preserved imperative state
      expect(animateCalls[0].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls[1].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls).toHaveLength(4);
      expect(animateCalls[2].keyframes).toEqual([{ rotate: '0deg' }, { rotate: '-360deg' }]);
      expect(animateCalls[2].options).toMatchObject({ duration: 3000 });
      expect(animateCalls[2].animation.playbackRate).toBe(0.5);
      expect(animateCalls[2].animation.pause).toHaveBeenCalledTimes(1);
      expect(animateCalls[3].keyframes).toEqual([
        { rotate: '135deg', easing: motionTokens.curveEasyEaseMax },
        { rotate: '0deg', easing: motionTokens.curveEasyEaseMax },
        { rotate: '-225deg' },
      ]);
      expect(animateCalls[3].animation.playbackRate).toBe(0.5);
      expect(animateCalls[3].animation.pause).toHaveBeenCalledTimes(1);
    });

    it('animates all 4 elements with pass-through and wrapped spinner/spinnerTail slot render functions', () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      const spinnerRef = React.createRef<HTMLSpanElement>();
      const tailRef = React.createRef<HTMLSpanElement>();

      const { container } = render(
        <Spinner
          spinner={{
            ref: spinnerRef,
            children: (Component: React.ElementType, props: React.ComponentPropsWithRef<'span'>) => (
              <div data-testid="spinner-wrapper">
                <Component {...props} />
              </div>
            ),
          }}
          spinnerTail={{
            ref: tailRef,
            children: (Component: React.ElementType, props: React.ComponentPropsWithRef<'span'>) => (
              <div data-testid="tail-wrapper">
                <Component {...props} />
              </div>
            ),
          }}
        />,
      );

      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();

      const leadArcEl = container.querySelector('[data-fui-spinner-arc="lead"]');
      const trailArcEl = container.querySelector('[data-fui-spinner-arc="trail"]');

      expect(spinnerRef.current).not.toBeNull();
      expect(tailRef.current).not.toBeNull();
      expect(leadArcEl).not.toBeNull();
      expect(trailArcEl).not.toBeNull();

      expect(animateCalls).toHaveLength(4);
      expect(animateCalls.map(call => call.element)).toEqual([
        spinnerRef.current,
        tailRef.current,
        leadArcEl,
        trailArcEl,
      ]);
    });

    it('rebinds animations when spinnerTail children dynamically switch between custom content and default arcs', () => {
      const { container, rerender } = render(<Spinner spinnerTail={{ children: <svg data-testid="custom-tail" /> }} />);

      expect(animateCalls).toHaveLength(2);
      expect(container.querySelectorAll('[data-fui-spinner-arc]')).toHaveLength(0);

      // Switch back to default arcs without remounting Spinner
      rerender(<Spinner />);

      const leadArcEl = container.querySelector('[data-fui-spinner-arc="lead"]');
      const trailArcEl = container.querySelector('[data-fui-spinner-arc="trail"]');
      expect(leadArcEl).not.toBeNull();
      expect(trailArcEl).not.toBeNull();

      // Previous 2 animations cancelled; 4 new animations bound including newly mounted arc spans
      expect(animateCalls[0].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls[1].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls).toHaveLength(6);
      expect(animateCalls.slice(2).map(call => call.element)).toContain(leadArcEl);
      expect(animateCalls.slice(2).map(call => call.element)).toContain(trailArcEl);

      // Switch back to custom content; arc animations are cancelled cleanly
      rerender(<Spinner spinnerTail={{ children: <svg data-testid="custom-tail-2" /> }} />);
      expect(animateCalls[4].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls[5].animation.cancel).toHaveBeenCalledTimes(1);
      expect(animateCalls).toHaveLength(8);
    });
  });
});

describe('Spinner DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <Spinner appearance="inverted" delay={0} label="Loading" labelPosition="below" size="large" />,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual([
      'aria-labelledby',
      'class',
      'role',
    ]);
  });
});

describe('useSpinnerBase_unstable base hook', () => {
  it('does not forward component props to the root slot', () => {
    const { result } = renderHook(() =>
      useSpinnerBase_unstable(
        { delay: 10, label: 'Loading', labelPosition: 'below', spinner: {}, spinnerTail: {} },
        React.createRef(),
      ),
    );

    expect(result.current.root).not.toHaveProperty('delay');
    expect(result.current.root).not.toHaveProperty('label');
    expect(result.current.root).not.toHaveProperty('labelPosition');
    expect(result.current.root).not.toHaveProperty('spinner');
    expect(result.current.root).not.toHaveProperty('spinnerTail');
  });

  it('keeps headless Spinner free of spinnerMotion and default arc spans', () => {
    const HeadlessSpinner = () => {
      const state = useSpinnerBase_unstable(
        { spinnerTail: { children: <span data-testid="headless-tail" /> } },
        React.createRef(),
      );
      return renderSpinner_unstable(state);
    };

    const { container, getByTestId } = render(<HeadlessSpinner />);
    expect(getByTestId('headless-tail')).toBeDefined();
    expect(container.querySelectorAll('[data-fui-spinner-arc]')).toHaveLength(0);
  });
});
