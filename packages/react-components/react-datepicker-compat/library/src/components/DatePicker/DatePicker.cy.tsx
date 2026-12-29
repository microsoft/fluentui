import * as React from 'react';
import { mount as mountBase } from '@fluentui/scripts-cypress';

import { FluentProvider } from '@fluentui/react-provider';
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

  describe('when it closes', () => {
    // The app renders again with a new function when the popup opens or closes
    const Example = () => {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <input id="other" />
          <p id="text">{open ? 'open' : 'closed'}</p>
          <DatePicker onOpenChange={value => setOpen(value)} />
        </>
      );
    };

    [
      {
        name: 'the same onOpenChange',
        element: (
          <>
            <input id="other" />
            <p id="text">text</p>
            <DatePicker />
          </>
        ),
      },
      { name: 'a new onOpenChange in each render', element: <Example /> },
    ].forEach(({ name, element }) => {
      describe(name, () => {
        beforeEach(() => {
          mount(element);
          cy.get(inputSelector).realClick();
          cy.get(popoverSelector).should('be.visible');
          // The calendar takes the focus a moment after it opens
          cy.focused().closest(popoverSelector).should('exist');
        });

        it('should leave the focus in another field that is clicked', () => {
          cy.get('#other').realMouseDown();
          // Longer than the focus trap waits until it moves the focus back
          cy.wait(300);
          cy.get('#other').realMouseUp();
          cy.get(popoverSelector).should('not.exist');
          cy.focused().should('have.id', 'other');
        });

        it('should leave the focus in another field that is clicked after a click on an empty place in the popup', () => {
          cy.get(popoverSelector).realClick({ position: { x: 2, y: 2 } });
          cy.get(popoverSelector).should('be.visible');

          cy.get('#other').realClick();
          cy.get(popoverSelector).should('not.exist');
          cy.focused().should('have.id', 'other');
        });

        it('should focus the input after a click on something that cannot have the focus', () => {
          cy.get('#text').realClick();
          cy.get(popoverSelector).should('not.exist');
          cy.focused().should('have.attr', 'role', 'combobox');
        });

        it('should focus the input after Escape', () => {
          cy.focused().realPress('Escape');
          cy.get(popoverSelector).should('not.exist');
          cy.focused().should('have.attr', 'role', 'combobox');
        });
      });
    });
  });

  it('should report the picked date once when the app moves the focus in onSelectDate', () => {
    const onSelectDate = cy.stub().as('onSelectDate');
    const Example = () => {
      const nextRef = React.useRef<HTMLInputElement>(null);
      return (
        <>
          <DatePicker
            allowTextInput
            onSelectDate={date => {
              onSelectDate(date);
              if (date) {
                nextRef.current?.focus();
              }
            }}
          />
          <input id="next" ref={nextRef} />
        </>
      );
    };
    mount(<Example />);
    cy.get(inputSelector).focus().realPress('Enter');
    cy.get(popoverSelector).should('be.visible');
    // With an empty field, it is called with null when the calendar takes the focus, a moment after the popup opens
    cy.focused().closest(popoverSelector).should('exist');
    cy.get<{ resetHistory: () => void }>('@onSelectDate').then(stub => stub.resetHistory());
    cy.get('[role="dialog"] td button').eq(10).realClick();

    cy.get(popoverSelector).should('not.exist');
    cy.focused().should('have.id', 'next');
    cy.get('@onSelectDate').should('have.been.calledOnce').its('firstCall.args.0').should('be.an.instanceOf', Date);
  });

  [
    {
      name: 'a day is picked',
      close: () => cy.get('[role="dialog"] td button').eq(10).realClick(),
      expected: Cypress.sinon.match.date,
    },
    { name: 'Escape is pressed', close: () => cy.focused().realPress('Escape'), expected: null },
  ].forEach(({ name, close, expected }) => {
    it(`should call onSelectDate once when the app moves the focus in a callback of the calendar and ${name}`, () => {
      const onSelectDate = cy.stub().as('onSelectDate');
      const Example = () => {
        const nextRef = React.useRef<HTMLInputElement>(null);
        const focusNext = () => nextRef.current?.focus();
        return (
          <>
            <DatePicker
              allowTextInput
              onSelectDate={onSelectDate}
              calendar={{ onSelectDate: focusNext, onDismiss: focusNext }}
            />
            <input id="next" ref={nextRef} />
          </>
        );
      };
      mount(<Example />);
      cy.get(inputSelector).focus().realPress('Enter');
      cy.get(popoverSelector).should('be.visible');
      cy.focused().closest(popoverSelector).should('exist');
      cy.get<{ resetHistory: () => void }>('@onSelectDate').then(stub => stub.resetHistory());
      close();

      cy.get(popoverSelector).should('not.exist');
      cy.get('@onSelectDate').should('have.been.calledOnce').should('have.been.calledWith', expected);
    });
  });

  it('should leave the focus in an iframe that is clicked', () => {
    mount(
      <>
        <iframe title="frame" srcDoc="<input />" />
        <DatePicker />
      </>,
    );
    cy.get(inputSelector).realClick();
    cy.focused().closest(popoverSelector).should('exist');
    cy.get('iframe').realClick();

    cy.get(popoverSelector).should('not.exist');
    cy.focused().should('match', 'iframe');
  });

  it('should open on focus after another field was clicked, with disableAutoFocus={false}', () => {
    mount(
      <>
        <input id="other" />
        <DatePicker disableAutoFocus={false} />
      </>,
    );
    cy.get(inputSelector).focus();
    cy.focused().closest(popoverSelector).should('exist');
    cy.focused().realPress('Escape');
    cy.get(popoverSelector).should('not.exist');
    cy.focused().realPress('ArrowDown');
    cy.focused().closest(popoverSelector).should('exist');
    cy.get('#other').realClick();
    cy.get(popoverSelector).should('not.exist');
    cy.focused().should('have.id', 'other');

    cy.get(inputSelector).focus();
    cy.get(popoverSelector).should('be.visible');
  });

  it('should open on keydown', () => {
    mount(<DatePicker inlinePopup />);
    cy.get(inputSelector).focus().realPress('ArrowDown').get(popoverSelector).should('be.visible');
  });
});
