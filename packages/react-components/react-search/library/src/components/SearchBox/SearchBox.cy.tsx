import * as React from 'react';
import { mount } from '@fluentui/scripts-cypress';
import { FluentProvider } from '@fluentui/react-provider';
import { webLightTheme } from '@fluentui/react-theme';
import { SearchBox } from './SearchBox';
import type { SearchBoxProps } from './SearchBox.types';
import { searchBoxClassNames } from './useSearchBoxStyles.styles';

const input = `.${searchBoxClassNames.input}`;
const contentAfter = `.${searchBoxClassNames.contentAfter}`;
const dismiss = `.${searchBoxClassNames.dismiss}`;

const mountSearchBox = (props: SearchBoxProps = {}) => {
  mount(
    <FluentProvider theme={webLightTheme}>
      <SearchBox aria-label="Search" {...props} />
    </FluentProvider>,
  );
};

describe('SearchBox', () => {
  describe('dismiss button', () => {
    it('stays hidden on focus while the value is empty', () => {
      mountSearchBox();
      cy.get(input).realClick();
      cy.get(input).should('be.focused');
      cy.get(dismiss).should('have.css', 'display', 'none');
      cy.get(contentAfter).invoke('outerWidth').should('equal', 0);
    });

    it('appears once a value is typed', () => {
      mountSearchBox();
      cy.get(input).realClick();
      cy.get(input).type('a');
      cy.get(dismiss).should('be.visible');
    });

    it('hides again after it clears the value', () => {
      mountSearchBox({ defaultValue: 'hello' });
      cy.get(input).realClick();
      cy.get(dismiss).should('be.visible').realClick();
      cy.get(input).should('have.value', '').and('be.focused');
      cy.get(dismiss).should('have.css', 'display', 'none');
    });

    it('stays hidden next to contentAfter content while the value is empty', () => {
      mountSearchBox({ contentAfter: <span id="after">After</span> });
      cy.get(input).realClick();
      cy.get('#after').should('be.visible');
      cy.get(dismiss).should('have.css', 'display', 'none');
    });
  });
});
