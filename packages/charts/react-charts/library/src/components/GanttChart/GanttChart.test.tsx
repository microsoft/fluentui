import * as React from 'react';
import { FluentProvider } from '@fluentui/react-provider';
import { render, screen, fireEvent, act, cleanup, queryAllByAttribute } from '@testing-library/react';
import { webDarkTheme } from '@fluentui/react-theme';
import { resetIdsForTests } from '@fluentui/react-utilities';
import { axe, toHaveNoViolations } from 'jest-axe';
import { GanttChart } from './index';
import { ganttData, ganttDataWithLongY, ganttDataWithNumericY } from '../../utilities/test-data';
import type { GanttChartDataPoint } from '../../types/index';

expect.extend(toHaveNoViolations);

const originalRAF = window.requestAnimationFrame;
const originalGetComputedStyle = window.getComputedStyle;
const originalGetBoundingClientRect = window.HTMLElement.prototype.getBoundingClientRect;

function updateChartWidthAndHeight() {
  jest.useFakeTimers();
  Object.defineProperty(window, 'requestAnimationFrame', {
    writable: true,
    value: (callback: FrameRequestCallback) => callback(0),
  });
  window.HTMLElement.prototype.getBoundingClientRect = jest.fn().mockReturnValue({
    bottom: 44,
    height: 350,
    left: 10,
    right: 35.67,
    top: 20,
    width: 600,
    x: 10,
    y: 20,
  } as DOMRect);
  window.getComputedStyle = jest.fn().mockImplementation(element => {
    const style = originalGetComputedStyle(element);
    return {
      ...style,
      marginTop: '0px',
      marginBottom: '0px',
      getPropertyValue: (prop: string) => {
        if (prop === 'margin-top' || prop === 'margin-bottom') {
          return '0px';
        }
        return style.getPropertyValue(prop);
      },
    } as CSSStyleDeclaration;
  });
}

beforeEach(() => {
  resetIdsForTests();
  updateChartWidthAndHeight();
});

afterEach(() => {
  cleanup();
  window.requestAnimationFrame = originalRAF;
  window.HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect;
  window.getComputedStyle = originalGetComputedStyle;
  jest.useRealTimers();
});

describe('GanttChart rendering and behavior tests', () => {
  it('should render GanttChart correctly', () => {
    const { container } = render(<GanttChart data={ganttData} />);
    expect(container).toMatchSnapshot();
  });

  it('should render GanttChart correctly in dark theme', () => {
    const { container } = render(
      <FluentProvider theme={webDarkTheme}>
        <GanttChart data={ganttData} />
      </FluentProvider>,
    );
    expect(container).toMatchSnapshot();
  });

  it('should render GanttChart correctly when the layout direction is RTL', () => {
    const wrapper = render(
      <div dir="rtl">
        <GanttChart data={ganttData} />
      </div>,
    );
    expect(wrapper).toMatchSnapshot();
  });

  it('should display full y-axis tick labels when showYAxisLables is true', () => {
    const { container } = render(<GanttChart data={ganttDataWithLongY} showYAxisLables={true} />);
    expect(container).toMatchSnapshot();
  });

  it('should truncate y-axis tick labels when showYAxisLablesTooltip is true', async () => {
    const { container } = render(<GanttChart data={ganttDataWithLongY} showYAxisLablesTooltip={true} />);
    expect(container).toMatchSnapshot();
  });

  it('should render bars with gradient fill when enableGradient is true', () => {
    const { container } = render(<GanttChart data={ganttData} enableGradient={true} />);
    expect(container).toMatchSnapshot();
  });

  it('should render bars with rounded corners when roundCorners is true', () => {
    const { container } = render(<GanttChart data={ganttData} roundCorners={true} />);
    expect(container).toMatchSnapshot();
  });

  it('should not render the legends when the hideLegend prop is true', async () => {
    const { container, rerender } = render(<GanttChart data={ganttData} />);
    expect(container.querySelectorAll('button')).toHaveLength(3);

    rerender(<GanttChart data={ganttData} hideLegend={true} />);
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('should render callout correctly when a bar is hovered', async () => {
    const { container } = render(<GanttChart data={ganttData} />);
    await act(() => {
      fireEvent.mouseOver(container.querySelector('rect')!);
    });
    expect(container).toMatchSnapshot();
  });

  it('should not display callout on bar hover when hideTooltip is true', async () => {
    const { container } = render(<GanttChart data={ganttData} hideTooltip={true} />);
    await act(() => {
      fireEvent.mouseOver(container.querySelector('rect')!);
    });
    expect(container.querySelector('.ms-Callout')).toBeNull();
  });

  it('should render GanttChart correctly with numeric y-axis data', () => {
    const { container } = render(<GanttChart data={ganttDataWithNumericY} />);
    expect(container).toMatchSnapshot();
  });

  it('should render bars with the specified barHeight when it is within the maxBarHeight', () => {
    const { container } = render(<GanttChart data={ganttData} barHeight={10} maxBarHeight={30} />);
    const bars = container.querySelectorAll('rect');
    expect(bars).toHaveLength(8);
    bars.forEach(bar => {
      expect(bar).toHaveAttribute('height', '10');
    });
  });

  it('should cap the bar height to maxBarHeight when barHeight exceeds it', () => {
    const { container } = render(<GanttChart data={ganttData} barHeight={50} maxBarHeight={30} />);
    const bars = container.querySelectorAll('rect');
    expect(bars).toHaveLength(8);
    bars.forEach(bar => {
      expect(bar).toHaveAttribute('height', '30');
    });
  });
});

describe('GanttChart interaction and accessibility tests', () => {
  it.skip('should display full y-axis tick label on hover when showYAxisLablesTooltip is true', async () => {
    render(<GanttChart data={ganttDataWithLongY} showYAxisLablesTooltip={true} />);
    expect(screen.queryByText('Site Preparation')).toBeNull();

    await act(() => {
      fireEvent.mouseOver(screen.getByText('Site...'));
    });
    expect(screen.queryByText('Site Preparation')).not.toBeNull();
  });

  it(`should display callout on bar hover and hide it on mouse leave from the chart`, async () => {
    const { container } = render(<GanttChart data={ganttData} />);
    const bar = container.querySelector('rect')!;
    const getByClass = queryAllByAttribute.bind(null, 'class');
    await act(() => {
      fireEvent.mouseOver(bar);
    });
    expect(getByClass(container, /PopoverSurface/i)[0]).toBeDefined();

    await act(() => {
      fireEvent.mouseLeave(bar);
    });
    expect(getByClass(container, /PopoverSurface/i)[0]).toBeUndefined();
  });

  it('should display callout when a bar is focused', async () => {
    const { container } = render(<GanttChart data={ganttData} />);
    const bar = container.querySelector('rect')!;
    const getByClass = queryAllByAttribute.bind(null, 'class');
    await act(() => {
      fireEvent.focus(bar);
    });
    expect(getByClass(container, /PopoverSurface/i)[0]).toBeDefined();
  });

  it(`should highlight corresponding bars on legend hover and remove highlight on legend mouse out`, async () => {
    const { container } = render(<GanttChart data={ganttData} />);
    const legendButton = screen.getByText('Not Started');
    await act(() => {
      fireEvent.mouseOver(legendButton);
    });
    const bars = container.querySelectorAll('rect');
    expect(bars).toHaveLength(8);
    expect(bars[3]).toHaveAttribute('opacity', '1');
    expect(bars[0]).toHaveAttribute('opacity', '0.1');

    await act(() => {
      fireEvent.mouseOut(legendButton);
    });
    expect(bars[3]).toHaveAttribute('opacity', '1');
    expect(bars[0]).toHaveAttribute('opacity', '1');
  });

  it(`should toggle highlight on corresponding bars when legend is clicked`, async () => {
    const { container } = render(<GanttChart data={ganttData} />);
    const legendButton = screen.getByText('Incomplete');
    await act(() => {
      fireEvent.click(legendButton);
    });
    const bars = container.querySelectorAll('rect');
    expect(bars).toHaveLength(8);
    expect(bars[1]).toHaveAttribute('opacity', '1');
    expect(bars[0]).toHaveAttribute('opacity', '0.1');

    await act(() => {
      fireEvent.click(legendButton);
    });
    expect(bars[1]).toHaveAttribute('opacity', '1');
    expect(bars[0]).toHaveAttribute('opacity', '1');
  });

  it(`should display callouts only for highlighted bars`, async () => {
    const { container } = render(<GanttChart data={ganttData} />);
    const getByClass = queryAllByAttribute.bind(null, 'class');
    await act(() => {
      fireEvent.click(screen.getByText('Complete'));
    });
    const bars = container.querySelectorAll('rect');
    expect(bars).toHaveLength(8);

    await act(() => {
      fireEvent.mouseOver(bars[1]);
    });
    expect(getByClass(container, /PopoverSurface/i)[0]).toBeUndefined();

    await act(() => {
      fireEvent.mouseOver(bars[0]);
    });
    expect(getByClass(container, /PopoverSurface/i)[0]).toBeDefined();
  });

  it(`should highlight corresponding bars for multiple selected legends`, async () => {
    const { container } = render(
      <GanttChart data={ganttDataWithNumericY} legendProps={{ canSelectMultipleLegends: true }} />,
    );
    await act(() => {
      fireEvent.click(screen.getByText('Finance'));
    });
    await act(() => {
      fireEvent.click(screen.getByText('Operations'));
    });
    const bars = container.querySelectorAll('rect');
    expect(bars).toHaveLength(6);
    expect(bars[2]).toHaveAttribute('opacity', '1');
    expect(bars[4]).toHaveAttribute('opacity', '1');
    expect(bars[5]).toHaveAttribute('opacity', '0.1');
  });

  it('should render custom callout content using onRenderCalloutPerDataPoint when a bar is hovered', async () => {
    const { container } = render(
      <GanttChart
        data={ganttData}
        onRenderCalloutPerDataPoint={(props: GanttChartDataPoint) =>
          props ? <pre>{JSON.stringify(props, null, 2)}</pre> : null
        }
      />,
    );
    await act(() => {
      fireEvent.mouseOver(container.querySelector('rect')!);
    });
    expect(container).toMatchSnapshot();
  });

  it('should move the focus through the bars from top to bottom with the arrow keys, around at the ends', async () => {
    const data: GanttChartDataPoint[] = ['Plan', 'Build', 'Test'].map((y, index) => ({
      x: { start: new Date(2026, index, 1), end: new Date(2026, index + 1, 1) },
      y,
      legend: y,
    }));
    const { container } = render(<GanttChart data={data} hideLegend />);
    const bars = Array.from(container.querySelectorAll<SVGRectElement>('rect[role="option"]'));
    const [first, second, third] = bars.map(bar => Number(bar.getAttribute('y')));
    expect(first).toBeLessThan(second);
    expect(second).toBeLessThan(third);
    const steps: [string, number][] = [
      ['ArrowDown', 1],
      ['ArrowRight', 2],
      ['ArrowDown', 0],
      ['ArrowUp', 2],
      ['ArrowLeft', 1],
    ];

    act(() => bars[0].focus());
    for (const [key, index] of steps) {
      await act(async () => {
        fireEvent.keyDown(document.activeElement!, { key });
      });
      expect(document.activeElement).toBe(bars[index]);
    }
  });

  it('should pass accessibility checks with no violations', async () => {
    const { container } = render(<GanttChart data={ganttData} />);
    jest.useRealTimers();
    const results = await axe(container);
    jest.useFakeTimers();
    expect(results).toHaveNoViolations();
  });
});
