import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Accordion } from '../Accordion';
import { AccordionItem } from '../AccordionItem/AccordionItem';
import { AccordionHeader } from './AccordionHeader';

const AccordionItemWrapper = ({ children }: { children?: React.ReactNode }) => (
  <Accordion>
    <AccordionItem value="item" data-testid="wrapper">
      {children}
    </AccordionItem>
  </Accordion>
);

describe('AccordionHeader', () => {
  isConformant({
    Component: AccordionHeader,
    displayName: 'AccordionHeader',
    requiredProps: { children: 'Header' },
    renderOptions: { wrapper: AccordionItemWrapper },
    getTargetElement: result => result.getByTestId('wrapper').firstElementChild as HTMLElement,
    disabledTests: ['has-top-level-file-extra'],
  });
});
