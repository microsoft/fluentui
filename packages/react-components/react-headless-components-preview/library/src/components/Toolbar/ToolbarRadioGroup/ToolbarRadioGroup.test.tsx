import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Toolbar } from '../Toolbar';
import { ToolbarRadioButton } from '../ToolbarRadioButton/ToolbarRadioButton';
import { ToolbarRadioGroup } from './ToolbarRadioGroup';

const ToolbarWrapper = ({ children }: { children?: React.ReactNode }) => (
  <Toolbar aria-label="Text formatting">{children}</Toolbar>
);

describe('ToolbarRadioGroup', () => {
  isConformant({
    Component: ToolbarRadioGroup,
    displayName: 'ToolbarRadioGroup',
    requiredProps: {
      'aria-label': 'Text alignment',
      children: [
        <ToolbarRadioButton key="left" name="alignment" value="left">
          Align left
        </ToolbarRadioButton>,
        <ToolbarRadioButton key="right" name="alignment" value="right">
          Align right
        </ToolbarRadioButton>,
      ],
    },
    renderOptions: { wrapper: ToolbarWrapper },
    getTargetElement: result => result.getByRole('radiogroup'),
    disabledTests: ['has-top-level-file-extra'],
  });
});
