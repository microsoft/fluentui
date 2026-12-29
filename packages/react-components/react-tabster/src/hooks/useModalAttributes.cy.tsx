import * as React from 'react';
import { mount } from '@fluentui/scripts-cypress';
import { setVirtualParent } from '@fluentui/react-utilities';

import { useModalAttributes } from './useModalAttributes';

const Example = () => {
  const { modalAttributes } = useModalAttributes({ trapFocus: true });

  return (
    <>
      <button id="outside">Outside</button>
      <div id="modal" {...modalAttributes}>
        <button id="modal-button">In modal</button>
        <span id="modal-anchor" />
      </div>
    </>
  );
};

/**
 * Appends a layer with a button to the body and sets its virtual parent, as a Portal does with its mount node.
 */
const appendLayer = (id: string, virtualParent: HTMLElement) => {
  const doc = virtualParent.ownerDocument;
  const layer = doc.createElement('div');
  const button = doc.createElement('button');
  const anchor = doc.createElement('span');

  layer.id = id;
  button.id = `${id}-button`;
  button.textContent = id;
  layer.append(button, anchor);
  doc.body.appendChild(layer);
  setVirtualParent(layer, virtualParent);

  return { button, anchor };
};

describe('useModalAttributes', () => {
  afterEach(() => {
    cy.document().then(doc => doc.querySelectorAll('body > [id^="layer-"]').forEach(layer => layer.remove()));
  });

  it('should not hide a portal that opens from another portal of the modal', () => {
    mount(<Example />);

    // A programmatic focus in the modal activates it, as Dialog does when it opens
    cy.get('#modal-button').invoke('focus');
    cy.get('#outside').should('have.attr', 'aria-hidden', 'true');

    cy.get('#outside, #modal-anchor').then($elements => {
      // jQuery returns the elements in document order
      const [outside, modalAnchor] = $elements.toArray();

      // A menu that opens from the modal, and a submenu that opens from that menu and takes focus
      const menu = appendLayer('layer-1', modalAnchor);
      appendLayer('layer-2', menu.anchor).button.focus();
      // A portal that opens from content outside the modal
      appendLayer('layer-outside', outside);
    });

    // The modal updates aria-hidden after the portals are added: it hides the portal from outside and keeps the others
    cy.get('#layer-2-button').should('be.focused');
    cy.get('#layer-outside').should('have.attr', 'aria-hidden', 'true');
    cy.get('#layer-1').should('not.have.attr', 'aria-hidden');
    cy.get('#layer-2').should('not.have.attr', 'aria-hidden');
  });
});
