'use client';

import type * as React from 'react';
import { slot } from '@fluentui/react-utilities';
import type { ToastBaseProps, ToastBaseState, ToastProps, ToastState } from './Toast.types';
import { useToastContainerContext } from '../../contexts/toastContainerContext';

/**
 * Create the base state required to render Toast, without design-only props.
 *
 * @param props - props from this instance of Toast (without appearance)
 * @param ref - reference to root HTMLElement of Toast
 */
export const useToastBase_unstable = (props: ToastBaseProps, ref: React.Ref<HTMLElement>): ToastBaseState => {
  const {
    // the root always renders its own children
    dangerouslySetInnerHTML: _dangerouslySetInnerHTML,
    ...rest
  } = props;
  const { intent } = useToastContainerContext();

  return {
    components: {
      root: 'div',
    },
    root: slot.always(
      {
        // FIXME:
        // `ref` is wrongly assigned to be `HTMLElement` instead of `HTMLDivElement`
        // but since it would be a breaking change to fix it, we are casting ref to it's proper type
        ref: ref as React.Ref<HTMLDivElement>,
        ...rest,
      },
      { elementType: 'div' },
    ),
    intent,
  };
};

/**
 * Create the state required to render Toast.
 *
 * The returned state can be modified with hooks such as useToastStyles_unstable,
 * before being passed to renderToast_unstable.
 *
 * @param props - props from this instance of Toast
 * @param ref - reference to root HTMLElement of Toast
 */
export const useToast_unstable = (props: ToastProps, ref: React.Ref<HTMLElement>): ToastState => {
  const { appearance, ...baseProps } = props;
  const state = useToastBase_unstable(baseProps, ref);
  return {
    ...state,
    backgroundAppearance: appearance,
  };
};
