import * as React from 'react';
import { renderHook } from '@testing-library/react-hooks';
import type { ToasterOptions } from '../../state';
import { useToastContainer_unstable } from './useToastContainer';
import type { ToastContainerProps } from './ToastContainer.types';

describe('useToastContainer_unstable root props', () => {
  it('does not forward toast options or Toaster options to the root slot', () => {
    // `createToaster` copies every Toaster option onto the toast object that is spread into ToastContainer.
    const props: ToastContainerProps & Pick<ToasterOptions, 'limit' | 'shortcuts'> = {
      announce: () => null,
      close: () => null,
      content: 'content',
      data: {},
      imperativeRef: { current: null },
      intent: 'info',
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
    const ref = React.createRef<HTMLElement>();
    const { result } = renderHook(() => useToastContainer_unstable(props, ref));

    expect(Object.keys(result.current.root).sort()).toEqual([
      'aria-describedby',
      'aria-labelledby',
      'children',
      'data-tabster',
      'onKeyDown',
      'onMouseEnter',
      'onMouseLeave',
      'ref',
      'role',
      'tabIndex',
    ]);
  });

  it('does not forward the dangerouslySetInnerHTML prop to the root slot', () => {
    // `createToaster` copies Toaster props, such as `dangerouslySetInnerHTML`, onto the toast object
    const props: ToastContainerProps & Pick<React.HTMLAttributes<HTMLDivElement>, 'dangerouslySetInnerHTML'> = {
      announce: () => null,
      close: () => null,
      content: 'content',
      data: {},
      imperativeRef: { current: null },
      intent: 'info',
      onStatusChange: jest.fn(),
      order: 0,
      pauseOnHover: false,
      pauseOnWindowBlur: false,
      politeness: 'polite',
      position: 'bottom-end',
      priority: 0,
      remove: () => null,
      timeout: -1,
      timer: { onTimeout: () => null, running: false, timeout: -1 },
      toastId: 'toast',
      toasterId: 'toaster',
      tryRestoreFocus: () => null,
      updateId: 0,
      visible: true,
      dangerouslySetInnerHTML: { __html: '<b>injected</b>' },
    };
    const { result } = renderHook(() => useToastContainer_unstable(props, React.createRef<HTMLElement>()));

    expect(result.current.root).not.toHaveProperty('dangerouslySetInnerHTML');
  });
});
