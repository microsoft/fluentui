'use client';

import * as React from 'react';
import { useAccordionPanelBase_unstable } from '@fluentui/react-accordion';

import type { AccordionPanelProps, AccordionPanelState } from './AccordionPanel.types';
import { useLayerPresence } from '../../../hooks/top-layer';
import { toDataAttributeValue } from '../../../utils';

/**
 * Returns the state for an AccordionPanel component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderAccordionPanel`.
 */
export const useAccordionPanel = (props: AccordionPanelProps, ref: React.Ref<HTMLElement>): AccordionPanelState => {
  const { unmountOnClose = false, ...baseProps } = props;
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  // TODO: Use useMergedRefs once it preserves React 19 ref cleanups: https://github.com/microsoft/fluentui/issues/37423
  const mergedRef = React.useCallback(
    (element: HTMLDivElement | null) => {
      panelRef.current = element;
      if (typeof ref === 'function') {
        const cleanup: unknown = ref(element);
        if (typeof cleanup === 'function') {
          return () => {
            panelRef.current = null;
            cleanup();
          };
        }
      } else if (ref) {
        Object.assign(ref, { current: element });
      }
    },
    [ref],
  );
  const state: Omit<AccordionPanelState, 'shouldRender'> = useAccordionPanelBase_unstable(baseProps, mergedRef);

  /* eslint-disable react-hooks/immutability -- the headless layer decorates the base state's root slot */
  // Set data attribute for open state to simplify styling.
  state.root['data-open'] = toDataAttributeValue(state.open);
  /* eslint-enable react-hooks/immutability */

  const { shouldRender } = useLayerPresence(panelRef, { open: state.open, unmountOnClose });

  return { ...state, shouldRender };
};
