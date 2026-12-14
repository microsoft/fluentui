'use client';

import * as React from 'react';
import { motionSlot } from '@fluentui/react-motion';
import { useId, useTimeout, slot } from '@fluentui/react-utilities';
import type { SpinnerBaseProps, SpinnerBaseState, SpinnerProps, SpinnerState } from './Spinner.types';
import { Label } from '@fluentui/react-label';
import { useSpinnerContext } from '../../contexts/SpinnerContext';
import { SpinnerRotation, SpinnerTailMotion, SpinnerLeadArcMotion, SpinnerTrailArcMotion } from './spinnerMotions';

/**
 * Create the state required to render Spinner.
 *
 * The returned state can be modified with hooks such as useSpinnerStyles_unstable,
 * before being passed to renderSpinner_unstable.
 *
 * @param props - props from this instance of Spinner
 * @param ref - reference to root HTMLElement of Spinner
 */
export const useSpinner_unstable = (props: SpinnerProps, ref: React.Ref<HTMLElement>): SpinnerState => {
  const { size: contextSize } = useSpinnerContext();
  const { appearance = 'primary', size = contextSize ?? 'medium', ...baseProps } = props;

  const baseState = useSpinnerBase_unstable(baseProps, ref);

  return {
    ...baseState,
    appearance,
    size,
    components: {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ...baseState.components,
      label: Label,
    },
    label: slot.optional(props.label, {
      defaultProps: baseState.label,
      elementType: Label,
    }),
  };
};

/**
 * Base hook for Spinner component, which manages state related to slots structure, ARIA attributes,
 * and delay-based visibility logic.
 *
 * @param props - User provided props to the Spinner component.
 * @param ref - User provided ref to be passed to the Spinner component.
 */
export const useSpinnerBase_unstable = (props: SpinnerBaseProps, ref: React.Ref<HTMLElement>): SpinnerBaseState => {
  const {
    delay = 0,
    labelPosition = 'after',
    role = 'progressbar',
    label,
    spinner,
    spinnerTail,
    rotationMotion,
    tailMotion,
    leadArcMotion,
    trailArcMotion,
    ...rest
  } = props;
  const baseId = useId('spinner');

  const nativeRoot = slot.always(
    {
      // FIXME:
      // `ref` is wrongly assigned to be `HTMLElement` instead of `HTMLDivElement`
      // but since it would be a breaking change to fix it, we are casting ref to it's proper type
      ref: ref as React.Ref<HTMLDivElement>,
      role,
      ...rest,
    },
    {
      elementType: 'div',
    },
  );
  const [isShownAfterDelay, setIsShownAfterDelay] = React.useState(false);
  const [setDelayTimeout, clearDelayTimeout] = useTimeout();
  React.useEffect(() => {
    if (delay <= 0) {
      return;
    }
    setDelayTimeout(() => {
      setIsShownAfterDelay(true);
    }, delay);
    return () => {
      clearDelayTimeout();
    };
  }, [setDelayTimeout, clearDelayTimeout, delay]);
  const labelShorthand = slot.optional(label, {
    defaultProps: { id: baseId },
    renderByDefault: false,
    elementType: 'label',
  });
  const spinnerShortHand = slot.optional(spinner, {
    renderByDefault: true,
    elementType: 'span',
  });
  if (labelShorthand && nativeRoot && !nativeRoot['aria-labelledby']) {
    nativeRoot['aria-labelledby'] = labelShorthand.id;
  }
  const state: SpinnerBaseState = {
    delay,
    labelPosition,
    shouldRenderSpinner: !delay || isShownAfterDelay,
    components: {
      root: 'div',
      spinner: 'span',
      spinnerTail: 'span',
      label: Label,
      // 4 motion slots comprise the full spinner animation, which can be customized or disabled via props
      rotationMotion: SpinnerRotation,
      tailMotion: SpinnerTailMotion,
      leadArcMotion: SpinnerLeadArcMotion,
      trailArcMotion: SpinnerTrailArcMotion,
    },
    root: nativeRoot,
    spinner: spinnerShortHand,
    spinnerTail: slot.always(spinnerTail, { elementType: 'span' }),
    label: labelShorthand,
    rotationMotion: motionSlot(rotationMotion, {
      elementType: SpinnerRotation,
      defaultProps: {},
    }),
    tailMotion: motionSlot(tailMotion, {
      elementType: SpinnerTailMotion,
      defaultProps: {},
    }),
    leadArcMotion: motionSlot(leadArcMotion, {
      elementType: SpinnerLeadArcMotion,
      defaultProps: {},
    }),
    trailArcMotion: motionSlot(trailArcMotion, {
      elementType: SpinnerTrailArcMotion,
      defaultProps: {},
    }),
  };
  return state;
};
