import * as React from 'react';
import { mount as mountBase } from '@fluentui/scripts-cypress';
import { FluentProvider } from '@fluentui/react-provider';
import { teamsLightTheme } from '@fluentui/react-theme';
import type { TagPickerProps } from './TagPicker.types';
import { TagPicker } from './TagPicker';
import { TagPickerControl } from '../TagPickerControl/TagPickerControl';
import { TagPickerGroup } from '../TagPickerGroup/TagPickerGroup';
import { Tag } from '@fluentui/react-tags';
import { TagPickerInput } from '../TagPickerInput/TagPickerInput';
import { TagPickerButton } from '../TagPickerButton/TagPickerButton';
import { TagPickerList } from '../TagPickerList/TagPickerList';
import { TagPickerOption } from '../TagPickerOption/TagPickerOption';
import { Avatar } from '@fluentui/react-avatar';
import { Button } from '@fluentui/react-button';
import { useTabsterAttributes } from '@fluentui/react-tabster';
import { createTabster, disposeTabster } from 'tabster';

import 'cypress-real-events';
import { tagPickerControlClassNames } from '../TagPickerControl/useTagPickerControlStyles.styles';
import type { JSXElement } from '@fluentui/react-utilities';

const mount = (element: JSXElement) => {
  mountBase(<FluentProvider theme={teamsLightTheme}>{element}</FluentProvider>);
};

const options = [
  'John Doe',
  'Jane Doe',
  'Max Mustermann',
  'Erika Mustermann',
  'Pierre Dupont',
  'Amelie Dupont',
  'Mario Rossi',
  'Maria Rossi',
];

type TagPickerControlledProps = Pick<
  TagPickerProps,
  'open' | 'defaultOpen' | 'defaultSelectedOptions' | 'noPopover' | 'onOptionSelect' | 'selectionMode'
> & { trigger?: 'input' | 'button' };

const TagPickerControlled = ({
  open,
  defaultOpen,
  defaultSelectedOptions = [],
  noPopover = false,
  onOptionSelect: onOptionSelectProp,
  selectionMode,
  trigger = 'input',
}: TagPickerControlledProps) => {
  const [selectedOptions, setSelectedOptions] = React.useState<string[]>(defaultSelectedOptions);
  const onOptionSelect: TagPickerProps['onOptionSelect'] = (event, data) => {
    setSelectedOptions(data.selectedOptions);
    onOptionSelectProp?.(event, data);
  };
  const handleAllClear: React.MouseEventHandler = _ => setSelectedOptions([]);

  return (
    <div style={{ display: 'flex', maxWidth: 400, flexDirection: 'column', gap: 20 }}>
      <button id="before-button">Before</button>

      <TagPicker
        noPopover={noPopover}
        onOptionSelect={onOptionSelect}
        selectedOptions={selectedOptions}
        open={open}
        defaultOpen={defaultOpen}
        selectionMode={selectionMode}
        inline
      >
        <TagPickerControl
          data-testid="tag-picker-control"
          secondaryAction={
            <Button
              data-testid="tag-picker-control__secondaryAction"
              appearance="transparent"
              size="small"
              shape="rounded"
              onClick={handleAllClear}
            >
              All Clear
            </Button>
          }
        >
          <TagPickerGroup data-testid="tag-picker-group">
            {selectedOptions.map(option => (
              <Tag
                data-testid={`tag--${option}`}
                key={option}
                shape="rounded"
                media={<Avatar name={option} color="colorful" />}
                value={option}
              >
                {option}
              </Tag>
            ))}
          </TagPickerGroup>
          {trigger === 'input' ? (
            <TagPickerInput data-testid="tag-picker-input" aria-labelledby="Selected Employees" />
          ) : (
            <TagPickerButton data-testid="tag-picker-button" aria-label="Selected Employees" />
          )}
        </TagPickerControl>
        {noPopover ? undefined : (
          <TagPickerList data-testid="tag-picker-list">
            {options
              .filter(option => !selectedOptions.includes(option))
              .map((option, index) => (
                <TagPickerOption
                  id={`tag-picker-option--${index}`}
                  data-testid={`tag-picker-option--${option}`}
                  secondaryContent="Microsoft FTE"
                  media={<Avatar name={option} color="colorful" />}
                  value={option}
                  key={option}
                >
                  {option}
                </TagPickerOption>
              ))}
          </TagPickerList>
        )}
      </TagPicker>

      <button id="after-button">After</button>
    </div>
  );
};

const TabsterRoot = (props: { children?: React.ReactNode }) => {
  const tabsterAttrs = useTabsterAttributes({ root: {} });
  return <div {...tabsterAttrs}>{props.children}</div>;
};

describe('TagPicker single-select replacement navigation', () => {
  let hostTabster: ReturnType<typeof createTabster> | undefined;
  afterEach(() => {
    if (hostTabster) {
      disposeTabster(hostTabster);
      hostTabster = undefined;
    }
  });

  const ReplacementPicker = (props: {
    trigger: 'input' | 'button';
    onOptionSelect: TagPickerProps['onOptionSelect'];
  }) => {
    const [selected, setSelected] = React.useState(['Cat']);
    return (
      <TagPicker
        selectionMode="single"
        selectedOptions={selected}
        onOptionSelect={(event, data) => {
          setSelected(data.selectedOptions);
          props.onOptionSelect?.(event, data);
        }}
      >
        <TagPickerControl>
          <TagPickerGroup>
            {selected.map(value => (
              <Tag key={value} value={value} dismissible data-testid={`selected-${value}`}>
                {value}
              </Tag>
            ))}
          </TagPickerGroup>
          {props.trigger === 'input' ? (
            <TagPickerInput id="replacement-trigger" />
          ) : (
            <TagPickerButton id="replacement-trigger" />
          )}
        </TagPickerControl>
        <TagPickerList>
          {['Cat', 'Dog']
            .filter(value => !selected.includes(value))
            .map(value => (
              <TagPickerOption key={value} value={value}>
                {value}
              </TagPickerOption>
            ))}
        </TagPickerList>
      </TagPicker>
    );
  };

  [false, true].forEach(controlTab => {
    (['input', 'button'] as const).forEach(trigger => {
      it(`moves backward to the replacement tag with ${trigger} and controlTab=${controlTab}`, () => {
        const onOptionSelect = cy.stub().as('onOptionSelect');
        cy.window().then(win => {
          hostTabster = createTabster(win, { controlTab, autoRoot: {} });
        });
        mount(<ReplacementPicker trigger={trigger} onOptionSelect={onOptionSelect} />);
        cy.get('#replacement-trigger').focus().realPress('ArrowDown');
        cy.get('#replacement-trigger').should('have.attr', 'aria-activedescendant').realPress(['Shift', 'Tab']);

        cy.get('@onOptionSelect').should('have.been.calledOnce');
        cy.get('[data-testid="selected-Cat"]').should('not.exist');
        cy.get('[data-testid="selected-Dog"]').should('be.focused');
        cy.get('#replacement-trigger').should('have.attr', 'aria-expanded', 'false');
      });
    });
  });

  it('preserves consumer cancellation when selection replaces the pending destination', () => {
    const onOptionSelect = cy
      .stub()
      .callsFake((event: React.KeyboardEvent<HTMLElement>) => event.preventDefault())
      .as('onOptionSelect');
    cy.window().then(win => {
      hostTabster = createTabster(win, { controlTab: true, autoRoot: {} });
    });
    mount(<ReplacementPicker trigger="input" onOptionSelect={onOptionSelect} />);
    cy.get('#replacement-trigger').focus().realPress('ArrowDown');
    cy.get('#replacement-trigger').should('have.attr', 'aria-activedescendant').realPress(['Shift', 'Tab']);

    cy.get('@onOptionSelect').should('have.been.calledOnce');
    cy.get('[data-testid="selected-Dog"]').should('exist');
    cy.get('#replacement-trigger').should('be.focused').and('have.attr', 'aria-expanded', 'true');
  });
});

describe('TagPicker', () => {
  it('should render a closed listbox', () => {
    mount(<TagPickerControlled />);

    cy.get('[data-testid="tag-picker-control"]').should('exist');
    cy.get('[data-testid="tag-picker-list"]').should('not.exist');
  });

  it('should render an opened listbox', () => {
    mount(<TagPickerControlled open />);

    cy.get('[data-testid="tag-picker-control"]').should('exist');
    cy.get('[data-testid="tag-picker-list"]').should('be.visible');
  });

  describe('Mouse navigation', () => {
    it('should open/close a listbox once trigger is clicked', () => {
      mount(<TagPickerControlled />);

      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
      cy.get('[data-testid="tag-picker-input"]').realClick();
      cy.get('[data-testid="tag-picker-list"]').should('be.visible');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused');
      cy.get('[data-testid="tag-picker-input"]').realClick();
      cy.get('[data-testid="tag-picker-list"]').should('not.be.visible');
    });

    it('should open/close a listbox once expandIcon is clicked', () => {
      mount(<TagPickerControlled />);

      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
      cy.get(`.${tagPickerControlClassNames.expandIcon}`).realClick();
      cy.get('[data-testid="tag-picker-list"]').should('be.visible');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused');
      cy.get(`.${tagPickerControlClassNames.expandIcon}`).realClick();
      cy.get('[data-testid="tag-picker-list"]').should('not.be.visible');
    });

    it('should open/close a listbox once surface (control) is clicked', () => {
      mount(<TagPickerControlled />);

      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
      cy.get('[data-testid="tag-picker-control"]').realClick();
      cy.get('[data-testid="tag-picker-list"]').should('be.visible');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused');
      cy.get('[data-testid="tag-picker-control"]').realClick();
      cy.get('[data-testid="tag-picker-list"]').should('not.be.visible');
    });

    it('should open/close a listbox once surface (tag group) is clicked', () => {
      mount(<TagPickerControlled defaultSelectedOptions={options} />);

      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
      cy.get('[data-testid="tag-picker-group"]').realClick({ x: 1, y: 1 }); // make sure to not click on tag
      cy.get('[data-testid="tag-picker-list"]').should('be.visible');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused');
      cy.get('[data-testid="tag-picker-group"]').realClick({ x: 1, y: 1 });
      cy.get('[data-testid="tag-picker-list"]').should('not.be.visible');
    });

    it('should not open/close a listbox once secondary action is clicked', () => {
      mount(<TagPickerControlled />);

      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
      cy.get('[data-testid="tag-picker-control__secondaryAction"]').realClick();
      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
    });

    it('should select a tag on option click', () => {
      mount(<TagPickerControlled defaultOpen />);

      cy.get('[data-testid="tag-picker-list"]').should('be.visible');
      cy.get(`[data-testid="tag-picker-option--${options[0]}"]`).should('exist').realClick();
      cy.get('[data-testid="tag-picker-list"]').should('not.be.visible');
      cy.get(`[data-testid="tag--${options[0]}"]`).should('exist');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused');
    });

    it('should dismiss a tag on tag click', () => {
      mount(<TagPickerControlled defaultOpen />);

      cy.get(`[data-testid="tag-picker-option--${options[0]}"]`).realClick();
      cy.get(`[data-testid="tag--${options[0]}"]`).should('exist').realClick().should('not.exist');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused');
    });

    it('should dismiss a tag on clear all click', () => {
      mount(<TagPickerControlled defaultOpen />);

      cy.get(`[data-testid="tag-picker-option--${options[0]}"]`).realClick();
      cy.get(`[data-testid="tag--${options[0]}"]`).should('exist').realClick();
      cy.get('[data-testid="tag-picker-input"]').should('be.focused');
      cy.get('[data-testid="tag-picker-control__secondaryAction"]').should('exist').realClick();
      cy.get(`[data-testid="tag--${options[0]}"]`).should('not.exist');
    });
  });

  describe('Keyboard navigation', () => {
    it('should not open listbox on input focus', () => {
      mount(<TagPickerControlled />);

      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
      cy.get('#before-button').realClick().realPress('Tab');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused');
      cy.get('[data-testid="tag-picker-list"]').should('exist').should('not.be.visible');
    });

    (['Enter', 'ArrowDown', 'ArrowUp'] as const).forEach(keypress => {
      it(`should open listbox on input ${keypress} key press`, () => {
        mount(<TagPickerControlled />);

        cy.get('[data-testid="tag-picker-list"]').should('not.exist');
        cy.get('#before-button').realClick().realPress('Tab');
        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress(keypress);
        cy.get('[data-testid="tag-picker-list"]').should('exist').should('be.visible');
        cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-activedescendant', `tag-picker-option--0`);
      });
    });

    it('should not open listbox on input Space key press', () => {
      mount(<TagPickerControlled />);

      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
      cy.get('#before-button').realClick().realPress('Tab');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress('Space');
      cy.get('[data-testid="tag-picker-list"]').should('exist').should('not.be.visible');
    });

    it('should close listbox on input Escape key press', () => {
      mount(<TagPickerControlled defaultOpen />);

      cy.get('[data-testid="tag-picker-list"]').should('be.visible');
      cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-activedescendant', `tag-picker-option--0`);
      cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-expanded', 'true');
      cy.get('[data-testid="tag-picker-input"]').focus().realPress('Escape');
      cy.get('[data-testid="tag-picker-list"]').should('exist').should('not.be.visible');
      cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-expanded', 'false');
    });

    (['ArrowDown', 'ArrowUp'] as const).forEach(keypress =>
      it(`should move aria-activedescendant on ${keypress}`, () => {
        mount(<TagPickerControlled defaultOpen />);

        cy.get('[data-testid="tag-picker-list"]').should('be.visible');
        cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-activedescendant', `tag-picker-option--0`);
        cy.get('[data-testid="tag-picker-input"]').focus().realPress('ArrowDown');
        cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-activedescendant', `tag-picker-option--1`);
        cy.get('[data-testid="tag-picker-input"]').focus().realPress(keypress);
        cy.get(`[data-testid="tag-picker-input"]`).should(
          'have.attr',
          'aria-activedescendant',
          `tag-picker-option--${keypress === 'ArrowDown' ? 2 : 0}`,
        );
      }),
    );

    (['Enter', 'Space'] as const).forEach(keypress =>
      it(`should close listbox and select activedescendant on ${keypress} key press`, () => {
        mount(<TagPickerControlled />);

        cy.get('[data-testid="tag-picker-list"]').should('not.exist');
        cy.get(`[data-testid="tag--${options[0]}]"`).should('not.exist');

        cy.get('#before-button').realClick().realPress('Tab');
        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress('Enter');
        cy.get('[data-testid="tag-picker-list"]').should('exist').should('be.visible');
        cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-expanded', 'true');
        cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-activedescendant', `tag-picker-option--0`);

        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress(keypress);
        cy.get('[data-testid="tag-picker-list"]').should('exist').should('not.be.visible');
        cy.get(`[data-testid="tag-picker-input"]`).should('have.attr', 'aria-expanded', 'false');

        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress('Tab');
        cy.get(`[data-testid="tag-picker-input"]`).should('not.have.attr', 'aria-activedescendant');
        cy.get(`[data-testid="tag-picker-option--0"]`).should('not.exist');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('exist');
      }),
    );

    it('should close the listbox without selecting the active option on Tab', () => {
      const onOptionSelect = cy.stub().as('onOptionSelect');

      mount(
        <TabsterRoot>
          <TagPickerControlled onOptionSelect={onOptionSelect} />
        </TabsterRoot>,
      );

      cy.get('#before-button').realClick().realPress('Tab');
      cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress('Enter');
      cy.get('[data-testid="tag-picker-input"]')
        .should('have.attr', 'aria-activedescendant', 'tag-picker-option--0')
        .realPress('Tab');

      cy.get('@onOptionSelect').should('not.have.been.called');
      cy.get('[data-testid="tag-picker-list"]').should('not.exist');
      cy.get(`[data-testid="tag--${options[0]}"]`).should('not.exist');
    });

    (['input', 'button'] as const).forEach(trigger => {
      (['Tab', ['Shift', 'Tab'] as ['Shift', 'Tab']] as const).forEach(keypress => {
        it(`commits once before real Tabster root exit on ${keypress.toString()} with ${trigger}`, () => {
          const onMoveFocus = cy.stub().as('onMoveFocus');
          const onOptionSelect = cy
            .stub()
            .callsFake((event: React.KeyboardEvent<HTMLElement>) => {
              expect(event.currentTarget.ownerDocument.activeElement).to.equal(event.currentTarget);
              expect(event).to.include({ charCode: 0, keyCode: 9, which: 9 });
            })
            .as('onOptionSelect');

          mount(
            <>
              <button id="before-root">Before</button>
              <TabsterRoot>
                <TagPicker selectionMode="single" onOptionSelect={onOptionSelect}>
                  <TagPickerControl>{trigger === 'input' ? <TagPickerInput /> : <TagPickerButton />}</TagPickerControl>
                  <TagPickerList>
                    <TagPickerOption value="john">John Doe</TagPickerOption>
                  </TagPickerList>
                </TagPicker>
              </TabsterRoot>
              <button id="after-root">After</button>
            </>,
          );
          cy.document().then(doc => doc.addEventListener('tabster:movefocus', onMoveFocus));
          cy.get('[role="combobox"]').realClick().should('have.attr', 'aria-activedescendant').realPress(keypress);

          cy.get('@onMoveFocus').should('have.been.called');
          cy.get('@onOptionSelect').should('have.been.calledOnce');
          cy.focused().should('have.id', keypress === 'Tab' ? 'after-root' : 'before-root');
          cy.get('[role="combobox"]').should('have.attr', 'aria-expanded', 'false');
          cy.document().then(doc => doc.removeEventListener('tabster:movefocus', onMoveFocus));
        });
      });

      (['Tab', ['Shift', 'Tab'] as ['Shift', 'Tab']] as const).forEach(keypress => {
        it(`should select the active option on ${keypress.toString()} in single mode with ${trigger} trigger`, () => {
          const triggerSelector = `[data-testid="tag-picker-${trigger}"]`;

          mount(
            <TabsterRoot>
              <TagPickerControlled selectionMode="single" trigger={trigger} />
            </TabsterRoot>,
          );

          cy.get('#before-button').realClick().realPress('Tab');
          cy.get(triggerSelector).should('be.focused').realPress('Enter');
          cy.get(triggerSelector)
            .should('have.attr', 'aria-activedescendant', 'tag-picker-option--0')
            .realPress(keypress);

          cy.get(`[data-testid="tag--${options[0]}"]`).should('exist');
          cy.get('[data-testid="tag-picker-list"]').should('not.exist');
          if (keypress === 'Tab') {
            cy.focused().should('have.attr', 'data-testid', 'tag-picker-control__secondaryAction');
          } else {
            cy.get(`[data-testid="tag--${options[0]}"]`).should('be.focused');
          }
          if (trigger === 'input') {
            cy.get(triggerSelector).should('have.value', '');
          }
        });
      });
    });

    it('should replace the selected option in single mode', () => {
      const onOptionSelect = cy.stub().as('onOptionSelect');

      mount(
        <TagPickerControlled
          defaultOpen
          defaultSelectedOptions={[options[0]]}
          selectionMode="single"
          onOptionSelect={onOptionSelect}
        />,
      );

      cy.get(`[data-testid="tag-picker-option--${options[1]}"]`).realClick();

      cy.get(`[data-testid="tag--${options[0]}"]`).should('not.exist');
      cy.get(`[data-testid="tag--${options[1]}"]`).should('exist');
      cy.get('@onOptionSelect').should('have.been.calledOnce');
      cy.then(() => {
        expect(onOptionSelect.getCall(0).args[1].selectedOptions).to.deep.equal([options[1]]);
      });
    });

    it('should clear the selected option when dismissing a tag in single mode', () => {
      const onOptionSelect = cy.stub().as('onOptionSelect');

      mount(
        <TagPickerControlled
          defaultSelectedOptions={[options[0]]}
          selectionMode="single"
          onOptionSelect={onOptionSelect}
        />,
      );

      cy.get(`[data-testid="tag--${options[0]}"]`).realClick().should('not.exist');
      cy.get('@onOptionSelect').should('have.been.calledOnce');
      cy.then(() => {
        expect(onOptionSelect.getCall(0).args[1]).to.include({ value: options[0] });
        expect(onOptionSelect.getCall(0).args[1].selectedOptions).to.deep.equal([]);
      });
    });

    it('should keep the selected option when typing a query without a match in single mode', () => {
      const onOptionSelect = cy.stub().as('onOptionSelect');

      mount(
        <TagPickerControlled
          defaultSelectedOptions={[options[0]]}
          selectionMode="single"
          onOptionSelect={onOptionSelect}
        />,
      );

      cy.get('[data-testid="tag-picker-input"]').realClick().realType('z');

      cy.get('[data-testid="tag-picker-input"]').should('have.value', 'z');
      cy.get(`[data-testid="tag--${options[0]}"]`).should('exist');
      cy.get('@onOptionSelect').should('not.have.been.called');
    });

    it('should keep the selected option when clearing the query in single mode', () => {
      const onOptionSelect = cy.stub().as('onOptionSelect');

      mount(
        <TagPickerControlled
          defaultSelectedOptions={[options[0]]}
          selectionMode="single"
          onOptionSelect={onOptionSelect}
        />,
      );

      cy.get('[data-testid="tag-picker-input"]').realClick().realType('z').realPress('Backspace');

      cy.get('[data-testid="tag-picker-input"]').should('have.value', '');
      cy.get(`[data-testid="tag--${options[0]}"]`).should('exist');
      cy.get('@onOptionSelect').should('not.have.been.called');
    });

    describe('Tags', () => {
      it('should focus on last tag on Shift + Tab', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get(`[data-testid="tag--${options[0]}"]`).should('be.visible');
        cy.get('[data-testid="tag-picker-control__secondaryAction"]').should('be.visible');
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`).should('be.visible');

        cy.get('#after-button').realClick().realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-control__secondaryAction"]').should('be.focused').realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress(['Shift', 'Tab']);
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`).should('be.focused');
      });

      it('should not navigate circularly between tags with Arrow key press', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get('#before-button').realClick().realPress('Tab');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('be.focused').realPress('ArrowRight');
        cy.get(`[data-testid="tag--${options[1]}"]`).should('be.focused').realPress('ArrowDown');
        cy.get(`[data-testid="tag--${options[2]}"]`).should('be.focused').realPress('ArrowLeft');
        cy.get(`[data-testid="tag--${options[1]}"]`).should('be.focused').realPress('ArrowUp');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('be.focused').realPress('ArrowUp');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('be.focused');

        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`)
          .focus()
          .realPress('ArrowRight');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('not.be.focused');
      });

      it('should navigate from tags to input and back with Arrow key press', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get('#before-button').realClick().realPress('Tab');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('be.focused').realPress('Tab');
        cy.get(`[data-testid="tag-picker-input"]`).should('be.focused').realPress('ArrowLeft');
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`)
          .should('be.focused')
          .realPress('ArrowRight');
        cy.get(`[data-testid="tag-picker-input"]`).should('be.focused');
      });

      it('should memorize last focused tag while switching focus between tags and input', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get('#before-button').realClick().realPress('Tab');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('be.focused').realPress('ArrowRight');
        cy.get(`[data-testid="tag--${options[1]}"]`).should('be.focused').realPress('Tab');
        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress(['Shift', 'Tab']);
        cy.get(`[data-testid="tag--${options[1]}"]`).should('be.focused');
      });

      it('should remove tag on Backspace key press and focus on next one', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get('#before-button').realClick().realPress('Tab');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('be.focused').realPress('Backspace').should('not.exist');
        cy.get(`[data-testid="tag--${options[1]}"]`).should('be.focused');
      });

      it('should focus on input once all tags have been removed', () => {
        mount(<TagPickerControlled defaultSelectedOptions={[options[0]]} />);

        cy.get('#before-button').realClick().realPress('Tab');
        cy.get(`[data-testid="tag--${options[0]}"]`).should('be.focused').realPress('Backspace').should('not.exist');
        cy.get('[data-testid="tag-picker-input"]').should('be.focused');
      });
    });

    describe('input', () => {
      it('should move to last tag on Backspace key press on input, when input is empty', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get('#after-button').realClick().realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-control__secondaryAction"]').should('be.focused').realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realPress('Backspace');
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`).should('be.focused');
      });

      it('should delete input content on Backspace when input is not empty', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get('#after-button').realClick().realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-control__secondaryAction"]').should('be.focused').realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realType('Some Text').realPress('Backspace');
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`).should('not.be.focused');
        cy.get('[data-testid="tag-picker-input"]').should('have.value', 'Some Tex').should('be.focused');
      });

      it('should move to last tag on Backspace key press on input, when input is not empty but the cursor is on the first character', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get('#after-button').realClick().realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-control__secondaryAction"]').should('be.focused').realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realType('SomeText').realPress('Backspace');
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`).should('not.be.focused');

        cy.get('[data-testid="tag-picker-input"]').should('be.focused').should('have.value', 'SomeTex');
        cy.get('[data-testid="tag-picker-input"]')
          // TODO: we should be able to use realType here, but it does not as expected
          .type('{moveToStart}')
          .realPress('Backspace');
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`).should('be.focused');
      });

      it('should delete input content on Backspace when input is not empty and selected', () => {
        mount(<TagPickerControlled defaultSelectedOptions={options} />);

        cy.get('#after-button').realClick().realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-control__secondaryAction"]').should('be.focused').realPress(['Shift', 'Tab']);
        cy.get('[data-testid="tag-picker-input"]').should('be.focused').realType('SomeText').realPress('Backspace');
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`).should('not.be.focused');

        cy.get('[data-testid="tag-picker-input"]').should('be.focused').should('have.value', 'SomeTex');
        cy.get('[data-testid="tag-picker-input"]')
          // TODO: we should be able to use realType here, but it does not as expected
          .type('{selectAll}')
          .realPress('Backspace');
        cy.get(`[data-testid="tag--${options[options.length - 1]}"]`).should('not.be.focused');
        cy.get('[data-testid="tag-picker-input"]').should('have.value', '').should('be.focused');
      });
    });
  });

  describe('Expand Icon', () => {
    it('should update aria-label and aria-labelledby on input change', () => {
      mount(<TagPickerControlled />);

      cy.get(`.${tagPickerControlClassNames.expandIcon}`).should('exist');
      cy.get('[data-testid="tag-picker-input"]').should('have.attr', 'aria-labelledby', 'Selected Employees');
      cy.get(`.${tagPickerControlClassNames.expandIcon}`)
        .should('have.attr', 'aria-labelledby')
        .and('contain', 'Selected Employees');

      cy.get('[data-testid="tag-picker-input"]')
        .invoke('attr', 'aria-labelledby', 'New Labelled By')
        .should('have.attr', 'aria-labelledby', 'New Labelled By');
      cy.get(`.${tagPickerControlClassNames.expandIcon}`)
        .should('have.attr', 'aria-labelledby')
        .and('contain', 'New Labelled By');
    });

    it('should keep the label of its own that it gets when the label of the input changes', () => {
      const Example = () => {
        const [hasOwnLabel, setHasOwnLabel] = React.useState(false);

        // In a timer, because React runs the passive effects of an update from a click at once
        React.useEffect(() => {
          const timeout = setTimeout(() => setHasOwnLabel(true), 100);
          return () => clearTimeout(timeout);
        }, []);

        return (
          <TagPicker>
            <TagPickerControl
              expandIcon={hasOwnLabel ? { 'aria-labelledby': 'own-label', children: <span /> } : undefined}
            >
              <TagPickerInput aria-label={hasOwnLabel ? 'Vegetables' : 'Fruit'} />
            </TagPickerControl>
            <TagPickerList>
              <TagPickerOption value="apple">Apple</TagPickerOption>
            </TagPickerList>
          </TagPicker>
        );
      };
      mount(<Example />);

      cy.get(`.${tagPickerControlClassNames.expandIcon}`).should('have.attr', 'aria-label', 'Open Fruit');
      cy.get('[role="combobox"]').should('have.attr', 'aria-label', 'Vegetables');
      cy.get(`.${tagPickerControlClassNames.expandIcon}`).should('have.attr', 'aria-labelledby', 'own-label');
    });
  });

  it('should not render popover when "noPopover"', () => {
    mount(<TagPickerControlled noPopover />);

    cy.get('[data-testid="tag-picker-control"]').should('exist');
    cy.get(`.${tagPickerControlClassNames.expandIcon}`).should('not.exist');
    cy.get('[data-testid="tag-picker-list"]').should('not.exist');
    cy.get('[data-testid="tag-picker-input"]').realClick();
    cy.get('[data-testid="tag-picker-list"]').should('not.exist');
  });
});
