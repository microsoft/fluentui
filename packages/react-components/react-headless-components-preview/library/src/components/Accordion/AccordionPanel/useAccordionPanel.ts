'use client';

import * as React from 'react';
import { useAccordionPanelBase_unstable } from '@fluentui/react-accordion';

import type { AccordionPanelProps, AccordionPanelState } from './AccordionPanel.types';
import { toDataAttributeValue } from '../../../utils';

const IS_REACT_19_OR_HIGHER = parseInt(React.version, 10) >= 19;

/**
 * Returns the state for an AccordionPanel component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderAccordionPanel`.
 */
export const useAccordionPanel = (props: AccordionPanelProps, ref: React.Ref<HTMLElement>): AccordionPanelState => {
  const state: AccordionPanelState = useAccordionPanelBase_unstable(props, ref);

  // The v9 base hook passes `inert: true` while closed. React 17 and 18 don't know `inert` as a boolean attribute:
  // they warn and drop it, which leaves a closed panel's content focusable. They do pass a string through, so render
  // `inert=""` there; React 19 needs the boolean. Both keep `inert` in server-rendered markup.
  if (!IS_REACT_19_OR_HIGHER && state.root.inert) {
    // eslint-disable-next-line react-hooks/immutability
    (state.root as { inert?: unknown }).inert = '';
  }

  // Set data attribute for open state to simplify styling.
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-open'] = toDataAttributeValue(state.open);

  return state;
};
