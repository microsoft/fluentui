import * as React from 'react';
import { render } from '@testing-library/react';
import { resetIdsForTests } from '@fluentui/react-utilities';
import type { ToasterOptions } from '../../state';
import { Toast } from './Toast';
import { ToastBody } from '../ToastBody/ToastBody';
import { ToastContainer } from '../ToastContainer/ToastContainer';
import type { ToastContainerProps } from '../ToastContainer/ToastContainer.types';
import { ToastFooter } from '../ToastFooter/ToastFooter';
import { ToastTitle } from '../ToastTitle/ToastTitle';

const attributeNames = (element: Element) => element.getAttributeNames().sort();

describe('Toast DOM attributes', () => {
  beforeEach(() => {
    resetIdsForTests();
  });

  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    // `createToaster` copies every Toaster option onto the toast object it spreads into ToastContainer.
    const containerProps: ToastContainerProps & Pick<ToasterOptions, 'limit' | 'shortcuts'> = {
      announce: () => null,
      close: () => null,
      content: 'content',
      data: {},
      imperativeRef: { current: null },
      intent: 'success',
      limit: 3,
      onStatusChange: jest.fn(),
      order: 0,
      pauseOnHover: false,
      pauseOnWindowBlur: false,
      politeness: 'polite',
      position: 'bottom-end',
      priority: 0,
      remove: () => null,
      shortcuts: { focus: () => false },
      timeout: -1,
      timer: { onTimeout: () => null, running: false, timeout: -1 },
      toastId: 'toast',
      toasterId: 'toaster',
      tryRestoreFocus: () => null,
      updateId: 0,
      visible: true,
    };

    const { getByTestId } = render(
      <ToastContainer {...containerProps} data-testid="container">
        <Toast appearance="inverted" data-testid="toast">
          <ToastTitle
            action={{ 'data-testid': 'title-action' } as React.HTMLAttributes<HTMLDivElement>}
            data-testid="title"
            media={{ 'data-testid': 'title-media' } as React.HTMLAttributes<HTMLDivElement>}
          >
            Title
          </ToastTitle>
          <ToastBody
            data-testid="body"
            subtitle={{ 'data-testid': 'subtitle', children: 'Subtitle' } as React.HTMLAttributes<HTMLDivElement>}
          >
            Body
          </ToastBody>
          <ToastFooter data-testid="footer">Footer</ToastFooter>
        </Toast>
      </ToastContainer>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect(attributeNames(getByTestId('container'))).toEqual([
      'aria-describedby',
      'aria-labelledby',
      'class',
      'data-tabster',
      'data-testid',
      'role',
      'tabindex',
    ]);
    expect(attributeNames(getByTestId('toast'))).toEqual(['class', 'data-testid']);
    expect(attributeNames(getByTestId('title'))).toEqual(['class', 'data-testid', 'id']);
    expect(attributeNames(getByTestId('body'))).toEqual(['class', 'data-testid', 'id']);
    expect(attributeNames(getByTestId('footer'))).toEqual(['class', 'data-testid']);
  });

  it.each([
    ['Toast', Toast],
    ['ToastTitle', ToastTitle],
    ['ToastBody', ToastBody],
    ['ToastFooter', ToastFooter],
  ] as const)('does not forward dangerouslySetInnerHTML to the %s root', (_, Component) => {
    const innerHTML: Pick<React.HTMLAttributes<HTMLElement>, 'dangerouslySetInnerHTML'> = {
      dangerouslySetInnerHTML: { __html: '<b>injected</b>' },
    };
    const { getByTestId } = render(
      <Component data-testid="root" {...innerHTML}>
        Content
      </Component>,
    );

    expect(getByTestId('root').textContent).toBe('Content');
    expect(getByTestId('root').querySelector('b')).toBeNull();
  });
});
