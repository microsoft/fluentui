/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { renderTeachingPopoverCarousel_unstable } from '@fluentui/react-teaching-popover';
import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type {
  TeachingPopoverCarouselContextValues,
  TeachingPopoverCarouselState,
  TeachingPopoverCarouselSlots,
} from './TeachingPopoverCarousel.types';

export const renderTeachingPopoverCarousel = (
  state: TeachingPopoverCarouselState,
  contextValues: TeachingPopoverCarouselContextValues,
): JSXElement => {
  assertSlots<TeachingPopoverCarouselSlots>(state);

  return renderTeachingPopoverCarousel_unstable(
    {
      ...state,
      root: {
        ...state.root,
        children: (
          <>
            {state.root.children}
            <state.liveRegion />
          </>
        ),
      },
    },
    contextValues,
  );
};
