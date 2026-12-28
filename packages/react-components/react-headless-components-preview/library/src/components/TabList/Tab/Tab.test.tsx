import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { TabList } from '../TabList';
import { Tab } from './Tab';

const TabListWrapper = ({ children }: { children?: React.ReactNode }) => (
  <TabList aria-label="Sections">{children}</TabList>
);

describe('Tab', () => {
  isConformant({
    Component: Tab,
    displayName: 'Tab',
    requiredProps: { value: 'overview', children: 'Overview' },
    renderOptions: { wrapper: TabListWrapper },
    getTargetElement: result => result.getByRole('tab'),
    disabledTests: ['has-top-level-file-extra'],
  });
});
