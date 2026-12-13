import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Card } from '../Card';
import { CardFooter } from './CardFooter';

const CardWrapper = ({ children }: { children?: React.ReactNode }) => <Card data-testid="wrapper">{children}</Card>;

describe('CardFooter', () => {
  isConformant({
    Component: CardFooter,
    displayName: 'CardFooter',
    requiredProps: { children: 'Footer content' },
    renderOptions: { wrapper: CardWrapper },
    getTargetElement: result => result.getByTestId('wrapper').firstElementChild as HTMLElement,
    disabledTests: ['has-top-level-file-extra'],
  });
});
