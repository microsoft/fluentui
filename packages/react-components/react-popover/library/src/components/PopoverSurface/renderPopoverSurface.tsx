/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */
import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { MotionRefForwarderReset } from '@fluentui/react-motion';
import { Portal } from '@fluentui/react-portal';
import type { PopoverSurfaceSlots, PopoverSurfaceState } from './PopoverSurface.types';

/**
 * Render the final JSX of PopoverSurface
 */
export const renderPopoverSurface_unstable = (state: PopoverSurfaceState): JSXElement => {
  assertSlots<PopoverSurfaceSlots>(state);

  // React rejects JSX children alongside dangerouslySetInnerHTML, so the HTML-only case must stay self-closing
  const { children, dangerouslySetInnerHTML } = state.root;
  const htmlOnly =
    dangerouslySetInnerHTML !== undefined &&
    dangerouslySetInnerHTML !== null &&
    (children === undefined || children === null) &&
    !state.withArrow;

  const surface = (
    <MotionRefForwarderReset>
      {htmlOnly ? (
        <state.root />
      ) : (
        <state.root>
          {state.withArrow && <div ref={state.arrowRef} className={state.arrowClassName} />}
          {children}
        </state.root>
      )}
    </MotionRefForwarderReset>
  );

  if (state.inline) {
    return surface;
  }

  return <Portal mountNode={state.mountNode}>{surface}</Portal>;
};
