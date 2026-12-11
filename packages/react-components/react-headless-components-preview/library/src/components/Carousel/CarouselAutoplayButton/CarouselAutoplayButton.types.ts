import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';
import type { ButtonProps } from '../../Button';

export type CarouselAutoplayButtonSlots = {
  /** Text button, not a toggle. Its visible label is its accessible name. */
  root: NonNullable<Slot<Extract<ButtonProps, { as?: 'button' }>>>;
};

export type CarouselAutoplayButtonProps = ComponentProps<CarouselAutoplayButtonSlots> & {
  /** Defaults to "Play". */
  playLabel?: string;
  /** Defaults to "Pause". */
  pauseLabel?: string;
  /**
   * Shown, as the button's name, while the user prefers reduced motion and autoplay is unavailable. Defaults to
   * "Autoplay unavailable (reduced motion)".
   */
  reducedMotionLabel?: string;
};

export type CarouselAutoplayButtonState = ComponentState<CarouselAutoplayButtonSlots> & {
  /** False with fewer than two pages or a static collection. */
  rendered: boolean;
  root: {
    /**
     * Indicates that this element is an autoplay action button.
     */
    'data-carousel-action'?: 'autoplay';
    /** Present while the user prefers reduced motion, which makes autoplay unavailable. */
    'data-reduced-motion'?: string;
  };
};
