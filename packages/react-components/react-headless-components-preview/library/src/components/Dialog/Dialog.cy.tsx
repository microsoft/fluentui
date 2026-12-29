import * as React from 'react';
import { mount as mountBase } from '@fluentui/scripts-cypress';

import type { JSXElement } from '@fluentui/react-utilities';

import { Dialog, DialogActions, DialogBody, DialogSurface, DialogTitle, DialogTrigger } from '.';
import type { DialogProps, DialogSurfaceProps } from '.';
import { Button } from '../Button';
import { Provider } from '../Provider';
// TODO: replace with headless alternatives when available
import { Popover, PopoverSurface, PopoverTrigger } from '@fluentui/react-popover';
import { Tooltip } from '@fluentui/react-tooltip';
import { Tooltip as HeadlessTooltip } from '../Tooltip';
import { createPortal } from 'react-dom';
import {
  Popover as HeadlessPopover,
  PopoverSurface as HeadlessPopoverSurface,
  PopoverTrigger as HeadlessPopoverTrigger,
} from '../Popover';
import { Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from '@fluentui/react-menu';

const dialogTriggerId = 'dialog-trigger';
const dialogTriggerOpenId = `${dialogTriggerId}-open`;
const dialogTriggerCloseId = `${dialogTriggerId}-close`;
const dialogPrimaryButtonId = 'do-something-btn';
const dialogSurfaceSelector = `dialog[data-open]`;
const dialogSurfaceElementSelector = `dialog`;
const dialogTriggerOpenSelector = `#${dialogTriggerOpenId}`;
const dialogTriggerCloseSelector = `#${dialogTriggerCloseId}`;
const dialogPrimaryButtonSelector = `#${dialogPrimaryButtonId}`;
const tooltipSelector = `[role="tooltip"]`;

const mount = (element: JSXElement) => mountBase(<Provider>{element}</Provider>);

type BasicDialogProps = Omit<DialogProps, 'children'> & {
  /**
   * Render without the primary action button — used to verify focus-on-surface
   * fallback when the dialog has no tabbable descendants.
   */
  withoutActions?: boolean;
  /**
   * Ref forwarded to the close button (second `DialogTrigger`). Useful for tests
   * that need to programmatically focus it.
   */
  closeButtonRef?: React.Ref<HTMLButtonElement>;
  /** Extra props forwarded to `DialogSurface` (e.g. `id`, `style`). */
  surfaceProps?: DialogSurfaceProps;
};

/**
 * Reusable dialog fixture used by most tests. Covers the common shape:
 * trigger → surface → body → title + content + actions(close, primary).
 */
const BasicDialog: React.FC<BasicDialogProps> = ({ withoutActions, closeButtonRef, surfaceProps, ...dialogProps }) => (
  <Dialog {...dialogProps}>
    <DialogTrigger>
      <Button id={dialogTriggerOpenId}>Open dialog</Button>
    </DialogTrigger>
    <DialogSurface {...surfaceProps}>
      <DialogBody>
        <DialogTitle>Dialog title</DialogTitle>
        <div>
          Lorem ipsum dolor sit amet consectetur adipisicing elit. Quisquam exercitationem cumque repellendus eaque est
          dolor eius expedita nulla ullam? Tenetur reprehenderit aut voluptatum impedit voluptates in natus iure cumque
          eaque?
        </div>
        {!withoutActions && (
          <DialogActions>
            <DialogTrigger>
              <Button id={dialogTriggerCloseId} ref={closeButtonRef}>
                Close
              </Button>
            </DialogTrigger>
            <Button id={dialogPrimaryButtonId}>Do Something</Button>
          </DialogActions>
        )}
      </DialogBody>
    </DialogSurface>
  </Dialog>
);

describe('Dialog', () => {
  it('should be closed by default', () => {
    mount(<BasicDialog />);
    cy.get(dialogTriggerOpenSelector).should('exist');
    cy.get(dialogSurfaceSelector).should('not.exist');
  });

  it('should open when trigger is clicked', () => {
    mount(<BasicDialog />);
    cy.get(dialogTriggerOpenSelector).realClick();
    cy.get(dialogSurfaceSelector).should('exist');
  });

  it('should focus on first focusabled element when opened', () => {
    mount(<BasicDialog />);
    cy.get(dialogTriggerOpenSelector).realClick();
    cy.get(dialogTriggerCloseSelector).should('be.focused');
  });

  it('should focus on dialog surface if no focusable element in dialog', () => {
    mount(<BasicDialog withoutActions surfaceProps={{ id: 'dialog-surface' }} />);
    cy.get(dialogTriggerOpenSelector).realClick();
    cy.get(dialogSurfaceSelector).should('be.focused');
  });

  it('should focus back on trigger when dialog closed', () => {
    mount(<BasicDialog />);
    cy.get(dialogTriggerOpenSelector).realClick();
    cy.get(dialogTriggerCloseSelector).realClick();
    cy.get(dialogTriggerOpenSelector).should('be.focused');
  });

  it('should remain mounted after close when unmountOnClose is false', () => {
    mount(<BasicDialog unmountOnClose={false} />);

    cy.get(dialogTriggerOpenSelector).realClick();
    cy.get(dialogSurfaceSelector).should('exist');

    cy.get(dialogTriggerCloseSelector).realClick();
    // dialog surface should remain mounted but no longer be open when unmountOnClose is false
    cy.get(dialogSurfaceElementSelector).should('exist');
    cy.get(dialogSurfaceElementSelector).should('not.have.attr', 'open');
    cy.get(dialogSurfaceSelector).should('not.exist');
  });

  it('should allow change of focus on open', () => {
    const CustomFocusedElementOnOpen = () => {
      const buttonRef = React.useRef<HTMLButtonElement>(null);
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => {
        if (open && buttonRef.current) {
          buttonRef.current.focus();
        }
      }, [open]);
      return <BasicDialog open={open} onOpenChange={(_event, data) => setOpen(data.open)} closeButtonRef={buttonRef} />;
    };
    mount(<CustomFocusedElementOnOpen />);
    cy.get(dialogTriggerOpenSelector).realClick();
    cy.get(dialogTriggerCloseSelector).should('be.focused');
  });

  it('should not close with Escape keydown while focusing other elements that control Escape', () => {
    mount(
      <Dialog modalType="non-modal">
        <DialogTrigger>
          <Button id={dialogTriggerOpenId}>Open dialog</Button>
        </DialogTrigger>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Dialog title</DialogTitle>
            <div>
              <Menu>
                <MenuTrigger disableButtonEnhancement>
                  <Button id="open-menu-btn">Toggle menu</Button>
                </MenuTrigger>

                <MenuPopover>
                  <MenuList>
                    <MenuItem>Item</MenuItem>
                  </MenuList>
                </MenuPopover>
              </Menu>
              <Popover>
                <PopoverTrigger disableButtonEnhancement>
                  <Button id="open-popover-btn">Popover trigger</Button>
                </PopoverTrigger>
                <PopoverSurface aria-label="label">Content</PopoverSurface>
              </Popover>
            </div>
            <DialogActions>
              <DialogTrigger>
                <Tooltip hideDelay={0} showDelay={0} content="Test tooltip" relationship="label">
                  <Button id={dialogTriggerCloseId}>Close</Button>
                </Tooltip>
              </DialogTrigger>
              <Button>Do Something</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>,
    );
    // Open Menu and then close it with Escape
    cy.get(dialogTriggerOpenSelector).realClick();
    cy.get('#open-menu-btn').realClick();
    cy.focused().realType('{esc}');
    cy.get(dialogSurfaceSelector).should('exist');
    cy.get('#open-menu-btn').should('have.focus');

    // Open Popover and then close it with Escape
    cy.get('#open-popover-btn').realClick();
    cy.focused().realType('{esc}');
    cy.get(dialogSurfaceSelector).should('exist');
    cy.get('#open-popover-btn').should('have.focus');

    // Open Tooltip, wait for the tooltip to appear and then close it with Escape
    cy.get(dialogTriggerCloseSelector).focus();
    cy.get(tooltipSelector).should('be.visible');
    cy.focused().realType('{esc}');
    cy.get(tooltipSelector).should('not.exist');
    cy.get(dialogSurfaceSelector).should('exist');
  });

  const modalTypes = ['modal', 'non-modal', 'alert'] as const;

  modalTypes.forEach(modalType => {
    describe(`modalType = ${modalType}`, () => {
      it('should close with escape keydown', () => {
        mount(<BasicDialog modalType={modalType} />);
        cy.get(dialogTriggerOpenSelector).realClick();
        cy.focused().realType('{esc}');
        cy.get(dialogSurfaceSelector).should('not.exist');
      });

      if (modalType === 'non-modal') {
        it('should close with escape keydown and return focus to trigger', () => {
          mount(<BasicDialog modalType={modalType} />);
          cy.get(dialogTriggerOpenSelector).realClick();
          cy.focused().realType('{esc}');
          cy.get(dialogSurfaceSelector).should('not.exist');
          cy.get(dialogTriggerOpenSelector).should('be.focused');
        });
      }

      it('should preserve html overflow styles when dialog opens', () => {
        mount(
          <>
            <BasicDialog modalType={modalType} />
            {Array.from({ length: 10 }, (_, i) => (
              <p key={i}>
                Lorem ipsum dolor sit amet consectetur adipisicing elit. Quisquam exercitationem cumque repellendus
                eaque est dolor eius expedita nulla ullam? Tenetur reprehenderit aut voluptatum impedit voluptates in
                natus iure cumque eaque?
              </p>
            ))}
          </>,
        );
        cy.get('html')
          .invoke('css', 'overflow')
          .then(initialOverflow => {
            cy.get(dialogTriggerOpenSelector).realClick();
            cy.get('html').should('have.css', 'overflow', initialOverflow);
          });
      });

      // Focus trap tests apply to modal/alert only — non-modal is intentionally not trapped.
      if (modalType !== 'non-modal') {
        // TODO: re-enable skipped test after introducing focus trap implementation
        it.skip('should focus trap by default', () => {
          mount(<BasicDialog modalType={modalType} />);
          cy.get(dialogTriggerOpenSelector).realClick();
          cy.get(dialogTriggerCloseSelector).should('be.focused').realPress('Tab');
          cy.get(dialogPrimaryButtonSelector).should('be.focused').realPress('Tab');
          cy.get(dialogTriggerCloseSelector).should('be.focused');
        });

        it.skip('should keep focus trapped when inertTrapFocus=true', () => {
          mount(<BasicDialog inertTrapFocus modalType={modalType} />);
          cy.get(dialogTriggerOpenSelector).realClick();
          cy.get(dialogTriggerCloseSelector).should('be.focused').realPress('Tab');
          cy.get(dialogPrimaryButtonSelector).should('be.focused').realPress('Tab');
          cy.get(dialogTriggerCloseSelector).should('be.focused');
        });
      }
    });
  });

  describe('backdrop click (modal)', () => {
    it('should close when the backdrop is clicked', () => {
      // Constrain the dialog so that `realClick({ x: -10, y: -10 })` lands inside
      // the iframe viewport — without explicit dimensions the dialog spans nearly
      // the full 500px width and the negative-offset click would go off-screen.
      mount(
        <BasicDialog modalType="modal" surfaceProps={{ id: 'dialog-surface', style: { width: 200, height: 100 } }} />,
      );
      cy.get(dialogTriggerOpenSelector).realClick();
      cy.get(dialogSurfaceSelector).should('exist');

      cy.get(dialogSurfaceSelector).realClick({ x: -10, y: -10 });
      cy.get(dialogSurfaceSelector).should('not.exist');
    });

    it('should not close when a descendant button receives a keyboard click', () => {
      mount(<BasicDialog modalType="modal" />);
      cy.get(dialogTriggerOpenSelector).realClick();
      cy.get(dialogPrimaryButtonSelector).focus().realType('{enter}');
      cy.get(dialogSurfaceSelector).should('exist');
    });

    it('should not close when clicking inside a portaled Popover descendant', () => {
      mount(
        <Dialog modalType="modal">
          <DialogTrigger>
            <Button id={dialogTriggerOpenId}>Open dialog</Button>
          </DialogTrigger>
          <DialogSurface>
            <DialogBody>
              <DialogTitle>Dialog title</DialogTitle>
              <Popover>
                <PopoverTrigger disableButtonEnhancement>
                  <Button id="popover-trigger-btn">Toggle popover</Button>
                </PopoverTrigger>
                <PopoverSurface aria-label="popover">
                  <Button id="popover-inner-btn">Inner action</Button>
                </PopoverSurface>
              </Popover>
            </DialogBody>
          </DialogSurface>
        </Dialog>,
      );
      cy.get(dialogTriggerOpenSelector).realClick();
      cy.get('#popover-trigger-btn').realClick();
      cy.get('#popover-inner-btn').should('be.visible').realClick();
      cy.get(dialogSurfaceSelector).should('exist');
    });
  });

  describe('modalType = non-modal', () => {
    it('should be able to focus inside non-modal dialog after navigating outside', () => {
      mount(
        <>
          {/*
            The headless component ships no default styles. The UA stylesheet combined
            with top-layer placement can visually overlap the sibling "outside" button.
            Position it out of the way so this test can verify focus behaviour rather
            than layout.
          */}
          <BasicDialog
            modalType="non-modal"
            surfaceProps={{
              style: { position: 'fixed', top: 'auto', bottom: 0, right: 0, left: 'auto', margin: 0 },
            }}
          />
          <Button id="extra-btn-outside">Button outside dialog</Button>
        </>,
      );
      cy.get(dialogTriggerOpenSelector).realClick();
      cy.get(dialogTriggerCloseSelector).should('be.focused');
      cy.get('#extra-btn-outside').realClick().should('be.focused');
      cy.get(dialogPrimaryButtonSelector).realClick().should('be.focused').realType('{esc}');
      cy.get(dialogSurfaceSelector).should('not.exist');
    });

    it('should move focus into dialog when Tab is pressed after clicking dialog surface', () => {
      mount(
        <>
          <BasicDialog
            modalType="non-modal"
            surfaceProps={{
              style: { position: 'fixed', top: 'auto', bottom: 0, right: 0, left: 'auto', margin: 0 },
            }}
          />
          <Button id="extra-btn-outside">Button outside dialog</Button>
        </>,
      );
      cy.get(dialogTriggerOpenSelector).realClick();
      cy.get('#extra-btn-outside').realClick().should('be.focused');
      // Click on the dialog surface itself (not on a focusable descendant).
      // Focus lands on the <dialog> via its tabIndex=-1; pressing Tab should
      // step into the dialog's first focusable descendant.
      cy.get(dialogSurfaceElementSelector).realClick();
      cy.realPress('Tab');
      cy.get(dialogTriggerCloseSelector).should('be.focused');
    });
  });

  it('should allow nested dialogs', () => {
    // Nested structure is intentionally bespoke — kept inline for clarity.
    mount(
      <Dialog>
        <DialogTrigger>
          <Button id="open-first-dialog-btn">Open nested dialog</Button>
        </DialogTrigger>
        <DialogSurface id="first-dialog">
          <DialogBody>
            <DialogTitle>Dialog title</DialogTitle>
            <DialogActions>
              <DialogTrigger>
                <Button id="close-first-dialog-btn">Close</Button>
              </DialogTrigger>
              <Dialog>
                <DialogTrigger>
                  <Button id="open-second-dialog-btn">Open inner dialog</Button>
                </DialogTrigger>
                <DialogSurface id="second-dialog">
                  <DialogBody>
                    <DialogTitle>Inner dialog title</DialogTitle>
                    <div>⛔️ just because you can doesn't mean you should have nested dialogs ⛔️</div>
                    <DialogActions>
                      <DialogTrigger>
                        <Button id="close-second-dialog-btn">Close</Button>
                      </DialogTrigger>
                    </DialogActions>
                  </DialogBody>
                </DialogSurface>
              </Dialog>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>,
    );
    cy.get('#open-first-dialog-btn').realClick();
    cy.get(dialogSurfaceSelector).should('have.length', 1);
    cy.get('#open-second-dialog-btn').should('exist').realClick();
    cy.get(dialogSurfaceSelector).should('have.length', 2);
    cy.get('#close-second-dialog-btn').should('exist').realClick();
    cy.get(dialogSurfaceSelector).should('have.length', 1);
    cy.get('#close-first-dialog-btn').should('exist').realClick();
    cy.get(dialogSurfaceSelector).should('not.exist');
  });

  it('should render nested non-modal dialog in modal dialog accessibly', () => {
    mount(
      <Dialog modalType="modal">
        <DialogTrigger>
          <Button id="open-outer-dialog-btn">Open outer dialog</Button>
        </DialogTrigger>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Outer dialog title</DialogTitle>
            <Dialog modalType="non-modal">
              <DialogTrigger>
                <Button id="open-inner-dialog-btn">Open inner dialog</Button>
              </DialogTrigger>
              <DialogSurface>
                <DialogBody>
                  <DialogTitle>Inner non-modal dialog title</DialogTitle>
                  <Button id="inner-non-modal-action">Inner action</Button>
                </DialogBody>
              </DialogSurface>
            </Dialog>
          </DialogBody>
        </DialogSurface>
      </Dialog>,
    );

    cy.get('dialog[data-modal-type="modal"]').should('not.exist');
    cy.get('dialog[data-modal-type="non-modal"]').should('not.exist');

    cy.get('#open-outer-dialog-btn').realClick();
    cy.get('dialog[data-modal-type="modal"]').should('have.length', 1);
    cy.get('dialog[data-modal-type="non-modal"]').should('not.exist');

    cy.get('#open-inner-dialog-btn').realClick();
    cy.get('dialog[data-modal-type="non-modal"]').should('have.length', 1);

    // Outer dialog should be modal and have an accessible name from title linkage.
    cy.contains('h2', 'Outer dialog title')
      .invoke('attr', 'id')
      .then(outerTitleId => {
        cy.get('dialog[data-modal-type="modal"]').should('have.attr', 'aria-modal', 'true');
        cy.get('dialog[data-modal-type="modal"]').should('have.attr', 'aria-labelledby', outerTitleId);
      });

    // Inner dialog should be non-modal, remain non-aria-modal, and expose title linkage.
    cy.contains('h2', 'Inner non-modal dialog title')
      .invoke('attr', 'id')
      .then(innerTitleId => {
        cy.get('dialog[data-modal-type="non-modal"]').should('not.have.attr', 'aria-modal');
        cy.get('dialog[data-modal-type="non-modal"]').should('have.attr', 'aria-labelledby', innerTitleId);
      });

    cy.get('#inner-non-modal-action').should('exist');
    cy.get('dialog[data-modal-type="modal"]').should('have.length', 1);
    cy.get('dialog[data-modal-type="non-modal"]').should('have.length', 1);
  });

  describe('with Tooltip wrapping DialogTrigger', () => {
    const TooltipWrappedDialogExample = () => (
      <Dialog>
        <Tooltip hideDelay={0} showDelay={0} content="Open dialog to manage settings" relationship="label">
          <DialogTrigger>
            <Button id="tooltip-wrapped-trigger">Settings</Button>
          </DialogTrigger>
        </Tooltip>
        <DialogSurface id="dialog-surface-with-tooltip">
          <DialogBody>
            <DialogTitle>Settings</DialogTitle>
            <div>Configure your preferences here.</div>
            <DialogActions>
              <DialogTrigger>
                <Button id="close-after-tooltip">Close</Button>
              </DialogTrigger>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    );

    it('should open dialog when tooltip-wrapped trigger is clicked', () => {
      mount(<TooltipWrappedDialogExample />);
      cy.get('#tooltip-wrapped-trigger').should('exist');
      cy.get('dialog').should('not.exist');
      cy.get('#tooltip-wrapped-trigger').click();
      cy.get('dialog').should('exist');
      cy.get('#dialog-surface-with-tooltip').should('contain.text', 'Settings');
    });

    it('should have tooltip accessible on the trigger', () => {
      mount(<TooltipWrappedDialogExample />);
      cy.get('#tooltip-wrapped-trigger').should('have.attr', 'aria-label', 'Open dialog to manage settings');
    });

    it('should close dialog and restore focus to tooltip-wrapped trigger', () => {
      mount(<TooltipWrappedDialogExample />);
      cy.get('#tooltip-wrapped-trigger').click();
      cy.get('dialog').should('exist');
      cy.get('#close-after-tooltip').click();
      cy.get('dialog').should('not.exist');
      cy.get('#tooltip-wrapped-trigger').should('have.focus');
    });

    it('should handle keyboard interaction (Enter) with tooltip-wrapped trigger', () => {
      mount(<TooltipWrappedDialogExample />);
      cy.get('#tooltip-wrapped-trigger').focus().realPress('Enter');
      cy.get('dialog').should('exist');
    });

    it('should show tooltip on hover without opening dialog', () => {
      mount(<TooltipWrappedDialogExample />);
      cy.get('#tooltip-wrapped-trigger').trigger('pointerover');
      cy.get('[role="tooltip"]').should('be.visible');
      cy.get('[role="tooltip"]').should('contain.text', 'Open dialog to manage settings');
      cy.get('dialog').should('not.exist');
    });
  });

  describe('native invokers', () => {
    it('syncs a non-modal surface toggled by popovertarget into the open state', () => {
      const types: string[] = [];
      mount(
        <>
          <button id="invoker" popoverTarget="native-dialog">
            Toggle
          </button>
          <Dialog
            modalType="non-modal"
            unmountOnClose={false}
            onOpenChange={(_, data) => types.push(`${data.type}:${data.open}`)}
          >
            <DialogSurface id="native-dialog" aria-label="Native">
              <button>Inside</button>
            </DialogSurface>
          </Dialog>
        </>,
      );

      cy.get('#invoker').realClick();
      cy.get('#native-dialog').should('match', ':popover-open').and('have.attr', 'data-open');
      cy.get('#invoker').realClick();
      cy.get('#native-dialog').should('not.match', ':popover-open').and('not.have.attr', 'data-open');
      cy.then(() => expect(types).to.deep.equal(['surfaceToggle:true', 'surfaceToggle:false']));
    });
  });

  describe('Escape ordering', () => {
    const NestedDialogs = ({
      innerDefaultOpen = false,
      outerDefaultOpen = innerDefaultOpen,
      innerOpen,
      onInnerOpenChange,
      onOuterOpenChange,
      onInnerKeyDown,
    }: {
      innerDefaultOpen?: boolean;
      outerDefaultOpen?: boolean;
      innerOpen?: boolean;
      onInnerOpenChange?: DialogProps['onOpenChange'];
      onOuterOpenChange?: DialogProps['onOpenChange'];
      onInnerKeyDown?: React.KeyboardEventHandler;
    }) => (
      <Dialog defaultOpen={outerDefaultOpen} onOpenChange={onOuterOpenChange}>
        <DialogTrigger>
          <Button id="open-outer">Open outer</Button>
        </DialogTrigger>
        <DialogSurface id="outer" aria-label="Outer">
          <Dialog defaultOpen={innerDefaultOpen} open={innerOpen} onOpenChange={onInnerOpenChange}>
            <DialogTrigger>
              <Button id="open-inner">Open inner</Button>
            </DialogTrigger>
            <DialogSurface id="inner" aria-label="Inner">
              <input id="inner-input" onKeyDown={onInnerKeyDown} />
            </DialogSurface>
          </Dialog>
        </DialogSurface>
      </Dialog>
    );

    it('closes the inner of nested modal dialogs first, then the outer', () => {
      mount(<NestedDialogs />);
      cy.get('#open-outer').realClick();
      cy.get('#open-inner').realClick();
      cy.get('#inner').should('match', ':modal');

      cy.get('#inner-input').focus().realType('{esc}');
      cy.get('#inner').should('not.exist');
      cy.get('#outer').should('match', ':modal');
      cy.get('#open-inner').should('have.focus');

      cy.focused().realType('{esc}');
      cy.get('#outer').should('not.exist');
      cy.get('#open-outer').should('have.focus');
    });

    it('closes the inner dialog first when both open in the same commit, without closing either at mount', () => {
      const closes: string[] = [];
      const changes: string[] = [];
      cy.document().then(doc =>
        doc.addEventListener('close', event => closes.push((event.target as Element).id), true),
      );
      mount(
        <NestedDialogs
          innerDefaultOpen
          onOuterOpenChange={(_, data) => changes.push(`outer:${data.open}`)}
          onInnerOpenChange={(_, data) => changes.push(`inner:${data.open}`)}
        />,
      );
      cy.get('#inner').should('match', ':modal');
      cy.get('#outer').should('match', ':modal');
      // Focus is left where the dialogs put it: the inner one, shown above the outer.
      cy.focused().should('have.id', 'inner-input');
      cy.then(() => {
        expect(closes).to.deep.equal([]);
        expect(changes).to.deep.equal([]);
      });

      cy.realPress('Escape');
      cy.get('#inner').should('not.exist');
      cy.get('#outer').should('match', ':modal');

      cy.realPress('Escape');
      cy.get('#outer').should('not.exist');
      cy.then(() => expect(changes).to.deep.equal(['inner:false', 'outer:false']));
    });

    it('closes a dialog portaled out of a dialog opened in the same commit first', () => {
      mount(
        <Dialog defaultOpen>
          <DialogSurface id="outer" aria-label="Outer">
            {createPortal(
              <Dialog defaultOpen>
                <DialogSurface id="inner" aria-label="Inner">
                  <input id="inner-input" />
                </DialogSurface>
              </Dialog>,
              document.body,
            )}
          </DialogSurface>
        </Dialog>,
      );
      cy.get('#inner').should('match', ':modal');
      cy.get('#outer').should('match', ':modal');
      cy.focused().should('have.id', 'inner-input');

      cy.realPress('Escape');
      cy.get('#inner').should('not.exist');
      cy.get('#outer').should('match', ':modal');
    });

    it('closes a portaled tooltip and popover opened in the same commit as their dialog first', () => {
      // Hides as it reports `false`: a tooltip kept visible keeps taking Escape.
      const ControlledTooltip = (props: { onVisibleChange: (visible: boolean) => void }) => {
        const [visible, setVisible] = React.useState(true);
        return (
          <HeadlessTooltip
            content="Tip"
            relationship="description"
            visible={visible}
            onVisibleChange={(_, data) => {
              props.onVisibleChange(data.visible);
              setVisible(data.visible);
            }}
          >
            <button id="tip-trigger">Tooltip</button>
          </HeadlessTooltip>
        );
      };
      const onDialogChange = cy.stub().as('onDialogChange');
      const onPopoverChange = cy.stub().as('onPopoverChange');
      const onVisibleChange = cy.stub().as('onVisibleChange');
      // Without a user activation since the dialog showed, the browser groups the popover's close watcher with the
      // dialog's, and one Escape closes both: a click first, as when a user opens them.
      cy.get('body').realClick({ position: 'bottomRight' });
      mount(
        <Dialog defaultOpen onOpenChange={onDialogChange}>
          <DialogSurface id="surface" aria-label="Dialog">
            <button id="dialog-control">Dialog control</button>
            {createPortal(
              <>
                <HeadlessPopover defaultOpen onOpenChange={(_, data) => onPopoverChange(data.open)}>
                  <HeadlessPopoverTrigger>
                    <button id="popover-trigger">Popover</button>
                  </HeadlessPopoverTrigger>
                  <HeadlessPopoverSurface id="popover-surface">Popover content</HeadlessPopoverSurface>
                </HeadlessPopover>
                <ControlledTooltip onVisibleChange={onVisibleChange} />
              </>,
              document.body,
            )}
          </DialogSurface>
        </Dialog>,
      );
      cy.get('#surface').should('match', ':modal');
      cy.get('#popover-surface').should('match', ':popover-open');
      cy.get('[role="tooltip"]').should('match', ':popover-open');

      // The tooltip, shown last, then the popover, then the dialog.
      cy.realPress('Escape');
      cy.get('@onVisibleChange').should('have.been.calledOnceWith', false);
      cy.get('@onPopoverChange').should('not.have.been.called');
      cy.get('@onDialogChange').should('not.have.been.called');

      cy.realPress('Escape');
      cy.get('@onPopoverChange').should('have.been.calledOnceWith', false);
      cy.get('#surface').should('match', ':modal');
      cy.get('@onDialogChange').should('not.have.been.called');

      // Chromium 118 (Electron 118, which runs the React 17 tests) blurs the dialog's control as the popover shows, and a
      // dialog only takes an Escape dispatched in it.
      cy.get('#dialog-control').focus();
      cy.realPress('Escape');
      cy.get('@onDialogChange').should('have.been.calledOnce');
    });

    it('closes a tooltip visible in the same commit as its enclosing dialog first', () => {
      const onDialogChange = cy.stub().as('onDialogChange');
      const onVisibleChange = cy.stub().as('onVisibleChange');
      const VisibleTooltip = () => {
        const [visible, setVisible] = React.useState(true);
        return (
          <HeadlessTooltip
            content="Tip"
            relationship="description"
            visible={visible}
            onVisibleChange={(event, data) => {
              onVisibleChange(event, data);
              setVisible(data.visible);
            }}
          >
            <Button id="tip-trigger">Trigger</Button>
          </HeadlessTooltip>
        );
      };
      const closes: string[] = [];
      cy.document().then(doc => doc.addEventListener('close', () => closes.push('close'), true));
      mount(
        <Dialog defaultOpen onOpenChange={onDialogChange}>
          <DialogSurface id="surface" aria-label="Dialog">
            <VisibleTooltip />
          </DialogSurface>
        </Dialog>,
      );
      cy.get('#surface').should('match', ':modal');
      cy.get('[role="tooltip"]').should('match', ':popover-open');
      cy.then(() => expect(closes).to.deep.equal([]));

      cy.realPress('Escape');
      cy.get('[role="tooltip"]').should('not.match', ':popover-open');
      cy.get('#surface').should('match', ':modal');
      cy.get('@onDialogChange').should('not.have.been.called');
      cy.get('@onVisibleChange').should('have.been.calledOnceWith', Cypress.sinon.match.any, { visible: false });

      cy.realPress('Escape');
      cy.get('@onDialogChange').should('have.been.calledOnce');
    });

    it('keeps both dialogs open when a focused control in the inner one prevents Escape', () => {
      mount(<NestedDialogs onInnerKeyDown={event => event.key === 'Escape' && event.preventDefault()} />);
      cy.get('#open-outer').realClick();
      cy.get('#open-inner').realClick();

      cy.get('#inner-input').focus().realType('{esc}');
      cy.get('#inner').should('match', ':modal');
      cy.get('#outer').should('match', ':modal');
      cy.get('#inner-input').should('have.focus');
    });

    it('lets a controlled inner dialog that stays open keep Escape, and the outer close once the browser closes it', () => {
      const changes: string[] = [];
      mount(
        <NestedDialogs
          outerDefaultOpen
          innerOpen
          onInnerOpenChange={(_, data) => changes.push(`${data.type}:${data.open}`)}
        />,
      );
      cy.get('#inner').should('match', ':modal');

      cy.get('#inner-input').focus().realType('{esc}');
      cy.get('#inner').should('match', ':modal');
      cy.get('#outer').should('match', ':modal');
      cy.then(() => expect(changes).to.deep.equal(['escapeKeyDown:false']));

      // A native close the controlled state doesn't follow, e.g. `<form method="dialog">`.
      cy.get<HTMLDialogElement>('#inner').then(([inner]) => inner.close());
      cy.get('#inner').should('not.match', ':modal');
      cy.get('#open-inner').focus().realType('{esc}');
      cy.get('#outer').should('not.exist');
    });
  });
});
