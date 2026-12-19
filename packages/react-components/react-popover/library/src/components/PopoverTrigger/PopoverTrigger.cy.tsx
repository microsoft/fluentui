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

// A forwarding wrapper that sets disabledFocusable on its inner Button from a prop of its own
const WrappedButton = React.forwardRef<HTMLButtonElement, ButtonProps & { busy?: boolean }>(
  ({ busy, ...props }, ref) => <Button {...props} ref={ref} disabledFocusable={busy} />,
);

const FocusableGroupExample = ({
  becomesDisabledFocusable = false,
  renderFunction = false,
  wrapper = false,
}: {
  becomesDisabledFocusable?: boolean;
  renderFunction?: boolean;
  wrapper?: boolean;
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
          ) : wrapper ? (
            <WrappedButton id="trigger" busy={disabledFocusable}>
              Trigger
            </WrappedButton>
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

// Tabster handles Escape in a focusable group in a timeout
const tabsterEscapeWait = 100;

const closesAndKeepsFocusThenLeavesGroup = (element: JSXElement) => {
  mount(element);

  cy.get('#trigger').focus().realPress('Enter');
  cy.get(popoverContentSelector).should('exist');
  cy.realPress('Escape');
  cy.get(popoverContentSelector).should('not.exist');
  cy.wait(tabsterEscapeWait);
  cy.get('#trigger').should('have.focus');
  cy.realPress('Escape');
  cy.get('#group').should('have.focus');
};

// A disabledFocusable button drops its key handlers, so the trigger does not close the popover on Escape
const leavesGroupAndStaysOpen = (element: JSXElement) => {
  mount(element);

  cy.get('#trigger').focus().realPress('Enter');
  cy.get(popoverContentSelector).should('exist');
  cy.get('#trigger').should('have.attr', 'aria-disabled', 'true').and('have.focus');
  cy.realPress('Escape');
  cy.get('#group').should('have.focus');
  cy.wait(tabsterEscapeWait);
  cy.get(popoverContentSelector).should('exist');
};

describe('PopoverTrigger', () => {
  describe('inside a focusable group', () => {
    it('should close on Escape and keep focus on the trigger, then leave the group on the next Escape', () => {
      closesAndKeepsFocusThenLeavesGroup(<FocusableGroupExample />);
    });

    it('should close on Escape and keep focus on a trigger from a render function, then leave the group', () => {
      closesAndKeepsFocusThenLeavesGroup(<FocusableGroupExample renderFunction />);
    });

    it('should close on Escape and keep focus on a wrapped trigger, then leave the group', () => {
      closesAndKeepsFocusThenLeavesGroup(<FocusableGroupExample wrapper />);
    });

    it('should leave the group on Escape and stay open when the trigger becomes disabledFocusable while open', () => {
      leavesGroupAndStaysOpen(<FocusableGroupExample becomesDisabledFocusable />);
    });

    it('should leave the group on Escape and stay open when a trigger from a render function becomes disabledFocusable while open', () => {
      leavesGroupAndStaysOpen(<FocusableGroupExample becomesDisabledFocusable renderFunction />);
    });

    it('should leave the group on Escape and stay open when a wrapped trigger becomes disabledFocusable while open', () => {
      leavesGroupAndStaysOpen(<FocusableGroupExample becomesDisabledFocusable wrapper />);
    });
  });
});
