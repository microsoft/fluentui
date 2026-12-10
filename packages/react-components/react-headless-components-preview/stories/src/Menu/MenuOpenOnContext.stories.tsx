import * as React from 'react';
import { Menu, MenuTrigger, MenuPopover, MenuList, MenuItem } from '@fluentui/react-headless-components-preview/menu';
import { PositioningEngineProvider } from '@fluentui/react-headless-components-preview/positioning';
import { createJsPositioningFallback } from '@fluentui/react-headless-components-preview/positioning-js';

import styles from './menu.module.css';

// CSS anchor positioning can't anchor to the virtual element at the pointer, the JavaScript fallback positions next to it
const fallback = createJsPositioningFallback();

export const OpenOnContext = (): React.ReactNode => (
  <PositioningEngineProvider fallback={fallback}>
    <Menu openOnContext>
      <MenuTrigger>
        <div className={styles.contextTarget}>Right-click me</div>
      </MenuTrigger>
      <MenuPopover className={styles.surface}>
        <MenuList className={styles.list}>
          <MenuItem className={styles.item}>Cut</MenuItem>
          <MenuItem className={styles.item}>Copy</MenuItem>
          <MenuItem className={styles.item}>Paste</MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  </PositioningEngineProvider>
);

OpenOnContext.parameters = {
  docs: {
    description: {
      story:
        'A context menu opens at the pointer, a virtual element that CSS anchor positioning cannot anchor to: it needs ' +
        'the JavaScript fallback of a `PositioningEngineProvider`, e.g. `createJsPositioningFallback()` of ' +
        '`@fluentui/react-headless-components-preview/positioning-js`.',
    },
  },
};
