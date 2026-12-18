import type {
  TeachingPopoverCarouselBaseProps,
  TeachingPopoverCarouselBaseState,
  TeachingPopoverCarouselSlots as BaseSlots,
  useTeachingPopoverCarouselContextValues_unstable,
} from '@fluentui/react-teaching-popover';
import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';

export type TeachingPopoverCarouselSlots = BaseSlots & {
  /** Announces step changes. Consumers must visually hide this slot without hiding it from assistive technology. */
  liveRegion: NonNullable<Slot<'span'>>;
};

export type TeachingPopoverCarouselProps = TeachingPopoverCarouselBaseProps &
  Pick<ComponentProps<Partial<TeachingPopoverCarouselSlots>>, 'liveRegion'>;

export type TeachingPopoverCarouselState = TeachingPopoverCarouselBaseState &
  ComponentState<TeachingPopoverCarouselSlots>;

/**
 * Context shared between TeachingPopoverCarousel and its children components.
 *
 * Derived from the v9 `useTeachingPopoverCarouselContextValues_unstable` return
 * type, which is the package's public contract for this shape.
 */
export type TeachingPopoverCarouselContextValues = ReturnType<typeof useTeachingPopoverCarouselContextValues_unstable>;
