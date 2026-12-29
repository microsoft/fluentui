import * as React from 'react';
import { createPortal } from 'react-dom';
import * as ReactDOM from 'react-dom';
import { mount as mountBase } from '@fluentui/scripts-cypress';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { FluentProvider } from '@fluentui/react-provider';
import { Tooltip } from './Tooltip';
import { Dialog } from '../Dialog/Dialog';
import { DialogSurface } from '../Dialog/DialogSurface/DialogSurface';
import { Dropdown, Option } from '../Dropdown';
import { Combobox } from '../Combobox';
import { Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from '../Menu';
import { useLayerOpenState } from '../../hooks/top-layer';
import type { TooltipProps } from './Tooltip.types';
import type { JSXElement } from '@fluentui/react-utilities';

const mount = (element: JSXElement) => mountBase(element);

const tooltipSelector = '[role="tooltip"]';

type IndependentRoot = { render: (node: React.ReactNode) => void; unmount: () => void };
// `react-dom/client` is missing in React 17 (react-integration-tester), whose legacy `render` makes an independent
// root too. A missing module required in a `try` block is a webpack warning, not an error.
const createIndependentRoot = (container: HTMLElement): IndependentRoot => {
  let client: { createRoot: (element: HTMLElement) => IndependentRoot } | undefined;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    client = require('react-dom/client');
  } catch {
    client = undefined;
  }
  if (client) {
    return client.createRoot(container);
  }
  const legacy = ReactDOM as unknown as {
    render: (node: React.ReactNode, element: HTMLElement) => void;
    unmountComponentAtNode: (element: HTMLElement) => void;
  };
  return {
    render: node => legacy.render(node, container),
    unmount: () => legacy.unmountComponentAtNode(container),
  };
};

const Example = (props: Partial<TooltipProps>) => (
  <Tooltip content="Tooltip content" relationship="description" {...props}>
    <button>Trigger</button>
  </Tooltip>
);

// Listbox and menu popups may unmount once closed, so a closed popup is either absent or its popover is out of the top layer.
// The real pointer stays where the previous test left it, maybe where this test's trigger is: a hover there wouldn't enter it.
const movePointerAway = () => cy.get('body').realMouseMove(600, 600);

// Electron 130 (Chromium 130), the default Cypress browser in CI, lays a tooltip out centered over its trigger: the real
// pointer would then leave the trigger for the tooltip, and enter the trigger again, showing the tooltip anew, whenever
// the tooltip hides. Tests hovering with the real pointer keep it on the trigger.
// `popover="hint"` shipped in Chromium 133; an older browser treats a plain hint popover as manual.
const supportsHintPopovers = (() => {
  const element = document.createElement('div');
  element.setAttribute('popover', 'hint');
  return element.popover === 'hint';
})();
const itWithHintPopovers = supportsHintPopovers ? it : it.skip;

const keepRealPointerOnTriggers = () => {
  beforeEach(() => {
    cy.document().then(doc => {
      const style = doc.createElement('style');
      style.id = 'tooltip-cy-pointer-events';
      style.textContent = '[role="tooltip"] { pointer-events: none; }';
      doc.head.appendChild(style);
    });
  });
  afterEach(() => {
    cy.document().then(doc => doc.getElementById('tooltip-cy-pointer-events')?.remove());
  });
};

const shouldBeClosed = (selector: string) =>
  cy.document().should(doc => {
    expect(doc.querySelector(selector)?.closest('[popover]')?.matches(':popover-open') ?? false).to.equal(false);
  });

describe('Tooltip', () => {
  // A trigger mounted under the real pointer left by an earlier test would be hovered.
  beforeEach(movePointerAway);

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

  describe('Escape ordering', () => {
    keepRealPointerOnTriggers();

    const HoveredExample = (props: Partial<TooltipProps>) => (
      <Tooltip content="Hovered tooltip" relationship="description" showDelay={0} hideDelay={0} {...props}>
        <button id="hovered-trigger">Hovered trigger</button>
      </Tooltip>
    );

    it('leaves an Escape a focused control handles natively, then closes on the next', () => {
      const vetoOnce = (element: HTMLButtonElement | null) =>
        element?.addEventListener('keydown', event => event.preventDefault(), { once: true });
      mount(
        <>
          <HoveredExample />
          <button id="focused-control" ref={vetoOnce}>
            Focused control
          </button>
        </>,
      );
      cy.get('#focused-control').focus();
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');

      cy.realPress('Escape');
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.get('#focused-control').should('be.focused');

      cy.realPress('Escape');
      cy.get(tooltipSelector).should('not.match', ':popover-open');
    });

    (
      [
        ['Dropdown', Dropdown],
        ['Combobox', Combobox],
      ] as const
    ).forEach(([name, Control]) => {
      it(`closes an open ${name} before a hovered tooltip, keeping focus on its control`, () => {
        mount(
          <>
            <HoveredExample />
            <Control aria-label="Animal" id="control">
              <Option>Cat</Option>
              <Option>Dog</Option>
            </Control>
          </>,
        );
        cy.get('[role="combobox"]').focus().realPress('ArrowDown');
        cy.get('[role="listbox"]').should('match', ':popover-open');
        cy.get('#hovered-trigger').realHover();
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.get('[role="listbox"]').should('match', ':popover-open');

        cy.realPress('Escape');
        shouldBeClosed('[role="listbox"]');
        cy.get('[role="combobox"]').should('be.focused').and('have.attr', 'aria-expanded', 'false');
        cy.get(tooltipSelector).should('match', ':popover-open');

        cy.realPress('Escape');
        cy.get(tooltipSelector).should('not.match', ':popover-open');
      });

      it(`closes an open ${name}, then its modal Dialog, on two Escapes`, () => {
        const onDialogChange = cy.stub().as('onDialogChange');
        mount(
          <Dialog defaultOpen onOpenChange={onDialogChange}>
            <DialogSurface aria-label="Dialog">
              <Control aria-label="Animal">
                <Option>Cat</Option>
              </Control>
            </DialogSurface>
          </Dialog>,
        );
        cy.get('[role="combobox"]').focus().realPress('ArrowDown');
        cy.get('[role="listbox"]').should('match', ':popover-open');

        cy.realPress('Escape');
        shouldBeClosed('[role="listbox"]');
        cy.get('dialog').should('have.attr', 'open');
        cy.get('@onDialogChange').should('not.have.been.called');

        cy.realPress('Escape');
        cy.get('@onDialogChange').should(
          'have.been.calledOnceWith',
          Cypress.sinon.match.any,
          Cypress.sinon.match({ type: 'escapeKeyDown', open: false }),
        );
      });
    });

    it('closes a tooltip hovered in a modal Dialog first, then the Dialog', () => {
      const onDialogChange = cy.stub().as('onDialogChange');
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(
        <Dialog defaultOpen onOpenChange={onDialogChange}>
          <DialogSurface aria-label="Dialog">
            <button id="dialog-control">Dialog control</button>
            <HoveredExample onVisibleChange={onVisibleChange} />
          </DialogSurface>
        </Dialog>,
      );
      cy.get('#dialog-control').focus();
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');

      cy.realPress('Escape');
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('dialog').should('have.attr', 'open');
      cy.get('@onDialogChange').should('not.have.been.called');
      cy.get('@onVisibleChange').should('have.been.calledWithMatch', Cypress.sinon.match.any, { visible: false });

      cy.realPress('Escape');
      cy.get('@onDialogChange').should('have.been.calledOnce');
    });

    it('lets an open Menu in a modal Dialog take Escape first', () => {
      const onDialogChange = cy.stub().as('onDialogChange');
      mount(
        <Dialog defaultOpen onOpenChange={onDialogChange}>
          <DialogSurface aria-label="Dialog">
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <button id="menu-trigger">Menu</button>
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem>Item</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </DialogSurface>
        </Dialog>,
      );
      cy.get('#menu-trigger').click();
      cy.get('[role="menu"]').should('be.visible');

      cy.realPress('Escape');
      shouldBeClosed('[role="menu"]');
      cy.get('#menu-trigger').should('be.focused');
      cy.get('dialog').should('have.attr', 'open');
      cy.get('@onDialogChange').should('not.have.been.called');

      cy.realPress('Escape');
      cy.get('@onDialogChange').should('have.been.calledOnce');
    });

    it('reports a controlled close once when Escape and pointer leave both hide it', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      const Controlled = () => {
        const [visible, setVisible] = React.useState(false);
        return (
          <HoveredExample
            visible={visible}
            onVisibleChange={(event, data) => {
              onVisibleChange(data.visible);
              setVisible(data.visible);
            }}
          />
        );
      };
      mount(
        <>
          <Controlled />
          <button id="elsewhere">Elsewhere</button>
        </>,
      );
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.realPress('Escape');
      cy.get('#elsewhere').realHover();
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('@onVisibleChange').should('have.been.calledTwice');
      cy.get('@onVisibleChange').its('secondCall.args.0').should('equal', false);
    });
  });

  describe('hint behavior', () => {
    keepRealPointerOnTriggers();

    const HoveredExample = (props: Partial<TooltipProps> & { triggerId?: string }) => {
      const { triggerId = 'hovered-trigger', ...rest } = props;
      return (
        <Tooltip content="Hovered tooltip" relationship="description" showDelay={0} hideDelay={0} {...rest}>
          <button id={triggerId}>{triggerId}</button>
        </Tooltip>
      );
    };
    const ControlledHovered = (
      props: Partial<TooltipProps> & { triggerId?: string; onChange: (visible: boolean) => void },
    ) => {
      const { onChange, ...rest } = props;
      const [visible, setVisible] = React.useState(false);
      return (
        <HoveredExample
          visible={visible}
          onVisibleChange={(_, data) => {
            onChange(data.visible);
            setVisible(data.visible);
          }}
          {...rest}
        />
      );
    };

    it('leaves an Escape that clears a focused search field to it, as a native hint popover does', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(
        <>
          <HoveredExample onVisibleChange={(_, data) => onVisibleChange(data.visible)} />
          <input id="search" type="search" defaultValue="abc" />
        </>,
      );
      cy.get('#search').focus();
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');

      cy.realPress('Escape');
      cy.get('#search').should('have.value', '');
      cy.get(tooltipSelector).should('match', ':popover-open');

      cy.realPress('Escape');
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    it('keeps the tooltip when a document listener added after it prevents the Escape, and when one stops it', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(<HoveredExample onVisibleChange={(_, data) => onVisibleChange(data.visible)} />);
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.document().then(doc => {
        const veto = (event: KeyboardEvent) => event.key === 'Escape' && event.preventDefault();
        doc.addEventListener('keydown', veto);
        cy.realPress('Escape');
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.then(() => doc.removeEventListener('keydown', veto));
      });
      cy.document().then(doc => {
        const stop = (event: KeyboardEvent) => event.key === 'Escape' && event.stopPropagation();
        doc.addEventListener('keydown', stop);
        cy.realPress('Escape');
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.then(() => doc.removeEventListener('keydown', stop));
      });
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true]]);

      cy.realPress('Escape');
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    it('closes on an outside click, reported once, uncontrolled and controlled', () => {
      const onUncontrolled = cy.stub().as('onUncontrolled');
      const onControlled = cy.stub().as('onControlled');
      mount(
        <>
          <HoveredExample triggerId="uncontrolled" onVisibleChange={(_, data) => onUncontrolled(data.visible)} />
          <ControlledHovered triggerId="controlled" onChange={onControlled} />
          <button id="outside" style={{ marginTop: 100 }}>
            Outside
          </button>
        </>,
      );
      cy.get('#uncontrolled').realHover();
      cy.get(tooltipSelector).first().should('match', ':popover-open');
      cy.get('#outside').realClick();
      cy.get(tooltipSelector).first().should('not.match', ':popover-open');
      cy.get('@onUncontrolled')
        .its('args')
        .should('deep.equal', [[true], [false]]);

      cy.get('#controlled').realHover();
      cy.get(tooltipSelector).last().should('match', ':popover-open');
      cy.get('#outside').realClick();
      cy.get(tooltipSelector).last().should('not.match', ':popover-open');
      cy.get('@onControlled')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    it('hides a tooltip, reported once, when another one shows', () => {
      const onFirst = cy.stub().as('onFirst');
      mount(
        <>
          <ControlledHovered triggerId="first" onChange={onFirst} />
          <div style={{ marginTop: 100 }}>
            <HoveredExample triggerId="second" content="Second tooltip" />
          </div>
        </>,
      );
      cy.get('#first').realHover();
      cy.contains(tooltipSelector, 'Hovered tooltip').should('match', ':popover-open');
      cy.get('#second').focus();
      cy.contains(tooltipSelector, 'Second tooltip').should('match', ':popover-open');
      cy.contains(tooltipSelector, 'Hovered tooltip').should('not.match', ':popover-open');
      cy.get('@onFirst')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    it('closes a tooltip on a Menu item before the Menu', () => {
      const onMenuChange = cy.stub().as('onMenuChange');
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(
        <Menu onOpenChange={(_, data) => onMenuChange(data.open)}>
          <MenuTrigger disableButtonEnhancement>
            <button id="menu-trigger">Menu</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <Tooltip
                content="Item tooltip"
                relationship="description"
                showDelay={0}
                hideDelay={0}
                onVisibleChange={(_, data) => onVisibleChange(data.visible)}
              >
                <MenuItem id="item">Item</MenuItem>
              </Tooltip>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      cy.get('#menu-trigger').realClick();
      cy.get('[role="menu"]').should('be.visible');
      cy.get('#item').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');

      cy.realPress('Escape');
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('[role="menu"]').should('be.visible');
      cy.get('#item').should('be.focused');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
      cy.get('@onMenuChange')
        .its('args')
        .should('deep.equal', [[true]]);

      cy.realPress('Escape');
      shouldBeClosed('[role="menu"]');
      cy.get('#menu-trigger').should('be.focused');
      cy.get('@onMenuChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    it('keeps a controlled tooltip that stays visible, and its enclosing Dialog, on each Escape', () => {
      const onDialogChange = cy.stub().as('onDialogChange');
      const onVisibleChange = cy.stub().as('onVisibleChange');
      const ShownLater = () => {
        const [shown, setShown] = React.useState(false);
        return (
          <>
            <button id="show" onClick={() => setShown(true)}>
              Show
            </button>
            {shown && <HoveredExample visible onVisibleChange={(_, data) => onVisibleChange(data.visible)} />}
          </>
        );
      };
      mount(
        <Dialog defaultOpen onOpenChange={onDialogChange}>
          <DialogSurface aria-label="Dialog">
            <ShownLater />
          </DialogSurface>
        </Dialog>,
      );
      cy.get('#show').realClick();
      cy.get(tooltipSelector).should('match', ':popover-open');

      cy.realPress('Escape');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[false]]);
      cy.realPress('Escape');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[false], [false]]);
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.get('dialog').should('match', ':modal');
      cy.get('@onDialogChange').should('not.have.been.called');
    });

    it('keeps a controlled tooltip that stays visible shown on Escape, without hiding it in between', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      const toggles: string[] = [];
      mount(
        <>
          <HoveredExample visible onVisibleChange={(_, data) => onVisibleChange(data.visible)} />
          <button id="focused">Focused</button>
        </>,
      );
      cy.get(tooltipSelector).should('match', ':popover-open');
      // The `toggle` of the show at mount, a task later, may come after this listener is added.
      cy.get(tooltipSelector).then(([tooltip]) =>
        tooltip.addEventListener('toggle', event => {
          const { oldState, newState } = event as ToggleEvent;
          if (oldState !== 'closed' || newState !== 'open' || toggles.length > 0) {
            toggles.push(`${oldState} -> ${newState}`);
          }
        }),
      );
      cy.get('#focused').focus();

      cy.realPress('Escape');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[false]]);
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.then(() => expect(toggles).to.deep.equal([]));
    });

    it('keeps the tooltip and an older Dialog when a window listener added later prevents the Escape', () => {
      const onDialogChange = cy.stub().as('onDialogChange');
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(
        <Dialog defaultOpen onOpenChange={(_, data) => onDialogChange(data.open)}>
          <DialogSurface aria-label="Dialog">
            <HoveredExample onVisibleChange={(_, data) => onVisibleChange(data.visible)} />
          </DialogSurface>
        </Dialog>,
      );
      cy.get('dialog').should('match', ':modal');
      cy.get('#hovered-trigger').focus();
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.window().then(win => {
        const veto = (event: KeyboardEvent) => event.key === 'Escape' && event.preventDefault();
        win.addEventListener('keydown', veto);
        cy.realPress('Escape');
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.get('dialog').should('match', ':modal');
        cy.then(() => win.removeEventListener('keydown', veto));
      });
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true]]);
      cy.get('@onDialogChange').should('not.have.been.called');

      cy.realPress('Escape');
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('dialog').should('match', ':modal');
      cy.get('@onDialogChange').should('not.have.been.called');
    });

    it('leaves an Escape that clears a search field in an older Dialog to it, then closes the tooltip, then the Dialog', () => {
      const onDialogChange = cy.stub().as('onDialogChange');
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(
        <Dialog defaultOpen onOpenChange={(_, data) => onDialogChange(data.open)}>
          <DialogSurface aria-label="Dialog">
            <input id="search" type="search" defaultValue="abc" />
            <HoveredExample onVisibleChange={(_, data) => onVisibleChange(data.visible)} />
          </DialogSurface>
        </Dialog>,
      );
      cy.get('dialog').should('match', ':modal');
      cy.get('#search').should('be.focused');
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');

      cy.realPress('Escape');
      cy.get('#search').should('have.value', '');
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.get('dialog').should('match', ':modal');

      cy.realPress('Escape');
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('dialog').should('match', ':modal');
      cy.get('@onDialogChange').should('not.have.been.called');

      cy.realPress('Escape');
      cy.get('@onDialogChange').should('have.been.calledOnceWith', false);
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    it('closes on a dispatched Escape', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(<HoveredExample onVisibleChange={(_, data) => onVisibleChange(data.visible)} />);
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.get('#hovered-trigger').then(([trigger]) =>
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })),
      );
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    it('hides, reported once, when an auto popover shows', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(
        <>
          <ControlledHovered onChange={onVisibleChange} />
          <div style={{ marginTop: 100 }}>
            <Dropdown aria-label="Animal">
              <Option>Cat</Option>
            </Dropdown>
          </div>
        </>,
      );
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.get('[role="combobox"]').focus().realPress('ArrowDown');
      cy.get('[role="listbox"]').should('match', ':popover-open');
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    // An \`auto\` popover the browser can open, as with a \`popovertarget\` invoker.
    const AutoLayer = () => {
      const ref = React.useRef<HTMLDivElement>(null);
      const [open, setOpen] = React.useState(false);
      useLayerOpenState(ref, { open, mode: 'auto', onOpenChange: setOpen });
      return (
        <div ref={ref} id="auto-layer" popover="auto">
          Auto layer
        </div>
      );
    };
    const DropdownPage = (props: { onFirst: (visible: boolean) => void; onSecond: (visible: boolean) => void }) => {
      const [second, setSecond] = React.useState(false);
      return (
        <>
          <ControlledHovered triggerId="first" onChange={props.onFirst} />
          <div style={{ marginTop: 100 }}>
            <HoveredExample
              triggerId="second"
              content="Second tooltip"
              visible={second}
              onVisibleChange={(_, data) => {
                props.onSecond(data.visible);
                setSecond(data.visible);
              }}
            />
          </div>
          <div style={{ marginTop: 100 }}>
            <Dropdown aria-label="Animal">
              <Option>Cat</Option>
            </Dropdown>
          </div>
          <AutoLayer />
          {/* Opens the layer as the browser does, then shows the second tooltip before its \`toggle\` event. */}
          <button
            id="open-then-show-second"
            hidden
            onClick={event => {
              event.currentTarget.ownerDocument.getElementById('auto-layer')!.showPopover();
              ReactDOM.flushSync(() => setSecond(true));
            }}
          />
        </>
      );
    };
    let removeListboxBeforeToggle: (() => void) | undefined;
    afterEach(() => {
      removeListboxBeforeToggle?.();
      removeListboxBeforeToggle = undefined;
    });
    const onListboxBeforeToggle = (listener: (event: Event, doc: Document) => void) =>
      cy.document().then(doc => {
        const handleBeforeToggle = (event: Event) => {
          if ((event.target as HTMLElement).getAttribute('role') === 'listbox') {
            listener(event, doc);
          }
        };
        doc.addEventListener('beforetoggle', handleBeforeToggle, true);
        removeListboxBeforeToggle = () => doc.removeEventListener('beforetoggle', handleBeforeToggle, true);
      });

    it('keeps the tooltip when a Dropdown open is canceled', () => {
      const onFirst = cy.stub().as('onFirst');
      mount(<DropdownPage onFirst={onFirst} onSecond={() => undefined} />);
      onListboxBeforeToggle(event => event.preventDefault());
      cy.get('#first').realHover();
      cy.contains(tooltipSelector, 'Hovered tooltip').should('match', ':popover-open');
      cy.get('[role="combobox"]').focus().realPress('ArrowDown');
      cy.wait(50);
      cy.get('[role="listbox"]').should('not.match', ':popover-open');
      cy.contains(tooltipSelector, 'Hovered tooltip').should('match', ':popover-open');
      cy.get('@onFirst')
        .its('args')
        .should('deep.equal', [[true]]);
    });

    it('leaves a tooltip shown while an auto layer opens, after hiding the one shown before', () => {
      const onFirst = cy.stub().as('onFirst');
      const onSecond = cy.stub().as('onSecond');
      mount(<DropdownPage onFirst={onFirst} onSecond={onSecond} />);
      cy.get('#first').realHover();
      cy.contains(tooltipSelector, 'Hovered tooltip').should('match', ':popover-open');
      cy.get('#open-then-show-second').then(button => button[0].click());
      cy.get('#auto-layer').should('match', ':popover-open');
      cy.wait(50);
      cy.contains(tooltipSelector, 'Second tooltip').should('match', ':popover-open');
      cy.contains(tooltipSelector, 'Hovered tooltip').should('not.match', ':popover-open');
      cy.get('@onSecond').its('args').should('deep.equal', []);
      cy.get('@onFirst')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    ([false, true] as const).forEach(strict => {
      it(`hides the shown tooltip once when an initially visible controlled one mounts${
        strict ? ' in Strict Mode' : ''
      }`, () => {
        const onFirst = cy.stub().as('onFirst');
        const onSecond = cy.stub().as('onSecond');
        const Second = () => {
          const [visible, setVisible] = React.useState(true);
          return (
            <HoveredExample
              triggerId="second"
              content="Second tooltip"
              visible={visible}
              onVisibleChange={(_, data) => {
                onSecond(data.visible);
                setVisible(data.visible);
              }}
            />
          );
        };
        const Mode = strict ? React.StrictMode : React.Fragment;
        const Page = () => {
          const [second, setSecond] = React.useState(false);
          return (
            <>
              <ControlledHovered triggerId="first" onChange={onFirst} />
              <button id="mount-second" style={{ marginTop: 100 }} onClick={() => setSecond(true)}>
                Mount
              </button>
              <div style={{ marginTop: 100 }}>
                {second && (
                  <Mode>
                    <Second />
                  </Mode>
                )}
              </div>
              <div style={{ marginTop: 100 }}>
                <HoveredExample triggerId="third" content="Third tooltip" />
              </div>
            </>
          );
        };
        mount(<Page />);
        cy.get('#first').realHover();
        cy.contains(tooltipSelector, 'Hovered tooltip').should('match', ':popover-open');
        cy.get('#mount-second').then(button => button[0].click());
        cy.contains(tooltipSelector, 'Second tooltip').should('match', ':popover-open');
        cy.contains(tooltipSelector, 'Hovered tooltip').should('not.match', ':popover-open');
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[true], [false]]);
        cy.get('@onSecond').its('args').should('deep.equal', []);

        // Still the shown tooltip: the next one replaces it.
        cy.get('#third').focus();
        cy.contains(tooltipSelector, 'Third tooltip').should('match', ':popover-open');
        cy.contains(tooltipSelector, 'Second tooltip').should('not.match', ':popover-open');
        cy.get('@onSecond')
          .its('args')
          .should('deep.equal', [[false]]);
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[true], [false]]);
      });
    });

    const InitiallyVisible = (props: { triggerId: string; content: string; onChange: (visible: boolean) => void }) => {
      const [visible, setVisible] = React.useState(true);
      return (
        <HoveredExample
          triggerId={props.triggerId}
          content={props.content}
          visible={visible}
          onVisibleChange={(_, data) => {
            props.onChange(data.visible);
            setVisible(data.visible);
          }}
        />
      );
    };

    ([false, true] as const).forEach(strict => {
      it(`shows only the later of two controlled tooltips visible on mount, hiding the other once${
        strict ? ' in Strict Mode' : ''
      }`, () => {
        const onFirst = cy.stub().as('onFirst');
        const onSecond = cy.stub().as('onSecond');
        const Mode = strict ? React.StrictMode : React.Fragment;
        mount(
          <Mode>
            <InitiallyVisible triggerId="first" content="First tooltip" onChange={onFirst} />
            <div style={{ marginTop: 100 }}>
              <InitiallyVisible triggerId="second" content="Second tooltip" onChange={onSecond} />
            </div>
          </Mode>,
        );
        cy.contains(tooltipSelector, 'Second tooltip').should('match', ':popover-open');
        cy.contains(tooltipSelector, 'First tooltip').should('not.match', ':popover-open');
        cy.wait(50);
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[false]]);
        cy.get('@onSecond').its('args').should('deep.equal', []);
      });
    });

    it('replaces the shown tooltip when a visible one renders its content later', () => {
      const onFirst = cy.stub().as('onFirst');
      const onSecond = cy.stub().as('onSecond');
      const Page = () => {
        const [expanded, setExpanded] = React.useState(true);
        return (
          <>
            <ControlledHovered triggerId="first" onChange={onFirst} />
            <div style={{ marginTop: 100 }}>
              {/* Not rendered while the popup its trigger opens is expanded: `visible` stays true meanwhile. */}
              <Tooltip
                content="Second tooltip"
                relationship="description"
                visible
                onVisibleChange={(_, data) => onSecond(data.visible)}
              >
                <button id="second" aria-haspopup="menu" aria-expanded={expanded}>
                  second
                </button>
              </Tooltip>
            </div>
            <button id="collapse" onClick={() => setExpanded(false)}>
              Collapse
            </button>
          </>
        );
      };
      mount(<Page />);
      cy.get('#first').realHover();
      cy.contains(tooltipSelector, 'Hovered tooltip').should('match', ':popover-open');
      cy.contains(tooltipSelector, 'Second tooltip').should('not.exist');
      cy.get('#collapse').then(button => button[0].click());
      cy.contains(tooltipSelector, 'Second tooltip').should('match', ':popover-open');
      cy.contains(tooltipSelector, 'Hovered tooltip').should('not.match', ':popover-open');
      cy.wait(50);
      cy.get('@onFirst')
        .its('args')
        .should('deep.equal', [[true], [false]]);
      cy.get('@onSecond').its('args').should('deep.equal', []);
    });

    it('keeps a tooltip shown in the same task after the browser reopened a controlled one', () => {
      const onFirst = cy.stub().as('onFirst');
      const onSecond = cy.stub().as('onSecond');
      let firstId = '';
      const Page = () => {
        // Keeps `visible` true when the browser hides it, then accepts the hide once another tooltip shows.
        const acceptHide = React.useRef(false);
        const [first, setFirst] = React.useState(true);
        const [second, setSecond] = React.useState(false);
        return (
          <>
            <HoveredExample
              triggerId="first"
              content="First tooltip"
              visible={first}
              onVisibleChange={(_, data) => {
                onFirst(data.visible);
                if (data.visible || acceptHide.current) {
                  setFirst(data.visible);
                }
              }}
            />
            <div style={{ marginTop: 100 }}>
              <HoveredExample
                triggerId="second"
                content="Second tooltip"
                visible={second}
                onVisibleChange={(_, data) => {
                  onSecond(data.visible);
                  setSecond(data.visible);
                }}
              />
            </div>
            <button
              id="reopen-then-show"
              onClick={event => {
                acceptHide.current = true;
                event.currentTarget.ownerDocument.getElementById(firstId)!.showPopover();
                ReactDOM.flushSync(() => setSecond(true));
              }}
            >
              Reopen
            </button>
          </>
        );
      };
      mount(<Page />);
      cy.contains(tooltipSelector, 'First tooltip').then(element => {
        firstId = element[0].id;
        element[0].hidePopover();
      });
      cy.get('@onFirst')
        .its('args')
        .should('deep.equal', [[false]]);
      cy.contains(tooltipSelector, 'First tooltip').should('not.match', ':popover-open');

      cy.get('#reopen-then-show').then(button => button[0].click());
      cy.contains(tooltipSelector, 'Second tooltip').should('match', ':popover-open');
      cy.contains(tooltipSelector, 'First tooltip').should('not.match', ':popover-open');
      // After the reopened tooltip's queued `toggle` event.
      cy.wait(50);
      cy.contains(tooltipSelector, 'Second tooltip').should('match', ':popover-open');
      cy.contains(tooltipSelector, 'First tooltip').should('not.match', ':popover-open');
      cy.get('@onFirst')
        .its('args')
        .should('deep.equal', [[false], [false]]);
      cy.get('@onSecond').its('args').should('deep.equal', []);
    });

    describe('when the browser reopens two controlled tooltips in the same task', () => {
      // Keeps `visible` true on a hide until the test accepts hides.
      const accept = { current: false };
      beforeEach(() => {
        accept.current = false;
      });
      const KeepsHides = (props: { triggerId: string; content: string; onChange: (visible: boolean) => void }) => {
        const [visible, setVisible] = React.useState(true);
        return (
          <HoveredExample
            triggerId={props.triggerId}
            content={props.content}
            visible={visible}
            onVisibleChange={(_, data) => {
              props.onChange(data.visible);
              if (data.visible || accept.current) {
                setVisible(data.visible);
              }
            }}
          />
        );
      };
      // Cypress wraps an element a callback returns: the element is passed on to `then` callbacks instead.
      const tooltip = (content: string, callback: (element: HTMLElement) => void) =>
        cy.contains(tooltipSelector, content).then(element => callback(element[0]));

      const mountHidden = () => {
        const onFirst = cy.stub().as('onFirst');
        const onSecond = cy.stub().as('onSecond');
        mount(
          <>
            <KeepsHides triggerId="first" content="First tooltip" onChange={onFirst} />
            <div style={{ marginTop: 100 }}>
              <KeepsHides triggerId="second" content="Second tooltip" onChange={onSecond} />
            </div>
            <div style={{ marginTop: 100 }}>
              <HoveredExample triggerId="third" content="Third tooltip" />
            </div>
          </>,
        );
        // Both shown on mount: the first one was asked to hide, and stays shown as its owner keeps it.
        tooltip('First tooltip', element => element.hidePopover());
        tooltip('Second tooltip', element => element.hidePopover());
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[false], [false]]);
        cy.get('@onSecond')
          .its('args')
          .should('deep.equal', [[false]]);
        cy.contains(tooltipSelector, 'First tooltip').should('not.match', ':popover-open');
        cy.contains(tooltipSelector, 'Second tooltip').should('not.match', ':popover-open');
      };

      it('keeps the later one, hiding the earlier one once', () => {
        mountHidden();
        tooltip('First tooltip', first =>
          tooltip('Second tooltip', second => {
            accept.current = true;
            first.showPopover();
            second.showPopover();
          }),
        );
        cy.wait(50);
        cy.contains(tooltipSelector, 'Second tooltip').should('match', ':popover-open');
        cy.contains(tooltipSelector, 'First tooltip').should('not.match', ':popover-open');
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[false], [false], [false]]);
        cy.get('@onSecond')
          .its('args')
          .should('deep.equal', [[false]]);
      });

      it('keeps the earlier one when the later open is canceled', () => {
        mountHidden();
        tooltip('First tooltip', first =>
          tooltip('Second tooltip', second => {
            second.addEventListener('beforetoggle', event => event.preventDefault(), { once: true });
            accept.current = true;
            first.showPopover();
            second.showPopover();
          }),
        );
        cy.wait(50);
        cy.contains(tooltipSelector, 'First tooltip').should('match', ':popover-open');
        cy.contains(tooltipSelector, 'Second tooltip').should('not.match', ':popover-open');
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[false], [false]]);
        // Still the shown tooltip: the next one replaces it.
        cy.get('#third').focus();
        cy.contains(tooltipSelector, 'Third tooltip').should('match', ':popover-open');
        cy.contains(tooltipSelector, 'First tooltip').should('not.match', ':popover-open');
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[false], [false], [false]]);
        cy.get('@onSecond')
          .its('args')
          .should('deep.equal', [[false]]);
      });

      it('keeps the earlier one when the later one is hidden by its owner', () => {
        const onFirst = cy.stub().as('onFirst');
        mount(
          <>
            <KeepsHides triggerId="first" content="First tooltip" onChange={onFirst} />
            <div style={{ marginTop: 100 }}>
              <Tooltip content="Closed tooltip" relationship="description">
                <button id="closed">closed</button>
              </Tooltip>
            </div>
            <div style={{ marginTop: 100 }}>
              <HoveredExample triggerId="third" content="Third tooltip" />
            </div>
          </>,
        );
        tooltip('First tooltip', element => element.hidePopover());
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[false]]);
        tooltip('First tooltip', first =>
          tooltip('Closed tooltip', closed => {
            accept.current = true;
            first.showPopover();
            closed.showPopover();
          }),
        );
        cy.wait(50);
        cy.contains(tooltipSelector, 'First tooltip').should('match', ':popover-open');
        cy.contains(tooltipSelector, 'Closed tooltip').should('not.match', ':popover-open');
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[false]]);
        cy.get('#third').focus();
        cy.contains(tooltipSelector, 'Third tooltip').should('match', ':popover-open');
        cy.contains(tooltipSelector, 'First tooltip').should('not.match', ':popover-open');
        cy.get('@onFirst')
          .its('args')
          .should('deep.equal', [[false], [false]]);
      });
    });

    it('keeps the shown tooltip when the browser opens a hidden one that stays closed', () => {
      const onFirst = cy.stub().as('onFirst');
      mount(
        <>
          <ControlledHovered triggerId="first" onChange={onFirst} />
          <div style={{ marginTop: 100 }}>
            <Tooltip content="Closed tooltip" relationship="description">
              <button id="closed">closed</button>
            </Tooltip>
          </div>
        </>,
      );
      cy.get('#first').realHover();
      cy.contains(tooltipSelector, 'Hovered tooltip').should('match', ':popover-open');
      cy.contains(tooltipSelector, 'Closed tooltip').then(element => element[0].showPopover());
      cy.contains(tooltipSelector, 'Closed tooltip').should('not.match', ':popover-open');
      cy.wait(50);
      cy.contains(tooltipSelector, 'Hovered tooltip').should('match', ':popover-open');
      cy.get('@onFirst')
        .its('args')
        .should('deep.equal', [[true]]);
    });

    it('reports one hide per open request when a vetoing tooltip commits synchronously', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      // Commits in `onVisibleChange`, as React 17 does for an update outside its own event handlers.
      const Vetoing = () => {
        const [visible, setVisible] = React.useState(false);
        const [, rerender] = React.useReducer((count: number) => count + 1, 0);
        return (
          <HoveredExample
            visible={visible}
            onVisibleChange={(_, data) => {
              onVisibleChange(data.visible);
              if (data.visible) {
                setVisible(true);
              } else {
                ReactDOM.flushSync(rerender);
              }
            }}
          />
        );
      };
      mount(
        <>
          <Vetoing />
          <AutoLayer />
          <div style={{ marginTop: 100 }}>
            <Dropdown aria-label="Animal">
              <Option>Cat</Option>
            </Dropdown>
          </div>
        </>,
      );
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');
      // Opened by the browser: settled on its `toggle` event.
      cy.get('#auto-layer').then(layer => layer[0].showPopover());
      cy.get('#auto-layer').should('match', ':popover-open');
      cy.wait(50);
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
      // Opened by the Dropdown: settled as it shows it, then on its `toggle` event.
      cy.get('[role="combobox"]').focus().realPress('ArrowDown');
      cy.get('[role="listbox"]').should('match', ':popover-open');
      cy.wait(50);
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false], [false]]);
    });

    itWithHintPopovers(
      'hides a plain hint popover opened in the same task, before its toggle event, as it shows',
      () => {
        const Page = () => {
          const [visible, setVisible] = React.useState(false);
          return (
            <>
              <HoveredExample visible={visible} onVisibleChange={(_, data) => setVisible(data.visible)} />
              <div id="plain-hint" popover="hint">
                Plain hint
              </div>
              <button
                id="open-hint-then-show"
                onClick={event => {
                  event.currentTarget.ownerDocument.getElementById('plain-hint')!.showPopover();
                  ReactDOM.flushSync(() => setVisible(true));
                }}
              >
                Open
              </button>
            </>
          );
        };
        mount(<Page />);
        cy.get('#open-hint-then-show').then(button => button[0].click());
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.get('#plain-hint').should('not.match', ':popover-open');
        cy.wait(50);
        cy.get(tooltipSelector).should('match', ':popover-open');
      },
    );

    it('reports a click on the trigger of a controlled tooltip once', () => {
      const onVisibleChange = cy.stub().as('onVisibleChange');
      mount(<ControlledHovered onChange={onVisibleChange} />);
      cy.get('#hovered-trigger').realHover();
      cy.get(tooltipSelector).should('match', ':popover-open');
      cy.get('#hovered-trigger').realClick();
      cy.get(tooltipSelector).should('not.match', ':popover-open');
      // After the outside click's queued hide.
      cy.wait(50);
      cy.get('@onVisibleChange')
        .its('args')
        .should('deep.equal', [[true], [false]]);
    });

    describe('with plain popovers', () => {
      const Page = (props: { onChange: (visible: boolean) => void }) => (
        <>
          <ControlledHovered onChange={props.onChange} />
          {(['hint', 'auto', 'manual'] as const).map(mode => (
            <div key={mode} id={`plain-${mode}`} popover={mode}>
              Plain {mode}
            </div>
          ))}
        </>
      );
      const showPlain = (mode: string) => cy.get(`#plain-${mode}`).then(element => element[0].showPopover());

      (['hint', 'auto'] as const).forEach(mode => {
        (mode === 'hint' ? itWithHintPopovers : it)(
          `hides when a plain ${mode} popover shows, as a hint popover does`,
          () => {
            const onVisibleChange = cy.stub().as('onVisibleChange');
            mount(<Page onChange={onVisibleChange} />);
            cy.get('#hovered-trigger').realHover();
            cy.get(tooltipSelector).should('match', ':popover-open');
            showPlain(mode);
            cy.get(`#plain-${mode}`).should('match', ':popover-open');
            cy.get(tooltipSelector).should('not.match', ':popover-open');
            cy.wait(50);
            cy.get('@onVisibleChange')
              .its('args')
              .should('deep.equal', [[true], [false]]);
          },
        );
      });

      it('stays when a plain manual popover shows, or a plain auto one is canceled', () => {
        const onVisibleChange = cy.stub().as('onVisibleChange');
        mount(<Page onChange={onVisibleChange} />);
        cy.get('#plain-auto').then(element => element[0].addEventListener('beforetoggle', e => e.preventDefault()));
        cy.get('#hovered-trigger').realHover();
        cy.get(tooltipSelector).should('match', ':popover-open');
        showPlain('manual');
        cy.get('#plain-manual').should('match', ':popover-open');
        showPlain('auto');
        cy.wait(50);
        cy.get('#plain-auto').should('not.match', ':popover-open');
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.get('@onVisibleChange')
          .its('args')
          .should('deep.equal', [[true]]);
      });

      itWithHintPopovers('hides a shown plain hint popover, as a hint popover does, but no plain auto popover', () => {
        mount(<Page onChange={() => undefined} />);
        showPlain('auto');
        showPlain('hint');
        cy.get('#plain-hint').should('match', ':popover-open');
        cy.get('#hovered-trigger').realHover();
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.get('#plain-hint').should('not.match', ':popover-open');
        cy.get('#plain-auto').should('match', ':popover-open');
      });
    });

    describe('in a separate React root', () => {
      const SeparateRoot = ({ children }: { children: (container: HTMLElement) => JSXElement }) => {
        const host = React.useRef<HTMLDivElement>(null);
        React.useEffect(() => {
          // A container per effect run: a root unmounted later can't remove the nodes of the next one.
          const container = host.current!.ownerDocument.createElement('div');
          host.current!.appendChild(container);
          const root = createIndependentRoot(container);
          root.render(children(container));
          return () => {
            setTimeout(() => {
              root.unmount();
              container.remove();
            });
          };
          // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []);
        return <div ref={host} />;
      };

      it('closes a tooltip shown after a Dialog of another root first, without an escapeScope', () => {
        const onDialogChange = cy.stub().as('onDialogChange');
        const showTooltip = cy.stub();
        const LaterTooltip = () => {
          const [visible, setVisible] = React.useState(false);
          showTooltip.callsFake(() => setVisible(true));
          return <HoveredExample visible={visible} onVisibleChange={(_, data) => setVisible(data.visible)} />;
        };
        mount(
          <>
            <SeparateRoot>{() => <LaterTooltip />}</SeparateRoot>
            <Dialog defaultOpen onOpenChange={(_, data) => onDialogChange(data.open)}>
              <DialogSurface aria-label="Dialog">
                <button id="dialog-control">Dialog control</button>
              </DialogSurface>
            </Dialog>
          </>,
        );
        cy.get('dialog').should('match', ':modal');
        cy.then(() => showTooltip());
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.get('#dialog-control').focus();

        cy.realPress('Escape');
        cy.get(tooltipSelector).should('not.match', ':popover-open');
        cy.get('dialog').should('match', ':modal');
        cy.get('@onDialogChange').should('not.have.been.called');

        cy.realPress('Escape');
        cy.get('@onDialogChange').should('have.been.calledOnceWith', false);
      });

      it('keeps the tooltip on an Escape outside its escapeScope, and closes it on one inside', () => {
        const onVisibleChange = cy.stub().as('onVisibleChange');
        const onOtherKeyDown = cy.stub().as('onOtherKeyDown');
        mount(
          <>
            <SeparateRoot>
              {container => (
                <>
                  <ControlledHovered
                    onChange={onVisibleChange}
                    escapeScope={event => event.composedPath().includes(container)}
                  />
                  <button id="in-scope">In scope</button>
                </>
              )}
            </SeparateRoot>
            <button
              id="other-control"
              onKeyDown={event => event.key === 'Escape' && onOtherKeyDown(event.nativeEvent.defaultPrevented)}
            >
              Other application
            </button>
          </>,
        );
        cy.get('#hovered-trigger').realHover();
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.get('#other-control').focus();

        cy.realPress('Escape');
        cy.get('@onOtherKeyDown').should('have.been.calledOnceWith', false);
        cy.get(tooltipSelector).should('match', ':popover-open');
        cy.get('@onVisibleChange')
          .its('args')
          .should('deep.equal', [[true]]);

        cy.get('#in-scope').focus();
        cy.realPress('Escape');
        cy.get(tooltipSelector).should('not.match', ':popover-open');
        cy.get('@onVisibleChange')
          .its('args')
          .should('deep.equal', [[true], [false]]);
      });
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
});
