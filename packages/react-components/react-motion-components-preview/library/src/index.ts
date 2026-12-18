export {
  Collapse,
  CollapseSnappy,
  CollapseRelaxed,
  CollapseDelayed,
  type CollapseParams,
  type CollapseInParams,
  type CollapseOutParams,
  type CollapseDurations,
  type CollapseOrientation,
} from './components/Collapse';
export {
  Fade,
  FadeSnappy,
  FadeRelaxed,
  type FadeParams,
  type FadeInParams,
  type FadeOutParams,
} from './components/Fade';
export {
  Scale,
  ScaleSnappy,
  ScaleRelaxed,
  type ScaleParams,
  type ScaleInParams,
  type ScaleOutParams,
} from './components/Scale';
export {
  Slide,
  SlideSnappy,
  SlideRelaxed,
  type SlideParams,
  type SlideInParams,
  type SlideOutParams,
} from './components/Slide';
export { Blur, type BlurParams, type BlurInParams, type BlurOutParams } from './components/Blur';
export { Rotate, type RotateParams, type RotateInParams, type RotateOutParams } from './components/Rotate';
export { Stagger, type StaggerProps } from './choreography/Stagger';

// Motion Atoms
export {
  blur,
  blurIn,
  blurOut,
  type BlurPose,
  type BlurOptions,
  type BlurInOptions,
  type BlurOutOptions,
} from './atoms/blur-atom';
export {
  fade,
  fadeIn,
  fadeOut,
  type FadeInOptions,
  type FadeOptions,
  type FadeOutOptions,
  type FadePose,
} from './atoms/fade-atom';
export {
  rotate,
  rotateIn,
  rotateOut,
  type RotateAxis,
  type RotatePose,
  type RotateOptions,
  type RotateInOptions,
  type RotateOutOptions,
} from './atoms/rotate-atom';
export {
  scale,
  scaleIn,
  scaleOut,
  type ScaleInOptions,
  type ScaleOptions,
  type ScaleOutOptions,
  type ScalePose,
} from './atoms/scale-atom';
export {
  slide,
  slideIn,
  slideOut,
  type SlidePose,
  type SlideOptions,
  type SlideInOptions,
  type SlideOutOptions,
} from './atoms/slide-atom';
export type { MotionTiming, PresenceDirectionalTiming } from './types';
// TODO: consider whether to export some or all collapse atoms
