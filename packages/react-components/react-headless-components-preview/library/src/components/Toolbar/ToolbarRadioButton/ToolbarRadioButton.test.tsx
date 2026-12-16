import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Toolbar } from '../Toolbar';
import { ToolbarRadioGroup } from '../ToolbarRadioGroup/ToolbarRadioGroup';
import { ToolbarRadioButton } from './ToolbarRadioButton';

const ToolbarRadioGroupWrapper = ({ children }: { children?: React.ReactNode }) => (
  <Toolbar aria-label="Text formatting">
    <ToolbarRadioGroup aria-label="Text alignment">{children}</ToolbarRadioGroup>
  </Toolbar>
);

describe('ToolbarRadioButton', () => {
  isConformant({
    Component: ToolbarRadioButton,
    displayName: 'ToolbarRadioButton',
    requiredProps: { name: 'alignment', value: 'left', children: 'Align left' },
    renderOptions: { wrapper: ToolbarRadioGroupWrapper },
    getTargetElement: result => result.getByRole('radio'),
    disabledTests: ['has-top-level-file-extra'],
  });
});
