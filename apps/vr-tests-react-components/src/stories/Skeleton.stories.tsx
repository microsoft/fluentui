import * as React from 'react';
import type { Meta } from '@storybook/react-webpack5';
import { MotionBehaviourProvider } from '@fluentui/react-motion';
import { Skeleton, SkeletonItem } from '@fluentui/react-skeleton';
import { Steps, type StoryParameters } from 'storywright';

import { getStoryVariant, TestWrapperDecoratorFixedWidth, HIGH_CONTRAST, DARK_MODE, RTL } from '../utilities';

export default {
  title: 'Skeleton converged',

  decorators: [TestWrapperDecoratorFixedWidth],
  parameters: {
    storyWright: { steps: new Steps().snapshot('default', { cropTo: '.testWrapper' }).end() },
  } satisfies StoryParameters,
} satisfies Meta<typeof Skeleton>;

export const OpaqueSkeletonWithRectangle = () => (
  <Skeleton>
    <SkeletonItem style={{ width: '96px' }} />
  </Skeleton>
);
OpaqueSkeletonWithRectangle.storyName = 'Opaque Skeleton with rectangle';

export const OpaqueSkeletonWithRectangleHighContrast = getStoryVariant(OpaqueSkeletonWithRectangle, HIGH_CONTRAST);

export const OpaqueSkeletonWithRectangleDarkMode = getStoryVariant(OpaqueSkeletonWithRectangle, DARK_MODE);

export const OpaqueSkeletonWithRectangleRTL = getStoryVariant(OpaqueSkeletonWithRectangle, RTL);

export const OpaqueSkeletonWithCircle = () => (
  <Skeleton>
    <SkeletonItem shape="circle" />
  </Skeleton>
);
OpaqueSkeletonWithCircle.storyName = 'Opaque Skeleton with circle';

export const OpaqueSkeletonWithCircleHighContrast = getStoryVariant(OpaqueSkeletonWithCircle, HIGH_CONTRAST);

export const OpaqueSkeletonWithCircleDarkMode = getStoryVariant(OpaqueSkeletonWithCircle, DARK_MODE);

export const OpaqueSkeletonWithCircleRTL = getStoryVariant(OpaqueSkeletonWithCircle, RTL);

export const OpaqueSkeletonWithSquare = () => (
  <Skeleton>
    <SkeletonItem shape="square" />
  </Skeleton>
);
OpaqueSkeletonWithSquare.storyName = 'Opaque Skeleton with square';

export const OpaqueSkeletonWithSquareHighContrast = getStoryVariant(OpaqueSkeletonWithSquare, HIGH_CONTRAST);

export const OpaqueSkeletonWithSquareDarkMode = getStoryVariant(OpaqueSkeletonWithSquare, DARK_MODE);

export const OpaqueSkeletonWithSquareRTL = getStoryVariant(OpaqueSkeletonWithSquare, RTL);

export const TranslucentSkeletonWithRectangle = () => (
  <Skeleton appearance="translucent">
    <SkeletonItem style={{ width: '96px' }} />
  </Skeleton>
);
TranslucentSkeletonWithRectangle.storyName = 'Translucent Skeleton with rectangle';

export const TranslucentSkeletonWithRectangleHighContrast = getStoryVariant(
  TranslucentSkeletonWithRectangle,
  HIGH_CONTRAST,
);

export const TranslucentSkeletonWithRectangleDarkMode = getStoryVariant(TranslucentSkeletonWithRectangle, DARK_MODE);

export const TranslucentSkeletonWithCircle = () => (
  <Skeleton appearance="translucent">
    <SkeletonItem shape="circle" />
  </Skeleton>
);

TranslucentSkeletonWithCircle.storyName = 'Translucent Skeleton with circle';

export const TranslucentSkeletonWithCircleHighContrast = getStoryVariant(TranslucentSkeletonWithCircle, HIGH_CONTRAST);

export const TranslucentSkeletonWithCircleDarkMode = getStoryVariant(TranslucentSkeletonWithCircle, DARK_MODE);

export const TranslucentSkeletonWithSquare = () => (
  <Skeleton appearance="translucent">
    <SkeletonItem shape="square" />
  </Skeleton>
);
TranslucentSkeletonWithSquare.storyName = 'Translucent Skeleton with square';

export const TranslucentSkeletonWithSquareHighContrast = getStoryVariant(TranslucentSkeletonWithSquare, HIGH_CONTRAST);

export const TranslucentSkeletonWithSquareDarkMode = getStoryVariant(TranslucentSkeletonWithSquare, DARK_MODE);

export const OpaqueSkeletonWithPulse = () => (
  <Skeleton animation="pulse">
    <SkeletonItem style={{ width: '96px' }} />
  </Skeleton>
);
OpaqueSkeletonWithPulse.storyName = 'Opaque Skeleton with pulse';

export const OpaqueSkeletonWithPulseHighContrast = getStoryVariant(OpaqueSkeletonWithPulse, HIGH_CONTRAST);

export const OpaqueSkeletonWithPulseDarkMode = getStoryVariant(OpaqueSkeletonWithPulse, DARK_MODE);

export const TranslucentSkeletonWithPulse = () => (
  <Skeleton animation="pulse" appearance="translucent">
    <SkeletonItem style={{ width: '96px' }} />
  </Skeleton>
);
TranslucentSkeletonWithPulse.storyName = 'Translucent Skeleton with pulse';

export const TranslucentSkeletonWithPulseDarkMode = getStoryVariant(TranslucentSkeletonWithPulse, DARK_MODE);

export const OpaqueSkeletonMotionDisabled = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
    <Skeleton animation="wave">
      <SkeletonItem skeletonMotion={null} style={{ width: '96px' }} />
    </Skeleton>
    <Skeleton animation="pulse">
      <SkeletonItem skeletonMotion={null} style={{ width: '96px' }} />
    </Skeleton>
  </div>
);
OpaqueSkeletonMotionDisabled.storyName = 'Opaque Skeleton with motion disabled';

export const TranslucentSkeletonMotionDisabled = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
    <Skeleton animation="wave" appearance="translucent">
      <SkeletonItem skeletonMotion={null} style={{ width: '96px' }} />
    </Skeleton>
    <Skeleton animation="pulse" appearance="translucent">
      <SkeletonItem skeletonMotion={null} style={{ width: '96px' }} />
    </Skeleton>
  </div>
);
TranslucentSkeletonMotionDisabled.storyName = 'Translucent Skeleton with motion disabled';

export const OpaqueSkeletonMotionSkipped = () => (
  <MotionBehaviourProvider value="skip">
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <Skeleton animation="wave">
        <SkeletonItem style={{ width: '96px' }} />
      </Skeleton>
      <Skeleton animation="pulse">
        <SkeletonItem style={{ width: '96px' }} />
      </Skeleton>
    </div>
  </MotionBehaviourProvider>
);
OpaqueSkeletonMotionSkipped.storyName = 'Opaque Skeleton with MotionBehaviourProvider skip';
