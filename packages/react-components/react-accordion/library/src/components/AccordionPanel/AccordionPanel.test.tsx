import * as React from 'react';
import { render } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { AccordionPanel } from './AccordionPanel';
import { isConformant } from '../../testing/isConformant';
import { AccordionItemProvider } from '../../contexts/accordionItem';
import { mockAccordionItemContextValue } from '../../testing/mockContextValue';
import { useAccordionPanelBase_unstable } from './useAccordionPanel';

describe('AccordionPanel', () => {
  const Wrapper: React.FC<{ children?: React.ReactNode }> = props => (
    <AccordionItemProvider
      value={mockAccordionItemContextValue({
        open: true,
      })}
    >
      {props.children}
    </AccordionItemProvider>
  );

  isConformant({
    Component: AccordionPanel,
    displayName: 'AccordionPanel',
    renderOptions: { wrapper: Wrapper },
  });

  /**
   * Note: see more visual regression tests for AccordionPanel in /apps/vr-tests.
   */
  it('renders a default state', () => {
    const { container } = render(<AccordionPanel>Default AccordionPanel</AccordionPanel>);
    expect(container).toMatchSnapshot();
  });

  it('sets inert and tabIndex -1 on root when closed to prevent keyboard focus entering the panel', () => {
    const ref = React.createRef<HTMLElement>();
    const wrapper: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
      <AccordionItemProvider value={mockAccordionItemContextValue({ open: false })}>{children}</AccordionItemProvider>
    );
    const { result } = renderHook(() => useAccordionPanelBase_unstable({}, ref), { wrapper });
    // React 17 and 18 drop a boolean `inert`, so the base hook passes an empty string there.
    expect(result.current.root.inert).toBe(parseInt(React.version, 10) >= 19 ? true : '');
    expect(result.current.root.tabIndex).toBe(-1);
  });

  it('does not set inert or tabIndex -1 on root when open', () => {
    const ref = React.createRef<HTMLElement>();
    const wrapper: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
      <AccordionItemProvider value={mockAccordionItemContextValue({ open: true })}>{children}</AccordionItemProvider>
    );
    const { result } = renderHook(() => useAccordionPanelBase_unstable({}, ref), { wrapper });
    expect(result.current.root.inert).toBeUndefined();
    expect(result.current.root.tabIndex).toBeUndefined();
  });

  describe('collapseMotion compatibility', () => {
    let originalAnimate: typeof HTMLElement.prototype.animate;
    let animateSpy: jest.SpyInstance;

    beforeAll(() => {
      originalAnimate = HTMLElement.prototype.animate;
      HTMLElement.prototype.animate = () =>
        ({
          cancel: jest.fn(),
          finish: jest.fn(),
          persist: jest.fn(),
          onfinish: null,
          oncancel: null,
        } as unknown as Animation);
    });

    beforeEach(() => {
      animateSpy = jest.spyOn(HTMLElement.prototype, 'animate');
    });

    afterEach(() => {
      animateSpy.mockRestore();
    });

    afterAll(() => {
      HTMLElement.prototype.animate = originalAnimate;
    });

    it('maps deprecated outSize to enter/exit collapse keyframes and respects fromSize/toSize precedence', () => {
      const { rerender } = render(
        <AccordionItemProvider value={mockAccordionItemContextValue({ open: false })}>
          <AccordionPanel collapseMotion={{ outSize: '12px', toSize: '20px', animateOpacity: false }}>
            Content
          </AccordionPanel>
        </AccordionItemProvider>,
      );

      animateSpy.mockClear();
      rerender(
        <AccordionItemProvider value={mockAccordionItemContextValue({ open: true })}>
          <AccordionPanel collapseMotion={{ outSize: '12px', toSize: '20px', animateOpacity: false }}>
            Content
          </AccordionPanel>
        </AccordionItemProvider>,
      );

      expect(animateSpy).toHaveBeenCalledWith(
        [
          { maxHeight: '12px', overflowY: 'hidden' },
          { maxHeight: '0px', offset: 0.9999, overflowY: 'hidden' },
          { maxHeight: 'unset', overflowY: 'unset' },
        ],
        expect.any(Object),
      );

      animateSpy.mockClear();
      rerender(
        <AccordionItemProvider value={mockAccordionItemContextValue({ open: false })}>
          <AccordionPanel collapseMotion={{ outSize: '12px', toSize: '20px', animateOpacity: false }}>
            Content
          </AccordionPanel>
        </AccordionItemProvider>,
      );

      expect(animateSpy).toHaveBeenCalledWith(
        [
          { maxHeight: '0px', overflowY: 'hidden' },
          { maxHeight: '20px', overflowY: 'hidden' },
        ],
        expect.any(Object),
      );
    });

    it('supports deprecated outSize through a collapseMotion render function', () => {
      const { rerender } = render(
        <AccordionItemProvider value={mockAccordionItemContextValue({ open: false })}>
          <AccordionPanel
            collapseMotion={{
              children: (Component, motionProps) => (
                // eslint-disable-next-line @typescript-eslint/no-deprecated
                <Component {...motionProps} outSize="16px" animateOpacity={false} />
              ),
            }}
          >
            Content
          </AccordionPanel>
        </AccordionItemProvider>,
      );

      animateSpy.mockClear();
      rerender(
        <AccordionItemProvider value={mockAccordionItemContextValue({ open: true })}>
          <AccordionPanel
            collapseMotion={{
              children: (Component, motionProps) => (
                // eslint-disable-next-line @typescript-eslint/no-deprecated
                <Component {...motionProps} outSize="16px" animateOpacity={false} />
              ),
            }}
          >
            Content
          </AccordionPanel>
        </AccordionItemProvider>,
      );

      expect(animateSpy).toHaveBeenCalledWith(
        [
          { maxHeight: '16px', overflowY: 'hidden' },
          { maxHeight: '0px', offset: 0.9999, overflowY: 'hidden' },
          { maxHeight: 'unset', overflowY: 'unset' },
        ],
        expect.any(Object),
      );
    });
  });
});
