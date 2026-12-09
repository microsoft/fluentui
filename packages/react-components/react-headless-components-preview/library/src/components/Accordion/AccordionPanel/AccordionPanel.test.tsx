import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import { Accordion } from '../Accordion';
import { AccordionHeader } from '../AccordionHeader/AccordionHeader';
import { AccordionItem } from '../AccordionItem/AccordionItem';
import { AccordionPanel } from './AccordionPanel';

const OpenAccordionItemWrapper = ({ children }: { children?: React.ReactNode }) => (
  <Accordion defaultOpenItems="item">
    <AccordionItem value="item" data-testid="wrapper">
      <AccordionHeader>Header</AccordionHeader>
      {children}
    </AccordionItem>
  </Accordion>
);

describe('AccordionPanel', () => {
  isConformant({
    Component: AccordionPanel,
    displayName: 'AccordionPanel',
    requiredProps: { children: 'Panel' },
    renderOptions: { wrapper: OpenAccordionItemWrapper },
    getTargetElement: result => result.getByTestId('wrapper').lastElementChild as HTMLElement,
    disabledTests: ['has-top-level-file-extra'],
  });
});
