import { renderHook } from '@testing-library/react-hooks';
import { useDisableBodyScroll } from './useDisableBodyScroll';

describe('useDisableBodyScroll', () => {
  const isScrollDisabled = () => document.documentElement.classList.length > 0 && document.body.classList.length > 0;

  beforeEach(() => {
    // The page is taller than the window
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockReturnValue({ height: window.innerHeight * 2 } as ReturnType<HTMLElement['getBoundingClientRect']>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps the scroll disabled until the last dialog enables it', () => {
    const first = renderHook(() => useDisableBodyScroll()).result.current;
    const second = renderHook(() => useDisableBodyScroll()).result.current;

    first.disableBodyScroll();
    second.disableBodyScroll();
    expect(isScrollDisabled()).toBe(true);
    expect(document.body.getBoundingClientRect).toHaveBeenCalledTimes(1);

    second.enableBodyScroll();
    second.enableBodyScroll();
    expect(isScrollDisabled()).toBe(true);

    first.enableBodyScroll();
    expect(isScrollDisabled()).toBe(false);
  });

  it('does not enable the scroll for a dialog that has not disabled it', () => {
    const open = renderHook(() => useDisableBodyScroll()).result.current;
    const closed = renderHook(() => useDisableBodyScroll()).result.current;

    open.disableBodyScroll();
    closed.enableBodyScroll();
    expect(isScrollDisabled()).toBe(true);

    open.enableBodyScroll();
    expect(isScrollDisabled()).toBe(false);
  });

  it('keeps the scroll disabled for a dialog that opens after the content of the page has become shorter', () => {
    const first = renderHook(() => useDisableBodyScroll()).result.current;
    const second = renderHook(() => useDisableBodyScroll()).result.current;

    first.disableBodyScroll();
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockReturnValue({ height: window.innerHeight / 2 } as ReturnType<HTMLElement['getBoundingClientRect']>);
    second.disableBodyScroll();
    first.enableBodyScroll();
    expect(isScrollDisabled()).toBe(true);

    second.enableBodyScroll();
    expect(isScrollDisabled()).toBe(false);
  });

  it('does not disable the scroll of a page that fits into the window', () => {
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockReturnValue({ height: window.innerHeight / 2 } as ReturnType<HTMLElement['getBoundingClientRect']>);
    const { disableBodyScroll } = renderHook(() => useDisableBodyScroll()).result.current;

    disableBodyScroll();
    expect(isScrollDisabled()).toBe(false);
  });
});
