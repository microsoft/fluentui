import * as React from 'react';
import { createPresenceComponentVariant, motionTokens } from '@fluentui/react-motion';
import type { PresenceComponentProps } from '@fluentui/react-motion';
import { Scale } from '@fluentui/react-motion-components-preview';
import type { JSXElement } from '@fluentui/react-utilities';
import type { DialogSurfaceMotionParams } from './Dialog/Dialog.types';

const DialogSurfaceScaleMotion = createPresenceComponentVariant(Scale, {
  fromScale: 0.85,
  easing: motionTokens.curveDecelerateMid,
  duration: motionTokens.durationGentle,
  exitEasing: motionTokens.curveAccelerateMin,
  exitDuration: motionTokens.durationGentle,
});

export const DialogSurfaceMotion = (props: PresenceComponentProps & DialogSurfaceMotionParams): JSXElement => {
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const { outScale, fromScale, toScale, ...rest } = props;
  const from = fromScale ?? outScale;
  const to = toScale ?? outScale;

  // Normalize legacy `outScale` before forwarding to the variant so `fromScale: 0.85` does not shadow it,
  // and omit undefined endpoints so explicit `undefined` never overwrites variant defaults.
  return React.createElement(DialogSurfaceScaleMotion, {
    ...rest,
    ...(from !== undefined ? { fromScale: from } : {}),
    ...(to !== undefined ? { toScale: to } : {}),
  });
};

DialogSurfaceMotion.displayName = 'DialogSurfaceMotion';
