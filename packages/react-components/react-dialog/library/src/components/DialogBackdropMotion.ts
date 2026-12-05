import * as React from 'react';
import type { PresenceComponentProps } from '@fluentui/react-motion';
import { FadeRelaxed } from '@fluentui/react-motion-components-preview';
import type { JSXElement } from '@fluentui/react-utilities';
import type { DialogBackdropMotionParams } from './DialogSurface/DialogSurface.types';

export const DialogBackdropMotion = (props: PresenceComponentProps & DialogBackdropMotionParams): JSXElement => {
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const { outOpacity, fromOpacity, toOpacity, ...rest } = props;
  const from = fromOpacity ?? outOpacity;
  const to = toOpacity ?? outOpacity;

  return React.createElement(FadeRelaxed, {
    ...rest,
    ...(from !== undefined ? { fromOpacity: from } : {}),
    ...(to !== undefined ? { toOpacity: to } : {}),
  });
};

DialogBackdropMotion.displayName = 'DialogBackdropMotion';
