import { renderHook } from '@testing-library/react-hooks';
import { useToastAnnounce } from './useToastAnnounce';

describe('useToastAnnounce', () => {
  const toaster = document.createElement('div');
  const button = document.createElement('button');
  const outside = document.createElement('button');
  toaster.append(button);
  document.body.append(outside);
  document.body.append(toaster);

  it('should not announce when focus is in the toaster', () => {
    const announce = jest.fn();
    const { result } = renderHook(() => useToastAnnounce(announce));
    result.current.toasterRef(toaster);
    button.focus();

    result.current.announceToast('foo', { politeness: 'assertive' });
    expect(announce).toHaveBeenCalledTimes(0);
  });

  it('should announce when focus is not in the toaster', () => {
    const announce = jest.fn();
    const { result } = renderHook(() => useToastAnnounce(announce));
    result.current.toasterRef(toaster);
    outside.focus();

    result.current.announceToast('foo', { politeness: 'assertive' });
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('foo', { politeness: 'assertive' });
  });

  it('should announce after the toaster is removed while it has focus', () => {
    const announce = jest.fn();
    const { result } = renderHook(() => useToastAnnounce(announce));
    result.current.toasterRef(toaster);
    button.focus();
    // React detaches the ref before it removes the element
    result.current.toasterRef(null);
    outside.focus();
    result.current.toasterRef(toaster);

    result.current.announceToast('foo', { politeness: 'assertive' });
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('should announce after the focused element is removed from the toaster', () => {
    const announce = jest.fn();
    const { result } = renderHook(() => useToastAnnounce(announce));
    const toast = document.createElement('button');
    toaster.append(toast);
    result.current.toasterRef(toaster);
    toast.focus();
    toast.remove();

    result.current.announceToast('foo', { politeness: 'assertive' });
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('should not announce when focus is in the toaster in a shadow root', () => {
    const announce = jest.fn();
    const { result } = renderHook(() => useToastAnnounce(announce));
    const host = document.createElement('div');
    document.body.append(host);
    const shadowToaster = document.createElement('div');
    const shadowButton = document.createElement('button');
    shadowToaster.append(shadowButton);
    host.attachShadow({ mode: 'open' }).append(shadowToaster);
    result.current.toasterRef(shadowToaster);
    shadowButton.focus();

    result.current.announceToast('foo', { politeness: 'assertive' });
    expect(announce).not.toHaveBeenCalled();
    host.remove();
  });

  it('should announce when focus leaves the toaster', () => {
    const announce = jest.fn();
    const { result } = renderHook(() => useToastAnnounce(announce));
    result.current.toasterRef(toaster);
    button.focus();
    outside.focus();

    result.current.announceToast('foo', { politeness: 'assertive' });
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('foo', { politeness: 'assertive' });
  });
});
