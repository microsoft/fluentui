import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Toolbar } from '../Toolbar';
import { ToolbarButton } from '../ToolbarButton/ToolbarButton';
import { ToolbarGroup } from './ToolbarGroup';

const ToolbarWrapper = ({ children }: { children?: React.ReactNode }) => (
  <Toolbar aria-label="Text formatting" data-testid="wrapper">
    {children}
  </Toolbar>
);

describe('ToolbarGroup', () => {
  isConformant({
    Component: ToolbarGroup,
    displayName: 'ToolbarGroup',
    requiredProps: {
      children: [<ToolbarButton key="bold">Bold</ToolbarButton>, <ToolbarButton key="italic">Italic</ToolbarButton>],
    },
    renderOptions: { wrapper: ToolbarWrapper },
    getTargetElement: result => result.getByTestId('wrapper').firstElementChild as HTMLElement,
    disabledTests: ['has-top-level-file-extra'],
  });
});
