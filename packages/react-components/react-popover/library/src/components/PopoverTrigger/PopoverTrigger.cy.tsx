import * as React from 'react';
import { mount as mountBase } from '@fluentui/scripts-cypress';

import { FluentProvider } from '@fluentui/react-provider';
import { teamsLightTheme } from '@fluentui/react-theme';
import { useFocusableGroup } from '@fluentui/react-tabster';
import { Button } from '@fluentui/react-button';
import type { ButtonProps } from '@fluentui/react-button';

import { Popover, PopoverTrigger, PopoverSurface } from '@fluentui/react-popover';
import type { JSXElement } from '@fluentui/react-utilities';

const mount = (element: JSXElement) => {
  mountBase(<FluentProvider theme={teamsLightTheme}>{element}</FluentProvider>);
};

const popoverContentSelector = '[role="group"]';

const FocusableGroupExample = ({
  becomesDisabledFocusable = false,
  renderFunction = false,
}: {
  becomesDisabledFocusable?: boolean;
  renderFunction?: boolean;
}) => {
  const groupAttributes = useFocusableGroup({ tabBehavior: 'limited-trap-focus' });
  const [open, setOpen] = React.useState(false);
  const [disabledFocusable, setDisabledFocusable] = React.useState(false);

  React.useEffect(() => {
    if (open && becomesDisabledFocusable) {
      setDisabledFocusable(true);
    }
  }, [open, becomesDisabledFocusable]);

  const renderTrigger = (props: ButtonProps) => (
    <Button {...props} id="trigger" disabledFocusable={disabledFocusable}>
      Trigger
    </Button>
  );

  return (
    <div id="group" tabIndex={0} {...groupAttributes}>
      <Popover open={open} onOpenChange={(e, data) => setOpen(data.open)}>
        <PopoverTrigger>
          {renderFunction ? (
            renderTrigger
          ) : (
            <Button id="trigger" disabledFocusable={disabledFocusable}>
              Trigger
            </Button>
          )}
        </PopoverTrigger>
        <PopoverSurface>This is a popover</PopoverSurface>
      </Popover>
    </div>
  );
};

describe('PopoverTrigger', () => {
  describe('inside a focusable group', () => {
    it('should close on Escape and keep focus on the trigger, then leave the group on the next Escape', () => {
      mount(<FocusableGroupExample />);

      cy.get('#trigger').focus().realPress('Enter');
      cy.get(popoverContentSelector).should('exist');
      cy.realPress('Escape');
      cy.get(popoverContentSelector).should('not.exist');
      // Tabster handles Escape in a focusable group in a timeout, so wait before checking that focus stayed
      cy.wait(100);
      cy.get('#trigger').should('have.focus');
      cy.realPress('Escape');
      cy.get('#group').should('have.focus');
    });

    it('should leave the group on Escape when the trigger becomes disabledFocusable while open', () => {
      mount(<FocusableGroupExample becomesDisabledFocusable />);

      cy.get('#trigger').focus().realPress('Enter');
      cy.get(popoverContentSelector).should('exist');
      cy.get('#trigger').should('have.attr', 'aria-disabled', 'true').and('have.focus');
      cy.realPress('Escape');
      cy.get('#group').should('have.focus');
    });

    it('should leave the group on Escape when a trigger from a render function becomes disabledFocusable while open', () => {
      mount(<FocusableGroupExample becomesDisabledFocusable renderFunction />);

      cy.get('#trigger').focus().realPress('Enter');
      cy.get(popoverContentSelector).should('exist');
      cy.get('#trigger').should('have.attr', 'aria-disabled', 'true').and('have.focus');
      cy.realPress('Escape');
      cy.get('#group').should('have.focus');
    });
  });
});
