import * as React from 'react';
import { mount as mountBase } from '@fluentui/scripts-cypress';

import { FluentProvider } from '@fluentui/react-provider';
import { useModalAttributes } from '@fluentui/react-tabster';
import { teamsLightTheme } from '@fluentui/react-theme';

import { DatePicker } from './DatePicker';
import type { JSXElement } from '@fluentui/react-utilities';

const mount = (element: JSXElement) => {
  mountBase(<FluentProvider theme={teamsLightTheme}>{element}</FluentProvider>);
};

const inputSelector = '[role="combobox"]';
const popoverSelector = '[role="dialog"]';

describe('DatePicker', () => {
  it('opens a default datepicker', () => {
    mount(<DatePicker />);

    cy.focused().should('not.exist');
    cy.get(inputSelector).click().get(popoverSelector).should('be.visible');
  });

  it('should not open a datepicker when disabled', () => {
    mount(<DatePicker disabled />);
    // Force is needed because otherwise Cypress throws an error
    cy.get(inputSelector).click({ force: true }).get(popoverSelector).should('not.exist');
  });

  it('should move focus back to the input when the popup is closed', () => {
    mount(<DatePicker inlinePopup />);
    cy.get(inputSelector).focus().realPress('Enter').realPress('Escape');
    cy.focused().should('have.attr', 'role', 'combobox');
  });

  it('should open on keydown', () => {
    mount(<DatePicker inlinePopup />);
    cy.get(inputSelector).focus().realPress('ArrowDown').get(popoverSelector).should('be.visible');
  });

  it('should leave the focus in a modal that opens together with the popup', () => {
    const Alert = () => {
      const { modalAttributes } = useModalAttributes({ trapFocus: true });
      const buttonRef = React.useRef<HTMLButtonElement>(null);

      React.useEffect(() => {
        buttonRef.current?.focus();
      }, []);

      return (
        <div role="alertdialog" aria-modal="true" aria-label="Alert" {...modalAttributes}>
          <button ref={buttonRef}>OK</button>
        </div>
      );
    };

    const Example = () => {
      const [isAlertOpen, setIsAlertOpen] = React.useState(false);

      return (
        <>
          <DatePicker onOpenChange={open => open && setIsAlertOpen(true)} />
          {isAlertOpen && <Alert />}
        </>
      );
    };

    mount(<Example />);
    cy.get(inputSelector).click().get(popoverSelector).should('be.visible');
    cy.focused().should('have.text', 'OK');
  });

  it('should have the focus in the calendar when it opens together with a modal around it', () => {
    const Example = () => {
      const { modalAttributes } = useModalAttributes({ trapFocus: true });
      const buttonRef = React.useRef<HTMLButtonElement>(null);

      React.useEffect(() => {
        buttonRef.current?.focus();
      }, []);

      return (
        <div role="alertdialog" aria-modal="true" aria-label="Modal" {...modalAttributes}>
          <button ref={buttonRef}>First</button>
          <DatePicker defaultOpen />
        </div>
      );
    };

    mount(<Example />);
    cy.focused().closest(popoverSelector).should('exist');
  });
});
