import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';

export type CarouselNavButtonSlots = {
  /** The full-size `role="tab"` target. Paint the focus ring here, not on the indicator. */
  root: Slot<'button'>;
  /** The visual mark. Elongate it when selected so position doesn't depend on color alone. */
  indicator: NonNullable<Slot<'span'>>;
};

export type CarouselNavButtonProps = ComponentProps<Partial<CarouselNavButtonSlots>> & {
  /**
   * Zero-based index of the page this tab selects. Defaults to the index `CarouselNav` renders this item for, so pass
   * it only when rendering the button some other way.
   */
  index?: number;
};

export type CarouselNavButtonState = ComponentState<CarouselNavButtonSlots> & {
  root: {
    /** Present on the tab of the selected group. */
    'data-selected'?: string;
  };
};
