import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Card } from '../Card';
import { CardPreview } from './CardPreview';

const CardWrapper = ({ children }: { children?: React.ReactNode }) => <Card data-testid="wrapper">{children}</Card>;

describe('CardPreview', () => {
  isConformant({
    Component: CardPreview,
    displayName: 'CardPreview',
    requiredProps: { children: 'Preview content' },
    renderOptions: { wrapper: CardWrapper },
    getTargetElement: result => result.getByTestId('wrapper').firstElementChild as HTMLElement,
    disabledTests: ['has-top-level-file-extra'],
  });
});
