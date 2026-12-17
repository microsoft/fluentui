import * as React from 'react';
import { createPortal } from 'react-dom';
import { mount as mountBase } from '@fluentui/scripts-cypress';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { FluentProvider } from '@fluentui/react-provider';
import { Tooltip } from './Tooltip';
import { Dialog } from '../Dialog/Dialog';
import { DialogSurface } from '../Dialog/DialogSurface/DialogSurface';
import { DialogTrigger } from '../Dialog/DialogTrigger/DialogTrigger';
import { Popover, PopoverSurface, PopoverTrigger } from '../Popover';
import { Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from '../Menu';
import type { TooltipProps } from './Tooltip.types';
import type { JSXElement } from '@fluentui/react-utilities';

const mount = (element: JSXElement) => mountBase(element);

const tooltipSelector = '[role="tooltip"]';

const Example = (props: Partial<TooltipProps>) => (
  <Tooltip content="Tooltip content" relationship="description" {...props}>
    <button>Trigger</button>
  </Tooltip>
);

describe('Tooltip', () => {
  describe('Escape scope', () => {
    it('leaves Escape in an excluded application region untouched', () => {
      const application = React.createRef<HTMLDivElement>();
      const foreignRegion = React.createRef<HTMLDivElement>();
      const onVisibleChange = cy.stub().as('onVisibleChange');
      const onOtherKeyDown = cy
        .stub()
        .callsFake((event: React.KeyboardEvent) => {
          if (event.key === 'Escape') {
            const prevented = event.defaultPrevented;
            event.preventDefault();
            return prevented;
          }
        })
        .as('onOtherKeyDown');
      mount(
        <div ref={application}>
          <Example
            visible
            onVisibleChange={onVisibleChange}
            escapeScope={event =>
              event.composedPath().includes(application.current!) &&
              !event.composedPath().includes(foreignRegion.current!)
            }
          />
          <div ref={foreignRegion}>
            <FluentProvider theme={{}}>
              <button id="other-control" onKeyDown={onOtherKeyDown}>
                Other application
              </button>
            </FluentProvider>
          </div>
        </div>,
      );

      cy.get('#other-control').focus().type('{esc}');
      cy.get('@onOtherKeyDown').should('have.returned', false);
      cy.get('@onVisibleChange').should('not.have.been.called');
      cy.get(tooltipSelector).should('be.visible');
    });

    it('closes the tooltip before its enclosing dialog through a React portal', () => {
      const onDialogChange = cy.stub().as('onDialogChange');
      const PortaledDialog = () => {
        const { targetDocument } = useFluent();
        const portalRegion = React.useRef<HTMLDivElement>(null);
        const [visible, setVisible] = React.useState(false);
        return targetDocument
          ? createPortal(
              <div ref={portalRegion}>
                <Dialog open onOpenChange={onDialogChange}>
                  <DialogSurface>
                    <button id="dialog-control">Dialog control</button>
                    <Example
                      visible={visible}
                      onVisibleChange={(_, data) => setVisible(data.visible)}
                      escapeScope={event => event.composedPath().includes(portalRegion.current!)}
                    />
                    <button id="show-tooltip" onClick={() => setVisible(true)}>
                      Show tooltip
                    </button>
                  </DialogSurface>
                </Dialog>
              </div>,
              targetDocument.body,
            )
          : null;
      };
      mount(<PortaledDialog />);
      cy.get('#show-tooltip').click();
      cy.get(tooltipSelector).should('be.visible');
      cy.get('#dialog-control').focus().type('{esc}');
      cy.get(tooltipSelector).should('not.be.visible');
      cy.get('@onDialogChange').should('not.have.been.called');

      cy.get('#dialog-control').type('{esc}');
      cy.get('@onDialogChange').should(
        'have.been.calledWithMatch',
        Cypress.sinon.match.any,
        Cypress.sinon.match({ type: 'escapeKeyDown' }),
      );
    });
  });

  describe('visibility', () => {
    it('should be hidden by default', () => {
      mount(<Example />);
      cy.get(tooltipSelector).should('not.be.visible');
    });

    it('should show after pointer enters trigger', () => {
      mount(<Example />);
      cy.get('button').trigger('pointerover');
      cy.get(tooltipSelector).should('be.visible');
    });

    it('should hide after pointer leaves trigger', () => {
      mount(<Example />);
      cy.get('button').trigger('pointerover');
      cy.get(tooltipSelector).should('be.visible');
      cy.get('button').trigger('pointerout', { force: true });
      cy.get(tooltipSelector).should('not.be.visible');
    });

    it('should hide when the trigger is clicked', () => {
      mount(<Example showDelay={0} />);
      cy.get('button').trigger('pointerover');
      cy.get(tooltipSelector).should('be.visible');
      cy.get('button').click({ force: true });
      cy.get(tooltipSelector).should('not.be.visible');
    });

    it('should remain visible when pointer moves to tooltip content', () => {
      cy.clock();
      mount(<Example showDelay={0} hideDelay={300} />);
      cy.get('button').trigger('pointerover');
      cy.tick(10);
      cy.get('button').trigger('pointerout', { force: true });
      cy.get(tooltipSelector).trigger('pointerover');
      cy.tick(500); // Well past hideDelay; timer was cancelled
      cy.get(tooltipSelector).should('be.visible');
    });

    it('should hide after pointer leaves tooltip content', () => {
      mount(<Example />);
      cy.get('button').trigger('pointerover');
      cy.get(tooltipSelector).should('be.visible');
      cy.get(tooltipSelector).trigger('pointerout');
      cy.get(tooltipSelector).should('not.be.visible');
    });
  });

  describe('keyboard and focus', () => {
    it('should show on trigger focus', () => {
      mount(<Example />);
      cy.get('button').focus();
      cy.get(tooltipSelector).should('be.visible');
    });

    it('should hide immediately on trigger blur', () => {
      mount(<Example />);
      cy.get('button').focus();
      cy.get(tooltipSelector).should('be.visible');
      cy.get('button').blur();
      cy.get(tooltipSelector).should('not.be.visible');
    });

    it('should hide when browser dismisses the popover', () => {
      mount(<Example />);
      cy.get('button').trigger('pointerover');
      cy.get(tooltipSelector).should('be.visible');
      cy.get(tooltipSelector).then($tooltip => {
        ($tooltip[0] as HTMLElement).hidePopover();
      });
      cy.get(tooltipSelector).should('not.be.visible');
    });
  });

  describe('show and hide delays', () => {
    it('should not show before showDelay has elapsed', () => {
      cy.clock();
      mount(<Example showDelay={400} />);
      cy.get('button').trigger('pointerover');
      cy.tick(200);
      cy.get(tooltipSelector).should('not.be.visible');
      cy.tick(200);
      cy.get(tooltipSelector).should('be.visible');
    });

    it('should not hide before hideDelay has elapsed', () => {
      cy.clock();
      mount(<Example showDelay={0} hideDelay={400} />);
      cy.get('button').trigger('pointerover');
      cy.tick(10);
      cy.get('button').trigger('pointerout', { force: true });
      cy.tick(200);
      cy.get(tooltipSelector).should('be.visible');
      cy.tick(200);
      cy.get(tooltipSelector).should('not.be.visible');
    });

    it('should cancel the hide timer when pointer re-enters trigger', () => {
      cy.clock();
      mount(<Example showDelay={0} hideDelay={300} />);
      cy.get('button').trigger('pointerover');
      cy.tick(10);
      cy.get('button').trigger('pointerout', { force: true });
      cy.tick(150); // Partway through hideDelay
      cy.get('button').trigger('pointerover', { force: true }); // Re-enter — cancels hide timer
      cy.tick(500);
      cy.get(tooltipSelector).should('be.visible');
    });
  });

  describe('controlled', () => {
    const ControlledExample = () => {
      const [visible, setVisible] = React.useState(false);
      return (
        <>
          <Tooltip
            content="Controlled tooltip"
            relationship="description"
            visible={visible}
            onVisibleChange={(_, data) => setVisible(data.visible)}
          >
            <button id="trigger">Trigger</button>
          </Tooltip>
          <button id="toggle" onClick={() => setVisible(v => !v)}>
            Toggle
          </button>
        </>
      );
    };

    it('should show when visible is set to true', () => {
      mount(<ControlledExample />);
      cy.get('#toggle').click();
      cy.get(tooltipSelector).should('be.visible');
    });

    it('should hide when visible is set to false', () => {
      mount(<ControlledExample />);
      cy.get('#toggle').click();
      cy.get(tooltipSelector).should('be.visible');
      cy.get('#toggle').click({ force: true });
      cy.get(tooltipSelector).should('not.be.visible');
    });

    it('should leave Escape to the page after the browser hides it while visible stays true', () => {
      const onOuterKeyDown = cy.stub().as('onOuterKeyDown');
      mount(
        <div onKeyDown={onOuterKeyDown}>
          <Example visible />
          <button id="outside">Outside</button>
        </div>,
      );
      cy.get(tooltipSelector).should('be.visible');
      cy.get(tooltipSelector).then($tooltip => {
        ($tooltip[0] as HTMLElement).hidePopover();
      });
      cy.get(tooltipSelector).should('not.be.visible');

      cy.get('#outside').focus().type('{esc}');
      cy.get('@onOuterKeyDown').should('have.been.calledWithMatch', { key: 'Escape' });
    });

    it('should call onVisibleChange with visible=true when shown', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(<Example onVisibleChange={onVisibleChange} />);
      cy.get('button').trigger('pointerover');
      cy.get(tooltipSelector).should('be.visible');
      cy.get('@onVisibleChange').should(
        'have.been.calledWith',
        Cypress.sinon.match.any,
        Cypress.sinon.match({ visible: true }),
      );
    });

    it('should call onVisibleChange with visible=false when hidden', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(<Example onVisibleChange={onVisibleChange} />);
      cy.get('button').trigger('pointerover');
      cy.get(tooltipSelector).should('be.visible');
      cy.get('button').trigger('pointerout', { force: true });
      cy.get(tooltipSelector).should('not.be.visible');
      cy.get('@onVisibleChange').should(
        'have.been.calledWith',
        Cypress.sinon.match.any,
        Cypress.sinon.match({ visible: false }),
      );
    });
  });

  describe('aria relationship', () => {
    it('should set aria-label when relationship="label" with string content', () => {
      mount(
        <Tooltip content="Label text" relationship="label">
          <button>Trigger</button>
        </Tooltip>,
      );
      cy.get('button').should('have.attr', 'aria-label', 'Label text');
      // Not rendered since aria-label is sufficient
      cy.get(tooltipSelector).should('not.exist');
    });

    it('should set aria-labelledby when relationship="label" with non-string content', () => {
      mount(
        <Tooltip content={<span>Complex label</span>} relationship="label">
          <button>Trigger</button>
        </Tooltip>,
      );
      cy.get('button')
        .invoke('attr', 'aria-labelledby')
        .then(id => {
          cy.get(`#${id}`).should('exist');
        });
    });

    it('should set aria-describedby when relationship="description"', () => {
      mount(
        <Tooltip content="Description text" relationship="description">
          <button>Trigger</button>
        </Tooltip>,
      );
      cy.get('button')
        .invoke('attr', 'aria-describedby')
        .then(id => {
          cy.get(`#${id}`).should('exist');
        });
    });

    it('should always render tooltip for aria-describedby even when hidden', () => {
      mount(
        <Tooltip content="Always here" relationship="description">
          <button>Trigger</button>
        </Tooltip>,
      );
      cy.get(tooltipSelector).should('exist');
    });
  });

  describe('inside popup triggers', () => {
    type Wrap = (trigger: JSXElement) => JSXElement;
    const examples: [string, Wrap][] = [
      [
        'DialogTrigger',
        trigger => (
          <Dialog>
            <DialogTrigger>{trigger}</DialogTrigger>
            <DialogSurface>
              <DialogTrigger>
                <button id="close">Close</button>
              </DialogTrigger>
            </DialogSurface>
          </Dialog>
        ),
      ],
      [
        'PopoverTrigger',
        trigger => (
          <Popover>
            <PopoverTrigger>{trigger}</PopoverTrigger>
            <PopoverSurface>
              <button id="close">Close</button>
            </PopoverSurface>
          </Popover>
        ),
      ],
      [
        'MenuTrigger',
        trigger => (
          <Menu>
            <MenuTrigger>{trigger}</MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem id="close">Close</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        ),
      ],
    ];

    const showDelay = 50;
    const renderExample = (wrap: Wrap, ref?: React.Ref<HTMLElement>, onVisibleChange?: () => void) =>
      wrap(
        <Tooltip
          ref={ref}
          content="Tooltip content"
          relationship="description"
          showDelay={showDelay}
          hideDelay={0}
          onVisibleChange={onVisibleChange}
        >
          <button id="trigger">Trigger</button>
        </Tooltip>,
      );

    // Waits past the show delay, so a pending or stray show would have happened.
    const expectTooltipHidden = () => {
      cy.wait(showDelay * 2);
      cy.get(tooltipSelector).should('not.be.visible');
    };

    examples.forEach(([name, wrap]) => {
      it(`forwards its ref and the ${name} props to the trigger, and hides for the popup`, () => {
        const ref = React.createRef<HTMLElement>();
        mount(renderExample(wrap, ref));
        cy.get('#trigger').then($trigger => expect(ref.current).to.equal($trigger[0]));
        cy.get('#trigger').trigger('pointerover');
        cy.get(tooltipSelector).should('be.visible');

        // The unstyled tooltip overlaps the trigger, so dispatch the click on the trigger directly.
        cy.get('#trigger').click({ force: true });
        cy.get('#close').should('be.visible');
        if (name !== 'DialogTrigger') {
          cy.get('#trigger').should('have.attr', 'aria-expanded', 'true').and('have.attr', 'data-open');
        }
        expectTooltipHidden();

        cy.get(name === 'PopoverTrigger' ? '#trigger' : '#close').click({ force: true });
        cy.get('#close').should('not.exist');
        if (name === 'DialogTrigger') {
          // A native <dialog> restores focus to the trigger on close without calling `focus()`, so Keyborg reports
          // it as a user focus (`isFocusedProgrammatically: false`) and the tooltip shows, even within a
          // FluentProvider. Only the focus restoration is asserted here.
          cy.focused().should('have.id', 'trigger');
        } else {
          cy.get('#trigger').should('not.have.attr', 'data-open');
          expectTooltipHidden();
        }
      });
    });

    examples
      .filter(([name]) => name !== 'DialogTrigger')
      .forEach(([name, wrap]) => {
        it(`stays hidden while its ${name} popup is open, without a pointerup to hide it`, () => {
          const onVisibleChange = cy.stub().as('onVisibleChange');
          mount(renderExample(wrap, undefined, onVisibleChange));
          // Expand the popup with the keyboard, so no pointerup hides the tooltip.
          cy.get('#trigger').focus().realPress('Enter');
          cy.get('#close').should('be.visible');
          cy.get('#trigger').should('have.attr', 'data-open');
          expectTooltipHidden();
          // Focusing the trigger may have shown the tooltip before the popup opened; only what follows matters.
          cy.get('@onVisibleChange').invoke('resetHistory');

          // The pointer comes back to the trigger while the popup is open.
          cy.get('#trigger').trigger('pointerout', { force: true }).trigger('pointerover', { force: true });
          expectTooltipHidden();
          cy.get('@onVisibleChange').should('not.have.been.calledWithMatch', Cypress.sinon.match.any, {
            visible: true,
          });
        });
      });
  });
});
