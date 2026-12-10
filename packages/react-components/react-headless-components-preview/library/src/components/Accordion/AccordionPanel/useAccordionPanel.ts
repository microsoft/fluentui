'use client';

import * as React from 'react';
import { useAccordionPanelBase_unstable } from '@fluentui/react-accordion';
import { useMergedRefs } from '@fluentui/react-utilities';

import type { AccordionPanelProps, AccordionPanelState } from './AccordionPanel.types';
import { useLayerPresence } from '../../../hooks/top-layer';
import { toDataAttributeValue } from '../../../utils';

/**
 * Returns the state for an AccordionPanel component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderAccordionPanel`.
 */
export const useAccordionPanel = (props: AccordionPanelProps, ref: React.Ref<HTMLElement>): AccordionPanelState => {
  const { unmountOnClose = false, ...baseProps } = props;
  const state: Omit<AccordionPanelState, 'shouldRender'> = useAccordionPanelBase_unstable(baseProps, ref);
  const panelRef = React.useRef<HTMLDivElement>(null);

  /* eslint-disable react-hooks/immutability -- the headless layer decorates the base state's root slot */
  state.root.ref = useMergedRefs(state.root.ref, panelRef);
  // Set data attribute for open state to simplify styling.
  state.root['data-open'] = toDataAttributeValue(state.open);
  /* eslint-enable react-hooks/immutability */

  const { shouldRender } = useLayerPresence(panelRef, { open: state.open, unmountOnClose });

  return { ...state, shouldRender };
};
