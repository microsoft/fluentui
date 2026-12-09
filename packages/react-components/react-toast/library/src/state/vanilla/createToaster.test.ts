import type { Toast } from '../types';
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
});
