import * as React from 'react';
import { mount as mountBase } from '@fluentui/scripts-cypress';
import { polyfillBodyAndObserve } from '@microsoft/focusgroup-polyfill';
import type { JSXElement } from '@fluentui/react-utilities';

import { Provider } from '../Provider';
import { Tree } from './Tree';
import { TreeItem } from './TreeItem/TreeItem';
import { TreeItemLayout } from './TreeItemLayout/TreeItemLayout';

polyfillBodyAndObserve();

const mount = (element: JSXElement) => mountBase(<Provider>{element}</Provider>);

const TreeWithActions = () => (
  <Tree aria-label="Files" navigationMode="treegrid">
    <TreeItem itemType="leaf" value="readme">
      <TreeItemLayout
        actions={{
          visible: true,
          children: (
            <>
              <button>Rename</button>
              <button>Delete</button>
            </>
          ),
        }}
      >
        README
      </TreeItemLayout>
    </TreeItem>
  </Tree>
);

describe('Tree', () => {
  it('keeps disabled items navigable while blocking native selection and disclosure', () => {
    const onOpenChange = cy.stub().as('openChange');
    const onCheckedChange = cy.stub().as('checkedChange');
    mount(
      <Tree
        aria-label="Files"
        selectionMode="multiselect"
        onOpenChange={onOpenChange}
        onCheckedChange={onCheckedChange}
      >
        <TreeItem itemType="leaf" value="first">
          <TreeItemLayout>First</TreeItemLayout>
        </TreeItem>
        <TreeItem disabled itemType="branch" value="disabled">
          <TreeItemLayout expandIcon="Expand" selector={{ disabled: false }}>
            Unavailable
          </TreeItemLayout>
        </TreeItem>
        <TreeItem itemType="leaf" value="last">
          <TreeItemLayout>Last</TreeItemLayout>
        </TreeItem>
      </Tree>,
    );

    cy.contains('[role="treeitem"]', 'First').focus().realPress('ArrowDown');
    cy.contains('[role="treeitem"]', 'Unavailable')
      .should('be.focused')
      .should('have.attr', 'aria-disabled', 'true')
      .realPress('Space');
    cy.contains('[role="treeitem"]', 'Unavailable').realPress('Enter');
    cy.contains('[role="treeitem"]', 'Unavailable').realPress('ArrowRight');
    cy.contains('[role="treeitem"]', 'Unavailable').should('have.attr', 'aria-expanded', 'false');
    cy.contains('Expand').realClick();
    cy.contains('[role="treeitem"]', 'Unavailable').find('input').should('be.disabled');
    cy.get('@openChange').should('not.have.been.called');
    cy.get('@checkedChange').should('not.have.been.called');
    cy.contains('[role="treeitem"]', 'Unavailable').focus().realPress('ArrowDown');
    cy.contains('[role="treeitem"]', 'Last').should('be.focused').realPress('Space');
    cy.get('@checkedChange').should('have.been.calledOnce');
  });

  it('continues keyboard navigation after a selector is clicked', () => {
    mount(
      <Tree aria-label="Files" selectionMode="multiselect">
        <TreeItem itemType="leaf" value="readme">
          <TreeItemLayout>README</TreeItemLayout>
        </TreeItem>
        <TreeItem itemType="leaf" value="license">
          <TreeItemLayout>LICENSE</TreeItemLayout>
        </TreeItem>
      </Tree>,
    );

    cy.get('input[aria-labelledby]').first().realClick();
    cy.contains('[role="treeitem"]', 'README').should('be.focused').realPress('ArrowDown');
    cy.contains('[role="treeitem"]', 'LICENSE').should('be.focused');
  });

  it('moves between the actions with ArrowLeft and leaves them from the first action in treegrid mode', () => {
    mount(
      <Tree aria-label="Files" navigationMode="treegrid">
        <TreeItem itemType="leaf" value="readme">
          <TreeItemLayout
            actions={{
              visible: true,
              children: (
                <>
                  <button>Rename</button>
                  <button>Delete</button>
                </>
              ),
            }}
          >
            README
          </TreeItemLayout>
        </TreeItem>
      </Tree>,
    );

    cy.contains('[role="treeitem"]', 'README').focus().realPress('ArrowRight');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowRight');
    cy.contains('button', 'Delete').should('be.focused').realPress('ArrowLeft');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowLeft');
    cy.contains('[role="treeitem"]', 'README').should('be.focused');
  });
  it('mirrors the arrow keys between the item and its actions under a native rtl ancestor in treegrid mode', () => {
    mount(
      <div dir="rtl">
        <Tree aria-label="Files" navigationMode="treegrid">
          <TreeItem itemType="leaf" value="readme">
            <TreeItemLayout
              actions={{
                visible: true,
                children: (
                  <>
                    <button>Rename</button>
                    <button>Delete</button>
                  </>
                ),
              }}
            >
              README
            </TreeItemLayout>
          </TreeItem>
        </Tree>
      </div>,
    );

    cy.contains('[role="treeitem"]', 'README').focus().realPress('ArrowLeft');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowLeft');
    cy.contains('button', 'Delete').should('be.focused').realPress('ArrowRight');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="treeitem"]', 'README').should('be.focused');
  });

  it('mirrors the arrow keys between the item and its actions under an rtl Provider in treegrid mode', () => {
    mount(
      <Provider dir="rtl">
        <TreeWithActions />
      </Provider>,
    );

    cy.contains('[role="treeitem"]', 'README').focus().realPress('ArrowLeft');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowLeft');
    cy.contains('button', 'Delete').should('be.focused').realPress('ArrowRight');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="treeitem"]', 'README').should('be.focused');
  });

  it('follows a native ltr ancestor inside an rtl Provider in treegrid mode', () => {
    mount(
      <Provider dir="rtl">
        <div dir="ltr">
          <TreeWithActions />
        </div>
      </Provider>,
    );

    cy.contains('[role="treeitem"]', 'README').focus().realPress('ArrowRight');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowRight');
    cy.contains('button', 'Delete').should('be.focused').realPress('ArrowLeft');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowLeft');
    cy.contains('[role="treeitem"]', 'README').should('be.focused');
  });

  it('follows dir changes of an ancestor inside an rtl Provider without remounting in treegrid mode', () => {
    mount(
      <Provider dir="rtl">
        <div id="dir-host">
          <TreeWithActions />
        </div>
      </Provider>,
    );

    cy.get('[role="toolbar"]').should('have.attr', 'dir', 'rtl');

    cy.get('#dir-host').invoke('attr', 'dir', 'ltr');
    cy.contains('[role="treeitem"]', 'README').focus().realPress('ArrowRight');
    cy.contains('button', 'Rename').should('be.focused');
    cy.get('[role="toolbar"]').should('not.have.attr', 'dir');
    cy.contains('button', 'Rename').realPress('ArrowRight');
    cy.contains('button', 'Delete').should('be.focused').realPress('ArrowLeft');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowLeft');
    cy.contains('[role="treeitem"]', 'README').should('be.focused');

    cy.get('#dir-host').invoke('removeAttr', 'dir');
    cy.contains('[role="treeitem"]', 'README').realPress('ArrowLeft');
    cy.contains('button', 'Rename').should('be.focused');
    cy.get('[role="toolbar"]').should('have.attr', 'dir', 'rtl');
    cy.contains('button', 'Rename').realPress('ArrowLeft');
    cy.contains('button', 'Delete').should('be.focused').realPress('ArrowRight');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="treeitem"]', 'README').should('be.focused');
  });

  it('follows dir changes of an ancestor while an action stays focused in treegrid mode', () => {
    mount(
      <Provider dir="rtl">
        <div id="dir-host">
          <TreeWithActions />
        </div>
      </Provider>,
    );

    cy.contains('[role="treeitem"]', 'README').focus().realPress('ArrowLeft');
    cy.contains('button', 'Rename').should('be.focused');
    cy.get('[role="toolbar"]').should('have.attr', 'dir', 'rtl');

    cy.get('#dir-host').invoke('attr', 'dir', 'ltr');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowRight');
    cy.contains('button', 'Delete').should('be.focused');
    cy.get('[role="toolbar"]').should('not.have.attr', 'dir');
    cy.contains('button', 'Delete').realPress('ArrowLeft');
    cy.contains('button', 'Rename').should('be.focused');

    cy.get('#dir-host').invoke('removeAttr', 'dir');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowLeft');
    cy.contains('button', 'Delete').should('be.focused');
    cy.get('[role="toolbar"]').should('have.attr', 'dir', 'rtl');
    cy.contains('button', 'Delete').realPress('ArrowRight');
    cy.contains('button', 'Rename').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="treeitem"]', 'README').should('be.focused');
  });
});
