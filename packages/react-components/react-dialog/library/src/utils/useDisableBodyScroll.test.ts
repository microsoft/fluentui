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

  it.each([
    ['first', 0],
    ['second', 1],
  ])('keeps the scroll disabled until both dialogs have enabled it, the %s one first', (_, index) => {
    const disableFirst = renderHook(() => useDisableBodyScroll()).result.current;
    const disableSecond = renderHook(() => useDisableBodyScroll()).result.current;

    const enable = [disableFirst(), disableSecond()];
    expect(isScrollDisabled()).toBe(true);
    expect(document.body.getBoundingClientRect).toHaveBeenCalledTimes(1);

    enable[index]!();
    expect(isScrollDisabled()).toBe(true);

    enable[1 - index]!();
    expect(isScrollDisabled()).toBe(false);
  });

  it('keeps the scroll disabled for a dialog that opens after the content of the page has become shorter', () => {
    const disableFirst = renderHook(() => useDisableBodyScroll()).result.current;
    const disableSecond = renderHook(() => useDisableBodyScroll()).result.current;

    const enableFirst = disableFirst();
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockReturnValue({ height: window.innerHeight / 2 } as ReturnType<HTMLElement['getBoundingClientRect']>);
    const enableSecond = disableSecond();
    enableFirst!();
    expect(isScrollDisabled()).toBe(true);

    enableSecond!();
    expect(isScrollDisabled()).toBe(false);
  });

  it('does not disable the scroll of a page that fits into the window', () => {
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockReturnValue({ height: window.innerHeight / 2 } as ReturnType<HTMLElement['getBoundingClientRect']>);
    const disableBodyScroll = renderHook(() => useDisableBodyScroll()).result.current;

    expect(disableBodyScroll()).toBeUndefined();
    expect(isScrollDisabled()).toBe(false);
  });
});
