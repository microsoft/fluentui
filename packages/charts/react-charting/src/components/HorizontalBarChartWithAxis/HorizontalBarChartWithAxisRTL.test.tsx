import { pointsHBCWA } from '../../utilities/test-data';
import { axe } from 'jest-axe';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import * as React from 'react';
import { DarkTheme } from '@fluentui/theme-samples';
import { ThemeProvider, resetIds } from '@fluentui/react';
import { HorizontalBarChartWithAxis } from './HorizontalBarChartWithAxis';
import { getByClass, getById, testWithWait, testWithoutWait } from '../../utilities/TestUtility.test';
import { HorizontalBarChartWithAxisBase } from './HorizontalBarChartWithAxis.base';
import { IHorizontalBarChartWithAxisDataPoint } from '../../HorizontalBarChart';
import { toHaveNoViolations } from 'jest-axe';
import {
  chartPointsWithAxisToolTipHBCWA,
  chartPointsWithStringYAxisHBCWA,
  chartPointsHBCWA,
} from '../../utilities/test-data';
const env = require('../../../config/tests');

const runTest = env === 'TEST' ? describe : describe.skip;

expect.extend(toHaveNoViolations);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const global: any;

beforeEach(() => {
  resetIds();
});

const originalRAF = window.requestAnimationFrame;

function updateChartWidthAndHeight() {
  jest.useFakeTimers();
  Object.defineProperty(window, 'requestAnimationFrame', {
    writable: true,
    value: (callback: FrameRequestCallback) => callback(0),
  });
  window.HTMLElement.prototype.getBoundingClientRect = () =>
    ({
      bottom: 44,
      height: 50,
      left: 10,
      right: 35.67,
      top: 20,
      width: 650,
    } as DOMRect);
}
function sharedAfterEach() {
  jest.useRealTimers();
  window.requestAnimationFrame = originalRAF;
}

describe('Horizontal bar chart with axis rendering', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);

  testWithoutWait(
    'Should render the Horizontal bar chart with axis with numaric yaxis data',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
  );

  testWithoutWait(
    'Should render the Horizontal bar chart with axis with string yaxis data',
    HorizontalBarChartWithAxis,
    { data: chartPointsWithStringYAxisHBCWA },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
  );
});

describe('Horizontal bar chart with axis - Subcomponent bar', () => {
  testWithWait(
    'Should render the bars with the specified colors',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA },
    container => {
      // colors mentioned in the data points itself
      // Assert
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      expect(bars).toHaveLength(4);
      expect(bars[0].getAttribute('fill')).toEqual('#0078d4');
      expect(bars[1].getAttribute('fill')).toEqual('#00bcf2');
      expect(bars[2].getAttribute('fill')).toEqual('#00188f');
      expect(bars[3].getAttribute('fill')).toEqual('#002050');
    },
  );

  testWithWait(
    'Should render the bars with the single color',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, useSingleColor: true },
    container => {
      // colors mentioned in the data points itself
      // Assert
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      expect(bars).toHaveLength(4);
      expect(bars[0].getAttribute('fill')).toEqual('#e3008c');
      expect(bars[1].getAttribute('fill')).toEqual('#e3008c');
      expect(bars[2].getAttribute('fill')).toEqual('#e3008c');
      expect(bars[3].getAttribute('fill')).toEqual('#e3008c');
    },
  );

  testWithWait(
    'Should render the bar with the given height',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, barHeight: 50 },
    container => {
      // Assert
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      expect(bars).toHaveLength(4);
      expect(bars[0].getAttribute('height')).toEqual('50');
      expect(bars[1].getAttribute('height')).toEqual('50');
      expect(bars[2].getAttribute('height')).toEqual('50');
      expect(bars[3].getAttribute('height')).toEqual('50');
    },
  );
});

describe('Horizontal bar chart with axis- Subcomponent Legends', () => {
  testWithoutWait(
    'Should not show any rendered legends when hideLegend is true',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, hideLegend: true },
    container => {
      // Assert
      // Legends have 'rect' as a part of their classname
      expect(getByClass(container, /legend/i)).toHaveLength(0);
    },
  );

  testWithWait(
    'Should select legend on single mouse click on legends',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA },
    container => {
      const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      fireEvent.click(legends![1]);
      const legendsAfterClickEvent = screen.getAllByText(
        (content, element) => element!.tagName.toLowerCase() === 'button',
      );
      // Assert
      expect(legendsAfterClickEvent[0]).toHaveAttribute('aria-selected', 'false');
      expect(legendsAfterClickEvent[1]).toHaveAttribute('aria-selected', 'true');
      expect(legendsAfterClickEvent[2]).toHaveAttribute('aria-selected', 'false');
      expect(legendsAfterClickEvent[3]).toHaveAttribute('aria-selected', 'false');
    },
  );

  testWithWait(
    'Should deselect legend on double mouse click on legends',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA },
    container => {
      const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      fireEvent.click(legends![1]);
      fireEvent.click(legends![1]);
      const legendsAfterClickEvent = screen.getAllByText(
        (content, element) => element!.tagName.toLowerCase() === 'button',
      );
      // Assert
      expect(legendsAfterClickEvent[0]).toHaveAttribute('aria-selected', 'false');
      expect(legendsAfterClickEvent[1]).toHaveAttribute('aria-selected', 'false');
      expect(legendsAfterClickEvent[2]).toHaveAttribute('aria-selected', 'false');
      expect(legendsAfterClickEvent[3]).toHaveAttribute('aria-selected', 'false');
    },
  );

  testWithoutWait(
    'Should select multiple legends on multiple mouse click on legends',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, legendProps: { canSelectMultipleLegends: true } },
    container => {
      // const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      const legend1 = screen.getByText('Grapes')?.closest('button');
      const legend2 = screen.getByText('Apples')?.closest('button');

      expect(legend1).toBeDefined();
      expect(legend2).toBeDefined();

      fireEvent.click(legend1!);
      fireEvent.click(legend2!);
      const legendsAfterClickEvent = screen.getAllByText(
        (content, element) => element!.tagName.toLowerCase() === 'button',
      );
      // Assert
      expect(legendsAfterClickEvent[0]).toHaveAttribute('aria-selected', 'false');
      expect(legendsAfterClickEvent[1]).toHaveAttribute('aria-selected', 'true');
      expect(legendsAfterClickEvent[2]).toHaveAttribute('aria-selected', 'true');
      expect(legendsAfterClickEvent[3]).toHaveAttribute('aria-selected', 'false');
    },
  );
});

describe('Horizontal bar chart with axis - Subcomponent callout', () => {
  testWithWait(
    'Should call the handler on mouse over bar and on mouse leave from bar',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, calloutProps: { doNotLayer: true } },
    container => {
      // eslint-disable-next-line
      const handleMouseOver = jest.spyOn(HorizontalBarChartWithAxisBase.prototype as any, '_onBarHover');
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      // Assert
      expect(bars).toHaveLength(4);
      fireEvent.mouseOver(bars[0]);
      expect(handleMouseOver).toHaveBeenCalled();
    },
  );

  testWithWait(
    'Should show the callout over the bar on mouse over',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, calloutProps: { doNotLayer: true } },
    container => {
      // Arrange
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      fireEvent.mouseOver(bars[0]);
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
      const xAxisCallOutData = getByClass(container, /calloutContentX/i);
      expect(xAxisCallOutData).toBeDefined();
      expect(xAxisCallOutData[0].textContent).toEqual('2020/04/30 ');
    },
  );

  testWithWait(
    'Should show the callout properly when mouse moves from one bar to another bar',
    HorizontalBarChartWithAxis,
    { data: chartPointsWithStringYAxisHBCWA, calloutProps: { doNotLayer: true } },
    container => {
      // Arrange
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      fireEvent.mouseOver(bars[0]);
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
      const xAxisCallOutData = getByClass(container, /calloutContentX/i);
      expect(xAxisCallOutData).toBeDefined();
      expect(xAxisCallOutData[0].textContent).toEqual('String One ');
      fireEvent.mouseOver(bars[1]);
      const xAxisCallOutDataFoSecondBar = getByClass(container, /calloutContentX/i);
      expect(xAxisCallOutDataFoSecondBar).toBeDefined();
      expect(xAxisCallOutDataFoSecondBar[0].textContent).toEqual('String Two ');
    },
  );

  testWithWait(
    'Should show the custom callout over the bar on mouse over',
    HorizontalBarChartWithAxis,
    {
      data: chartPointsHBCWA,
      calloutProps: { doNotLayer: true },
      onRenderCalloutPerDataPoint: (props: IHorizontalBarChartWithAxisDataPoint) =>
        props ? (
          <div className="onRenderCalloutPerDataPoint">
            <p>Custom Callout Content</p>
          </div>
        ) : null,
    },
    container => {
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      fireEvent.mouseOver(bars[0]);
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
      expect(screen.queryByText('Custom Callout Content')).not.toBeNull();
    },
  );
});

describe('Horizontal bar chart with axis - Keyboard focus', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);

  const getBars = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<SVGRectElement>('rect[role="img"]'));
  const calloutText = () => document.querySelector('.ms-Callout')?.textContent;
  // The callout measures its target to find its position. Focuses each bar in turn, and expects the callout to
  // show the legend of that bar and to have measured that bar and no other one.
  const expectCalloutAtEachFocusedBar = async (data: IHorizontalBarChartWithAxisDataPoint[]) => {
    const { container } = render(<HorizontalBarChartWithAxis data={data} calloutProps={{ doNotLayer: true }} />);
    await waitFor(() => expect(getBars(container)).toHaveLength(data.length));
    const bars = getBars(container);
    const measured = bars.map(bar => jest.spyOn(bar, 'getBoundingClientRect'));

    for (let focused = bars.length - 1; focused >= 0; focused--) {
      // Without callout data the label of a bar is its x value and its y value.
      const point = data.find(item => bars[focused].getAttribute('aria-label') === `${item.x}. ${item.y}.`)!;
      measured.forEach(spy => spy.mockClear());
      fireEvent.focus(bars[focused]);
      await waitFor(() => expect(calloutText()).toContain(point.legend));
      await waitFor(() => expect(measured[focused]).toHaveBeenCalled());
      measured.forEach((spy, index) => {
        if (index !== focused) {
          expect(spy).not.toHaveBeenCalled();
        }
      });
    }
  };

  test('Should move the callout to a focused bar that the pointer was on before', async () => {
    const data = [
      { x: 10, y: 'Mon', legend: 'Rooms Mon' },
      { x: 20, y: 'Tue', legend: 'Rooms Tue' },
    ];
    const { container } = render(<HorizontalBarChartWithAxis data={data} calloutProps={{ doNotLayer: true }} />);
    await waitFor(() => expect(getBars(container)).toHaveLength(data.length));
    const bars = getBars(container);

    fireEvent.mouseOver(bars[1]);
    fireEvent.focus(bars[0]);
    await waitFor(() => expect(calloutText()).toContain('Rooms Mon'));
    fireEvent.focus(bars[1]);
    await waitFor(() => expect(calloutText()).toContain('Rooms Tue'));
  });

  test('Should place the callout at the focused bar with a string y axis', async () => {
    await expectCalloutAtEachFocusedBar([
      { x: 10, y: 'Mon', legend: 'Rooms Mon' },
      { x: 20, y: 'Tue', legend: 'Rooms Tue' },
      { x: 30, y: 'Wed', legend: 'Rooms Wed' },
    ]);
  });

  test('Should place the callout at the focused bar with a numeric y axis', async () => {
    await expectCalloutAtEachFocusedBar([
      { x: 10, y: 1000, legend: 'Rooms 1000' },
      { x: 20, y: 2000, legend: 'Rooms 2000' },
      { x: 30, y: 3000, legend: 'Rooms 3000' },
    ]);
  });

  test('Should place the callout at the focused bar when a row has more than one bar', async () => {
    await expectCalloutAtEachFocusedBar([
      { x: 10, y: 'Mon', legend: 'Rooms Mon' },
      { x: 5, y: 'Mon', legend: 'Suites Mon' },
      { x: 20, y: 'Tue', legend: 'Rooms Tue' },
      { x: 8, y: 'Tue', legend: 'Suites Tue' },
    ]);
  });
});

describe('Horizontal bar chart with axis - Subcomponent Labels', () => {
  testWithWait(
    'Should render the bars with labels hidden',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, hideLabels: true },
    container => {
      // Assert
      expect(getByClass(container, /barLabel/i)).toHaveLength(0);
    },
  );
});

runTest('Skip - Horizontal bar chart with axis - Subcomponent Labels', () => {
  testWithWait(
    'Should expand y axis label when showYAxisLables is true',
    HorizontalBarChartWithAxis,
    { data: chartPointsWithStringYAxisHBCWA, showYAxisLables: true },
    async container => {
      await new Promise(resolve => setTimeout(resolve));
      // Assert
      expect(screen.queryByText('String One')).not.toBeNull();
      expect(screen.queryByText('String Two')).not.toBeNull();
    },
  );

  testWithWait(
    'Should reduce the opacity of the other bars on mouse over a bar legend',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA },
    async container => {
      const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      fireEvent.mouseOver(legends[0]);
      await new Promise(resolve => setTimeout(resolve));
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      // Assert
      expect(bars).toHaveLength(4);
      expect(bars[0]).toHaveStyle('opacity: 0.1');
      expect(bars[1]).toHaveStyle('opacity: 0.1');
      expect(bars[2]).toHaveStyle('opacity: 0.1');
      expect(bars[3]).not.toHaveAttribute('opacity');
    },
  );

  testWithWait(
    'Should reset the opacity of the bars on mouse leave a bar legend',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA },
    async container => {
      // Arrange
      const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      fireEvent.mouseOver(legends![0]);
      await new Promise(resolve => setTimeout(resolve));
      fireEvent.mouseLeave(legends![0]);
      await new Promise(resolve => setTimeout(resolve));
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      // Assert
      expect(bars[0]).not.toHaveAttribute('opacity');
      expect(bars[1]).not.toHaveAttribute('opacity');
      expect(bars[2]).not.toHaveAttribute('opacity');
      expect(bars[3]).not.toHaveAttribute('opacity');
    },
  );

  testWithWait(
    'Should show the callout with axis tooltip data',
    HorizontalBarChartWithAxis,
    { data: chartPointsWithAxisToolTipHBCWA, calloutProps: { doNotLayer: true } },
    async container => {
      // Arrange
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      fireEvent.mouseOver(bars[0]);
      await new Promise(resolve => setTimeout(resolve));
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
      expect(getByClass(container, /calloutDateTimeContainer/i)).toBeDefined();
      const xAxisCallOutData = getByClass(container, /calloutContentX/i);
      expect(xAxisCallOutData).toBeDefined();
      expect(xAxisCallOutData[0].textContent).toEqual('5000 ');
      const yAxisCallOutData = getByClass(container, /calloutContentY/i);
      expect(yAxisCallOutData).toBeDefined();
      expect(yAxisCallOutData[0].textContent).toEqual('2,000');
    },
  );

  testWithWait(
    'Should show the callout with string yaxis tooltip data',
    HorizontalBarChartWithAxis,
    { data: chartPointsWithStringYAxisHBCWA, calloutProps: { doNotLayer: true } },
    async container => {
      // Arrange
      const bars = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      fireEvent.mouseOver(bars[0]);
      await new Promise(resolve => setTimeout(resolve));
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
      expect(getByClass(container, /calloutDateTimeContainer/i)).toBeDefined();
      const xAxisCallOutData = getByClass(container, /calloutContentX/i);
      expect(xAxisCallOutData).toBeDefined();
      expect(xAxisCallOutData[0].textContent).toEqual('String One ');
      const yAxisCallOutData = getByClass(container, /calloutContentY/i);
      expect(yAxisCallOutData).toBeDefined();
      expect(yAxisCallOutData[0].textContent).toEqual('1,000');
    },
  );

  testWithWait(
    'Should show y axis label tooltip when showYAxisLablesTooltip is true',
    HorizontalBarChartWithAxis,
    { data: chartPointsWithStringYAxisHBCWA, showYAxisLablesTooltip: true },
    async container => {
      await new Promise(resolve => setTimeout(resolve));
      // Assert
      const tickLabels = container.querySelectorAll('tspan');
      expect(tickLabels).toHaveLength(4);
      expect(tickLabels[0].textContent).toEqual('Stri...');
    },
  );
});

describe('Horizontal bar chart with axis - Screen resolution', () => {
  beforeEach(() => {
    updateChartWidthAndHeight();
    jest.spyOn(global.Math, 'random').mockReturnValue(0.1);
  });

  afterEach(() => {
    jest.spyOn(global.Math, 'random').mockRestore();
    sharedAfterEach();
  });

  testWithWait(
    'Should remain unchanged on zoom in',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, width: 300, height: 300 },
    container => {
      global.innerWidth = window.innerWidth / 2;
      global.innerHeight = window.innerHeight / 2;
      act(() => {
        global.dispatchEvent(new Event('resize'));
      });
      // Assert
      expect(container).toMatchSnapshot();
    },
  );

  testWithWait(
    'Should remain unchanged on zoom out',
    HorizontalBarChartWithAxis,
    { data: chartPointsHBCWA, width: 300, height: 300 },
    container => {
      global.innerWidth = window.innerWidth * 2;
      global.innerHeight = window.innerHeight * 2;
      act(() => {
        global.dispatchEvent(new Event('resize'));
      });
      // Assert
      expect(container).toMatchSnapshot();
    },
  );
});

describe('Horizontal bar chart with axis - Theme', () => {
  beforeEach(() => {
    updateChartWidthAndHeight();
  });
  afterEach(sharedAfterEach);

  test('Should reflect theme change', () => {
    // Arrange
    const { container } = render(
      <ThemeProvider theme={DarkTheme}>
        <HorizontalBarChartWithAxis culture={window.navigator.language} data={chartPointsHBCWA} />
      </ThemeProvider>,
    );
    // Assert
    expect(container).toMatchSnapshot();
  });
});

// FIXME: Big snapshot diff after React 18 upgrade
describe.skip('HorizontalBarChartWithAxis - mouse events', () => {
  beforeEach(() => {
    updateChartWidthAndHeight();
  });
  afterEach(sharedAfterEach);

  testWithWait(
    'Should render callout correctly on mouseover',
    HorizontalBarChartWithAxis,
    { data: pointsHBCWA, calloutProps: { doNotLayer: true } },
    container => {
      const bars = container.querySelectorAll('rect');
      fireEvent.mouseOver(bars[1]);
      expect(container).toMatchSnapshot();
    },
  );
});

describe('Horizontal Bar Chart With Axis - axe-core', () => {
  test('Should pass accessibility tests', async () => {
    const { container } = render(<HorizontalBarChartWithAxis data={pointsHBCWA} />);
    let axeResults;
    await act(async () => {
      axeResults = await axe(container);
    });
    expect(axeResults).toHaveNoViolations();
  });
});
