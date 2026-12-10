'use client';

import * as React from 'react';
import { slot } from '@fluentui/react-utilities';
import { useTabsterAttributes } from '@fluentui/react-tabster';
import { presenceMotionSlot } from '@fluentui/react-motion';
import { useAccordionContext_unstable } from '../../contexts/accordion';
import { AccordionPanelCollapseMotion } from './AccordionPanelCollapseMotion';
import type {
  AccordionPanelBaseProps,
  AccordionPanelBaseState,
  AccordionPanelProps,
  AccordionPanelState,
} from './AccordionPanel.types';
import { useAccordionItemContext_unstable } from '../../contexts/accordionItem';

const IS_REACT_19_OR_HIGHER = parseInt(React.version, 10) >= 19;

/**
 * React 17 and 18 don't know `inert` as a boolean attribute: they warn and drop a boolean, which leaves a closed
 * panel's content focusable. They pass a string through, so render `inert=""` for `true` and omit it for `false`;
 * React 19 needs the boolean. Both keep `inert` in server-rendered markup.
 */
const toInertAttribute = (inert: boolean | undefined): boolean | undefined => {
  if (IS_REACT_19_OR_HIGHER || typeof inert !== 'boolean') {
    return inert;
  }
  return (inert ? '' : undefined) as boolean | undefined;
};

/**
 * Returns the props and state required to render the component
 * @param props - AccordionPanel properties
 * @param ref - reference to root HTMLElement of AccordionPanel
 */
export const useAccordionPanel_unstable = (
  props: AccordionPanelProps,
  ref: React.Ref<HTMLElement>,
): AccordionPanelState => {
  const { collapseMotion, ...baseProps } = props;
  const state = useAccordionPanelBase_unstable(baseProps, ref);
  const focusableProps = useTabsterAttributes({ focusable: { excludeFromMover: true } });
  const navigation = useAccordionContext_unstable(ctx => ctx.navigation);

  return {
    ...state,
    components: {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ...state.components,
      collapseMotion: AccordionPanelCollapseMotion,
    },
    root: {
      ...state.root,
      ...(navigation && focusableProps),
    },
    collapseMotion: presenceMotionSlot(props.collapseMotion, {
      elementType: AccordionPanelCollapseMotion,
      defaultProps: {
        visible: state.open,
        unmountOnExit: true,
      },
    }),
  };
};

/**
 * Base state hook for AccordionPanel, without design related features.
 *
 * @param props - AccordionPanelBaseProps properties
 * @param ref - reference to root HTMLElement of AccordionPanel
 */
export const useAccordionPanelBase_unstable = (
  props: AccordionPanelBaseProps,
  ref: React.Ref<HTMLElement>,
): AccordionPanelBaseState => {
  const { open } = useAccordionItemContext_unstable();
  const inert = toInertAttribute(open ? props.inert : true);

  return {
    open,
    components: {
      root: 'div',
    },
    root: slot.always(
      {
        ref: ref as React.Ref<HTMLDivElement>,
        ...props,
        // Prevent keyboard focus from entering the panel while it is closed/collapsing.
        // tabIndex: -1 prevents the panel itself from being focused, and inert prevents
        // all focusable descendants from being reachable via keyboard navigation.
        ...(open ? {} : { tabIndex: -1 }),
        // Always set, so a consumer `inert={false}` that React 17 and 18 would warn about is replaced too.
        inert,
      },
      { elementType: 'div' },
    ),
  };
};
