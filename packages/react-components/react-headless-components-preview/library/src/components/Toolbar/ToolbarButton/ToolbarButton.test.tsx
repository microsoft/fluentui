import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Toolbar } from '../Toolbar';
import { ToolbarButton } from './ToolbarButton';

const ToolbarWrapper = ({ children }: { children?: React.ReactNode }) => (
  <Toolbar aria-label="Text formatting">{children}</Toolbar>
);

describe('ToolbarButton', () => {
  isConformant({
    Component: ToolbarButton,
    displayName: 'ToolbarButton',
    requiredProps: { children: 'Bold' },
    renderOptions: { wrapper: ToolbarWrapper },
    getTargetElement: result => result.getByRole('button'),
    disabledTests: ['has-top-level-file-extra'],
  });
});
