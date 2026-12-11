import * as React from 'react';
import type { JSXElement } from '@fluentui/react-components';
import { Button, Menu, MenuTrigger, MenuList, MenuItem, MenuPopover } from '@fluentui/react-components';

export const OpenOnHover = (): JSXElement => (
  <Menu openOnHover>
    <MenuTrigger disableButtonEnhancement>
      <Button>Hover to open</Button>
    </MenuTrigger>

    <MenuPopover>
      <MenuList>
        <MenuItem>New</MenuItem>
        <MenuItem>Open</MenuItem>
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <MenuItem>Share</MenuItem>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Email</MenuItem>
              <MenuItem>Teams</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
        <MenuItem>Close</MenuItem>
      </MenuList>
    </MenuPopover>
  </Menu>
);

OpenOnHover.parameters = {
  docs: {
    description: {
      story: [
        'Use the `openOnHover` prop to open the menu when the pointer hovers the trigger.',
        'The menu closes after `hoverDelay` once the pointer leaves both the trigger and the popover.',
      ].join('\n'),
    },
  },
};
