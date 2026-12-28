import { renderAccordionPanel_unstable } from '@fluentui/react-accordion';
import type { AccordionPanelState as FluentAccordionPanelState } from '@fluentui/react-accordion';
import type { JSXElement } from '@fluentui/react-utilities';

import type { AccordionPanelState } from './AccordionPanel.types';

/**
 * Renders the final JSX of the AccordionPanel component, given the state.
 */
export const renderAccordionPanel = (state: AccordionPanelState): JSXElement | null => {
  const { shouldRender, ...panelState } = state;
  if (!shouldRender) {
    return null;
  }

  return renderAccordionPanel_unstable(panelState as FluentAccordionPanelState);
};
