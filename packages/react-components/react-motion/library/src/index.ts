export { motionTokens, durations, curves } from './motions/motionTokens';

export {
  createMotionComponent,
  type MotionComponentProps,
  type MotionComponent,
} from './factories/createMotionComponent';
export { createMotionComponentVariant } from './factories/createMotionComponentVariant';
export {
  createPresenceComponent,
  type PresenceComponentProps,
  type PresenceComponent,
  type PresenceComponentOptions,
} from './factories/createPresenceComponent';
export { BASE_PRESENCE_TIMING_PAIRS } from './factories/presenceParams';
export { createPresenceComponentVariant } from './factories/createPresenceComponentVariant';

export { PresenceGroup } from './components/PresenceGroup';
export { MotionRefForwarder, MotionRefForwarderReset, useMotionForwardedRef } from './components/MotionRefForwarder';

export { motionSlot, type MotionSlotProps } from './slots/motionSlot';
export { presenceMotionSlot, type PresenceMotionSlotProps } from './slots/presenceMotionSlot';

export {
  PresenceGroupChildProvider,
  usePresenceGroupChildContext,
  type PresenceGroupChildContextValue,
} from './contexts/PresenceGroupChildContext';

export type {
  AtomMotion,
  AtomMotionFn,
  BasePresenceParams,
  PresenceMotion,
  PresenceMotionFn,
  PresenceDirection,
  PresenceDuration,
  PresenceEasing,
  PresenceDelay,
  MotionImperativeRef,
  MotionParam,
} from './types';

export { MotionBehaviourProvider } from './contexts/MotionBehaviourContext';
