import type { MotionSlotProps } from '@fluentui/react-motion';
import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';
import type { SkeletonProps } from '../Skeleton/Skeleton.types';

/**
 * Direct customization parameters accepted by SkeletonItem's `skeletonMotion` slot.
 */
export type SkeletonItemMotionParams = {
  /**
   * Duration of one skeleton animation cycle, in milliseconds.
   * @default 3000 for wave, 1000 for pulse
   */
  duration?: number;

  /**
   * Easing curve for the skeleton animation.
   * @default 'ease-in-out'
   */
  easing?: string;
};

export type SkeletonItemSlots = {
  root: Slot<'div', 'span'>;

  /**
   * Motion slot for the SkeletonItem's wave or pulse overlay animation.
   * Pass direct params (such as `{ duration: 2000 }`), an `imperativeRef`, a custom motion render function,
   * or `null` to disable motion.
   */
  skeletonMotion?: Slot<MotionSlotProps<SkeletonItemMotionParams>>;
};

/**
 * SkeletonItem Props
 */
export type SkeletonItemProps = ComponentProps<SkeletonItemSlots> &
  Pick<SkeletonProps, 'size' | 'shape'> & {
    /**
     * Sets the animation of the SkeletonItem
     * @default wave
     */
    animation?: 'wave' | 'pulse';

    /**
     * Sets the appearance of the SkeletonItem
     * @default opaque
     */
    appearance?: 'opaque' | 'translucent';
  };

/**
 * SkeletonItem base props, excluding design-related props like animation, appearance, size, shape, and skeletonMotion.
 */
export type SkeletonItemBaseProps = Omit<
  SkeletonItemProps,
  'animation' | 'appearance' | 'size' | 'shape' | 'skeletonMotion'
>;

/**
 * State used in rendering SkeletonItem
 */
export type SkeletonItemState = ComponentState<SkeletonItemSlots> &
  Required<Pick<SkeletonItemProps, 'animation' | 'appearance' | 'size' | 'shape'>>;

/**
 * SkeletonItem base state, excluding design-related state like animation, appearance, size, shape, and skeletonMotion.
 */
export type SkeletonItemBaseState = ComponentState<Omit<SkeletonItemSlots, 'skeletonMotion'>>;
