import { act, renderHook } from '@testing-library/react-hooks';

import type { AtomMotion } from '../types';
import { DEFAULT_ANIMATION_OPTIONS, shouldPersistEndKeyframe, useAnimateAtoms } from './useAnimateAtoms';

function createElementMock() {
  const animate = jest.fn().mockReturnValue({
    persist: jest.fn(),
  });

  return [{ animate } as unknown as HTMLElement, animate] as const;
}

function createNullElementMock() {
  const animate = jest.fn().mockReturnValue(null);

  return [{ animate } as unknown as HTMLElement, animate] as const;
}

function createErrorElementMock() {
  const animate = jest.fn().mockImplementation(() => {
    throw new Error('Animation error');
  });

  return [{ animate } as unknown as HTMLElement, animate] as const;
}

const DEFAULT_KEYFRAMES = [{ transform: 'rotate(0)' }, { transform: 'rotate(180deg)' }];
const REDUCED_MOTION_KEYFRAMES = [{ opacity: 0 }, { opacity: 1 }];

describe('useAnimateAtoms', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    // We set production environment to avoid testing the mock implementation
    process.env.NODE_ENV = 'production';
  });

  afterEach(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  it('should return a function', () => {
    const { result } = renderHook(() => useAnimateAtoms());

    expect(result.current).toBeInstanceOf(Function);
  });

  describe('reduce motion', () => {
    it('calls ".animate()" with regular motion', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const [element, animateMock] = createElementMock();
      const motion: AtomMotion = { keyframes: DEFAULT_KEYFRAMES };

      result.current(element, motion, { isReducedMotion: false });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(DEFAULT_KEYFRAMES, { ...DEFAULT_ANIMATION_OPTIONS });
    });

    it('calls ".animate()" with shortened duration (1ms) when reduced motion is enabled', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const [element, animateMock] = createElementMock();
      const motion: AtomMotion = { keyframes: DEFAULT_KEYFRAMES };

      result.current(element, motion, { isReducedMotion: true });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(DEFAULT_KEYFRAMES, { ...DEFAULT_ANIMATION_OPTIONS, duration: 1 });
    });

    it('calls ".animate()" with specified reduced motion keyframes when reduced motion is enabled', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const [element, animateMock] = createElementMock();
      const motion: AtomMotion = {
        keyframes: DEFAULT_KEYFRAMES,
        reducedMotion: { keyframes: REDUCED_MOTION_KEYFRAMES },
      };

      result.current(element, motion, { isReducedMotion: true });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(REDUCED_MOTION_KEYFRAMES, { ...DEFAULT_ANIMATION_OPTIONS });
    });

    it('calls ".animate()" with specified reduced motion params when reduced motion is enabled', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const [element, animateMock] = createElementMock();
      const motion: AtomMotion = {
        keyframes: DEFAULT_KEYFRAMES,
        reducedMotion: { duration: 100, easing: 'linear' },
      };

      result.current(element, motion, { isReducedMotion: true });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(DEFAULT_KEYFRAMES, {
        ...DEFAULT_ANIMATION_OPTIONS,
        easing: 'linear',
        duration: 100,
      });
    });
  });

  // See: https://github.com/microsoft/fluentui/issues/33902
  describe('error handling', () => {
    it('handle "element.animate()" returning null', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const [element, animateMock] = createNullElementMock();
      const motion: AtomMotion = {
        keyframes: DEFAULT_KEYFRAMES,
        reducedMotion: { duration: 100, easing: 'linear' },
      };

      const handle = result.current(element, motion, { isReducedMotion: false });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveReturnedWith(null);
      expect(handle).toBeDefined();
    });

    it('handles "element.animate()" throwing an error', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const [element, animateMock] = createErrorElementMock();
      const motion: AtomMotion = {
        keyframes: DEFAULT_KEYFRAMES,
        reducedMotion: { duration: 100, easing: 'linear' },
      };

      const handle = result.current(element, motion, { isReducedMotion: false });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toThrow();
      expect(handle).toBeDefined();
    });
  });

  describe('no-persist end-keyframe fallback', () => {
    it('applies inline end styles for untargeted atoms only when effective fill is "forwards" or "both"', () => {
      expect(shouldPersistEndKeyframe('forwards')).toBe(true);
      expect(shouldPersistEndKeyframe('both')).toBe(true);
      expect(shouldPersistEndKeyframe('backwards')).toBe(false);
      expect(shouldPersistEndKeyframe('none')).toBe(false);
      expect(shouldPersistEndKeyframe('auto')).toBe(false);
      expect(shouldPersistEndKeyframe(undefined)).toBe(false);

      const originalAnimation = window.Animation;
      try {
        (window as unknown as { Animation?: unknown }).Animation = undefined;

        const { result } = renderHook(() => useAnimateAtoms());

        const nonPersistingFills: FillMode[] = ['none', 'backwards', 'auto'];
        for (const fill of nonPersistingFills) {
          const rootStyle: Record<string, string> = {};
          const rootElement = {
            animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
            style: rootStyle,
          } as unknown as HTMLElement;
          result.current(rootElement, { keyframes: DEFAULT_KEYFRAMES, fill }, { isReducedMotion: false });
          expect(rootStyle).toEqual({});
        }

        const persistingFills: FillMode[] = ['forwards', 'both'];
        for (const fill of persistingFills) {
          const rootStyle: Record<string, string> = {};
          const rootElement = {
            animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
            style: rootStyle,
          } as unknown as HTMLElement;
          result.current(rootElement, { keyframes: DEFAULT_KEYFRAMES, fill }, { isReducedMotion: false });
          expect(rootStyle).toEqual({ transform: 'rotate(180deg)' });
        }

        // Omitted fill inherits DEFAULT_ANIMATION_OPTIONS.fill ('forwards') and persists.
        const omittedFillStyle: Record<string, string> = {};
        const omittedFillRoot = {
          animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
          style: omittedFillStyle,
        } as unknown as HTMLElement;
        result.current(omittedFillRoot, { keyframes: DEFAULT_KEYFRAMES }, { isReducedMotion: false });
        expect(omittedFillStyle).toEqual({ transform: 'rotate(180deg)' });

        // reducedMotion.fill overrides the effective fill mode.
        const reducedNoneStyle: Record<string, string> = {};
        const reducedNoneRoot = {
          animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
          style: reducedNoneStyle,
        } as unknown as HTMLElement;
        result.current(
          reducedNoneRoot,
          { keyframes: DEFAULT_KEYFRAMES, fill: 'both', reducedMotion: { fill: 'none', duration: 1 } },
          { isReducedMotion: true },
        );
        expect(reducedNoneStyle).toEqual({});
      } finally {
        (window as unknown as { Animation?: unknown }).Animation = originalAnimation;
      }
    });

    it('restores no-persist inline styles on cancel while preserving consumer styles and finite-motion persistence', () => {
      const originalAnimation = window.Animation;
      try {
        (window as unknown as { Animation?: unknown }).Animation = undefined;

        const { result } = renderHook(() => useAnimateAtoms());

        // Real DOM element with pre-existing inline style, custom property, and consumer override
        const div = document.createElement('div');
        div.style.opacity = '0.8';
        div.style.color = 'green';
        div.style.setProperty('--accent', 'blue');
        (div as unknown as { animate: jest.Mock }).animate = jest.fn().mockReturnValue({
          cancel: jest.fn(),
          finish: jest.fn(),
        });

        const handle = result.current(
          div,
          {
            keyframes: [
              {
                opacity: 0.2,
                transform: 'scale(0.5)',
                letterSpacing: '2px',
                '--accent': 'red',
                '--temp': '1',
                offset: 1,
                easing: 'linear',
              } as Keyframe,
            ],
            duration: 1,
            fill: 'forwards',
          },
          { isReducedMotion: false },
        );

        expect(div.style.opacity).toBe('0.2');
        expect(div.style.transform).toBe('scale(0.5)');
        expect(div.style.letterSpacing).toBe('2px');
        expect(div.style.getPropertyValue('--accent')).toBe('red');
        expect(div.style.getPropertyValue('--temp')).toBe('1');
        expect(div.style.offset).toBe('');
        expect((div.style as unknown as Record<string, unknown>).easing).toBeUndefined();

        // Simulate consumer mutating transform after the animation started
        div.style.transform = 'translateX(10px)';

        // Cancelling restores only properties still holding the animation's written value
        handle.cancel();
        expect(div.style.opacity).toBe('0.8');
        expect(div.style.color).toBe('green');
        expect(div.style.letterSpacing).toBe('');
        expect(div.style.getPropertyValue('--accent')).toBe('blue');
        expect(div.style.getPropertyValue('--temp')).toBe('');
        expect(div.style.transform).toBe('translateX(10px)');

        // Ordinary finite motion that finishes (without cancel) keeps its persisted inline styles
        const finishedDiv = document.createElement('div');
        (finishedDiv as unknown as { animate: jest.Mock }).animate = jest.fn().mockReturnValue({
          cancel: jest.fn(),
          finish: jest.fn(),
        });

        const finiteHandle = result.current(
          finishedDiv,
          { keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: 200, fill: 'forwards' },
          { isReducedMotion: false },
        );
        finiteHandle.finish();
        finiteHandle.dispose();
        expect(finishedDiv.style.opacity).toBe('1');
      } finally {
        (window as unknown as { Animation?: unknown }).Animation = originalAnimation;
      }
    });

    it('restores overwritten longhand values and !important priorities on cancel while preserving later consumer edits', () => {
      const originalAnimation = window.Animation;
      try {
        (window as unknown as { Animation?: unknown }).Animation = undefined;

        const { result } = renderHook(() => useAnimateAtoms());

        const div = document.createElement('div');
        div.style.setProperty('margin-left', '8px', 'important');
        (div as unknown as { animate: jest.Mock }).animate = jest.fn().mockReturnValue({
          cancel: jest.fn(),
          finish: jest.fn(),
        });

        const handle = result.current(
          div,
          {
            keyframes: [{ margin: '0px' } as Keyframe],
            duration: 1,
            fill: 'forwards',
          },
          { isReducedMotion: false },
        );

        expect(div.style.getPropertyValue('margin-left')).toBe('0px');
        expect(div.style.getPropertyPriority('margin-left')).toBe('');

        handle.cancel();

        expect(div.style.getPropertyValue('margin-left')).toBe('8px');
        expect(div.style.getPropertyPriority('margin-left')).toBe('important');
        expect(div.style.getPropertyValue('margin-top')).toBe('');

        // Verify custom property !important priority restoration (jsdom's cssstyle drops custom property priorities)
        const customProps = new Map<string, { value: string; priority: string }>([
          ['--accent', { value: 'blue', priority: 'important' }],
        ]);
        const customStyle = {
          get length() {
            return customProps.size;
          },
          item: (index: number) => Array.from(customProps.keys())[index] ?? '',
          getPropertyValue: (prop: string) => customProps.get(prop)?.value ?? '',
          getPropertyPriority: (prop: string) => customProps.get(prop)?.priority ?? '',
          setProperty: (prop: string, value: string, priority = '') => {
            customProps.set(prop, { value, priority });
          },
          removeProperty: (prop: string) => {
            const prev = customProps.get(prop)?.value ?? '';
            customProps.delete(prop);
            return prev;
          },
        } as unknown as CSSStyleDeclaration;
        const customEl = {
          animate: jest.fn().mockReturnValue({ cancel: jest.fn(), finish: jest.fn() }),
          style: customStyle,
        } as unknown as HTMLElement;

        const customHandle = result.current(
          customEl,
          { keyframes: [{ '--accent': 'red' } as Keyframe], duration: 1, fill: 'forwards' },
          { isReducedMotion: false },
        );
        expect(customStyle.getPropertyValue('--accent')).toBe('red');
        expect(customStyle.getPropertyPriority('--accent')).toBe('');

        customHandle.cancel();
        expect(customStyle.getPropertyValue('--accent')).toBe('blue');
        expect(customStyle.getPropertyPriority('--accent')).toBe('important');
      } finally {
        (window as unknown as { Animation?: unknown }).Animation = originalAnimation;
      }
    });

    it('tracks no-persist style ownership across overlapping handles cancelled out of order and preserves consumer edits matching older atoms', () => {
      const originalAnimation = window.Animation;
      try {
        (window as unknown as { Animation?: unknown }).Animation = undefined;

        const { result } = renderHook(() => useAnimateAtoms());

        // Case 1: Overlapping handles cancelled out of order
        const overlapDiv = document.createElement('div');
        overlapDiv.style.opacity = '0.8';
        (overlapDiv as unknown as { animate: jest.Mock }).animate = jest.fn().mockImplementation(() => ({
          cancel: jest.fn(),
          finish: jest.fn(),
        }));

        const handle1 = result.current(
          overlapDiv,
          { keyframes: [{ opacity: 0.2 }], duration: 1, fill: 'forwards' },
          { isReducedMotion: false },
        );
        expect(overlapDiv.style.opacity).toBe('0.2');

        const handle2 = result.current(
          overlapDiv,
          { keyframes: [{ opacity: 0.5 }], duration: 1, fill: 'forwards' },
          { isReducedMotion: false },
        );
        expect(overlapDiv.style.opacity).toBe('0.5');

        // Cancelling the earlier handle first leaves handle2's active value intact
        handle1.cancel();
        expect(overlapDiv.style.opacity).toBe('0.5');

        // Cancelling handle2 restores the original baseline (0.8), not retired handle1's 0.2
        handle2.cancel();
        expect(overlapDiv.style.opacity).toBe('0.8');

        // Case 2: Within one handle, a consumer edit matching an older atom's value must be preserved
        const singleHandleDiv = document.createElement('div');
        singleHandleDiv.style.opacity = '0.8';
        (singleHandleDiv as unknown as { animate: jest.Mock }).animate = jest.fn().mockImplementation(() => ({
          cancel: jest.fn(),
          finish: jest.fn(),
        }));

        const multiAtomHandle = result.current(
          singleHandleDiv,
          [
            { keyframes: [{ opacity: 0.2 }], duration: 1, fill: 'forwards' },
            { keyframes: [{ opacity: 0.5 }], duration: 1, fill: 'forwards' },
          ],
          { isReducedMotion: false },
        );
        expect(singleHandleDiv.style.opacity).toBe('0.5');

        // Consumer explicitly writes 0.2 (matching atom 0)
        singleHandleDiv.style.opacity = '0.2';

        multiAtomHandle.cancel();
        expect(singleHandleDiv.style.opacity).toBe('0.2');
      } finally {
        (window as unknown as { Animation?: unknown }).Animation = originalAnimation;
      }
    });
  });

  describe('target', () => {
    it('animates motion.target instead of the root element and omits target from WAAPI options', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const [rootElement, rootAnimateMock] = createElementMock();
      const [targetElement, targetAnimateMock] = createElementMock();
      const motion: AtomMotion = {
        target: targetElement,
        keyframes: DEFAULT_KEYFRAMES,
        duration: 200,
        delay: 50,
      };

      result.current(rootElement, motion, { isReducedMotion: false });

      expect(rootAnimateMock).not.toHaveBeenCalled();
      expect(targetAnimateMock).toHaveBeenCalledTimes(1);
      expect(targetAnimateMock).toHaveBeenCalledWith(DEFAULT_KEYFRAMES, {
        ...DEFAULT_ANIMATION_OPTIONS,
        duration: 200,
        delay: 50,
      });
    });

    it('animates an SVG Element target and applies reducedMotion overrides on that target', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const [rootElement, rootAnimateMock] = createElementMock();
      const svgTarget = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      const svgAnimateMock = jest.fn().mockReturnValue({ persist: jest.fn() });
      (svgTarget as unknown as { animate: jest.Mock }).animate = svgAnimateMock;

      const motion: AtomMotion = {
        target: svgTarget,
        keyframes: DEFAULT_KEYFRAMES,
        duration: 250,
        reducedMotion: { keyframes: REDUCED_MOTION_KEYFRAMES, duration: 5 },
      };

      result.current(rootElement, motion, { isReducedMotion: true });

      expect(rootAnimateMock).not.toHaveBeenCalled();
      expect(svgAnimateMock).toHaveBeenCalledTimes(1);
      expect(svgAnimateMock).toHaveBeenCalledWith(REDUCED_MOTION_KEYFRAMES, {
        ...DEFAULT_ANIMATION_OPTIONS,
        duration: 5,
      });
    });

    it('controls mixed root and targeted atoms through one AnimationHandle', async () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const createRichAnimation = () => ({
        persist: jest.fn(),
        cancel: jest.fn(),
        finish: jest.fn(),
        pause: jest.fn(),
        play: jest.fn(),
        reverse: jest.fn(),
        playbackRate: 1,
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      });

      const rootAnimation = createRichAnimation();
      const targetAnimation = createRichAnimation();
      const rootElement = { animate: jest.fn().mockReturnValue(rootAnimation) } as unknown as HTMLElement;
      const targetElement = { animate: jest.fn().mockReturnValue(targetAnimation) } as unknown as HTMLElement;

      const handle = result.current(
        rootElement,
        [
          { keyframes: DEFAULT_KEYFRAMES, duration: 200 },
          { target: targetElement, keyframes: REDUCED_MOTION_KEYFRAMES, duration: 150, delay: 60 },
        ],
        { isReducedMotion: false },
      );

      handle.playbackRate = 2;
      expect(rootAnimation.playbackRate).toBe(2);
      expect(targetAnimation.playbackRate).toBe(2);

      handle.pause();
      handle.play();
      handle.reverse();
      handle.finish();
      expect(rootAnimation.pause).toHaveBeenCalledTimes(1);
      expect(targetAnimation.pause).toHaveBeenCalledTimes(1);
      expect(rootAnimation.play).toHaveBeenCalledTimes(1);
      expect(targetAnimation.play).toHaveBeenCalledTimes(1);
      expect(rootAnimation.reverse).toHaveBeenCalledTimes(1);
      expect(targetAnimation.reverse).toHaveBeenCalledTimes(1);
      expect(rootAnimation.finish).toHaveBeenCalledTimes(1);
      expect(targetAnimation.finish).toHaveBeenCalledTimes(1);

      const onFinish = jest.fn();
      const onCancel = jest.fn();
      handle.setMotionEndCallbacks(onFinish, onCancel);

      rootAnimation.onfinish?.();
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      expect(onFinish).not.toHaveBeenCalled();

      targetAnimation.onfinish?.();
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();

      const onFinish2 = jest.fn();
      const onCancel2 = jest.fn();
      handle.setMotionEndCallbacks(onFinish2, onCancel2);
      targetAnimation.oncancel?.();
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      expect(onFinish2).not.toHaveBeenCalled();
      expect(onCancel2).toHaveBeenCalledTimes(1);

      handle.cancel();
      expect(rootAnimation.cancel).toHaveBeenCalledTimes(1);
      expect(targetAnimation.cancel).toHaveBeenCalledTimes(1);
    });

    it('isolates a throwing or null-returning target.animate() without falling back to root', async () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const rootAnimation = {
        persist: jest.fn(),
        cancel: jest.fn(),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      const rootAnimateMock = jest.fn().mockReturnValue(rootAnimation);
      const rootElement = { animate: rootAnimateMock } as unknown as HTMLElement;
      const [throwingTarget, throwingAnimate] = createErrorElementMock();
      const [nullTarget, nullAnimate] = createNullElementMock();

      const handle = result.current(
        rootElement,
        [
          { keyframes: DEFAULT_KEYFRAMES, duration: 200 },
          { target: throwingTarget, keyframes: REDUCED_MOTION_KEYFRAMES, duration: 100 },
          { target: nullTarget, keyframes: REDUCED_MOTION_KEYFRAMES, duration: 100 },
        ],
        { isReducedMotion: false },
      );

      expect(rootAnimateMock).toHaveBeenCalledTimes(1);
      expect(throwingAnimate).toHaveBeenCalledTimes(1);
      expect(nullAnimate).toHaveBeenCalledTimes(1);

      const onFinish = jest.fn();
      const onCancel = jest.fn();
      handle.setMotionEndCallbacks(onFinish, onCancel);

      rootAnimation.onfinish?.();
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('keeps a shimmed target animation handle when window.Animation.prototype.persist exists but animation.persist does not', () => {
      const originalAnimation = window.Animation;
      try {
        (window as unknown as { Animation?: unknown }).Animation = {
          prototype: { persist: jest.fn() },
        };

        const { result } = renderHook(() => useAnimateAtoms());
        const rootElement = { animate: jest.fn() } as unknown as HTMLElement;
        const shimmedAnimation = { cancel: jest.fn() };
        const targetElement = {
          animate: jest.fn().mockReturnValue(shimmedAnimation),
        } as unknown as HTMLElement;

        const handle = result.current(
          rootElement,
          { target: targetElement, keyframes: DEFAULT_KEYFRAMES, duration: 200 },
          { isReducedMotion: false },
        );

        handle.cancel();
        expect(shimmedAnimation.cancel).toHaveBeenCalledTimes(1);
      } finally {
        (window as unknown as { Animation?: unknown }).Animation = originalAnimation;
      }
    });

    it('writes no-persist inline styles to targetElement only when fill persists, and skips targets without style', () => {
      const originalAnimation = window.Animation;
      try {
        (window as unknown as { Animation?: unknown }).Animation = undefined;

        const { result } = renderHook(() => useAnimateAtoms());
        const rootStyle: Record<string, string> = {};
        const rootElement = { animate: jest.fn(), style: rootStyle } as unknown as HTMLElement;

        const nonPersistingFills: FillMode[] = ['none', 'backwards', 'auto'];
        for (const fill of nonPersistingFills) {
          const targetStyle: Record<string, string> = {};
          const target = {
            animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
            style: targetStyle,
          } as unknown as HTMLElement;
          result.current(rootElement, { target, keyframes: DEFAULT_KEYFRAMES, fill }, { isReducedMotion: false });
          expect(targetStyle).toEqual({});
          expect(rootStyle).toEqual({});
        }

        const persistingFills: FillMode[] = ['forwards', 'both'];
        for (const fill of persistingFills) {
          const targetStyle: Record<string, string> = {};
          const target = {
            animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
            style: targetStyle,
          } as unknown as HTMLElement;
          result.current(rootElement, { target, keyframes: DEFAULT_KEYFRAMES, fill }, { isReducedMotion: false });
          expect(targetStyle).toEqual({ transform: 'rotate(180deg)' });
          expect(rootStyle).toEqual({});
        }

        // Omitted fill inherits DEFAULT_ANIMATION_OPTIONS.fill ('forwards') and persists on target.
        const omittedFillStyle: Record<string, string> = {};
        const omittedFillTarget = {
          animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
          style: omittedFillStyle,
        } as unknown as HTMLElement;
        result.current(
          rootElement,
          { target: omittedFillTarget, keyframes: DEFAULT_KEYFRAMES },
          { isReducedMotion: false },
        );
        expect(omittedFillStyle).toEqual({ transform: 'rotate(180deg)' });
        expect(rootStyle).toEqual({});

        // Explicit own fill: undefined overrides DEFAULT_ANIMATION_OPTIONS.fill and maps to WAAPI 'auto' (does not persist).
        const explicitUndefinedFillStyle: Record<string, string> = {};
        const explicitUndefinedFillTarget = {
          animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
          style: explicitUndefinedFillStyle,
        } as unknown as HTMLElement;
        const motionWithOwnUndefinedFill = {
          target: explicitUndefinedFillTarget,
          keyframes: DEFAULT_KEYFRAMES,
          fill: undefined,
        } as unknown as AtomMotion;
        result.current(rootElement, motionWithOwnUndefinedFill, { isReducedMotion: false });
        expect(explicitUndefinedFillStyle).toEqual({});

        // Non-CSS Element without a `style` property does not throw in the no-persist fallback path.
        const nonStyleTarget = {
          animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
        } as unknown as Element;
        expect(() =>
          result.current(
            rootElement,
            { target: nonStyleTarget, keyframes: DEFAULT_KEYFRAMES, fill: 'forwards' },
            { isReducedMotion: false },
          ),
        ).not.toThrow();
        expect(rootStyle).toEqual({});
      } finally {
        (window as unknown as { Animation?: unknown }).Animation = originalAnimation;
      }
    });
  });

  describe('infinite animations', () => {
    it('cancels instead of calling native finish() on infinite animations and resolves onfinish without firing oncancel', async () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const animation = {
        persist: jest.fn(),
        finish: jest.fn(() => {
          throw new DOMException('Cannot finish an animation with an infinite end time', 'InvalidStateError');
        }),
        cancel: jest.fn(() => {
          animation.oncancel?.();
        }),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      const element = { animate: jest.fn().mockReturnValue(animation) } as unknown as HTMLElement;

      const handle = result.current(
        element,
        { keyframes: DEFAULT_KEYFRAMES, duration: 1500, iterations: Infinity },
        { isReducedMotion: false },
      );

      const onFinish = jest.fn();
      const onCancel = jest.fn();
      handle.setMotionEndCallbacks(onFinish, onCancel);

      expect(() => handle.finish()).not.toThrow();
      expect(animation.finish).not.toHaveBeenCalled();
      expect(animation.cancel).toHaveBeenCalledTimes(1);

      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });

      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('detects infinite animations via effect.getComputedTiming().endTime and handles mixed finite + infinite atoms', async () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const finiteAnimation = {
        persist: jest.fn(),
        finish: jest.fn(() => {
          finiteAnimation.onfinish?.();
        }),
        cancel: jest.fn(),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      const computedInfiniteAnimation = {
        persist: jest.fn(),
        effect: {
          getComputedTiming: () => ({ endTime: Infinity }),
        },
        finish: jest.fn(() => {
          throw new Error('Should not call finish on infinite animation');
        }),
        cancel: jest.fn(() => {
          computedInfiniteAnimation.oncancel?.();
        }),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      const element = {
        animate: jest.fn().mockReturnValueOnce(finiteAnimation).mockReturnValueOnce(computedInfiniteAnimation),
      } as unknown as HTMLElement;

      const handle = result.current(
        element,
        [
          { keyframes: DEFAULT_KEYFRAMES, duration: 200 },
          { keyframes: REDUCED_MOTION_KEYFRAMES, duration: 300 },
        ],
        { isReducedMotion: false },
      );

      const onFinish = jest.fn();
      const onCancel = jest.fn();
      handle.setMotionEndCallbacks(onFinish, onCancel);

      expect(() => handle.finish()).not.toThrow();
      expect(finiteAnimation.finish).toHaveBeenCalledTimes(1);
      expect(computedInfiniteAnimation.finish).not.toHaveBeenCalled();
      expect(computedInfiniteAnimation.cancel).toHaveBeenCalledTimes(1);

      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });

      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('does not write no-persist inline styles onto the element for infinite animations', () => {
      const originalAnimation = window.Animation;
      try {
        (window as unknown as { Animation?: unknown }).Animation = undefined;

        const { result } = renderHook(() => useAnimateAtoms());
        const style: Record<string, string> = {};
        const element = {
          animate: jest.fn().mockReturnValue({ cancel: jest.fn() }),
          style,
        } as unknown as HTMLElement;

        result.current(
          element,
          { keyframes: DEFAULT_KEYFRAMES, duration: 1500, iterations: Infinity, fill: 'forwards' },
          { isReducedMotion: false },
        );

        expect(style).toEqual({});

        // Finite reduced motion writes final keyframe; returning to infinite does not overwrite with infinite keyframe
        result.current(
          element,
          {
            keyframes: DEFAULT_KEYFRAMES,
            duration: 1500,
            iterations: Infinity,
            fill: 'forwards',
            reducedMotion: { keyframes: REDUCED_MOTION_KEYFRAMES, duration: 1, iterations: 1 },
          },
          { isReducedMotion: true },
        );

        expect(style).toEqual({ opacity: 1 });

        result.current(
          element,
          {
            keyframes: DEFAULT_KEYFRAMES,
            duration: 1500,
            iterations: Infinity,
            fill: 'forwards',
            reducedMotion: { keyframes: REDUCED_MOTION_KEYFRAMES, duration: 1, iterations: 1 },
          },
          { isReducedMotion: false },
        );

        expect(style).toEqual({ opacity: 1 });
      } finally {
        (window as unknown as { Animation?: unknown }).Animation = originalAnimation;
      }
    });

    it('resolves finish() called before setMotionEndCallbacks() and ignores repeated finish() calls with queued cancel events', async () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const queuedCallbacks: Array<() => void> = [];
      const animation = {
        persist: jest.fn(),
        finish: jest.fn(() => {
          throw new Error('Should not call native finish on infinite animation');
        }),
        cancel: jest.fn(() => {
          queuedCallbacks.push(() => animation.oncancel?.());
        }),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      const element = { animate: jest.fn().mockReturnValue(animation) } as unknown as HTMLElement;

      const handle = result.current(
        element,
        { keyframes: DEFAULT_KEYFRAMES, duration: 1500, iterations: Infinity },
        { isReducedMotion: false },
      );

      handle.finish();
      handle.finish();
      expect(animation.cancel).toHaveBeenCalledTimes(1);

      const onFinish = jest.fn();
      const onCancel = jest.fn();
      handle.setMotionEndCallbacks(onFinish, onCancel);

      while (queuedCallbacks.length > 0) {
        queuedCallbacks.shift()?.();
      }
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });

      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('handles playbackRate === 0 on finite animations during finish() without throwing InvalidStateError', async () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const finiteAnimation = {
        persist: jest.fn(),
        playbackRate: 0,
        finish: jest.fn(() => {
          if (finiteAnimation.playbackRate === 0) {
            throw new DOMException('Cannot finish animation with zero playbackRate', 'InvalidStateError');
          }
          finiteAnimation.onfinish?.();
        }),
        cancel: jest.fn(),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      const element = { animate: jest.fn().mockReturnValue(finiteAnimation) } as unknown as HTMLElement;

      const handle = result.current(
        element,
        { keyframes: DEFAULT_KEYFRAMES, duration: 200 },
        { isReducedMotion: false },
      );

      const onFinish = jest.fn();
      const onCancel = jest.fn();
      handle.setMotionEndCallbacks(onFinish, onCancel);

      expect(() => handle.finish()).not.toThrow();
      expect(finiteAnimation.playbackRate).toBe(1);
      expect(finiteAnimation.finish).toHaveBeenCalledTimes(1);

      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });

      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('does not invoke oncancel when onfinish throws', async () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const animation = {
        persist: jest.fn(),
        finish: jest.fn(() => {
          animation.onfinish?.();
        }),
        cancel: jest.fn(),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      const element = { animate: jest.fn().mockReturnValue(animation) } as unknown as HTMLElement;

      const handle = result.current(
        element,
        { keyframes: DEFAULT_KEYFRAMES, duration: 200 },
        { isReducedMotion: false },
      );

      const onFinish = jest.fn(() => {
        throw new Error('consumer finish callback error');
      });
      const onCancel = jest.fn();

      // Intercept the derived Promise from Promise.all(...).then(...) so Jest does not fail on the intentionally
      // thrown consumer error while verifying that oncancel is never invoked as a fallback.
      const originalAll = Promise.all.bind(Promise);
      let chainedPromise: Promise<unknown> | undefined;
      const allSpy = jest.spyOn(Promise, 'all').mockImplementation((iterable: Iterable<unknown>) => {
        const p = originalAll(iterable);
        const origThen = p.then.bind(p);
        p.then = ((...args: Parameters<typeof p.then>) => {
          chainedPromise = origThen(...args);
          return chainedPromise;
        }) as typeof p.then;
        return p;
      });

      try {
        handle.setMotionEndCallbacks(onFinish, onCancel);
        handle.finish();

        await expect(chainedPromise).rejects.toThrow('consumer finish callback error');
      } finally {
        allSpy.mockRestore();
      }

      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('caps omitted reducedMotion on infinite atoms to duration 1 and iterations 1 while preserving explicit partial overrides and finite defaults', () => {
      const { result } = renderHook(() => useAnimateAtoms());
      const animateMock = jest.fn().mockReturnValue({ persist: jest.fn(), cancel: jest.fn() });
      const element = { animate: animateMock } as unknown as HTMLElement;

      // Infinite atom omitting reducedMotion -> duration: 1, iterations: 1 (no 1 ms infinite strobe)
      result.current(
        element,
        { keyframes: DEFAULT_KEYFRAMES, duration: 1500, iterations: Infinity },
        { isReducedMotion: true },
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        DEFAULT_KEYFRAMES,
        expect.objectContaining({ duration: 1, iterations: 1 }),
      );

      // Infinite atom with explicit partial reducedMotion -> preserves inherited iterations: Infinity
      result.current(
        element,
        { keyframes: DEFAULT_KEYFRAMES, duration: 1500, iterations: Infinity, reducedMotion: { duration: 1800 } },
        { isReducedMotion: true },
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        DEFAULT_KEYFRAMES,
        expect.objectContaining({ duration: 1800, iterations: Infinity }),
      );

      // Finite multi-iteration atom omitting reducedMotion -> preserves existing finite iterations
      result.current(
        element,
        { keyframes: DEFAULT_KEYFRAMES, duration: 500, iterations: 3 },
        { isReducedMotion: true },
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        DEFAULT_KEYFRAMES,
        expect.objectContaining({ duration: 1, iterations: 3 }),
      );
    });
  });

  describe('test environment', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'test';
    });

    it('animates atom.target when root element lacks animate()', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const rootElement = {} as unknown as HTMLElement;
      const targetAnimation = {
        persist: jest.fn(),
        cancel: jest.fn(),
      };
      const targetAnimateMock = jest.fn().mockReturnValue(targetAnimation);
      const targetElement = { animate: targetAnimateMock } as unknown as HTMLElement;

      const handle = result.current(
        rootElement,
        { target: targetElement, keyframes: DEFAULT_KEYFRAMES, duration: 200 },
        { isReducedMotion: false },
      );

      expect(targetAnimateMock).toHaveBeenCalledTimes(1);
      expect(targetAnimateMock).toHaveBeenCalledWith(DEFAULT_KEYFRAMES, {
        ...DEFAULT_ANIMATION_OPTIONS,
        duration: 200,
      });

      handle.cancel();
      expect(targetAnimation.cancel).toHaveBeenCalledTimes(1);
    });

    it('animates targeted atoms in a mixed array when root element lacks animate()', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const rootElement = {} as unknown as HTMLElement;
      const targetAnimation = {
        persist: jest.fn(),
        cancel: jest.fn(),
      };
      const targetAnimateMock = jest.fn().mockReturnValue(targetAnimation);
      const targetElement = { animate: targetAnimateMock } as unknown as HTMLElement;

      const handle = result.current(
        rootElement,
        [
          { keyframes: DEFAULT_KEYFRAMES, duration: 100 },
          { target: targetElement, keyframes: REDUCED_MOTION_KEYFRAMES, duration: 150 },
        ],
        { isReducedMotion: false },
      );

      expect(targetAnimateMock).toHaveBeenCalledTimes(1);
      expect(targetAnimateMock).toHaveBeenCalledWith(REDUCED_MOTION_KEYFRAMES, {
        ...DEFAULT_ANIMATION_OPTIONS,
        duration: 150,
      });

      handle.cancel();
      expect(targetAnimation.cancel).toHaveBeenCalledTimes(1);
    });

    it('falls back to deferred-effect handle when neither root nor target supports animate()', () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const rootElement = {} as unknown as HTMLElement;
      const targetElement = {} as unknown as HTMLElement;

      const handle = result.current(
        rootElement,
        { target: targetElement, keyframes: DEFAULT_KEYFRAMES },
        { isReducedMotion: false },
      );

      expect(handle.isRunning()).toBe(false);

      const onFinish = jest.fn();
      const onCancel = jest.fn();
      act(() => {
        handle.setMotionEndCallbacks(onFinish, onCancel);
        expect(onFinish).not.toHaveBeenCalled();
      });
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('does not fall back to root.animate() when an explicit atom.target lacks animate()', async () => {
      const { result } = renderHook(() => useAnimateAtoms());

      const rootAnimateMock = jest.fn();
      const rootElement = { animate: rootAnimateMock } as unknown as HTMLElement;
      const unsupportedTarget = {} as unknown as HTMLElement;

      const handle = result.current(
        rootElement,
        { target: unsupportedTarget, keyframes: DEFAULT_KEYFRAMES, duration: 200 },
        { isReducedMotion: false },
      );

      expect(rootAnimateMock).not.toHaveBeenCalled();
      expect(handle.isRunning()).toBe(false);

      const onFinish = jest.fn();
      const onCancel = jest.fn();
      handle.setMotionEndCallbacks(onFinish, onCancel);
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();

      expect(() => handle.cancel()).not.toThrow();
    });
  });
});
