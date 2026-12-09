import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';

export type CarouselDirectionButtonSlots = {
  /**
   * Layout wrapper that reserves the arrow's space. At a non-circular boundary it stays in layout but is
   * `hidden` and `inert`; style `[hidden]` with `visibility: hidden` rather than `display: none`.
   */
  root: Slot<'div'>;
  /**
   * Icon-only button, named "Previous" or "Next" through `aria-label` unless it has its own `aria-label` or
   * `aria-labelledby`, or visible text in its children. Pass the chevron as its children (the component's own children
   * are the button's children too) and mirror it in RTL. While the arrow is unavailable it has
   * `aria-disabled="true"`. To add a tooltip, wrap the button in a slot render function.
   */
  button: NonNullable<Slot<'button'>>;
};

export type CarouselDirectionButtonProps = ComponentProps<Partial<CarouselDirectionButtonSlots>>;

export type CarouselDirectionButtonState = ComponentState<CarouselDirectionButtonSlots> & {
  root: {
    /** Which arrow this is; also marks its layout slot while hidden. */
    'data-carousel-button': 'previous' | 'next';
  };
  /** Which direction the button navigates. */
  kind: 'previous' | 'next';
  /** False when the collection isn't paged: fewer than two groups, or controls that can't reach every group. */
  rendered: boolean;
  /** Hidden at a settled boundary. */
  hidden: boolean;
  /** Boundary reached; while a transition runs the button remains an `aria-disabled` focus anchor. */
  unavailable: boolean;
};
