'use client';

import * as React from 'react';
import type { PresenceDirection } from '@fluentui/react-motion';
import { presenceMotionSlot } from '@fluentui/react-motion';
import { mergeCallbacks, slot } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';

import { type DrawerMotionParams, InlineDrawerMotion } from '../../shared/drawerMotions';
import { useDrawerDefaultProps } from '../../shared/useDrawerDefaultProps';
import type {
  InlineDrawerBaseProps,
  InlineDrawerBaseState,
  InlineDrawerProps,
  InlineDrawerState,
  SurfaceMotionSlotProps,
} from './InlineDrawer.types';

const STATIC_MOTION = {
  active: true,
  canRender: true,
  ref: React.createRef<HTMLDivElement>(),
  type: 'idle' as const,
};

/**
 * Create the state required to render InlineDrawer.
 *
 * The returned state can be modified with hooks such as useInlineDrawerStyles_unstable,
 * before being passed to renderInlineDrawer_unstable.
 *
 * @param props - props from this instance of InlineDrawer
 * @param ref - reference to root HTMLElement of InlineDrawer
 */
export const useInlineDrawer_unstable = (props: InlineDrawerProps, ref: React.Ref<HTMLElement>): InlineDrawerState => {
  const { size, position, open, unmountOnClose } = useDrawerDefaultProps(props);
  // `size` is a design prop handled here, it is not part of the base props.
  const { separator = false, surfaceMotion, size: _size, ...baseProps } = props;
  const { dir } = useFluent();
  const [animationDirection, setAnimationDirection] = React.useState<PresenceDirection>(open ? 'enter' : 'exit');

  // Without a motion no callback runs, so the direction has to follow `open`
  const direction: PresenceDirection = open ? 'enter' : 'exit';
  if (surfaceMotion === null && animationDirection !== direction) {
    setAnimationDirection(direction);
  }

  const onMotionFinish: SurfaceMotionSlotProps['onMotionFinish'] = (_, data) => setAnimationDirection(data.direction);
  const onMotionStart: SurfaceMotionSlotProps['onMotionStart'] = (_, data) => {
    if (data.direction === 'enter') {
      setAnimationDirection('enter');
    }
  };

  const baseState = useInlineDrawerBase_unstable(baseProps, ref);

  return {
    ...baseState,
    components: {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ...baseState.components,
      // casting from internal type that has required properties
      // to external type that only has optional properties
      // converting to unknown first as both Function component signatures are not compatible
      surfaceMotion: InlineDrawerMotion as unknown as React.FC<SurfaceMotionSlotProps>,
    },
    size,
    separator,
    animationDirection,
    surfaceMotion: presenceMotionSlot<DrawerMotionParams>(
      surfaceMotion && {
        ...surfaceMotion,
        onMotionFinish: mergeCallbacks(onMotionFinish, surfaceMotion.onMotionFinish),
        onMotionStart: mergeCallbacks(onMotionStart, surfaceMotion.onMotionStart),
      },
      {
        elementType: InlineDrawerMotion,
        defaultProps: {
          position,
          size,
          dir,
          visible: open,
          appear: unmountOnClose,
          unmountOnExit: unmountOnClose,
          onMotionFinish,
          onMotionStart,
        },
      },
    ),

    // Deprecated props
    motion: STATIC_MOTION,
  } satisfies InlineDrawerState;
};

export const useInlineDrawerBase_unstable = (
  props: InlineDrawerBaseProps,
  ref: React.Ref<HTMLElement>,
): InlineDrawerBaseState => {
  const { position, open, unmountOnClose } = useDrawerDefaultProps(props);
  const { position: _position, open: _open, unmountOnClose: _unmountOnClose, ...rest } = props;

  return {
    components: {
      root: 'div',
    },

    root: slot.always(
      {
        ...rest,
        // `ref` is typed as `HTMLElement` for backwards compatibility, the root is always a `div`
        ref: ref as React.Ref<HTMLDivElement>,
        'aria-hidden': !unmountOnClose && !open ? true : undefined,
      },
      { elementType: 'div' },
    ),

    open,
    position,
    unmountOnClose,
  } satisfies InlineDrawerBaseState;
};
