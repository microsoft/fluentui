import { act, render } from '@testing-library/react';
import * as React from 'react';

import type { PresenceMotion, PresenceMotionFn } from '../types';
import type { PresenceComponent, PresenceComponentOptions } from './createPresenceComponent';
import { createPresenceComponent } from './createPresenceComponent';
import { createPresenceComponentVariant } from './createPresenceComponentVariant';
import { createMotionComponentVariant } from './createMotionComponentVariant';
import { PresenceGroupChildContext } from '../contexts/PresenceGroupChildContext';
import { MotionBehaviourProvider } from '../contexts/MotionBehaviourContext';

const enterKeyframes = [{ opacity: 0 }, { opacity: 1 }];
const exitKeyframes = [{ opacity: 1 }, { opacity: 0 }];
const options = { duration: 500 as const, fill: 'forwards' as const };

const motion: PresenceMotion = {
  enter: { keyframes: enterKeyframes, ...options },
  exit: { keyframes: exitKeyframes, ...options },
};

function createElementMock() {
  const finishMock = jest.fn();
  const animateMock = jest.fn().mockImplementation(() => ({
    cancel: jest.fn(),
    persist: jest.fn(),
    finish: finishMock,

    set onfinish(fn: () => void) {
      fn();
    },
    set oncancel(fn: () => void) {
      fn();
    },
  }));
  const ElementMock = React.forwardRef<{ animate: () => void }, { onRender?: () => void }>((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      animate: animateMock,
    }));

    props.onRender?.();

    return <div>ElementMock</div>;
  });

  return {
    animateMock,
    ElementMock,
    finishMock,
  };
}

describe('createPresenceComponent', () => {
  let hasAnimation: boolean;
  beforeEach(() => {
    if (!global.Animation) {
      hasAnimation = false;
      global.Animation = {
        // @ts-expect-error mock
        prototype: {
          persist: jest.fn(),
        },
      };
    } else {
      hasAnimation = true;
    }
  });

  afterEach(() => {
    if (!hasAnimation) {
      // @ts-expect-error mock
      delete global.Animation;
    }
  });

  describe('appear', () => {
    it('by default on initial mount applies styles immediately', () => {
      const onMotionFinish = jest.fn();
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock, finishMock } = createElementMock();

      render(
        <TestPresence onMotionFinish={onMotionFinish} visible>
          <ElementMock />
        </TestPresence>,
      );

      // Should be called with "enter" keyframes
      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);

      expect(finishMock).toHaveBeenCalledTimes(1);
      expect(onMotionFinish).toHaveBeenCalledTimes(0);
    });

    it('runs animation on mount when is "true"', async () => {
      const onMotionFinish = jest.fn();
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock, finishMock } = createElementMock();

      render(
        <TestPresence appear onMotionFinish={onMotionFinish} visible>
          <ElementMock />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);

      await act(async () => {
        await new Promise<void>(process.nextTick);
      });

      expect(finishMock).toHaveBeenCalledTimes(0);
      expect(onMotionFinish).toHaveBeenCalledTimes(1);
    });

    it('animates when is "true" (without .persist())', () => {
      // @ts-expect-error mock
      delete window.Animation.prototype.persist;
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence appear visible>
          <ElementMock />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, {
        ...options,
        duration: 500,
      });
    });

    describe('MotionBehaviourProvider', () => {
      it('finishes motion when wrapped in context with "skip" behaviour, but executes callbacks', async () => {
        const onMotionStart = jest.fn();
        const onMotionFinish = jest.fn();

        const TestPresence = createPresenceComponent(motion);
        const { finishMock, ElementMock } = createElementMock();

        const { queryByText } = render(
          <TestPresence appear onMotionStart={onMotionStart} onMotionFinish={onMotionFinish} visible>
            <ElementMock />
          </TestPresence>,
          { wrapper: ({ children }) => <MotionBehaviourProvider value="skip">{children}</MotionBehaviourProvider> },
        );

        await act(async () => {
          await new Promise<void>(process.nextTick);
        });

        expect(queryByText('ElementMock')).toBeTruthy();
        expect(finishMock).toHaveBeenCalledTimes(1);
        expect(onMotionStart).toHaveBeenCalledTimes(1);
        expect(onMotionFinish).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('onMotionStart', () => {
    describe('exit', () => {
      it('is not called on first render', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        render(
          <TestPresence onMotionStart={onMotionStart}>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(0);
      });

      it('is called when visible becomes false', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        const { rerender } = render(
          <TestPresence onMotionStart={onMotionStart} appear visible>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(1);
        expect(onMotionStart).toHaveBeenNthCalledWith(1, null, { direction: 'enter' });

        // ---

        rerender(
          <TestPresence onMotionStart={onMotionStart} appear visible={false}>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(2);
        expect(onMotionStart).toHaveBeenNthCalledWith(2, null, { direction: 'exit' });
      });
    });

    describe('enter', () => {
      it('is not called on first render without appear', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        render(
          <TestPresence onMotionStart={onMotionStart} visible>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(0);
      });

      it('is called on first render with appear', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        render(
          <TestPresence onMotionStart={onMotionStart} visible appear>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(1);
        expect(onMotionStart).toHaveBeenCalledWith(null, { direction: 'enter' });
      });

      it('is called when visible becomes true', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        const { rerender } = render(
          <TestPresence onMotionStart={onMotionStart} visible={false}>
            <ElementMock />
          </TestPresence>,
        );
        expect(onMotionStart).toHaveBeenCalledTimes(0);

        // ---

        rerender(
          <TestPresence onMotionStart={onMotionStart} visible>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(1);
        expect(onMotionStart).toHaveBeenNthCalledWith(1, null, { direction: 'enter' });
      });
    });
  });

  describe('onMotionFinish', () => {
    it('is not called on first render', () => {
      const onMotionFinish = jest.fn();
      const TestPresence = createPresenceComponent(motion);
      const { ElementMock } = createElementMock();

      render(
        <TestPresence onMotionFinish={onMotionFinish}>
          <ElementMock />
        </TestPresence>,
      );

      expect(onMotionFinish).toHaveBeenCalledTimes(0);
    });

    it('calls "onMotionFinish" when animation finishes', async () => {
      const onMotionFinish = jest.fn();
      const TestPresence = createPresenceComponent(motion);
      const { ElementMock } = createElementMock();

      const { rerender } = render(
        <TestPresence onMotionFinish={onMotionFinish} visible>
          <ElementMock />
        </TestPresence>,
      );

      await act(async () => {
        rerender(
          <TestPresence onMotionFinish={onMotionFinish} visible={false}>
            <ElementMock />
          </TestPresence>,
        );
      });

      expect(onMotionFinish).toHaveBeenCalledTimes(1);
      expect(onMotionFinish).toHaveBeenCalledWith(null, { direction: 'exit' });
    });
  });

  describe('visible', () => {
    it('animates when state changes', async () => {
      const onMotionFinish = jest.fn();
      const onRender = jest.fn();

      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock, finishMock } = createElementMock();

      const { rerender } = render(
        <TestPresence onMotionFinish={onMotionFinish} visible>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
      expect(finishMock).toHaveBeenCalledTimes(1);

      expect(onMotionFinish).toHaveBeenCalledTimes(0);
      expect(onRender).toHaveBeenCalledTimes(1);

      // ---

      jest.clearAllMocks();

      rerender(
        <TestPresence onMotionFinish={onMotionFinish} visible={false}>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
      expect(finishMock).not.toHaveBeenCalled();

      await act(async () => {
        await new Promise<void>(process.nextTick);
      });

      expect(onMotionFinish).toHaveBeenCalledTimes(1);
      expect(onRender).toHaveBeenCalledTimes(1);
    });

    it('calls ".finish()" on first mount when "visible" is "false"', () => {
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock, finishMock } = createElementMock();

      render(
        <TestPresence visible={false}>
          <ElementMock />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
      expect(finishMock).toHaveBeenCalled();
    });
  });

  describe('unmountOnExit', () => {
    it('unmounted when "visible" is "false"', () => {
      const TestPresence = createPresenceComponent(motion);
      const { queryByText } = render(
        <TestPresence visible={false} unmountOnExit>
          <div>ElementMock</div>
        </TestPresence>,
      );

      expect(queryByText('ElementMock')).toBe(null);
    });

    it('unmounts when state changes', async () => {
      const onMotionFinish = jest.fn();
      const onRender = jest.fn();

      const TestPresence = createPresenceComponent(motion);
      const { animateMock, finishMock, ElementMock } = createElementMock();

      const { rerender, queryByText } = render(
        <TestPresence onMotionFinish={onMotionFinish} visible unmountOnExit>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(queryByText('ElementMock')).toBeTruthy();

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
      expect(finishMock).toHaveBeenCalledTimes(1);

      expect(onMotionFinish).toHaveBeenCalledTimes(0);
      expect(onRender).toHaveBeenCalledTimes(1);

      // ---

      jest.clearAllMocks();

      await act(async () => {
        rerender(
          <TestPresence onMotionFinish={onMotionFinish} visible={false} unmountOnExit>
            <ElementMock onRender={onRender} />
          </TestPresence>,
        );
      });

      expect(queryByText('ElementMock')).toBe(null);

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
      expect(finishMock).toHaveBeenCalledTimes(0);

      expect(onMotionFinish).toHaveBeenCalledTimes(1);
      expect(onRender).toHaveBeenCalledTimes(1);
    });

    it('mounts when state changes', () => {
      const TestPresence = createPresenceComponent(motion);
      const onRender = jest.fn();
      const { animateMock, ElementMock } = createElementMock();

      const { rerender, queryByText } = render(
        <TestPresence visible={false} unmountOnExit>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(queryByText('ElementMock')).toBe(null);
      expect(animateMock).not.toHaveBeenCalled();
      expect(onRender).toHaveBeenCalledTimes(0);

      // ---

      jest.clearAllMocks();
      rerender(
        <TestPresence visible unmountOnExit>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(queryByText('ElementMock')).toBeTruthy();
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
      expect(onRender).toHaveBeenCalledTimes(1);
    });
  });

  describe('definitions', () => {
    it('supports functions as motion definitions', () => {
      const fnMotion = jest.fn().mockImplementation(() => motion);

      const TestPresence = createPresenceComponent(fnMotion);
      const { animateMock, ElementMock } = createElementMock();

      const { rerender } = render(
        <TestPresence visible>
          <ElementMock />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);

      // Is called to apply initial styles
      expect(fnMotion).toHaveBeenCalledTimes(1);

      // ---

      jest.clearAllMocks();

      rerender(
        <TestPresence visible={false}>
          <ElementMock />
        </TestPresence>,
      );

      expect(fnMotion).toHaveBeenCalledTimes(1);
      expect(fnMotion).toHaveBeenCalledWith({ element: { animate: animateMock } /* mock of html element */ });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
    });
  });

  describe('.In static method', () => {
    it('references the enter motion object', () => {
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence.In>
          <ElementMock />
        </TestPresence.In>,
      );

      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
    });

    it('references the enter motion function', () => {
      const fnMotion = jest.fn().mockImplementation(() => motion);
      const TestPresence = createPresenceComponent(fnMotion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence.In>
          <ElementMock />
        </TestPresence.In>,
      );

      expect(fnMotion).toHaveBeenCalledTimes(1);
      expect(fnMotion).toHaveBeenCalledWith({ element: { animate: animateMock } /* mock of html element */ });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
    });
  });

  describe('.Out static method', () => {
    it('references the exit motion object', () => {
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence.Out>
          <ElementMock />
        </TestPresence.Out>,
      );

      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
    });

    it('references the exit motion function', () => {
      const fnMotion = jest.fn().mockImplementation(() => motion);
      const TestPresence = createPresenceComponent(fnMotion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence.Out>
          <ElementMock />
        </TestPresence.Out>,
      );

      expect(fnMotion).toHaveBeenCalledTimes(1);
      expect(fnMotion).toHaveBeenCalledWith({ element: { animate: animateMock } /* mock of html element */ });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
    });
  });

  describe('directional parameter adapters and mergeParams', () => {
    type TemporalFadeParams = {
      fromOpacity?: number;
      inOpacity?: number;
      toOpacity?: number;
      duration?: number;
      exitDuration?: number;
      easing?: string;
      exitEasing?: string;
      delay?: number;
      exitDelay?: number;
    };
    type TemporalFadeInParams = {
      fromOpacity?: number;
      duration?: number;
      easing?: string;
      delay?: number;
    };
    type TemporalFadeOutParams = {
      toOpacity?: number;
      duration?: number;
      easing?: string;
      delay?: number;
    };

    const createTemporalFade = () => {
      const fadeFn = jest.fn(
        ({
          fromOpacity = 0,
          inOpacity = 1,
          toOpacity = fromOpacity,
          duration = 200,
          exitDuration = duration,
          easing = 'ease-out',
          exitEasing = easing,
          delay = 0,
          exitDelay = delay,
        }: { element: HTMLElement } & TemporalFadeParams): PresenceMotion => ({
          enter: { keyframes: [{ opacity: fromOpacity }, { opacity: inOpacity }], duration, easing, delay },
          exit: {
            keyframes: [{ opacity: inOpacity }, { opacity: toOpacity }],
            duration: exitDuration,
            easing: exitEasing,
            delay: exitDelay,
          },
        }),
      );

      const Fade = createPresenceComponent(fadeFn, {
        mapInParams: ({ fromOpacity, duration, easing, delay }: TemporalFadeInParams) => ({
          fromOpacity,
          duration,
          easing,
          delay,
        }),
        mapOutParams: ({ toOpacity, duration, easing, delay }: TemporalFadeOutParams) => ({
          toOpacity,
          exitDuration: duration,
          exitEasing: easing,
          exitDelay: delay,
        }),
      });

      return { Fade, fadeFn };
    };

    it('maps .In and .Out props with destructuring without masking variant defaults', () => {
      const { Fade } = createTemporalFade();
      const FadeSnappy = createPresenceComponentVariant(Fade, {
        fromOpacity: 0.2,
        toOpacity: 0.1,
        duration: 150,
        exitDuration: 100,
        easing: 'linear',
        exitEasing: 'ease-in',
        delay: 25,
        exitDelay: 10,
      });

      const { animateMock: inAnimate, ElementMock: InEl } = createElementMock();
      render(
        <FadeSnappy.In fromOpacity={0}>
          <InEl />
        </FadeSnappy.In>,
      );
      // Explicit 0 survives stripUndefined; omitted duration/easing/delay preserve variant defaults.
      expect(inAnimate).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 1 }], {
        duration: 150,
        easing: 'linear',
        delay: 25,
        fill: 'forwards',
      });

      const { animateMock: outAnimate, ElementMock: OutEl } = createElementMock();
      render(
        <FadeSnappy.Out duration={0}>
          <OutEl />
        </FadeSnappy.Out>,
      );
      // Single-axis .Out duration=0 maps to exitDuration=0; omitted toOpacity/easing/delay keep variant defaults.
      expect(outAnimate).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0.1 }], {
        duration: 0,
        easing: 'ease-in',
        delay: 10,
        fill: 'forwards',
      });

      // Explicit undefined on Root also preserves variant defaults (parity with .In/.Out).
      const { animateMock: rootAnimate, ElementMock: RootEl } = createElementMock();
      render(
        <FadeSnappy visible appear duration={undefined}>
          <RootEl />
        </FadeSnappy>,
      );
      expect(rootAnimate).toHaveBeenCalledWith([{ opacity: 0.2 }, { opacity: 1 }], {
        duration: 150,
        easing: 'linear',
        delay: 25,
        fill: 'forwards',
      });
    });

    it('gives strict runtime > motionVariant > presenceVariant precedence on .Out with createMotionComponentVariant', () => {
      const { Fade } = createTemporalFade();
      const FadeVariant = createPresenceComponentVariant(Fade, { duration: 250, exitDuration: 180 });
      const SlowOut = createMotionComponentVariant(FadeVariant.Out, { duration: 500 });

      const { animateMock: defaultOutAnimate, ElementMock: El1 } = createElementMock();
      render(
        <SlowOut>
          <El1 />
        </SlowOut>,
      );
      expect(defaultOutAnimate).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0 }], {
        duration: 500,
        easing: 'ease-out',
        delay: 0,
        fill: 'forwards',
      });

      const { animateMock: runtimeOutAnimate, ElementMock: El2 } = createElementMock();
      render(
        <SlowOut duration={300}>
          <El2 />
        </SlowOut>,
      );
      expect(runtimeOutAnimate).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0 }], {
        duration: 300,
        easing: 'ease-out',
        delay: 0,
        fill: 'forwards',
      });
    });

    it('drops unaccepted dynamic props on .In and .Out and never passes element to adapters', () => {
      const seenInArgs: unknown[] = [];
      const seenOutArgs: unknown[] = [];
      const fadeFn = jest.fn(
        ({
          fromOpacity = 0,
          toOpacity = fromOpacity,
          exitDuration = 200,
        }: { element: HTMLElement } & TemporalFadeParams) => ({
          enter: { keyframes: [{ opacity: fromOpacity }, { opacity: 1 }], duration: 200 },
          exit: { keyframes: [{ opacity: 1 }, { opacity: toOpacity }], duration: exitDuration },
        }),
      );

      const Fade = createPresenceComponent(fadeFn, {
        mapInParams: (params: TemporalFadeInParams) => {
          seenInArgs.push(params);
          return { fromOpacity: params.fromOpacity, duration: params.duration };
        },
        mapOutParams: (params: TemporalFadeOutParams) => {
          seenOutArgs.push(params);
          return { toOpacity: params.toOpacity, exitDuration: params.duration };
        },
      });
      const FadeVariant = createPresenceComponentVariant(Fade, { fromOpacity: 0.4, toOpacity: 0.2, exitDuration: 120 });

      const DynamicIn = FadeVariant.In as unknown as React.ComponentType<Record<string, unknown>>;
      const DynamicOut = FadeVariant.Out as unknown as React.ComponentType<Record<string, unknown>>;
      const { animateMock: inAnimate, ElementMock: InEl } = createElementMock();
      render(
        <DynamicIn toOpacity={0.9} exitDuration={999}>
          <InEl />
        </DynamicIn>,
      );
      expect(seenInArgs[0]).not.toHaveProperty('element');
      expect(inAnimate).toHaveBeenCalledWith([{ opacity: 0.4 }, { opacity: 1 }], { duration: 200, fill: 'forwards' });

      const { animateMock: outAnimate, ElementMock: OutEl } = createElementMock();
      render(
        <DynamicOut fromOpacity={0.9} exitDuration={999}>
          <OutEl />
        </DynamicOut>,
      );
      expect(seenOutArgs[0]).not.toHaveProperty('element');
      expect(outAnimate).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0.2 }], { duration: 120, fill: 'forwards' });
    });

    it('supports associative coupled multi-axis mergeParams (Slide pattern) across base, variants, .In, and .Out', () => {
      type SlideParams = {
        fromX?: string;
        fromY?: string;
        toX?: string;
        toY?: string;
        duration?: number;
        exitDuration?: number;
      };
      type SlideInParams = { fromX?: string; fromY?: string; duration?: number };
      type SlideOutParams = { toX?: string; toY?: string; duration?: number };

      const mergeSlideParams = jest.fn(
        (defaults: Partial<SlideParams>, overrides: Partial<SlideParams>): Partial<SlideParams> => {
          const result: Partial<SlideParams> = { ...defaults };
          for (const key of Object.keys(overrides) as (keyof SlideParams)[]) {
            if (overrides[key] !== undefined) {
              (result as Record<string, unknown>)[key] = overrides[key];
            }
          }
          if (overrides.fromX !== undefined || overrides.fromY !== undefined) {
            result.fromX = overrides.fromX ?? '0px';
            result.fromY = overrides.fromY ?? '0px';
          }
          if (overrides.toX !== undefined || overrides.toY !== undefined) {
            result.toX = overrides.toX ?? '0px';
            result.toY = overrides.toY ?? '0px';
          }
          return result;
        },
      );

      const slideFn: PresenceMotionFn<SlideParams> = ({
        fromX = '0px',
        fromY = '0px',
        toX = fromX,
        toY = fromY,
        duration = 200,
        exitDuration = duration,
      }) => ({
        enter: { keyframes: [{ translate: `${fromX} ${fromY}` }, { translate: '0px 0px' }], duration },
        exit: { keyframes: [{ translate: '0px 0px' }, { translate: `${toX} ${toY}` }], duration: exitDuration },
      });

      const Slide = createPresenceComponent(slideFn, {
        mapInParams: ({ fromX, fromY, duration }: SlideInParams) => ({ fromX, fromY, duration }),
        mapOutParams: ({ toX, toY, duration }: SlideOutParams) => ({ toX, toY, exitDuration: duration }),
        mergeParams: mergeSlideParams,
      });

      // Base component: authoring toX resets toY to '0px' instead of inheriting fromY='24px'.
      const { animateMock: baseExit, ElementMock: BaseEl } = createElementMock();
      const { rerender } = render(
        <Slide visible fromX="16px" fromY="24px" toX="32px">
          <BaseEl />
        </Slide>,
      );
      baseExit.mockClear();
      rerender(
        <Slide visible={false} fromX="16px" fromY="24px" toX="32px">
          <BaseEl />
        </Slide>,
      );
      expect(baseExit).toHaveBeenCalledWith([{ translate: '0px 0px' }, { translate: '32px 0px' }], {
        duration: 200,
        fill: 'forwards',
      });

      // Variant + nested variant: flatten defaults and prevent diagonal leakage on Root, .In, and .Out.
      const SlideDown = createPresenceComponentVariant(Slide, { fromY: '-20px' });
      const SlideDownRight = createPresenceComponentVariant(SlideDown, { fromX: '10px' });

      mergeSlideParams.mockClear();
      const { animateMock: nestedIn, ElementMock: NestedEl } = createElementMock();
      render(
        <SlideDownRight.In>
          <NestedEl />
        </SlideDownRight.In>,
      );
      // Flattened nested variant invokes mergeParams once at render time (not once per nesting layer).
      expect(mergeSlideParams).toHaveBeenCalledTimes(1);
      expect(nestedIn).toHaveBeenCalledWith([{ translate: '10px 0px' }, { translate: '0px 0px' }], {
        duration: 200,
        fill: 'forwards',
      });

      // .Out on SlideDown mirrors fromY='-20px' when omitted, and resets toY='0px' when toX is authored.
      const { animateMock: outMirror, ElementMock: MirrorEl } = createElementMock();
      render(
        <SlideDown.Out>
          <MirrorEl />
        </SlideDown.Out>,
      );
      expect(outMirror).toHaveBeenCalledWith([{ translate: '0px 0px' }, { translate: '0px -20px' }], {
        duration: 200,
        fill: 'forwards',
      });

      const { animateMock: outOverride, ElementMock: OverrideEl } = createElementMock();
      render(
        <SlideDown.Out toX="32px">
          <OverrideEl />
        </SlideDown.Out>,
      );
      expect(outOverride).toHaveBeenCalledWith([{ translate: '0px 0px' }, { translate: '32px 0px' }], {
        duration: 200,
        fill: 'forwards',
      });
    });

    it('snapshots options at creation time so post-call mutation has no effect', () => {
      const opts = {
        mapOutParams: ({ duration }: TemporalFadeOutParams) => ({ exitDuration: duration }),
      };
      const fadeFn: PresenceMotionFn<TemporalFadeParams> = ({ duration = 200, exitDuration = duration }) => ({
        enter: { keyframes: enterKeyframes, duration },
        exit: { keyframes: exitKeyframes, duration: exitDuration },
      });

      const Fade = createPresenceComponent(fadeFn, opts);
      opts.mapOutParams = () => ({ exitDuration: 9999 });

      const { animateMock, ElementMock } = createElementMock();
      render(
        <Fade.Out duration={123}>
          <ElementMock />
        </Fade.Out>,
      );
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, { duration: 123, fill: 'forwards' });
    });

    it('preserves compile-time directional narrowing and upcast compatibility', () => {
      const { Fade } = createTemporalFade();
      const FadeVariant = createPresenceComponentVariant(Fade, { duration: 150 });

      // Concrete directional PresenceComponent upcasts cleanly to 1-arg PresenceComponent<FullParams>.
      const upcastBase: PresenceComponent<TemporalFadeParams> = Fade;
      const upcastVariant: PresenceComponent<TemporalFadeParams> = FadeVariant;
      expect(upcastBase).toBe(Fade);
      expect(upcastVariant).toBe(FadeVariant);

      // Explicit single type argument without options remains backwards compatible.
      const Legacy = createPresenceComponent<TemporalFadeParams>(() => motion);
      const LegacyVariant = createPresenceComponentVariant<TemporalFadeParams>(Legacy, { duration: 150 });
      const legacyCheck: PresenceComponent<TemporalFadeParams> = Legacy;
      const legacyVariantCheck: PresenceComponent<TemporalFadeParams> = LegacyVariant;
      expect(legacyCheck).toBe(Legacy);
      expect(legacyVariantCheck).toBe(LegacyVariant);

      // Wrappers forwarding optional PresenceComponentOptions<P> or explicit undefined compile cleanly.
      const wrapPresence = (
        fn: PresenceMotionFn<TemporalFadeParams>,
        opts?: PresenceComponentOptions<TemporalFadeParams>,
      ): PresenceComponent<TemporalFadeParams> => createPresenceComponent(fn, opts);
      const ExplicitUndefined = createPresenceComponent<TemporalFadeParams>(() => motion, undefined);
      expect(wrapPresence(() => motion)).toBeDefined();
      expect(ExplicitUndefined).toBeDefined();

      // Custom directional type arguments cannot be claimed when options are omitted or may be undefined.
      type StrictParams = { duration: number };
      type RenamedInParams = { ms: number };
      const _invalidForwardingChecks = (
        fn: PresenceMotionFn<TemporalFadeParams>,
        strictFn: PresenceMotionFn<StrictParams>,
        maybeRenamedOpts?: PresenceComponentOptions<StrictParams, RenamedInParams>,
      ) => {
        // @ts-expect-error cannot supply custom directional type args without options
        createPresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>(fn);
        // @ts-expect-error cannot supply custom directional type args with undefined options
        createPresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>(fn, undefined);
        // @ts-expect-error cannot forward optional incompatible directional options without narrowing
        createPresenceComponent(strictFn, maybeRenamedOpts);
      };
      expect(_invalidForwardingChecks).toBeDefined();

      // Negative compile-time checks for directional prop narrowing (not rendered).
      const _typeChecks = () => (
        <>
          {/* @ts-expect-error .In does not accept toOpacity */}
          <Fade.In toOpacity={0}>
            <div />
          </Fade.In>
          {/* @ts-expect-error .In does not accept exitDuration */}
          <Fade.In exitDuration={100}>
            <div />
          </Fade.In>
          {/* @ts-expect-error .Out does not accept fromOpacity */}
          <Fade.Out fromOpacity={0}>
            <div />
          </Fade.Out>
          {/* @ts-expect-error .Out does not accept exitDuration */}
          <Fade.Out exitDuration={100}>
            <div />
          </Fade.Out>
          {/* @ts-expect-error Variant preserves .Out narrowing */}
          <FadeVariant.Out fromOpacity={0}>
            <div />
          </FadeVariant.Out>
        </>
      );
      expect(_typeChecks).toBeDefined();
    });

    it('normalizes own undefined keys consistently across configured base and empty variant, while preserving legacy passthrough', () => {
      type InspectParams = { duration?: number; easing?: string; delay?: number };
      const observed: Record<string, unknown>[] = [];
      const recordFn: PresenceMotionFn<InspectParams> = ({ element: _element, ...rest }) => {
        observed.push(rest);
        return motion;
      };

      // Configured with mapInParams only (no mergeParams): Root and unadapted .Out strip own undefined keys,
      // matching createPresenceComponentVariant(Base, {}) while keeping defined falsy values (0, "").
      const WithInOnly = createPresenceComponent(recordFn, {
        mapInParams: ({ duration, easing }: Pick<InspectParams, 'duration' | 'easing'>) => ({ duration, easing }),
      });
      const EmptyVariant = createPresenceComponentVariant(WithInOnly, {});

      for (const Comp of [WithInOnly, EmptyVariant]) {
        observed.length = 0;
        const { ElementMock: RootEl } = createElementMock();
        render(
          <Comp visible duration={undefined} delay={0} easing="">
            <RootEl />
          </Comp>,
        );
        expect('duration' in observed[0]).toBe(false);
        expect(observed[0]).toEqual({ delay: 0, easing: '' });

        observed.length = 0;
        const { ElementMock: OutEl } = createElementMock();
        render(
          <Comp.Out duration={undefined} delay={0} easing="">
            <OutEl />
          </Comp.Out>,
        );
        expect('duration' in observed[0]).toBe(false);
        expect(observed[0]).toEqual({ delay: 0, easing: '' });
      }

      // Configured with empty options object {}: Root, .In, and .Out all normalize own undefined keys.
      const WithEmptyOpts = createPresenceComponent(recordFn, {});
      observed.length = 0;
      const { ElementMock: EmptyRootEl } = createElementMock();
      render(
        <WithEmptyOpts visible duration={undefined} delay={0}>
          <EmptyRootEl />
        </WithEmptyOpts>,
      );
      expect('duration' in observed[0]).toBe(false);
      expect(observed[0]).toEqual({ delay: 0 });

      // Legacy no-options and explicit undefined preserve own undefined keys for backwards compatibility.
      for (const LegacyComp of [createPresenceComponent(recordFn), createPresenceComponent(recordFn, undefined)]) {
        observed.length = 0;
        const { ElementMock: LegacyRootEl } = createElementMock();
        render(
          <LegacyComp visible duration={undefined} delay={0}>
            <LegacyRootEl />
          </LegacyComp>,
        );
        expect('duration' in observed[0]).toBe(true);
        expect(observed[0].duration).toBeUndefined();
        expect(observed[0].delay).toBe(0);

        observed.length = 0;
        const { ElementMock: LegacyOutEl } = createElementMock();
        render(
          <LegacyComp.Out duration={undefined} delay={0}>
            <LegacyOutEl />
          </LegacyComp.Out>,
        );
        expect('duration' in observed[0]).toBe(true);
        expect(observed[0].duration).toBeUndefined();
      }
    });
  });
});

describe('PresenceGroupChildContext', () => {
  it('calls "onExit" when "visible" changes to "false"', async () => {
    const onExit = jest.fn();
    const TestPresence = createPresenceComponent(motion);
    const { ElementMock } = createElementMock();

    const Wrapper: React.FC<{ children: React.ReactNode; visible: boolean }> = ({ children, visible }) => (
      <PresenceGroupChildContext.Provider value={{ appear: false, onExit, visible, unmountOnExit: true }}>
        {children}
      </PresenceGroupChildContext.Provider>
    );

    const { queryByText, rerender } = render(
      <Wrapper visible>
        <TestPresence>
          <ElementMock />
        </TestPresence>
      </Wrapper>,
    );

    expect(queryByText('ElementMock')).toBeTruthy();
    expect(onExit).toHaveBeenCalledTimes(0);

    // ---

    await act(async () => {
      rerender(
        <Wrapper visible={false}>
          <TestPresence>
            <ElementMock />
          </TestPresence>
        </Wrapper>,
      );
    });

    expect(queryByText('ElementMock')).toBe(null);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
