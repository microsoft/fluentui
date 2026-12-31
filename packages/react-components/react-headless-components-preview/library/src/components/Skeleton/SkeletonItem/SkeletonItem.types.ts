import type { SkeletonItemSlots as FluentSkeletonItemSlots } from '@fluentui/react-skeleton';

export type SkeletonItemSlots = Omit<FluentSkeletonItemSlots, 'skeletonMotion'>;
export type {
  SkeletonItemBaseProps as SkeletonItemProps,
  SkeletonItemBaseState as SkeletonItemState,
} from '@fluentui/react-skeleton';
