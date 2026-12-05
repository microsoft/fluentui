import * as React from 'react';
import type { PresenceComponentProps } from '@fluentui/react-motion';
import { Collapse } from '@fluentui/react-motion-components-preview';
import type { JSXElement } from '@fluentui/react-utilities';
import type { TreeCollapseMotionParams } from './Tree.types';

export const TreeCollapseMotion = (props: PresenceComponentProps & TreeCollapseMotionParams): JSXElement => {
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const { outSize, fromSize, toSize, ...rest } = props;
  const from = fromSize ?? outSize;
  const to = toSize ?? outSize;

  return React.createElement(Collapse, {
    ...rest,
    ...(from !== undefined ? { fromSize: from } : {}),
    ...(to !== undefined ? { toSize: to } : {}),
  });
};

TreeCollapseMotion.displayName = 'TreeCollapseMotion';
