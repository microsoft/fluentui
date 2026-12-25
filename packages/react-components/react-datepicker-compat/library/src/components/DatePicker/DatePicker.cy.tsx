import * as React from 'react';
import { createPortal } from 'react-dom';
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

  it('should close without a date when the close button of the calendar is clicked', () => {
    const onSelectDate = cy.stub().as('onSelectDate');
    mount(<DatePicker showCloseButton onSelectDate={onSelectDate} />);
    cy.get(inputSelector).realClick();
    cy.get(popoverSelector).should('be.visible').find('button[title="Close date picker"]').realClick();

    cy.get(popoverSelector).should('not.exist');
    cy.get('@onSelectDate').should('not.have.been.called');
  });

  describe('in a shadow root', () => {
    // The root of the field, and the one of the DatePicker, which can be nested in it
    let root: ShadowRoot;
    let pickerRoot: ShadowRoot | Document;

    const InRoot = (props: {
      mode: ShadowRootMode;
      onAttach: (root: ShadowRoot) => void;
      children: React.ReactNode;
    }) => {
      const { mode, onAttach, children } = props;
      const attached = React.useRef(false);
      const [container, setContainer] = React.useState<HTMLElement | null>(null);
      const attachRoot = React.useCallback(
        (host: HTMLDivElement | null) => {
          // StrictMode can call it twice
          if (host && !attached.current) {
            attached.current = true;
            const shadowRoot = host.attachShadow({ mode });
            onAttach(shadowRoot);
            setContainer(shadowRoot.appendChild(host.ownerDocument.createElement('div')));
          }
        },
        [mode, onAttach],
      );
      return <div ref={attachRoot}>{container && createPortal(children, container)}</div>;
    };
    const setRoot = (shadowRoot: ShadowRoot) => {
      root = pickerRoot = shadowRoot;
    };
    const setPickerRoot = (shadowRoot: ShadowRoot) => {
      pickerRoot = shadowRoot;
    };

    const getOther = () => cy.then(() => cy.wrap(root.querySelector<HTMLElement>('#other')!));

    const mountAndOpen = (example: React.ReactNode) => {
      mount(
        <>
          <iframe title="frame" srcDoc="<input />" />
          {example}
        </>,
      );
      cy.get('iframe').should(() => expect(pickerRoot.querySelector(inputSelector)).not.to.equal(null));
      cy.then(() => cy.wrap(pickerRoot.querySelector<HTMLElement>(inputSelector)!)).realClick();
      // The calendar takes the focus a moment after it opens
      cy.get('iframe').should(() => {
        const roots = [document, root, pickerRoot];
        expect(roots.some(({ activeElement }) => activeElement?.closest(popoverSelector))).to.equal(true);
      });
    };

    const expectFocusInOther = () => {
      cy.get('iframe').should(() => {
        expect(pickerRoot.querySelector(inputSelector)?.getAttribute('aria-expanded')).to.equal('false');
        expect(root.activeElement?.id).to.equal('other');
      });
    };

    const clickOtherSlowly = () => {
      getOther().realMouseDown();
      // Longer than the focus trap waits until it moves the focus back
      cy.wait(300);
      expectFocusInOther();
      getOther().realMouseUp();
      expectFocusInOther();
    };

    (['open', 'closed'] as const).forEach(mode => {
      [false, true].forEach(inlinePopup => {
        it(`should leave the focus in another field of the same ${mode} root, inlinePopup: ${inlinePopup}`, () => {
          mountAndOpen(
            <InRoot mode={mode} onAttach={setRoot}>
              <input id="other" />
              <DatePicker inlinePopup={inlinePopup} />
            </InRoot>,
          );
          clickOtherSlowly();
        });
      });

      it(`should leave the focus in a field of the ${mode} root around the root of the DatePicker`, () => {
        mountAndOpen(
          <InRoot mode={mode} onAttach={setRoot}>
            <input id="other" />
            <InRoot mode={mode} onAttach={setPickerRoot}>
              <DatePicker />
            </InRoot>
          </InRoot>,
        );
        clickOtherSlowly();
      });

      it(`should leave the focus in an iframe outside of the ${mode} root`, () => {
        mountAndOpen(
          <InRoot mode={mode} onAttach={setRoot}>
            <DatePicker />
          </InRoot>,
        );
        cy.get('iframe').realClick();
        cy.get(popoverSelector).should('not.exist');
        cy.focused().should('match', 'iframe');
      });
    });

    it('should leave the focus in a field of a web component that has the DatePicker in its slot', () => {
      const attachRoot = (host: HTMLDivElement | null) => {
        if (host && !host.shadowRoot) {
          const field = document.createElement('input');
          field.id = 'other';
          root = host.attachShadow({ mode: 'open' });
          root.append(field, document.createElement('slot'));
          pickerRoot = document;
        }
      };
      mountAndOpen(
        <div ref={attachRoot}>
          <DatePicker />
        </div>,
      );
      clickOtherSlowly();
    });
  });

  it('should open on keydown', () => {
    mount(<DatePicker inlinePopup />);
    cy.get(inputSelector).focus().realPress('ArrowDown').get(popoverSelector).should('be.visible');
  });
});
