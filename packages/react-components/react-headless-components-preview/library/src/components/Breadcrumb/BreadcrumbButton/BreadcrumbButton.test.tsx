import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Breadcrumb } from '../Breadcrumb';
import { BreadcrumbItem } from '../BreadcrumbItem/BreadcrumbItem';
import { BreadcrumbButton } from './BreadcrumbButton';

const BreadcrumbItemWrapper = ({ children }: { children?: React.ReactNode }) => (
  <Breadcrumb>
    <BreadcrumbItem>{children}</BreadcrumbItem>
  </Breadcrumb>
);

describe('BreadcrumbButton', () => {
  isConformant({
    Component: BreadcrumbButton,
    displayName: 'BreadcrumbButton',
    requiredProps: { children: 'Home' },
    renderOptions: { wrapper: BreadcrumbItemWrapper },
    getTargetElement: result => result.getByRole('button'),
    disabledTests: ['has-top-level-file-extra'],
  });
});
