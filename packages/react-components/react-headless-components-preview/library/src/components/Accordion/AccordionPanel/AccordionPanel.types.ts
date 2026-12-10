import type { AccordionPanelBaseProps, AccordionPanelBaseState } from '@fluentui/react-accordion';

export type { AccordionPanelSlots } from '@fluentui/react-accordion';

export type AccordionPanelProps = AccordionPanelBaseProps & {
  /**
   * Unmounts the panel after its CSS exit animations and transitions end, and mounts it again when opened.
   * Unmounting discards the panel's state and DOM, so find-in-page cannot see its closed content.
   * When false, closed panels stay mounted and inert, allowing CSS to animate the reveal.
   * @default false
   */
  unmountOnClose?: boolean;
};

export type AccordionPanelState = AccordionPanelBaseState & {
  /** Whether the panel is rendered, including while its exit animations and transitions run. */
  shouldRender: boolean;
  root: {
    /**
     * Data attribute set when the accordion panel is open.
     */
    'data-open'?: string;
  };
};
