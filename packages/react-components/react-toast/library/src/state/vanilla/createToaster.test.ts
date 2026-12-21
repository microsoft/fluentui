import type { Toast, ToastChangeData } from '../types';
import { createToaster } from './createToaster';

describe('createToaster', () => {
  function assertToast(toast: Toast | undefined): asserts toast is Toast {
    if (toast === undefined) {
      throw new Error('Toast is undefined');
    }
  }

  it('should have defaults without user config', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toast).toEqual({
      close: expect.any(Function),
      content: 'foo',
      data: {},
      order: expect.any(Number),
      onStatusChange: undefined,
      pauseOnHover: false,
      pauseOnWindowBlur: false,
      position: 'bottom-end',
      priority: 0,
      remove: expect.any(Function),
      timeout: 3000,
      toastId: 'foo',
      toasterId: undefined,
      updateId: 0,
      imperativeRef: { current: null },
    });
  });

  it('should make a toast visible', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);

    expect(toaster.toasts.size).toBe(1);
    expect(toaster.visibleToasts.size).toBe(1);
    expect(toaster.visibleToasts.has('foo')).toBe(true);
  });

  it('should make a toast visible', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);

    expect(toaster.toasts.size).toBe(1);
    expect(toaster.visibleToasts.size).toBe(1);
    expect(toaster.visibleToasts.has('foo')).toBe(true);
  });

  it('should close a toast', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    toast.close();

    expect(toaster.visibleToasts.size).toBe(0);
  });

  it('should remove a toast', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    toast.close();
    toast.remove();

    expect(toaster.visibleToasts.size).toBe(0);
    expect(toaster.toasts.size).toBe(0);
  });

  it('should dismiss a toast', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.dismissToast('foo');

    expect(toaster.visibleToasts.size).toBe(0);
  });

  it('should report dismissal before the toast is removed', () => {
    const toaster = createToaster({});
    const onStatusChange = jest.fn();
    const onUpdate = jest.fn();

    toaster.buildToast({ content: 'foo', toastId: 'foo', onStatusChange }, onUpdate);
    onStatusChange.mockClear();
    toaster.dismissToast('foo');

    expect(toaster.isToastVisible('foo')).toBe(false);
    expect(toaster.toasts.has('foo')).toBe(true);
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith(null, expect.objectContaining({ toastId: 'foo', status: 'dismissed' }));
  });

  it.each(['close', 'dismissToast'] as const)('should report dismissal only once when %s happens first', first => {
    const toaster = createToaster({});
    const onStatusChange = jest.fn();
    const onUpdate = jest.fn();

    toaster.buildToast({ content: 'foo', toastId: 'foo', onStatusChange }, onUpdate);
    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    onStatusChange.mockClear();

    if (first === 'close') {
      toast.close();
    } else {
      toaster.dismissToast('foo');
    }
    toaster.dismissToast('foo');
    toast.close();

    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith(null, expect.objectContaining({ status: 'dismissed' }));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('should dismiss all toasts', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.buildToast({ content: 'foo', toastId: 'bar' }, () => null);
    toaster.buildToast({ content: 'foo', toastId: 'baz' }, () => null);
    toaster.dismissAllToasts();

    expect(toaster.visibleToasts.size).toBe(0);
  });

  it('removes a dismissed queued toast without changing the order of the remaining queue', () => {
    const toaster = createToaster({ limit: 1 });
    const onStatusChange = jest.fn();
    toaster.buildToast({ toastId: 'visible' }, () => null);
    toaster.buildToast({ toastId: 'cancelled', priority: 1, onStatusChange }, () => null);
    toaster.buildToast({ toastId: 'later', priority: 3 }, () => null);
    toaster.buildToast({ toastId: 'next', priority: 2 }, () => null);

    toaster.dismissToast('cancelled');
    expect(toaster.toasts.has('cancelled')).toBe(false);
    expect(onStatusChange).toHaveBeenLastCalledWith(null, expect.objectContaining({ status: 'dismissed' }));

    toaster.toasts.get('visible')!.close();
    toaster.toasts.get('visible')!.remove();
    expect(toaster.visibleToasts.has('next')).toBe(true);
    toaster.toasts.get('next')!.close();
    toaster.toasts.get('next')!.remove();
    expect(toaster.visibleToasts.has('later')).toBe(true);
  });

  it('keeps priority order after dismissing a queued toast that is not at the front of the queue', () => {
    const toaster = createToaster({ limit: 1 });
    toaster.buildToast({ toastId: 'visible' }, () => null);
    [1, 7, 3, 5, 4, 6, 2].forEach(priority => {
      toaster.buildToast({ toastId: `p${priority}`, priority }, () => null);
    });

    toaster.dismissToast('p7');

    const shown: string[] = [];
    let current = 'visible';
    for (let i = 0; i < 6; i++) {
      toaster.toasts.get(current)!.close();
      toaster.toasts.get(current)!.remove();
      current = Array.from(toaster.visibleToasts)[0] as string;
      shown.push(current);
    }

    expect(shown).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
  });

  it('clears queued toasts when dismissing all and permits reusing their ids', () => {
    const toaster = createToaster({ limit: 1 });
    const onStatusChange = jest.fn();
    toaster.buildToast({ toastId: 'visible' }, () => null);
    toaster.buildToast({ toastId: 'queued', onStatusChange }, () => null);

    toaster.dismissAllToasts();
    expect(toaster.toasts.has('queued')).toBe(false);
    expect(onStatusChange).toHaveBeenLastCalledWith(null, expect.objectContaining({ status: 'dismissed' }));

    toaster.toasts.get('visible')!.remove();
    toaster.buildToast({ toastId: 'queued' }, () => null);
    expect(toaster.visibleToasts.has('queued')).toBe(true);
  });

  it('preserves a toast dispatched by a dismissed handler during bulk dismissal', () => {
    const toaster = createToaster({ limit: 1 });
    const onStatusChange = jest.fn();
    toaster.buildToast({ toastId: 'visible' }, () => null);
    toaster.buildToast(
      {
        toastId: 'queued',
        onStatusChange: (_, { status }) => {
          if (status === 'dismissed') {
            toaster.buildToast({ toastId: 'new', onStatusChange }, () => null);
          }
        },
      },
      () => null,
    );
    toaster.buildToast({ toastId: 'other' }, () => null);

    toaster.dismissAllToasts();
    toaster.toasts.get('visible')!.remove();

    expect(Array.from(toaster.visibleToasts)).toEqual(['new']);
    expect(toaster.toasts.has('new')).toBe(true);
    expect(toaster.toasts.has('queued')).toBe(false);
    expect(toaster.toasts.has('other')).toBe(false);
    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenLastCalledWith(null, expect.objectContaining({ status: 'queued' }));
  });

  it('notifies remaining visible and queued toasts before rethrowing the first dismissal error', () => {
    const toaster = createToaster({ limit: 2 });
    const dismissed: string[] = [];
    const error = new Error('First dismissal failed');
    for (const toastId of ['first', 'second', 'queued']) {
      toaster.buildToast(
        {
          toastId,
          onStatusChange: (_, { status }) => {
            if (status === 'dismissed') {
              dismissed.push(toastId);
              if (toastId === 'first') {
                throw error;
              }
              if (toastId === 'second') {
                throw new Error('Second dismissal failed');
              }
            }
          },
        },
        () => null,
      );
    }

    expect(() => toaster.dismissAllToasts()).toThrow(error);
    expect(dismissed).toEqual(['first', 'second', 'queued']);
    expect(toaster.visibleToasts.size).toBe(0);
    expect(toaster.toasts.has('queued')).toBe(false);
  });

  it('clears all queued entries even if a dismissed handler throws', () => {
    const toaster = createToaster({ limit: 1 });
    const error = new Error('Dismissed handler failed');
    toaster.buildToast({ toastId: 'visible' }, () => null);
    toaster.buildToast(
      {
        toastId: 'queued',
        onStatusChange: (_, { status }) => {
          if (status === 'dismissed') {
            throw error;
          }
        },
      },
      () => null,
    );
    toaster.buildToast({ toastId: 'other' }, () => null);

    expect(() => toaster.dismissAllToasts()).toThrow(error);
    expect(toaster.visibleToasts.size).toBe(0);
    expect(toaster.toasts.has('queued')).toBe(false);
    expect(toaster.toasts.has('other')).toBe(false);

    toaster.toasts.get('visible')!.remove();
    toaster.buildToast({ toastId: 'other' }, () => null);
    expect(Array.from(toaster.visibleToasts)).toEqual(['other']);
  });

  it('should report dismissal for each visible toast and clear the queue before notifying', () => {
    const toaster = createToaster({ limit: 2 });
    const onStatusChange = jest.fn((_: null, { status, toastId }: ToastChangeData) => {
      if (status === 'dismissed') {
        toaster.toasts.get(toastId)?.remove();
      }
    });
    const onQueuedStatusChange = jest.fn();

    toaster.buildToast({ content: 'foo', toastId: 'foo', onStatusChange }, () => null);
    toaster.buildToast({ content: 'bar', toastId: 'bar', onStatusChange }, () => null);
    toaster.buildToast({ content: 'baz', toastId: 'baz', onStatusChange: onQueuedStatusChange }, () => null);
    onStatusChange.mockClear();
    onQueuedStatusChange.mockClear();
    toaster.dismissAllToasts();

    expect(onStatusChange).toHaveBeenCalledTimes(2);
    expect(onStatusChange).toHaveBeenNthCalledWith(
      1,
      null,
      expect.objectContaining({ toastId: 'foo', status: 'dismissed' }),
    );
    expect(onStatusChange).toHaveBeenNthCalledWith(
      2,
      null,
      expect.objectContaining({ toastId: 'bar', status: 'dismissed' }),
    );
    expect(onQueuedStatusChange).toHaveBeenCalledTimes(1);
    expect(onQueuedStatusChange).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ toastId: 'baz', status: 'dismissed' }),
    );
    expect(toaster.visibleToasts.size).toBe(0);
  });

  it('should leave toasts dispatched by a dismissal callback visible', () => {
    const toaster = createToaster({});
    const onStatusChange = jest.fn((_: null, { status }: ToastChangeData) => {
      if (status === 'dismissed') {
        toaster.buildToast({ content: 'new', toastId: 'new' }, () => null);
      }
    });

    toaster.buildToast({ content: 'foo', toastId: 'foo', onStatusChange }, () => null);
    toaster.buildToast({ content: 'bar', toastId: 'bar' }, () => null);
    toaster.dismissAllToasts();

    expect(toaster.visibleToasts).toEqual(new Set(['new']));
  });

  it('should update a toasts', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.updateToast({ content: 'bar', toastId: 'foo' });

    const toast = toaster.toasts.get('foo');
    assertToast(toast);

    expect(toast.content).toBe('bar');
    expect(toast.updateId).toBe(1);
  });

  it('should not have more visible toasts than the limit', () => {
    const toaster = createToaster({ limit: 1 });

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.buildToast({ content: 'foo', toastId: 'bar' }, () => null);

    expect(toaster.visibleToasts.has('bar')).toBe(false);
  });

  it('should dequeue new toast from queue after toast is removed', () => {
    const toaster = createToaster({ limit: 1 });

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.buildToast({ content: 'foo', toastId: 'bar' }, () => null);

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    toast.remove();

    expect(toaster.visibleToasts.size).toBe(1);
    expect(toaster.toasts.get('bar')).not.toBeUndefined();
  });

  it('should set default toast options', () => {
    const toaster = createToaster({ position: 'top-end' });

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toast.position).toBe('top-end');
  });

  it('should let toast options win over defaults', () => {
    const toaster = createToaster({ position: 'top-end' });

    toaster.buildToast({ content: 'foo', toastId: 'foo', position: 'bottom-start' }, () => null);

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toast.position).toBe('bottom-start');
  });

  it('should dequeue toasts in priority', () => {
    const toaster = createToaster({ limit: 1 });

    toaster.buildToast({ content: 'foo', toastId: 'one', priority: 1 }, () => null);
    toaster.buildToast({ content: 'foo', toastId: 'two', priority: 2 }, () => null);
    toaster.buildToast({ content: 'foo', toastId: 'four', priority: 4 }, () => null);

    expect(toaster.visibleToasts.has('one')).toBe(true);
    const one = toaster.toasts.get('one');
    assertToast(one);
    one.close();
    one.remove();

    expect(toaster.visibleToasts.has('one')).toBe(false);
    expect(toaster.visibleToasts.has('two')).toBe(true);
    expect(toaster.visibleToasts.has('four')).toBe(false);
    const four = toaster.toasts.get('four');
    assertToast(four);
    four.close();
    four.remove();

    expect(toaster.visibleToasts.has('two')).toBe(true);
  });

  it('should dequeue toasts with lower numeric priority first', () => {
    const toaster = createToaster({ limit: 1 });

    toaster.buildToast({ content: 'foo', toastId: 'first', priority: 10 }, () => null);
    toaster.buildToast({ content: 'foo', toastId: 'low-priority', priority: 5 }, () => null);
    toaster.buildToast({ content: 'foo', toastId: 'high-priority', priority: 1 }, () => null);

    expect(toaster.visibleToasts.has('first')).toBe(true);
    const first = toaster.toasts.get('first');
    assertToast(first);
    first.close();
    first.remove();

    expect(toaster.visibleToasts.has('high-priority')).toBe(true);
    expect(toaster.visibleToasts.has('low-priority')).toBe(false);

    const high = toaster.toasts.get('high-priority');
    assertToast(high);
    high.close();
    high.remove();

    expect(toaster.visibleToasts.has('low-priority')).toBe(true);
  });

  it.each([undefined, 5])('should dequeue equal priorities in dispatch order (priority: %s)', priority => {
    const toaster = createToaster({ limit: 1 });
    const toastIds = ['first', 'second', 'third', 'fourth'];

    toastIds.forEach(toastId => {
      toaster.buildToast({ content: 'foo', toastId, priority }, () => null);
    });

    toastIds.forEach(toastId => {
      expect(Array.from(toaster.visibleToasts)).toEqual([toastId]);
      const toast = toaster.toasts.get(toastId);
      assertToast(toast);
      toast.close();
      toast.remove();
    });

    expect(toaster.visibleToasts.size).toBe(0);
  });

  it('should ignore a toast that uses the id of a visible toast', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.buildToast({ content: 'bar', toastId: 'foo' }, () => null);

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toaster.toasts.size).toBe(1);
    expect(toast.content).toBe('foo');
  });

  it('should ignore a toast that uses the id of a queued toast', () => {
    const toaster = createToaster({ limit: 1 });

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.buildToast({ content: 'bar', toastId: 'bar' }, () => null);
    toaster.buildToast({ content: 'baz', toastId: 'bar' }, () => null);

    const toast = toaster.toasts.get('bar');
    assertToast(toast);
    expect(toaster.toasts.size).toBe(2);
    expect(toast.content).toBe('bar');
  });

  it('should show a toast that uses the id of a dismissed toast that is not removed yet', () => {
    const toaster = createToaster({});
    const onStatusChange = jest.fn();

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.dismissToast('foo');
    toaster.buildToast({ content: 'bar', toastId: 'foo', onStatusChange }, () => null);

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toaster.toasts.size).toBe(1);
    expect(toast.content).toBe('bar');
    expect(toaster.visibleToasts.has('foo')).toBe(true);
    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith(null, expect.objectContaining({ status: 'queued' }));
  });

  it('should show a toast that uses the id of a closed toast that is not removed yet', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    const closed = toaster.toasts.get('foo');
    assertToast(closed);
    closed.close();
    toaster.buildToast({ content: 'bar', toastId: 'foo' }, () => null);

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toast.content).toBe('bar');
    expect(toaster.visibleToasts.has('foo')).toBe(true);
  });

  it('should let a queued toast take the free slot before a toast that reuses a dismissed id', () => {
    const toaster = createToaster({ limit: 1 });

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.buildToast({ content: 'bar', toastId: 'bar' }, () => null);
    toaster.dismissToast('foo');
    toaster.buildToast({ content: 'baz', toastId: 'foo' }, () => null);

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toast.content).toBe('baz');
    expect(toaster.visibleToasts.has('bar')).toBe(true);
    expect(toaster.visibleToasts.has('foo')).toBe(false);

    // The toast that reuses the id waits in the queue and is shown once the slot is free again
    const bar = toaster.toasts.get('bar');
    assertToast(bar);
    bar.close();
    bar.remove();
    expect(toaster.visibleToasts.has('foo')).toBe(true);
  });

  it('should not let the callbacks of a replaced toast affect the toast that reuses its id', () => {
    const toaster = createToaster({});

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    const replaced = toaster.toasts.get('foo');
    assertToast(replaced);
    toaster.dismissToast('foo');
    toaster.buildToast({ content: 'bar', toastId: 'foo' }, () => null);

    replaced.close();
    replaced.remove();

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toast.content).toBe('bar');
    expect(toaster.visibleToasts.has('foo')).toBe(true);
  });

  it('should show a toast that uses the id of a queued toast that dismissAllToasts dropped', () => {
    const toaster = createToaster({ limit: 1 });

    toaster.buildToast({ content: 'foo', toastId: 'foo' }, () => null);
    toaster.buildToast({ content: 'bar', toastId: 'bar' }, () => null);
    toaster.dismissAllToasts();
    toaster.buildToast({ content: 'baz', toastId: 'bar' }, () => null);

    const toast = toaster.toasts.get('bar');
    assertToast(toast);
    expect(toast.content).toBe('baz');
    expect(toaster.visibleToasts.has('bar')).toBe(true);
  });

  it('should show a toast that is dispatched with the same id from the dismissed handler', () => {
    const toaster = createToaster({});

    toaster.buildToast(
      {
        content: 'foo',
        toastId: 'foo',
        onStatusChange: (_, { status }) => {
          if (status === 'dismissed') {
            toaster.buildToast({ content: 'bar', toastId: 'foo' }, () => null);
          }
        },
      },
      () => null,
    );
    const dismissed = toaster.toasts.get('foo');
    assertToast(dismissed);
    dismissed.close();

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toast.content).toBe('bar');
    expect(toaster.visibleToasts.has('foo')).toBe(true);
  });

  it('should ignore a toast that is dispatched with the same id from the queued handler', () => {
    const toaster = createToaster({});

    toaster.buildToast(
      {
        content: 'foo',
        toastId: 'foo',
        onStatusChange: (_, { status }) => {
          if (status === 'queued') {
            toaster.buildToast({ content: 'bar', toastId: 'foo' }, () => null);
          }
        },
      },
      () => null,
    );

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(toaster.toasts.size).toBe(1);
    expect(toast.content).toBe('foo');
    expect(toaster.visibleToasts.has('foo')).toBe(true);
  });

  it('should ignore a toast that is dispatched with the same id while the dismissed toast is removed', () => {
    const toaster = createToaster({ limit: 1 });
    const statuses: string[] = [];
    const build = (content: string, onUpdate: () => void) =>
      toaster.buildToast(
        {
          content,
          toastId: 'foo',
          onStatusChange: (_, { status }) => {
            statuses.push(`${content} ${status}`);
          },
        },
        onUpdate,
      );
    let replacing = false;

    // The update callback of the first toast dispatches the id again while that toast is removed
    build('first', () => {
      if (replacing) {
        replacing = false;
        build('nested', () => null);
      }
    });
    toaster.dismissToast('foo');
    replacing = true;
    build('second', () => null);

    const toast = toaster.toasts.get('foo');
    assertToast(toast);
    expect(statuses.filter(status => status.endsWith('queued'))).toEqual(['first queued', 'second queued']);
    expect(toast.content).toBe('second');
    expect(toaster.visibleToasts.has('foo')).toBe(true);

    // The id must not wait in the queue as well, where it would hold back the next toast
    toaster.buildToast({ content: 'bar', toastId: 'bar' }, () => null);
    toaster.dismissToast('foo');
    toast.remove();
    expect(toaster.visibleToasts.has('bar')).toBe(true);
  });
});
