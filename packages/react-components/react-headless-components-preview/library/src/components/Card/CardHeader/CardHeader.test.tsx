import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Card } from '../Card';
import { CardHeader } from './CardHeader';

const CardWrapper = ({ children }: { children?: React.ReactNode }) => <Card data-testid="wrapper">{children}</Card>;

describe('CardHeader', () => {
  isConformant({
    Component: CardHeader,
    displayName: 'CardHeader',
    requiredProps: { header: 'Card title', description: 'Card description' },
    renderOptions: { wrapper: CardWrapper },
    getTargetElement: result => result.getByTestId('wrapper').firstElementChild as HTMLElement,
    disabledTests: ['has-top-level-file-extra'],
  });
});
