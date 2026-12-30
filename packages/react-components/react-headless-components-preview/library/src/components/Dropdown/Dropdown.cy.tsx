import * as React from 'react';
import { mount } from '@fluentui/scripts-cypress';

import { FluentProvider } from '@fluentui/react-provider';
import { useTabsterAttributes } from '@fluentui/react-tabster';

import { Dropdown, Option, OptionGroup } from '.';
import type { DropdownProps } from '.';
import type { OptionOnSelectData, SelectionEvents } from '@fluentui/react-combobox';
import { finishListboxExit, listboxExitStyles } from '../../e2e/listboxExit';

// ---- Selectors ----
// The Dropdown `id` prop maps to the trigger <button> element.
const trigger = '#dropdown';
const listbox = '[role="listbox"]';
const option = '[role="option"]';
const multiselectPopup = '[role="menu"]';
const multiselectOption = '[role="menuitemcheckbox"]';
const group = '[role="group"]';
const groupLabel = '[role="presentation"]';

// ---- Fixtures ----

const BasicDropdown = (props: Partial<DropdownProps>) => (
  <Dropdown id="dropdown" placeholder="Select an animal" {...props}>
    <Option>Cat</Option>
    <Option>Dog</Option>
    <Option disabled>Ferret</Option>
    <Option>Fish</Option>
    <Option>Hamster</Option>
  </Dropdown>
);

// ---- Tests ----

describe('Dropdown', () => {
  describe('listbox visibility', () => {
    it('is closed by default', () => {
      mount(<BasicDropdown />);
      cy.get(listbox).should('not.exist');
    });

    it('opens on trigger click', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).realClick();
      cy.get(listbox).should('exist');
    });

    it('opens on Space key', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).focus().realPress('Space');
      cy.get(listbox).should('exist');
    });

    it('opens on ArrowDown key', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).focus().realPress('ArrowDown');
      cy.get(listbox).should('exist');
    });

    it('closes on Escape key', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).realClick();
      cy.get(listbox).should('exist');
      cy.realPress('Escape');
      cy.get(listbox).should('not.exist');
    });

    it('closes on click outside', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).realClick();
      cy.get(listbox).should('exist');
      cy.get('body').realClick({ position: 'bottomRight' });
      cy.get(listbox).should('not.exist');
    });
  });

  describe('exit animation', () => {
    const Animated = (props: Partial<DropdownProps>) => (
      <>
        <style>{listboxExitStyles}</style>
        <BasicDropdown {...props} />
      </>
    );

    it('keeps the listbox mounted until its exit ends after an option click', () => {
      mount(<Animated />);
      cy.get(trigger).realClick();
      cy.contains(option, 'Cat').realClick();
      cy.get(trigger).should('contain.text', 'Cat');
      finishListboxExit(listbox);
      cy.get(listbox).should('not.exist');
    });

    it('reopens the listbox during its exit and keeps it mounted', () => {
      mount(<Animated />);
      cy.get(trigger).realClick();
      cy.realPress('Escape');
      cy.get(listbox).should('not.match', ':popover-open');
      cy.get(trigger).realClick();
      cy.get(listbox).should('match', ':popover-open');
      cy.get<HTMLElement>(listbox).then(([element]) => {
        element.getAnimations({ subtree: true }).forEach(animation => animation.finish());
      });
      cy.get(listbox).should('match', ':popover-open');
    });
  });

  describe('option selection', () => {
    it('closes listbox and shows selected value in trigger after option click', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).realClick();
      cy.contains(option, 'Cat').realClick();
      cy.get(listbox).should('not.exist');
      cy.get(trigger).should('contain.text', 'Cat');
    });

    it('cannot select a disabled option', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).realClick();
      cy.contains(option, 'Ferret').realClick();
      cy.get(trigger).should('not.contain.text', 'Ferret');
    });

    it('returns focus to trigger after selection', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).realClick();
      cy.contains(option, 'Cat').realClick();
      cy.get(trigger).should('be.focused');
    });
  });

  describe('keyboard navigation', () => {
    it('selects first option with ArrowDown then Enter', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).focus().realPress('ArrowDown');
      cy.realPress('Enter');
      cy.get(trigger).should('contain.text', 'Cat');
    });

    it('navigates to subsequent options with repeated ArrowDown', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).focus().realPress('ArrowDown'); // Cat
      cy.realPress('ArrowDown'); // Dog
      cy.realPress('Enter');
      cy.get(trigger).should('contain.text', 'Dog');
    });

    it('navigates back with ArrowUp', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).focus().realPress('ArrowDown'); // Cat
      cy.realPress('ArrowDown'); // Dog
      cy.realPress('ArrowUp'); // back to Cat
      cy.realPress('Enter');
      cy.get(trigger).should('contain.text', 'Cat');
    });

    it('Home key jumps to first option', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).focus().realPress('ArrowDown');
      cy.realPress('ArrowDown'); // Dog
      cy.realPress('Home');
      cy.realPress('Enter');
      cy.get(trigger).should('contain.text', 'Cat');
    });

    it('End key jumps to last option', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).focus().realPress('ArrowDown');
      cy.realPress('End');
      cy.realPress('Enter');
      cy.get(trigger).should('contain.text', 'Hamster');
    });

    it('Escape closes without changing selection', () => {
      mount(<BasicDropdown />);
      cy.get(trigger).realClick();
      cy.contains(option, 'Cat').realClick();
      cy.get(trigger).realClick();
      cy.realPress('ArrowDown');
      cy.realPress('Escape');
      cy.get(trigger).should('contain.text', 'Cat');
    });
  });

  describe('clearable', () => {
    const ClearableDropdown = () => (
      <Dropdown
        id="dropdown"
        placeholder="Select an animal"
        clearable
        clearButton={{ 'data-testid': 'clear-btn', children: 'x' } as React.HTMLAttributes<HTMLButtonElement>}
      >
        <Option>Cat</Option>
        <Option>Dog</Option>
      </Dropdown>
    );

    it('clears selection when clear button is clicked', () => {
      mount(<ClearableDropdown />);
      cy.get(trigger).realClick();
      cy.contains(option, 'Cat').realClick();
      cy.get(trigger).should('contain.text', 'Cat');
      cy.get('[data-testid="clear-btn"]').realClick();
      cy.get(trigger).should('contain.text', 'Select an animal');
    });

    it('returns focus to trigger after clearing', () => {
      mount(<ClearableDropdown />);
      cy.get(trigger).realClick();
      cy.contains(option, 'Cat').realClick();
      cy.get('[data-testid="clear-btn"]').realClick();
      cy.get(trigger).should('be.focused');
    });
  });

  describe('controlled open state', () => {
    const ControlledDropdown = () => {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <button id="toggle" onClick={() => setOpen(o => !o)}>
            Toggle
          </button>
          <Dropdown id="dropdown" placeholder="Select" open={open} onOpenChange={(_, data) => setOpen(data.open)}>
            <Option>Cat</Option>
            <Option>Dog</Option>
          </Dropdown>
        </>
      );
    };

    it('opens via external state', () => {
      mount(<ControlledDropdown />);
      cy.get(listbox).should('not.exist');
      cy.get('#toggle').realClick();
      cy.get(listbox).should('exist');
    });

    it('closes via external state', () => {
      mount(<ControlledDropdown />);
      cy.get('#toggle').realClick();
      cy.get(listbox).should('exist');
      cy.get('#toggle').realClick();
      cy.get(listbox).should('not.exist');
    });

    it('syncs open state with onOpenChange when Escape is pressed', () => {
      mount(<ControlledDropdown />);
      cy.get('#toggle').realClick();
      cy.get(listbox).should('exist');
      cy.get(trigger).focus().realPress('Escape');
      cy.get(listbox).should('not.exist');
    });
  });

  describe('multiselect', () => {
    it('keeps listbox open after selecting an option', () => {
      mount(
        <Dropdown id="dropdown" multiselect placeholder="Select animals">
          <Option>Cat</Option>
          <Option>Dog</Option>
        </Dropdown>,
      );
      cy.get(trigger).realClick();
      cy.contains(multiselectOption, 'Cat').realClick();
      cy.get(multiselectPopup).should('exist');
    });

    it('shows comma-separated values in trigger for multiple selections', () => {
      mount(
        <Dropdown id="dropdown" multiselect placeholder="Select animals">
          <Option>Cat</Option>
          <Option>Dog</Option>
          <Option>Fish</Option>
        </Dropdown>,
      );
      cy.get(trigger).realClick();
      cy.contains(multiselectOption, 'Cat').realClick();
      cy.contains(multiselectOption, 'Dog').realClick();
      cy.get(trigger).should('contain.text', 'Cat');
      cy.get(trigger).should('contain.text', 'Dog');
    });

    it('deselects an already-selected option on second click', () => {
      mount(
        <Dropdown id="dropdown" multiselect placeholder="Select animals">
          <Option>Cat</Option>
          <Option>Dog</Option>
        </Dropdown>,
      );
      cy.get(trigger).realClick();
      cy.contains(multiselectOption, 'Cat').realClick();
      cy.contains(multiselectOption, 'Cat').realClick(); // deselect
      cy.get(trigger).should('not.contain.text', 'Cat');
    });
  });

  describe('disabled', () => {
    it('does not open when the trigger is disabled', () => {
      mount(<BasicDropdown disabled />);
      cy.get(trigger).should('be.disabled');
      cy.get(listbox).should('not.exist');
    });
  });

  describe('option groups', () => {
    beforeEach(() => {
      mount(
        <Dropdown id="dropdown" placeholder="Select">
          <OptionGroup label="Land">
            <Option>Cat</Option>
            <Option>Dog</Option>
          </OptionGroup>
          <OptionGroup label="Sea">
            <Option>Fish</Option>
          </OptionGroup>
        </Dropdown>,
      );
      cy.get(trigger).realClick();
    });

    it('renders the correct number of groups', () => {
      cy.get(group).should('have.length', 2);
    });

    it('renders group labels', () => {
      cy.get(groupLabel).first().should('contain.text', 'Land');
      cy.get(groupLabel).last().should('contain.text', 'Sea');
    });

    it('options inside groups are selectable', () => {
      cy.contains(option, 'Fish').realClick();
      cy.get(trigger).should('contain.text', 'Fish');
    });
  });

  describe('tab selection', () => {
    let cleanupMoveFocus: (() => void) | undefined;

    afterEach(() => {
      const cleanup = cleanupMoveFocus;
      cleanupMoveFocus = undefined;
      cleanup?.();
    });

    const listenForMoveFocus = (onMoveFocus: EventListener) => {
      cy.document().then(doc => {
        doc.addEventListener('tabster:movefocus', onMoveFocus);
        cleanupMoveFocus = () => doc.removeEventListener('tabster:movefocus', onMoveFocus);
      });
    };

    const TabsterRoot = (props: { children?: React.ReactNode }) => {
      const tabsterAttrs = useTabsterAttributes({ root: {} });
      return <div {...tabsterAttrs}>{props.children}</div>;
    };

    it('commits the active option once before leaving a real Tabster root', () => {
      const onMoveFocus = cy.stub().as('onMoveFocus');
      const onOptionSelect = cy
        .stub()
        .callsFake((event: SelectionEvents, data: OptionOnSelectData) => {
          expect(event.type).to.equal('keydown');
          expect((event as React.KeyboardEvent<HTMLElement>).key).to.equal('Tab');
          expect(event.currentTarget.ownerDocument.activeElement).to.equal(event.currentTarget);
          expect(data.optionValue).to.equal('Cat');
          expect(data.selectedOptions).to.deep.equal(['Cat']);
        })
        .as('onOptionSelect');
      mount(
        <FluentProvider>
          <TabsterRoot>
            <BasicDropdown onOptionSelect={onOptionSelect} />
          </TabsterRoot>
          <button id="after">After</button>
        </FluentProvider>,
      );

      listenForMoveFocus(onMoveFocus);
      cy.get(trigger).realClick();
      cy.get(trigger).should('have.attr', 'aria-activedescendant');
      cy.get(trigger).realPress('Tab');

      cy.get('@onMoveFocus').should('have.been.called');
      cy.get('@onOptionSelect').should('have.been.calledOnce');
      cy.focused().should('have.id', 'after');
      cy.get(trigger).should('contain.text', 'Cat').and('have.attr', 'aria-expanded', 'false');
    });

    it('commits the active option once when tabbing between elements in a real Tabster root', () => {
      const onOptionSelect = cy.stub().as('onOptionSelect');
      mount(
        <FluentProvider>
          <TabsterRoot>
            <button id="before">Before</button>
            <BasicDropdown onOptionSelect={onOptionSelect} />
            <button id="after">After</button>
          </TabsterRoot>
        </FluentProvider>,
      );

      cy.get(trigger).realClick();
      cy.get(trigger).should('have.attr', 'aria-activedescendant');
      cy.get(trigger).realPress('Tab');

      cy.focused().should('have.id', 'after');
      cy.get(trigger).should('contain.text', 'Cat').and('have.attr', 'aria-expanded', 'false');
      cy.get('@onOptionSelect').should('have.been.calledOnce');
    });
  });
});
