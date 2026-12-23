import type { MotionComponentProps, PresenceComponent } from '@fluentui/react-motion';
import type * as React from 'react';
import type {
  Blur,
  BlurInParams,
  BlurOutParams,
  BlurParams,
  Collapse,
  CollapseDelayed,
  CollapseInParams,
  CollapseOrientation,
  CollapseOutParams,
  CollapseParams,
  Fade,
  FadeInParams,
  FadeOutParams,
  FadeParams,
  FadeSnappy,
  PresenceDirectionalTiming,
  Rotate,
  RotateInParams,
  RotateOutParams,
  RotateParams,
  Scale,
  ScaleInParams,
  ScaleOutParams,
  ScaleParams,
  Slide,
  SlideInParams,
  SlideOutParams,
  SlideParams,
} from '../index';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;
type Flat<T> = { [K in keyof T]: T[K] };
type ComponentPropsOf<C> = C extends React.FC<infer P> ? P : never;

type CheckPresenceDirectionalTiming = Assert<
  Equal<
    Flat<PresenceDirectionalTiming>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
    }
  >
>;

type CheckFadeInParams = Assert<
  Equal<
    Flat<FadeInParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      fromOpacity?: number;
    }
  >
>;

type CheckFadeOutParams = Assert<
  Equal<
    Flat<FadeOutParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      toOpacity?: number;
    }
  >
>;

type CheckScaleInParams = Assert<
  Equal<
    Flat<ScaleInParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      fromScale?: number;
    }
  >
>;

type CheckScaleOutParams = Assert<
  Equal<
    Flat<ScaleOutParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      toScale?: number;
    }
  >
>;

type CheckSlideInParams = Assert<
  Equal<
    Flat<SlideInParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      fromX?: string;
      fromY?: string;
    }
  >
>;

type CheckSlideOutParams = Assert<
  Equal<
    Flat<SlideOutParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      toX?: string;
      toY?: string;
    }
  >
>;

type CheckRotateInParams = Assert<
  Equal<
    Flat<RotateInParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      axis?: 'x' | 'y' | 'z';
      fromAngle?: number;
    }
  >
>;

type CheckRotateOutParams = Assert<
  Equal<
    Flat<RotateOutParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      axis?: 'x' | 'y' | 'z';
      toAngle?: number;
    }
  >
>;

type CheckBlurInParams = Assert<
  Equal<
    Flat<BlurInParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      fromRadius?: string;
    }
  >
>;

type CheckBlurOutParams = Assert<
  Equal<
    Flat<BlurOutParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      toRadius?: string;
    }
  >
>;

type CheckCollapseInParams = Assert<
  Equal<
    Flat<CollapseInParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      orientation?: CollapseOrientation;
      fromSize?: string;
      sizeDuration?: number;
      opacityDuration?: number;
      staggerDelay?: number;
    }
  >
>;

type CheckCollapseOutParams = Assert<
  Equal<
    Flat<CollapseOutParams>,
    {
      duration?: number;
      easing?: string;
      delay?: number;
      animateOpacity?: boolean;
      orientation?: CollapseOrientation;
      toSize?: string;
      sizeDuration?: number;
      opacityDuration?: number;
      staggerDelay?: number;
    }
  >
>;

type CheckFadeComponent = Assert<Equal<typeof Fade, PresenceComponent<FadeParams, FadeInParams, FadeOutParams>>>;
type CheckFadeSnappyComponent = Assert<
  Equal<typeof FadeSnappy, PresenceComponent<FadeParams, FadeInParams, FadeOutParams>>
>;
type CheckScaleComponent = Assert<Equal<typeof Scale, PresenceComponent<ScaleParams, ScaleInParams, ScaleOutParams>>>;
type CheckSlideComponent = Assert<Equal<typeof Slide, PresenceComponent<SlideParams, SlideInParams, SlideOutParams>>>;
type CheckRotateComponent = Assert<
  Equal<typeof Rotate, PresenceComponent<RotateParams, RotateInParams, RotateOutParams>>
>;
type CheckBlurComponent = Assert<Equal<typeof Blur, PresenceComponent<BlurParams, BlurInParams, BlurOutParams>>>;
type CheckCollapseComponent = Assert<
  Equal<typeof Collapse, PresenceComponent<CollapseParams, CollapseInParams, CollapseOutParams>>
>;
type CheckCollapseDelayedComponent = Assert<
  Equal<typeof CollapseDelayed, PresenceComponent<CollapseParams, CollapseInParams, CollapseOutParams>>
>;

type CheckFadeInProps = Assert<
  Equal<Flat<ComponentPropsOf<typeof Fade.In>>, Flat<MotionComponentProps & FadeInParams>>
>;
type CheckFadeOutProps = Assert<
  Equal<Flat<ComponentPropsOf<typeof Fade.Out>>, Flat<MotionComponentProps & FadeOutParams>>
>;

describe('directional param contracts', () => {
  it('enforces exact directional param types at compile time', () => {
    const verified: [
      CheckPresenceDirectionalTiming,
      CheckFadeInParams,
      CheckFadeOutParams,
      CheckScaleInParams,
      CheckScaleOutParams,
      CheckSlideInParams,
      CheckSlideOutParams,
      CheckRotateInParams,
      CheckRotateOutParams,
      CheckBlurInParams,
      CheckBlurOutParams,
      CheckCollapseInParams,
      CheckCollapseOutParams,
      CheckFadeComponent,
      CheckFadeSnappyComponent,
      CheckScaleComponent,
      CheckSlideComponent,
      CheckRotateComponent,
      CheckBlurComponent,
      CheckCollapseComponent,
      CheckCollapseDelayedComponent,
      CheckFadeInProps,
      CheckFadeOutProps,
    ] = [
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ];
    expect(verified.every(Boolean)).toBe(true);
  });
});
