import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Toolbar } from '../Toolbar';
import { ToolbarDivider } from './ToolbarDivider';

const ToolbarWrapper = ({ children }: { children?: React.ReactNode }) => (
  <Toolbar aria-label="Text formatting">{children}</Toolbar>
);

describe('ToolbarDivider', () => {
  isConformant({
    Component: ToolbarDivider,
    displayName: 'ToolbarDivider',
    renderOptions: { wrapper: ToolbarWrapper },
    getTargetElement: result => result.getByRole('separator'),
    disabledTests: ['has-top-level-file-extra'],
  });
});
