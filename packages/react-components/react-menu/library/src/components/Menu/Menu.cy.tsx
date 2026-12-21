import { mount as mountBase } from '@fluentui/scripts-cypress';
import { makeStyles } from '@griffel/react';
import type { JSXElement } from '@fluentui/react-utilities';
import {
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuItemCheckbox,
  MenuItemRadio,
  MenuGroup,
  MenuGroupHeader,
  MenuSplitGroup,
  type MenuProps,
  menuItemClassNames,
  menuPopoverClassNames,
} from '@fluentui/react-menu';
import { FluentProvider } from '@fluentui/react-provider';
import { Portal } from '@fluentui/react-portal';
import { teamsLightTheme } from '@fluentui/react-theme';
import type { PositioningImperativeRef } from '@fluentui/react-positioning';
import * as React from 'react';

import {
  menuItemRadioSelector,
  menuItemCheckboxSelector,
  menuTriggerSelector,
  menuItemSelector,
  menuSelector,
  menuTriggerId,
} from '../../testing/selectors';

// eslint-disable-next-line @griffel/styles-file
const useStyles = makeStyles({
  pointerPortal: {
    zIndex: 10000000,
  },
});

const mount = (element: JSXElement) => {
  mountBase(<FluentProvider theme={teamsLightTheme}>{element}</FluentProvider>);
};

describe('Menu with smooth scrolling', () => {
  it('scrolls to the element in a closed shadow root when the menu and its container scroll smoothly', () => {
    // A scroll from script cannot reach the button in the closed shadow root, so the browser's own focus scroll has to
    // show it, while the container keeps its scroll position.
    let delegatedButton: HTMLButtonElement | undefined;
    const attachClosedDelegatingShadowRoot = (host: HTMLDivElement | null) => {
      if (!host || delegatedButton) {
        return;
      }
      const doc = host.ownerDocument;
      const spacer = doc.createElement('div');
      spacer.style.height = '200px';
      delegatedButton = doc.createElement('button');
      delegatedButton.textContent = 'Menu button';
      host.attachShadow({ mode: 'closed', delegatesFocus: true }).append(spacer, delegatedButton);
    };

    mount(
      <div id="scrolled-container" style={{ height: '200px', overflowY: 'auto', scale: '1', scrollBehavior: 'smooth' }}>
        <div style={{ height: '600px' }} />
        <Menu inline>
          <MenuTrigger disableButtonEnhancement>
            <button id="scrolled-trigger">Open menu</button>
          </MenuTrigger>
          <MenuPopover
            id="scrolled-popover"
            style={{ maxHeight: '100px', overflowY: 'auto', scrollBehavior: 'smooth' }}
          >
            <div style={{ height: '300px' }}>Details</div>
            <div id="scrolled-host" tabIndex={0} ref={attachClosedDelegatingShadowRoot} />
            <MenuList>
              <MenuItem>Action 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      </div>,
    );
    cy.get('#scrolled-container').then($container => {
      $container[0].scrollTo({ top: $container[0].scrollHeight, behavior: 'instant' });
    });
    cy.get('#scrolled-trigger').focus();
    cy.get('#scrolled-container')
      .invoke('scrollTop')
      .then(scrollTop => {
        expect(scrollTop).to.be.greaterThan(0);
        cy.get('#scrolled-trigger').realPress('Enter');
        cy.get('#scrolled-host').should('be.focused');
        // The focus call scrolls the menu at once, also with smooth scrolling, so the button is in view as soon as it
        // has the focus.
        cy.get('#scrolled-popover').then($popover => {
          const popoverRect = $popover[0].getBoundingClientRect();
          const buttonRect = (delegatedButton as HTMLButtonElement).getBoundingClientRect();
          expect(delegatedButton?.matches(':focus')).to.equal(true);
          expect(buttonRect.top).to.be.at.least(popoverRect.top);
          expect(buttonRect.bottom).to.be.at.most(popoverRect.bottom);
        });
        cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
      });
  });
});

describe('MenuTrigger', () => {
  it('should open menu and focus first item when clicked', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .click()
      .get(menuSelector)
      .should('be.visible')
      .get(menuItemSelector)
      .should('be.focused');
  });

  it('should open menu on hover if openOnHover is set', () => {
    mount(
      <Menu openOnHover hoverDelay={1}>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .realHover()
      .wait(1)
      .get(menuSelector)
      .should('be.visible')
      .get(menuItemSelector)
      .should('be.focused');
  });

  it('should close menu on escape when focus is on the trigger', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .click()
      .get(menuSelector)
      .should('be.visible')
      .get(menuTriggerSelector)
      .type('{esc}')
      .get(menuSelector)
      .should('not.exist');
  });

  (['ArrowDown', 'Enter', 'Space'] as const).forEach(key => {
    it(`should open menu with ${key} and focus first menuitem`, () => {
      mount(
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <button id={menuTriggerId}>Menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      cy.get(menuTriggerSelector).focus().realPress(key);
      cy.get(menuSelector).should('be.visible').get(menuItemSelector).first().should('be.focused');
    });
  });

  it('should not automatically focus itself when mounted', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector).should('not.be.focused');
  });

  it('should not focus itself after re-render', () => {
    const Example = () => {
      const [count, setCount] = React.useState(0);

      React.useEffect(() => {
        // trigger 2 re-renders to make sure that the focus effect has finished running
        // after first re-render
        if (count < 2) {
          setCount(c => c + 1);
        }
      }, [count]);

      return (
        <>
          <Menu>
            <MenuTrigger disableButtonEnhancement>
              <button data-status={count < 2 ? 'incomplete' : 'complete'} id={menuTriggerId}>
                Menu
              </button>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem>Item</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
          <input type="text" />
        </>
      );
    };

    mount(<Example />);
    cy.get(menuTriggerSelector).should('have.attr', 'data-status', 'complete').should('not.be.focused');
  });
});

describe('Custom Trigger', () => {
  const CustomMenuTrigger = React.forwardRef<HTMLButtonElement, {}>((props, ref) => {
    return (
      <button id={menuTriggerId} {...props} ref={ref}>
        Custom Trigger
      </button>
    );
  });

  const CustomTriggerExample = () => {
    const [open, setOpen] = React.useState(false);
    const onOpenChange: MenuProps['onOpenChange'] = (e, data) => {
      setOpen(data.open);
    };

    return (
      <Menu open={open} onOpenChange={onOpenChange}>
        <MenuTrigger disableButtonEnhancement>
          <CustomMenuTrigger />
        </MenuTrigger>

        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>
    );
  };

  it('should open menu when clicked', () => {
    mount(<CustomTriggerExample />);

    cy.contains('Custom Trigger').click().get(menuSelector).should('be.visible');
  });

  it('should dismiss the menu when click outside', () => {
    mount(<CustomTriggerExample />);
    cy.contains('Custom Trigger').click().get('body').click('bottomRight').get(menuSelector).should('not.exist');
  });
});

describe('MenuItem', () => {
  it('should close the menu when clicked', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .trigger('click')
      .get(menuItemSelector)
      .first()
      .click()
      .get(menuSelector)
      .should('not.be.exist');
  });

  it('should not close the menu when disabled on click', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem disabled>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .trigger('click')
      .get('[aria-disabled="true"]')
      .first()
      .click()
      .get(menuSelector)
      .should('be.visible');
  });

  it('should focus on hover', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .trigger('click')
      .get(menuItemSelector)
      .each(el => {
        cy.wrap(el).trigger('mouseover').should('be.focused');
      });
  });
});

describe('MenuItemCheckbox', () => {
  it('should be selected on click', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItemCheckbox name="test" value="test">
              Item
            </MenuItemCheckbox>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .trigger('click')
      .get(menuItemCheckboxSelector)
      .first()
      .click()
      .should('have.attr', 'aria-checked', 'true');
  });

  ['enter', ' '].forEach(key => {
    it(`should be selected on ${key === ' ' ? 'space' : key} key`, () => {
      mount(
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <button id={menuTriggerId}>Menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItemCheckbox name="test" value="test">
                Item
              </MenuItemCheckbox>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      cy.get(menuTriggerSelector)
        .trigger('click')
        .get(menuItemCheckboxSelector)
        .first()
        .click()
        .should('have.attr', 'aria-checked', 'true');
    });
  });
});

describe('MenuItemRadio', () => {
  it('should be selected on', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItemRadio name="test" value="test">
              Item
            </MenuItemRadio>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector).trigger('click').get(menuItemRadioSelector).first().click();

    cy.get(menuTriggerSelector)
      .trigger('click')
      .get(menuItemRadioSelector)
      .first()
      .should('have.attr', 'aria-checked', 'true');
  });

  ['enter', ' '].forEach(key => {
    it(`should be selected on ${key === ' ' ? 'space' : key} key`, () => {
      mount(
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <button id={menuTriggerId}>Menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItemRadio name="test" value="test">
                Item
              </MenuItemRadio>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      cy.get(menuTriggerSelector)
        .trigger('click')
        .get(menuItemRadioSelector)
        .first()
        .click()
        .get(menuTriggerSelector)
        .trigger('click')
        .get(menuItemRadioSelector)
        .first()
        .should('have.attr', 'aria-checked', 'true');
    });
  });

  it('should only have one item selected', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItemRadio name="test" value="first">
              First
            </MenuItemRadio>
            <MenuItemRadio name="test" value="second">
              Second
            </MenuItemRadio>
            <MenuItemRadio name="test" value="third">
              Third
            </MenuItemRadio>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .trigger('click')
      .get(menuItemRadioSelector)
      .first()
      .click()
      .get(menuTriggerSelector)
      .trigger('click')
      .get(menuItemRadioSelector)
      .eq(1)
      .click()
      .get(menuTriggerSelector)
      .trigger('click')
      .get(menuItemRadioSelector)
      .eq(2)
      .click()
      .get(menuTriggerSelector)
      .trigger('click')
      .get('[aria-checked="true"]')
      .should('have.length', 1);
  });
});

describe('Menu', () => {
  it('should not focus trigger on dismiss if another element is focused', () => {
    mount(
      <>
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <button id={menuTriggerId}>Menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
        <input type="text" />
      </>,
    );
    cy.get(menuTriggerSelector).click().get(menuSelector).should('exist').get('input').realClick();

    cy.get('input').should('be.focused');
  });

  it('should be dismissed with Escape', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .click()
      .focused()
      .type('{esc}')
      .get(menuSelector)
      .should('not.exist')
      .get(menuTriggerSelector)
      .should('be.focused');
  });

  it('should be dismissed on outside click', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector).click().get('body').click('bottomRight').get(menuSelector).should('not.exist');
  });

  it('should be dismissed on with {leftarrow} when not a submenu', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector).click().focused().type('{leftarrow}').get(menuSelector).should('be.visible');
  });

  it('should dismiss when clicking a menu item', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector).click().get(menuItemSelector).first().click().get(menuSelector).should('not.exist');
  });

  it('should not dismiss when clicking a group header', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuGroup>
              <MenuGroupHeader>Header</MenuGroupHeader>
              <MenuItem>Item</MenuItem>
            </MenuGroup>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .click()
      .get(menuSelector)
      .contains('Header')
      .click()
      .get(menuSelector)
      .should('be.visible');
  });

  it('should close on scroll when closeOnScroll is set', () => {
    mount(
      <Menu closeOnScroll>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get(menuTriggerSelector)
      .click()
      .get(menuSelector)
      .should('exist')
      .get('body')
      .trigger('wheel')
      .get(menuSelector)
      .should('not.exist');
  });

  it('should be able to tab to next element after the root trigger', () => {
    mount(
      <>
        <Menu closeOnScroll>
          <MenuTrigger disableButtonEnhancement>
            <button id={menuTriggerId}>Menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
        <button>After</button>
      </>,
    );

    cy.get(menuTriggerSelector).click().get(menuSelector).should('exist').realPress('Tab');
    cy.contains('After').should('be.focused').get(menuSelector).should('not.exist');
  });

  it('should be able to shift tab to previous element after the root trigger', () => {
    mount(
      <>
        <button>Before</button>
        <Menu closeOnScroll>
          <MenuTrigger disableButtonEnhancement>
            <button id={menuTriggerId}>Menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      </>,
    );

    cy.get(menuTriggerSelector).click().get(menuSelector).should('exist').realPress(['Shift', 'Tab']);
    cy.contains('Before').should('be.focused').get(menuSelector).should('not.exist');
  });

  (['Enter', 'Space'] as const).forEach(key => {
    it(`should close menu and focus trigger on ${key}`, () => {
      mount(
        <Menu>
          <MenuTrigger>
            <button id={menuTriggerId}>Menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      cy.get(menuTriggerSelector).click().get(menuSelector).should('exist').realPress(key);
      cy.get(menuSelector).should('not.exist').get(menuTriggerSelector).should('be.focused');
    });
  });
});

describe('SplitMenuItem', () => {
  const example = (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <button id={menuTriggerId}>Menu</button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuItem>Item</MenuItem>
          <MenuSplitGroup>
            <MenuItem>Split item</MenuItem>
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <MenuItem />
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem>Item</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </MenuSplitGroup>
        </MenuList>
      </MenuPopover>
    </Menu>
  );
  it('should be able to reach the trigger with down arrow', () => {
    mount(example);
    cy.get(menuTriggerSelector).focus();

    // Can't find a better way than hard code the number of tabstops
    for (let i = 0; i < 3; i++) {
      cy.focused().focus().type('{downarrow}');
    }

    cy.focused().focus().type('{rightarrow}');
    cy.get(menuSelector).should('have.length', 2);
  });

  it('should be able to navigate horizontally within split item', () => {
    mount(example);
    cy.get(menuTriggerSelector).focus();

    // Can't find a better way than hard code the number of tabstops
    for (let i = 0; i < 3; i++) {
      cy.focused().focus().type('{downarrow}');
    }

    cy.focused()
      .focus()
      .type('{leftarrow}') // focus main action of split item
      .focused()
      .should('have.text', 'Split item')
      .focus()
      .type('{rightarrow}')
      .focused()
      .type('{rightarrow}'); // open submenu

    cy.get(menuSelector).should('have.length', 2);
  });
});

// [nestedMenuStory, nestedMenuControlledStory].forEach(story => {
describe(`Nested Menus`, () => {
  const MenuL22Uncontrolled = () => (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <MenuItem id="menu-l2-2-trigger">Editor Layout</MenuItem>
      </MenuTrigger>

      <MenuPopover>
        <MenuList id="menu-l2-2">
          <MenuItem>Split Up</MenuItem>
          <MenuItem>Split Down</MenuItem>
          <MenuItem>Single</MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  );

  const MenuL21Uncontrolled = () => (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <MenuItem id="menu-l2-1-trigger">Appearance</MenuItem>
      </MenuTrigger>

      <MenuPopover>
        <MenuList id="menu-l2-1">
          <MenuItem>Centered Layout</MenuItem>
          <MenuItem>Zen</MenuItem>
          <MenuItem disabled>Zoom In</MenuItem>
          <MenuItem>Zoom Out</MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  );

  const MenuL1Uncontrolled = () => (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <MenuItem id="menu-l1-trigger">Preferences</MenuItem>
      </MenuTrigger>

      <MenuPopover>
        <MenuList id="menu-l1">
          <MenuItem>Settings</MenuItem>
          <MenuItem>Online Services Settings</MenuItem>
          <MenuItem>Extensions</MenuItem>
          <MenuL21Uncontrolled />
          <MenuL22Uncontrolled />
        </MenuList>
      </MenuPopover>
    </Menu>
  );

  const UncontrolledExample = () => (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <button id={menuTriggerId}>Toggle menu</button>
      </MenuTrigger>

      <MenuPopover>
        <MenuList>
          <MenuItem>New</MenuItem>
          <MenuItem>New Window</MenuItem>
          <MenuItem disabled>Open File</MenuItem>
          <MenuItem>Open Folder</MenuItem>
          <MenuL1Uncontrolled />
        </MenuList>
      </MenuPopover>
    </Menu>
  );

  const MenuL21Controlled = () => {
    const [open, setOpen] = React.useState(false);
    const onOpenChange: MenuProps['onOpenChange'] = (e, data) => {
      setOpen(data.open);
    };

    return (
      <Menu open={open} onOpenChange={onOpenChange}>
        <MenuTrigger disableButtonEnhancement>
          <MenuItem id="menu-l2-1-trigger">Editor Layout</MenuItem>
        </MenuTrigger>

        <MenuPopover>
          <MenuList id="menu-l2-1">
            <MenuItem>Split Up</MenuItem>
            <MenuItem>Split Down</MenuItem>
            <MenuItem>Single</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>
    );
  };

  const MenuL22Controlled = () => {
    const [open, setOpen] = React.useState(false);
    const onOpenChange: MenuProps['onOpenChange'] = (e, data) => {
      setOpen(data.open);
    };

    return (
      <Menu open={open} onOpenChange={onOpenChange}>
        <MenuTrigger disableButtonEnhancement>
          <MenuItem id="menu-l2-2-trigger">Appearance</MenuItem>
        </MenuTrigger>

        <MenuPopover>
          <MenuList id="menu-l2-2">
            <MenuItem>Centered Layout</MenuItem>
            <MenuItem>Zen</MenuItem>
            <MenuItem disabled>Zoom In</MenuItem>
            <MenuItem>Zoom Out</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>
    );
  };

  const MenuL1Controlled = () => {
    const [open, setOpen] = React.useState(false);
    const onOpenChange: MenuProps['onOpenChange'] = (e, data) => {
      setOpen(data.open);
    };

    return (
      <Menu open={open} onOpenChange={onOpenChange}>
        <MenuTrigger disableButtonEnhancement>
          <MenuItem id="menu-l1-trigger">Preferences</MenuItem>
        </MenuTrigger>

        <MenuPopover>
          <MenuList id="menu-l1">
            <MenuItem>Settings</MenuItem>
            <MenuItem>Online Services Settings</MenuItem>
            <MenuItem>Extensions</MenuItem>
            <MenuL21Controlled />
            <MenuL22Controlled />
          </MenuList>
        </MenuPopover>
      </Menu>
    );
  };

  const ControlledExample = () => {
    return (
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id={menuTriggerId}>Toggle menu</button>
        </MenuTrigger>

        <MenuPopover>
          <MenuList>
            <MenuItem>New</MenuItem>
            <MenuItem>New Window</MenuItem>
            <MenuItem disabled>Open File</MenuItem>
            <MenuItem>Open Folder</MenuItem>
            <MenuL1Controlled />
          </MenuList>
        </MenuPopover>
      </Menu>
    );
  };

  ['controlled', 'uncontrolled'].forEach(scenario => {
    const Example = scenario === 'uncontrolled' ? UncontrolledExample : ControlledExample;

    describe(scenario, () => {
      it('should open on trigger hover and focus first item', () => {
        mount(<Example />);
        cy.get(menuTriggerSelector)
          .click()
          .get(menuSelector)
          .within(() => {
            cy.get(menuItemSelector).eq(4).trigger('mousemove');
          })
          .get(menuSelector)
          .should('have.length', 2)
          .get(menuSelector)
          .eq(1)
          .within(() => {
            cy.get(menuItemSelector).first().should('be.focused');
          });
      });

      ['{rightarrow}', '{enter}', ' '].forEach(key => {
        it(`should open on trigger ${key === ' ' ? 'space' : key} and focus first item`, () => {
          mount(<Example />);
          cy.get(menuTriggerSelector)
            .click()
            .get(menuSelector)
            .within(() => {
              cy.get(menuItemSelector).eq(4).focus().type(key);
            })
            .get(menuSelector)
            .eq(1)
            .within(() => {
              cy.get(menuItemSelector).first().should('be.focused');
            })
            .get(menuSelector)
            .should('have.length', 2);
        });
      });

      it('should close on mouse enter parent menu', () => {
        mount(<Example />);
        cy.get(menuTriggerSelector).click();

        cy.get(menuSelector).within(() => {
          cy.get(menuItemSelector).eq(4).trigger('mousemove');
        });
        cy.get(menuSelector).should('have.length', 2);

        // Mouseout is necessary because internally it will set a flag
        cy.get(menuSelector)
          .eq(0)
          .within(() => {
            cy.get(menuItemSelector).eq(4).trigger('mouseout');
          });

        // move mouse over first element in nested menu
        cy.get(menuSelector)
          .eq(1)
          .within(() => {
            cy.get(menuItemSelector).eq(0).trigger('mouseover');
          });

        // move mouse back to the first element in the root menu
        cy.get(menuItemSelector).first().trigger('mouseover');
        cy.get(menuSelector).should('have.length', 1);
      });

      it('should focus first menuitem in an open submenu with right arrow from the trigger', () => {
        mount(<Example />);
        cy.get(menuTriggerSelector)
          .click()
          .get(menuSelector)
          .within(() => {
            cy.get(menuItemSelector).eq(4).click().focus().type('{rightarrow}');
          })
          .get(menuSelector)
          .eq(1)
          .within(() => {
            cy.get(menuItemSelector).first().should('be.focused');
          })
          .get(menuSelector)
          .should('have.length', 2);
      });

      ['{leftarrow}', '{esc}'].forEach(key => {
        it(`should close on ${key}`, () => {
          mount(<Example />);
          cy.get(menuTriggerSelector)
            .click()
            .get(menuSelector)
            .within(() => {
              cy.get(menuItemSelector).eq(4).focus().type('{rightarrow}').focused().type(key);
            })
            .get(menuSelector)
            .should('have.length', 1);
        });
      });

      it(`should all close when a menu item in the nested menu is clicked`, () => {
        mount(<Example />);
        cy.get(menuTriggerSelector)
          .click()
          .get(menuSelector)
          .within(() => {
            cy.get(menuItemSelector).eq(4).type('{rightarrow}');
          })
          .get(menuSelector)
          .eq(1)
          .within(() => {
            cy.get(menuItemSelector).first().click();
          })
          .get(menuSelector)
          .should('not.exist');
      });

      it('should be able to tab to next element after the root trigger', () => {
        mount(
          <>
            <Example />
            <button>After</button>
          </>,
        );

        cy.get(menuTriggerSelector)
          .click()
          .get(menuSelector)
          .within(() => {
            cy.get(menuItemSelector).eq(4).type('{rightarrow}');
          })
          .get(menuSelector)
          .eq(1)
          .realPress('Tab');

        cy.contains('After').should('be.focused').get(menuSelector).should('not.exist');
      });

      it('should move focus out of document if menu trigger is the last focusable element in DOM', () => {
        mount(<Example />);

        cy.get(menuTriggerSelector)
          .click()
          .get(menuSelector)
          .within(() => {
            cy.get(menuItemSelector).eq(4).type('{rightarrow}');
          })
          .get(menuSelector)
          .eq(1)
          .realPress('Tab');

        cy.realPress(['Shift', 'Tab']);
        cy.get(menuTriggerSelector).should('be.focused');
      });

      it('should be able to shift tab to previous element after the root trigger', () => {
        mount(
          <>
            <button>Before</button>
            <Example />
          </>,
        );

        cy.get(menuTriggerSelector)
          .click()
          .get(menuSelector)
          .within(() => {
            cy.get(menuItemSelector).eq(4).type('{rightarrow}');
          })
          .get(menuSelector)
          .eq(1)
          .realPress(['Shift', 'Tab']);
        cy.contains('Before').should('be.focused').get(menuSelector).should('not.exist');
      });

      it('respects ".hoverDelay" for opening via hover', () => {
        mount(<Example />);

        cy.get(menuTriggerSelector).click();

        cy.get('#menu-l1-trigger').realHover();
        cy.get('#menu-l1').should('be.visible');

        cy.get('#menu-l2-2-trigger').realHover();
        cy.get('#menu-l2-2').should('be.visible');

        // Quickly hover over the second item to ensure it doesn't open due to the timeout
        cy.get('#menu-l2-1-trigger').realHover();
        cy.get('#menu-l2-2-trigger').realHover();

        cy.get('#menu-l2-1').should('not.exist');
        cy.get('#menu-l2-2').should('be.visible');
      });
    });
  });
});

describe('Context menu', () => {
  const contextPopoverSelector = `.${menuPopoverClassNames.root}`;
  const expectPopoverAtTarget = (targetId: string) =>
    cy.get(contextPopoverSelector).should(([menu]) => {
      const target = menu.ownerDocument.getElementById(targetId);
      expect(target, 'positioning target').not.to.equal(null);
      const bounds = target!.getBoundingClientRect();
      const menuBounds = menu.getBoundingClientRect();
      expect(menuBounds.left).to.be.closeTo(bounds.left, 1);
      expect(menuBounds.top).to.be.closeTo(bounds.bottom, 1);
    });

  const CustomTargetExample = ({
    controlled = false,
    override = true,
    overrideOnClose = false,
    openOnContext = true,
    targetOption,
  }: {
    controlled?: boolean;
    override?: boolean;
    overrideOnClose?: boolean;
    openOnContext?: boolean;
    targetOption?: 'element' | 'undefined' | 'null';
  }) => {
    const positioningRef = React.useRef<PositioningImperativeRef>(null);
    const [target, setTarget] = React.useState<HTMLButtonElement | null>(null);
    const [open, setOpen] = React.useState(false);

    return (
      <>
        <button ref={setTarget} id="custom-context-target">
          Custom positioning target
        </button>
        <Menu
          openOnContext={openOnContext}
          open={controlled ? open : undefined}
          positioning={{
            positioningRef,
            ...(targetOption
              ? { target: targetOption === 'element' ? target : targetOption === 'null' ? null : undefined }
              : {}),
            offset: 0,
          }}
          onOpenChange={(_, data) => {
            if ((data.open && override && !targetOption) || (!data.open && overrideOnClose)) {
              positioningRef.current?.setTarget(target);
            }
            setOpen(data.open);
          }}
        >
          <MenuTrigger disableButtonEnhancement>
            <button id={menuTriggerId}>Context trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      </>
    );
  };

  [false, true].forEach(controlled => {
    it(`preserves an onOpenChange target override after positioning settles (controlled: ${controlled})`, () => {
      mount(<CustomTargetExample controlled={controlled} />);

      // Simulate zero-coordinate contextmenu delivery; this does not test native keyboard event generation.
      cy.get(menuTriggerSelector)
        .focus()
        .trigger('contextmenu', { eventConstructor: 'MouseEvent', clientX: 0, clientY: 0 });
      expectPopoverAtTarget('custom-context-target');

      cy.get(menuItemSelector).type('{esc}');
      cy.get(menuTriggerSelector).rightclick();
      expectPopoverAtTarget('custom-context-target');
    });

    (['disabled', 'undefined', 'null', 'element'] as const).forEach(departure => {
      it(`reconciles a close-time override after ${departure} departure (controlled: ${controlled})`, () => {
        const renderExample = (departed = false) => (
          <FluentProvider theme={teamsLightTheme}>
            <CustomTargetExample
              controlled={controlled}
              override={false}
              overrideOnClose
              openOnContext={!departed || departure !== 'disabled'}
              targetOption={departed && departure !== 'disabled' ? departure : undefined}
            />
          </FluentProvider>
        );
        mountBase(renderExample()).then(({ rerender }) => {
          cy.get(menuTriggerSelector).rightclick();
          cy.get(menuSelector).should('exist');
          cy.get(menuItemSelector).type('{esc}');
          cy.get(menuSelector).should('not.exist');

          cy.then(() => rerender(renderExample(true)));
          if (departure === 'disabled') {
            cy.get(menuTriggerSelector).click();
          } else {
            cy.get(menuTriggerSelector).rightclick();
          }
          expectPopoverAtTarget(departure === 'element' ? 'custom-context-target' : menuTriggerId);
        });
      });
    });
  });

  it('preserves explicit target precedence over context coordinates', () => {
    mount(<CustomTargetExample targetOption="element" />);

    cy.get(menuTriggerSelector).rightclick();
    expectPopoverAtTarget('custom-context-target');
  });

  (['undefined', 'null'] as const).forEach(targetOption => {
    it(`uses the trigger when an explicit target is ${targetOption}`, () => {
      mount(<CustomTargetExample targetOption={targetOption} />);

      cy.get(menuTriggerSelector).trigger('contextmenu', {
        eventConstructor: 'MouseEvent',
        clientX: 300,
        clientY: 200,
      });
      expectPopoverAtTarget(menuTriggerId);
    });
  });

  it('repositions an already-open menu at the next pointer location', () => {
    mount(<CustomTargetExample override={false} />);

    cy.get(menuTriggerSelector).trigger('contextmenu', { eventConstructor: 'MouseEvent', clientX: 100, clientY: 100 });
    cy.get(contextPopoverSelector).should(([menu]) => {
      expect(menu.getBoundingClientRect().left).to.be.closeTo(100, 1);
      expect(menu.getBoundingClientRect().top).to.be.closeTo(101, 1);
    });
    cy.get(menuTriggerSelector).trigger('contextmenu', { eventConstructor: 'MouseEvent', clientX: 300, clientY: 200 });
    cy.get(contextPopoverSelector).should(([menu]) => {
      expect(menu.getBoundingClientRect().left).to.be.closeTo(300, 1);
      expect(menu.getBoundingClientRect().top).to.be.closeTo(201, 1);
    });
  });

  const ContextMenuExample = () => (
    <Menu openOnContext>
      <MenuTrigger disableButtonEnhancement>
        <button id={menuTriggerId}>trigger</button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuItem>Item</MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  );

  it('should open on right click ', () => {
    mount(<ContextMenuExample />);

    cy.get(menuTriggerSelector).rightclick().get(menuSelector).should('exist');
  });

  it('should not open if event is prevented', () => {
    mount(<ContextMenuExample />);
    cy.get(menuTriggerSelector).then(([trigger]) => {
      trigger.addEventListener('contextmenu', e => e.preventDefault(), { capture: true, once: true });
    });
    cy.get(menuTriggerSelector).rightclick().get(menuSelector).should('not.exist');
  });

  it('should close when the trigger is clicked', () => {
    mount(<ContextMenuExample />);

    cy.get(menuTriggerSelector)
      .rightclick()
      .get(menuSelector)
      .should('exist')
      .get(menuTriggerSelector)
      .click()
      .get(menuSelector)
      .should('not.exist')
      .get(menuTriggerSelector)
      .should('have.focus');
  });

  it('should close on scroll outside', () => {
    mount(<ContextMenuExample />);
    cy.get(menuTriggerSelector)
      .rightclick()
      .get(menuSelector)
      .should('exist')
      .get('body')
      .trigger('wheel')
      .get(menuSelector)
      .should('not.exist')
      .get(menuTriggerSelector)
      .should('have.focus');
  });

  it('should restore focus on escape', () => {
    mount(<ContextMenuExample />);
    cy.get(menuTriggerSelector)
      .rightclick()
      .get(menuSelector)
      .should('exist')
      .focused()
      .type('{esc}')
      .should('not.exist')
      .get(menuTriggerSelector)
      .should('have.focus');
  });
});

/**
 * Cypress doesn't display the cursor position in the viewport, this component shows a red dot at the mouse position.
 */
const DebugPointer: React.FC = () => {
  const styles = useStyles();
  const pointerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onMouseMove(event: MouseEvent) {
      if (pointerRef.current) {
        pointerRef.current.style.left = `${event.x - 2}px`;
        pointerRef.current.style.top = `${event.y - 2}px`;
      }
    }

    window.addEventListener('mousemove', onMouseMove);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, []);

  return (
    <Portal mountNode={{ className: styles.pointerPortal }}>
      <div
        style={{
          borderRadius: '4px',
          pointerEvents: 'none',
          background: 'red',
          height: '4px',
          width: '4px',
          position: 'fixed',
        }}
        ref={pointerRef}
      />
    </Portal>
  );
};

const MenuWithSafeZoneExample = () => {
  // TODO: remove once "safeZone" is enabled by default
  const menuProps = { safeZone: true } as unknown as MenuProps;

  return (
    <Menu {...menuProps} open>
      <MenuTrigger disableButtonEnhancement>
        <button>root trigger</button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuItem>item 1</MenuItem>
          <Menu {...menuProps}>
            <MenuTrigger>
              <MenuItem id="item-2">item 2</MenuItem>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem id="secondary-item-2a">secondary item 1A</MenuItem>
                <MenuItem>secondary item 1B</MenuItem>
                <MenuItem>secondary item 1C</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
          <Menu {...menuProps}>
            <MenuTrigger>
              <MenuItem id="item-3">item 3</MenuItem>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem id="secondary-item-3a">secondary item 1A</MenuItem>
                <MenuItem>secondary item 1B</MenuItem>
                <MenuItem>secondary item 1C</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
          <MenuItem id="item-4">item 4</MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  );
};

describe('safeZone', () => {
  it('safe zone prevents a submenu from being closed', () => {
    mount(
      <>
        <DebugPointer />
        <MenuWithSafeZoneExample />
      </>,
    );

    cy.get('#item-2').should('be.visible');

    cy.get('#item-2').realHover();
    cy.get('[data-safe-zone]').should('have.css', 'display', 'block');

    cy.get('#item-4').realHover();
    cy.get('[data-safe-zone]').should('have.css', 'display', 'block');

    cy.clock(0).then(() => {
      cy.tick(500);
      cy.get('#secondary-item-2a').should('be.visible');
      cy.get('[data-safe-zone]').should('have.css', 'display', 'block');

      cy.tick(2000);
      cy.get('#secondary-item-2a').should('not.exist');
      cy.get('[data-safe-zone]').should('not.exist');
    });
  });

  it('should not be able to open the menu if the safe zone is clicked', () => {
    mount(
      <>
        <DebugPointer />
        <MenuWithSafeZoneExample />
      </>,
    );

    cy.get('#item-2').should('be.visible');

    cy.get('#item-2').realHover();
    cy.get('#secondary-item-2a').should('be.visible');
    cy.get('[data-safe-zone]').should('have.css', 'display', 'block');

    cy.clock(0).then(() => {
      cy.tick(500);
      cy.get('#secondary-item-2a').should('be.visible');
      cy.get('[data-safe-zone]').should('have.css', 'display', 'block');

      cy.get('#secondary-item-2a').realHover();
      cy.get('[data-safe-zone]').should('have.css', 'display', 'none');
    });
  });

  it('another submenu could be opened once a safe zone timeouts', () => {
    mount(
      <>
        <DebugPointer />
        <MenuWithSafeZoneExample />
      </>,
    );

    cy.get('#item-2').should('be.visible');

    cy.get(`#item-2 .${menuItemClassNames.submenuIndicator}`).realHover();
    cy.get('[data-safe-zone]').should('have.css', 'display', 'block');

    cy.get(`#item-3 .${menuItemClassNames.submenuIndicator}`).realHover();
    cy.get('#secondary-item-2a').should('be.visible');
    cy.get('#secondary-item-3a').should('not.exist');

    cy.clock(0).then(() => {
      cy.tick(2000);

      cy.get('#secondary-item-2a').should('not.exist');
      cy.get('#secondary-item-3a').should('be.visible');
    });
  });
});

describe('Menu in a scrolled container', () => {
  // A computed `scale` makes the container the containing block of fixed-position descendants, as the open motion
  // of a DialogSurface does. Until it is positioned, a menu or popover mounted in the container starts at the top
  // of the scrolled content.
  const containerStyle: React.CSSProperties = { height: '200px', overflowY: 'auto', scale: '1' };

  const InlineMenu = () => (
    <div id="scrolled-container" style={containerStyle}>
      <div style={{ height: '600px' }} />
      <Menu inline>
        <MenuTrigger disableButtonEnhancement>
          <button id="scrolled-trigger">Open menu</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem id="scrolled-item-0">Action 1</MenuItem>
            <MenuItem>Action 2</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>
    </div>
  );

  const SubmenuMountedInContainer = () => {
    const [mountNode, setMountNode] = React.useState<HTMLDivElement | null>(null);

    return (
      <div id="scrolled-container" style={containerStyle}>
        <div style={{ height: '600px' }} />
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <button id="scrolled-trigger">Open menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <Menu mountNode={mountNode}>
                <MenuTrigger disableButtonEnhancement>
                  <MenuItem id="scrolled-submenu-trigger">More actions</MenuItem>
                </MenuTrigger>
                <MenuPopover>
                  <MenuList>
                    <MenuItem id="scrolled-subitem-0">Sub action 1</MenuItem>
                  </MenuList>
                </MenuPopover>
              </Menu>
            </MenuList>
          </MenuPopover>
        </Menu>
        <div ref={setMountNode} />
      </div>
    );
  };

  const scrollContainerToBottom = () => {
    cy.get('#scrolled-container').then($container => {
      $container[0].scrollTop = $container[0].scrollHeight;
    });
  };

  for (const key of ['ArrowDown', 'Enter'] as const) {
    it(`keeps the scroll position of the container when ${key} opens an inline menu`, () => {
      mount(<InlineMenu />);
      scrollContainerToBottom();
      cy.get('#scrolled-trigger').focus();
      cy.get('#scrolled-container')
        .invoke('scrollTop')
        .then(scrollTop => {
          expect(scrollTop).to.be.greaterThan(0);
          cy.get('#scrolled-trigger').realPress(key);
          cy.get('#scrolled-item-0').should('be.focused');
          // A scroll caused by the focus happens at once. The wait also catches a later one.
          cy.wait(200);
          cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
        });
    });
  }

  it('keeps the scroll position of the container when ArrowRight opens a submenu mounted in it', () => {
    mount(<SubmenuMountedInContainer />);
    scrollContainerToBottom();
    cy.get('#scrolled-trigger').focus().realPress('Enter');
    cy.get('#scrolled-submenu-trigger').should('be.focused');
    cy.get('#scrolled-container')
      .invoke('scrollTop')
      .then(scrollTop => {
        expect(scrollTop).to.be.greaterThan(0);
        cy.realPress('ArrowRight');
        cy.get('#scrolled-subitem-0').should('be.focused');
        cy.wait(200);
        cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
      });
  });

  for (const { name, inline, scale } of [
    { name: 'an inline menu', inline: true, scale: '1' },
    { name: 'an inline menu in a scaled container', inline: true, scale: '0.5' },
    { name: 'a menu in the default portal', inline: false, scale: '1' },
  ]) {
    it(`scrolls ${name} with its own scroll to its first item, and nothing outside the menu`, () => {
      mount(
        <div id="scrolled-container" style={{ ...containerStyle, scale }}>
          <div style={{ height: '600px' }} />
          <Menu inline={inline}>
            <MenuTrigger disableButtonEnhancement>
              <button id="scrolled-trigger">Open menu</button>
            </MenuTrigger>
            <MenuPopover id="scrolled-popover" style={{ maxHeight: '100px', overflowY: 'auto' }}>
              <div style={{ height: '300px' }}>Details</div>
              <MenuList>
                <MenuItem id="scrolled-item-0">Action 1</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>,
      );
      scrollContainerToBottom();
      cy.get('#scrolled-trigger').focus();
      cy.get('#scrolled-container')
        .invoke('scrollTop')
        .then(scrollTop => {
          expect(scrollTop).to.be.greaterThan(0);
          cy.get('#scrolled-trigger').realPress('Enter');
          cy.get('#scrolled-item-0').should('be.focused');
          cy.wait(200);
          cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
          cy.get('#scrolled-popover').then($popover => {
            const popoverRect = $popover[0].getBoundingClientRect();
            const itemRect = $popover.find('#scrolled-item-0')[0].getBoundingClientRect();
            expect($popover[0].scrollTop).to.be.greaterThan(0);
            expect(itemRect.top).to.be.at.least(popoverRect.top);
            expect(itemRect.bottom).to.be.at.most(popoverRect.bottom);
          });
        });
    });
  }

  it('keeps the scroll padding of the menu and the scroll margin of its first item', () => {
    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id="padding-trigger">Open menu</button>
        </MenuTrigger>
        <MenuPopover
          id="padding-popover"
          style={{ maxHeight: '100px', overflowY: 'auto', padding: 0, scrollPaddingBottom: '40px' }}
        >
          <div style={{ height: '300px' }}>Details</div>
          <MenuList>
            <MenuItem id="padding-item-0" style={{ scrollMarginBottom: '10px' }}>
              Action 1
            </MenuItem>
          </MenuList>
          <div style={{ height: '100px' }} />
          <div id="padding-footer" style={{ position: 'sticky', bottom: 0, height: '40px', background: 'white' }}>
            Footer
          </div>
        </MenuPopover>
      </Menu>,
    );
    cy.get('#padding-trigger').focus().realPress('Enter');
    cy.get('#padding-item-0').should('be.focused');
    cy.get('#padding-popover').then($popover => {
      const itemRect = $popover.find('#padding-item-0')[0].getBoundingClientRect();
      const footerRect = $popover.find('#padding-footer')[0].getBoundingClientRect();
      expect($popover[0].scrollTop).to.be.greaterThan(0);
      expect(itemRect.top).to.be.at.least($popover[0].getBoundingClientRect().top);
      // The 40px of scroll padding keep the item clear of the sticky footer, with its 10px of scroll margin.
      expect(itemRect.bottom).to.be.at.most(footerRect.top - 10 + 1);
    });
  });

  it('scrolls to the element in a shadow root that a host with delegatesFocus gives the focus to', () => {
    // Tabster does not look into the shadow root here, so the host is the first focusable element of the menu. Focusing
    // it moves the focus to the button at the end of its shadow root, which is taller than the menu.
    const attachDelegatingShadowRoot = (host: HTMLDivElement | null) => {
      if (!host || host.shadowRoot) {
        return;
      }
      const doc = host.ownerDocument;
      const spacer = doc.createElement('div');
      spacer.style.height = '200px';
      const button = doc.createElement('button');
      button.id = 'delegating-button';
      button.textContent = 'Menu button';
      host.attachShadow({ mode: 'open', delegatesFocus: true }).append(spacer, button);
    };

    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id="delegating-trigger">Open menu</button>
        </MenuTrigger>
        <MenuPopover id="delegating-popover" style={{ maxHeight: '100px', overflowY: 'auto' }}>
          <div style={{ height: '300px' }}>Details</div>
          <div id="delegating-host" tabIndex={0} ref={attachDelegatingShadowRoot} />
          <MenuList>
            <MenuItem>Action 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get('#delegating-trigger').focus().realPress('Enter');
    cy.get('#delegating-host').should($host => {
      expect($host[0].shadowRoot?.activeElement?.id).to.equal('delegating-button');
    });
    cy.get('#delegating-popover').then($popover => {
      cy.get('#delegating-host')
        .shadow()
        .find('#delegating-button')
        .then($button => {
          const popoverRect = $popover[0].getBoundingClientRect();
          const buttonRect = $button[0].getBoundingClientRect();
          expect($popover[0].scrollTop).to.be.greaterThan(0);
          expect(buttonRect.top).to.be.at.least(popoverRect.top);
          expect(buttonRect.bottom).to.be.at.most(popoverRect.bottom);
        });
    });
  });

  it('keeps the scroll position of a container with smooth scrolling when Enter opens an inline menu', () => {
    mount(
      <div id="scrolled-container" style={{ ...containerStyle, scrollBehavior: 'smooth' }}>
        <div style={{ height: '600px' }} />
        <Menu inline>
          <MenuTrigger disableButtonEnhancement>
            <button id="scrolled-trigger">Open menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem id="scrolled-item-0">Action 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      </div>,
    );
    cy.get('#scrolled-container').then($container => {
      $container[0].scrollTo({ top: $container[0].scrollHeight, behavior: 'instant' });
    });
    cy.get('#scrolled-trigger').focus();
    cy.get('#scrolled-container')
      .invoke('scrollTop')
      .then(scrollTop => {
        expect(scrollTop).to.be.greaterThan(0);
        cy.get('#scrolled-trigger').realPress('Enter');
        cy.get('#scrolled-item-0').should('be.focused');
        // A smooth scroll takes several frames. The wait catches one that is under way.
        cy.wait(200);
        cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
        // Smooth scrolling is only turned off for the focus call, and the inline style is back as it was.
        cy.get('#scrolled-container').should($container => {
          expect($container[0].style.getPropertyValue('scroll-behavior')).to.equal('smooth');
          expect($container[0].style.getPropertyPriority('scroll-behavior')).to.equal('');
        });
      });
  });

  it('keeps the scroll behavior that a focus handler sets while the menu gives its first focus', () => {
    const HandlerMenu = () => {
      const popoverRef = React.useRef<HTMLDivElement>(null);

      return (
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <button id="handler-trigger">Open menu</button>
          </MenuTrigger>
          <MenuPopover
            id="handler-popover"
            ref={popoverRef}
            style={{ maxHeight: '100px', overflowY: 'auto', scrollBehavior: 'smooth' }}
          >
            <MenuList>
              <MenuItem
                id="handler-item"
                onFocus={() => popoverRef.current?.style.setProperty('scroll-behavior', 'auto')}
              >
                Action 1
              </MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      );
    };

    mount(<HandlerMenu />);
    cy.get('#handler-trigger').focus().realPress('Enter');
    cy.get('#handler-item').should('be.focused');
    cy.get('#handler-popover').then($popover => {
      expect($popover[0].style.getPropertyValue('scroll-behavior')).to.equal('auto');
      expect($popover[0].style.getPropertyPriority('scroll-behavior')).to.equal('');
    });
  });

  it('scrolls to the element in a closed shadow root that a host with delegatesFocus gives the focus to', () => {
    // A closed shadow root does not show which of its elements has the focus, so only the browser's own focus scroll
    // can show the button at the end of this one, which is taller than the menu.
    let delegatedButton: HTMLButtonElement | undefined;
    const attachClosedDelegatingShadowRoot = (host: HTMLDivElement | null) => {
      if (!host || delegatedButton) {
        return;
      }
      const doc = host.ownerDocument;
      const spacer = doc.createElement('div');
      spacer.style.height = '200px';
      delegatedButton = doc.createElement('button');
      delegatedButton.textContent = 'Menu button';
      host.attachShadow({ mode: 'closed', delegatesFocus: true }).append(spacer, delegatedButton);
    };

    mount(
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button id="closed-delegating-trigger">Open menu</button>
        </MenuTrigger>
        <MenuPopover id="closed-delegating-popover" style={{ maxHeight: '100px', overflowY: 'auto' }}>
          <div style={{ height: '300px' }}>Details</div>
          <div id="closed-delegating-host" tabIndex={0} ref={attachClosedDelegatingShadowRoot} />
          <MenuList>
            <MenuItem>Action 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    cy.get('#closed-delegating-trigger').focus().realPress('Enter');
    cy.get('#closed-delegating-host').should('be.focused');
    cy.get('#closed-delegating-popover').should($popover => {
      const popoverRect = $popover[0].getBoundingClientRect();
      const buttonRect = (delegatedButton as HTMLButtonElement).getBoundingClientRect();
      expect(delegatedButton?.matches(':focus')).to.equal(true);
      expect($popover[0].scrollTop).to.be.greaterThan(0);
      expect(buttonRect.top).to.be.at.least(popoverRect.top);
      expect(buttonRect.bottom).to.be.at.most(popoverRect.bottom);
    });
  });

  it('scrolls to the item that a focus handler of its first item moves the focus to', () => {
    const ForwardingMenu = () => {
      const selectedRef = React.useRef<HTMLDivElement>(null);

      return (
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <button id="forwarding-trigger">Open menu</button>
          </MenuTrigger>
          <MenuPopover id="forwarding-popover" style={{ maxHeight: '100px', overflowY: 'auto' }}>
            <MenuList>
              <MenuItem id="forwarding-first" onFocus={() => selectedRef.current?.focus()}>
                Action 1
              </MenuItem>
              <MenuItem id="forwarding-selected" ref={selectedRef} style={{ marginTop: '300px' }}>
                Action 2
              </MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      );
    };

    mount(<ForwardingMenu />);
    cy.get('#forwarding-trigger').focus().realPress('Enter');
    cy.get('#forwarding-selected').should('be.focused');
    // A scroll back to the first item happens at once. The wait also catches a later one.
    cy.wait(200);
    cy.get('#forwarding-popover').then($popover => {
      const popoverRect = $popover[0].getBoundingClientRect();
      const itemRect = $popover.find('#forwarding-selected')[0].getBoundingClientRect();
      expect($popover[0].scrollTop).to.be.greaterThan(0);
      expect(itemRect.top).to.be.at.least(popoverRect.top);
      expect(itemRect.bottom).to.be.at.most(popoverRect.bottom);
    });
  });
});
