/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */
import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { MotionRefForwarderReset } from '@fluentui/react-motion';
import type { MenuPopoverSlots, MenuPopoverState } from './MenuPopover.types';
import { Portal } from '@fluentui/react-portal';

/**
 * Render the final JSX of MenuPopover
 */
export const renderMenuPopover_unstable = (state: MenuPopoverState): JSXElement => {
  assertSlots<MenuPopoverSlots>(state);

  const root = (
    <MotionRefForwarderReset>
      <state.root />
    </MotionRefForwarderReset>
  );

  if (state.inline) {
    return (
      <>
        {root}
        {state.safeZone}
      </>
    );
  }

  return (
    <Portal mountNode={state.mountNode}>
      {root}
      {state.safeZone}
    </Portal>
  );
};
