'use client';

import * as React from 'react';
import { createElement } from '@fluentui/react-jsx-runtime';
import { createMotionComponent, motionTokens } from '@fluentui/react-motion';
import type { AtomMotion, MotionComponentProps } from '@fluentui/react-motion';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';
import type { ExtractSlotProps, Slot, SlotComponentType } from '@fluentui/react-utilities';
import type { SpinnerMotionParams } from './Spinner.types';
import { spinnerClassNames } from './useSpinnerStyles.styles';

// The spinner uses a 105deg arc mask on `spinnerTail` with two 135deg arc segments
// (`[data-fui-spinner-arc="lead"]` and `[data-fui-spinner-arc="trail"]`) that rotate
// out from behind the mask to create a pulsing arc (30deg min -> 255deg max),
// while the outer `spinner` element rotates continuously 360deg.

const SPINNER_DURATION = 1500;
const TAIL_ARC_EASING = motionTokens.curveEasyEase;

const STATIC_REDUCED_MOTION = {
  keyframes: [{ rotate: '0deg' }, { rotate: '0deg' }],
  duration: 1,
  iterations: 1,
};

type InternalSpinnerMotionParams = SpinnerMotionParams & {
  dir?: 'ltr' | 'rtl';
  targetRevision?: number;
};

type SpinnerTargetsContextValue = {
  setSpinner: (node: HTMLSpanElement | null) => void;
  setTail: (node: HTMLSpanElement | null) => void;
};

const SpinnerTargetsContext = React.createContext<SpinnerTargetsContextValue | undefined>(undefined);

/**
 * Maps a mounted `spinner` element to its resolved `spinnerTail` element so `SpinnerMotionBase`
 * can locate wrapped or customized `spinnerTail` slots without passing non-primitive params.
 */
const spinnerTailElementMap = new WeakMap<Element, Element>();

type SpanSlotComponent = SlotComponentType<ExtractSlotProps<NonNullable<Slot<'span'>>>>;

type SpinnerSlotBridgeProps = {
  spinner: SpanSlotComponent;
  spinnerTail?: SpanSlotComponent;
};

/**
 * Bridges a motion component's cloned ref onto the `spinner` slot's props (even when the slot
 * uses a custom render function that `@fluentui/react-jsx-runtime` wraps in a Fragment) and
 * registers the resolved `spinnerTail` element for `SpinnerMotion`.
 * @internal
 */
export const SpinnerSlotBridge = React.forwardRef<HTMLSpanElement, SpinnerSlotBridgeProps>(
  ({ spinner: SpinnerSlot, spinnerTail: SpinnerTailSlot }, ref) => {
    const targetsContext = React.useContext(SpinnerTargetsContext);
    const localSpinnerRef = React.useRef<HTMLSpanElement | null>(null);
    const localTailRef = React.useRef<HTMLSpanElement | null>(null);

    const setSpinnerRef = React.useCallback(
      (node: HTMLSpanElement | null) => {
        const prevSpinner = localSpinnerRef.current;
        if (prevSpinner && prevSpinner !== node) {
          spinnerTailElementMap.delete(prevSpinner);
        }
        localSpinnerRef.current = node;
        if (node && localTailRef.current) {
          spinnerTailElementMap.set(node, localTailRef.current);
        }
        targetsContext?.setSpinner(node);
      },
      [targetsContext],
    );

    const setTailRef = React.useCallback(
      (node: HTMLSpanElement | null) => {
        localTailRef.current = node;
        if (localSpinnerRef.current) {
          if (node) {
            spinnerTailElementMap.set(localSpinnerRef.current, node);
          } else {
            spinnerTailElementMap.delete(localSpinnerRef.current);
          }
        }
        targetsContext?.setTail(node);
      },
      [targetsContext],
    );

    const mergedSpinnerRef = useMergedRefs(
      ref,
      setSpinnerRef,
      (SpinnerSlot as { ref?: React.Ref<HTMLSpanElement> }).ref,
    );
    const mergedTailRef = useMergedRefs(
      setTailRef,
      (SpinnerTailSlot as { ref?: React.Ref<HTMLSpanElement> } | undefined)?.ref,
    );

    // Clone the slot objects with merged refs so `@fluentui/react-jsx-runtime` passes the ref
    // directly into custom slot render functions as well as intrinsic elements.
    const MergedSpinnerSlot = { ...SpinnerSlot, ref: mergedSpinnerRef } as unknown as SpanSlotComponent;
    const MergedSpinnerTailSlot = SpinnerTailSlot
      ? ({ ...SpinnerTailSlot, ref: mergedTailRef } as unknown as SpanSlotComponent)
      : undefined;

    return MergedSpinnerTailSlot
      ? createElement(MergedSpinnerSlot, null, createElement(MergedSpinnerTailSlot, null))
      : createElement(MergedSpinnerSlot, null);
  },
);

SpinnerSlotBridge.displayName = 'SpinnerSlotBridge';

function findTailElement(element: Element): Element | undefined {
  const queue: Element[] = Array.from(element.children);
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.classList.contains(spinnerClassNames.spinnerTail)) {
      return current;
    }
    if (!current.classList.contains(spinnerClassNames.spinner)) {
      for (let i = 0; i < current.children.length; i++) {
        queue.push(current.children[i]);
      }
    }
  }
  return undefined;
}

function findDirectArcChild(element: Element, arc: 'lead' | 'trail'): Element | undefined {
  for (let i = 0; i < element.children.length; i++) {
    const child = element.children[i];
    if (child.getAttribute('data-fui-spinner-arc') === arc) {
      return child;
    }
  }
  return undefined;
}

const SpinnerMotionBase = createMotionComponent<InternalSpinnerMotionParams>(
  ({ element, duration = SPINNER_DURATION, easing = TAIL_ARC_EASING, dir = 'ltr' }) => {
    const sign = dir === 'rtl' ? -1 : 1;
    const deg = (value: number) => `${value * sign}deg`;

    const atoms: AtomMotion[] = [
      {
        keyframes: [{ rotate: deg(0) }, { rotate: deg(360) }],
        duration,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
        reducedMotion: {
          duration: Math.round(duration * 1.2),
        },
      },
    ];

    const tailElement = spinnerTailElementMap.get(element) ?? findTailElement(element);
    if (tailElement) {
      // Apply easing per keyframe interval (0%->50% and 50%->100%) to match CSS animation-timing-function,
      // keeping the effect-level easing linear.
      atoms.push({
        target: tailElement,
        keyframes: [{ rotate: deg(-135), easing }, { rotate: deg(0), easing }, { rotate: deg(225) }],
        duration,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
        reducedMotion: STATIC_REDUCED_MOTION,
      });

      const leadArcElement = findDirectArcChild(tailElement, 'lead');
      if (leadArcElement) {
        atoms.push({
          target: leadArcElement,
          keyframes: [{ rotate: deg(0), easing }, { rotate: deg(105), easing }, { rotate: deg(0) }],
          duration,
          easing: motionTokens.curveLinear,
          iterations: Infinity,
          reducedMotion: STATIC_REDUCED_MOTION,
        });
      }

      const trailArcElement = findDirectArcChild(tailElement, 'trail');
      if (trailArcElement) {
        atoms.push({
          target: trailArcElement,
          keyframes: [{ rotate: deg(0), easing }, { rotate: deg(225), easing }, { rotate: deg(0) }],
          duration,
          easing: motionTokens.curveLinear,
          iterations: Infinity,
          reducedMotion: STATIC_REDUCED_MOTION,
        });
      }
    }

    return atoms;
  },
);

/**
 * Unified motion component for Spinner, animating the outer spinner ring,
 * the `spinnerTail` container, and its two pulsing arc segments under a single handle.
 * @internal
 */
export const SpinnerMotion: React.FC<MotionComponentProps & SpinnerMotionParams> = props => {
  const { dir } = useFluent();
  const elementsRef = React.useRef<{ spinner: HTMLSpanElement | null; tail: HTMLSpanElement | null }>({
    spinner: null,
    tail: null,
  });
  const targetsContext = React.useMemo<SpinnerTargetsContextValue>(
    () => ({
      setSpinner: node => {
        elementsRef.current.spinner = node;
      },
      setTail: node => {
        elementsRef.current.tail = node;
      },
    }),
    [],
  );
  const [targetRevision, setTargetRevision] = React.useState(0);
  const hasMountedRef = React.useRef(false);
  const resolvedTargetsRef = React.useRef<{
    tail: Element | null;
    lead: Element | null;
    trail: Element | null;
  }>({ tail: null, lead: null, trail: null });

  useIsomorphicLayoutEffect(() => {
    const spinnerEl = elementsRef.current.spinner;
    const tail = elementsRef.current.tail ?? (spinnerEl ? findTailElement(spinnerEl) ?? null : null);
    const lead = tail ? findDirectArcChild(tail, 'lead') ?? null : null;
    const trail = tail ? findDirectArcChild(tail, 'trail') ?? null : null;
    const prev = resolvedTargetsRef.current;

    if (prev.tail !== tail || prev.lead !== lead || prev.trail !== trail) {
      resolvedTargetsRef.current = { tail, lead, trail };
      if (hasMountedRef.current) {
        setTargetRevision(rev => rev + 1);
      }
    }
    hasMountedRef.current = true;
  }, [props.children]);

  useIsomorphicLayoutEffect(() => {
    return () => {
      hasMountedRef.current = false;
    };
  }, []);

  return (
    <SpinnerTargetsContext.Provider value={targetsContext}>
      <SpinnerMotionBase dir={dir} targetRevision={targetRevision} {...props} />
    </SpinnerTargetsContext.Provider>
  );
};
