'use client';

import * as React from 'react';
import { useAccordionPanelBase_unstable } from '@fluentui/react-accordion';
import { useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';

import type { AccordionPanelProps, AccordionPanelState } from './AccordionPanel.types';
import { toDataAttributeValue } from '../../../utils';

/**
 * Returns the state for an AccordionPanel component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderAccordionPanel`.
 */
export const useAccordionPanel = (props: AccordionPanelProps, ref: React.Ref<HTMLElement>): AccordionPanelState => {
  const state: AccordionPanelState = useAccordionPanelBase_unstable(props, ref);

  // The v9 base hook passes `inert: true` while closed. React 17 and 18 don't know `inert` as a boolean attribute:
  // they warn and drop it, which leaves a closed panel's content focusable. Remove the prop and set the attribute
  // on the DOM node instead (same approach as CarouselViewport).
  const panelRef = React.useRef<HTMLDivElement>(null);
  /* eslint-disable react-hooks/immutability */
  delete (state.root as { inert?: unknown }).inert;
  state.root.ref = useMergedRefs(state.root.ref, panelRef);
  /* eslint-enable react-hooks/immutability */

  // A layout effect runs before paint, so focus can't land in a closing panel.
  useIsomorphicLayoutEffect(() => {
    panelRef.current?.toggleAttribute('inert', !state.open);
  }, [state.open]);

  // Set data attribute for open state to simplify styling.
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-open'] = toDataAttributeValue(state.open);

  return state;
};
