import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import type { CustomizedCalloutData, LineChartPoints } from './index';
import { AreaChart } from './index';
import { getByClass, getById, testWithWait, testWithoutWait } from '../../utilities/TestUtility.test';
import { axe, toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

const originalRAF = window.requestAnimationFrame;
const originalGetComputedStyle = window.getComputedStyle;
const originalGetBoundingClientRect = window.Element.prototype.getBoundingClientRect;

function updateChartWidthAndHeight() {
  jest.useFakeTimers();
  Object.defineProperty(window, 'requestAnimationFrame', {
    writable: true,
    value: (callback: FrameRequestCallback) => callback(0),
  });
  window.Element.prototype.getBoundingClientRect = jest.fn().mockReturnValue({
    bottom: 44,
    height: 50,
    left: 10,
    right: 35.67,
    top: 20,
    width: 650,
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

function sharedAfterEach() {
  jest.useRealTimers();
  window.requestAnimationFrame = originalRAF;
  window.Element.prototype.getBoundingClientRect = originalGetBoundingClientRect;
  window.getComputedStyle = originalGetComputedStyle;
}

const chart1Points = [
  {
    x: 20,
    y: 9,
  },
  {
    x: 25,
    y: 14,
  },
  {
    x: 30,
    y: 14,
  },
  {
    x: 35,
    y: 23,
  },
  {
    x: 40,
    y: 20,
  },
  {
    x: 45,
    y: 31,
  },
  {
    x: 50,
    y: 29,
  },
  {
    x: 55,
    y: 27,
  },
  {
    x: 60,
    y: 37,
  },
  {
    x: 65,
    y: 51,
  },
];

const chart2Points = [
  {
    x: 20,
    y: 21,
  },
  {
    x: 25,
    y: 25,
  },
  {
    x: 30,
    y: 10,
  },
  {
    x: 35,
    y: 10,
  },
  {
    x: 40,
    y: 14,
  },
  {
    x: 45,
    y: 18,
  },
  {
    x: 50,
    y: 9,
  },
  {
    x: 55,
    y: 23,
  },
  {
    x: 60,
    y: 7,
  },
  {
    x: 65,
    y: 55,
  },
];

const chart3Points = [
  {
    x: 20,
    y: 30,
  },
  {
    x: 25,
    y: 35,
  },
  {
    x: 30,
    y: 33,
  },
  {
    x: 35,
    y: 40,
  },
  {
    x: 40,
    y: 10,
  },
  {
    x: 45,
    y: 40,
  },
  {
    x: 50,
    y: 34,
  },
  {
    x: 55,
    y: 40,
  },
  {
    x: 60,
    y: 60,
  },
  {
    x: 65,
    y: 40,
  },
];

const chartPoints = [
  {
    legend: 'legend1',
    data: chart1Points,
    color: 'green',
  },
  {
    legend: 'legend2',
    data: chart2Points,
    color: 'yellow',
  },
  {
    legend: 'legend3',
    data: chart3Points,
    color: 'blue',
  },
];

const chartData = {
  chartTitle: 'Area chart multiple example',
  lineChartData: chartPoints,
};

const chart1PointsWithDate = [
  {
    x: new Date('01/06/2018'),
    y: 5,
  },
  {
    x: new Date('01/08/2018'),
    y: 16,
  },
  {
    x: new Date('01/16/2018'),
    y: 6,
  },
  {
    x: new Date('02/06/2018'),
    y: 30,
  },
  {
    x: new Date('02/16/2018'),
    y: 10,
  },
];

const chart2PointsWithDate = [
  {
    x: new Date('01/06/2018'),
    y: 10,
  },
  {
    x: new Date('01/08/2018'),
    y: 33,
  },
  {
    x: new Date('01/16/2018'),
    y: 21,
  },
  {
    x: new Date('02/06/2018'),
    y: 44,
  },
  {
    x: new Date('02/16/2018'),
    y: 22,
  },
];

const chartPointsWithDate = [
  {
    legend: 'legend1',
    data: chart1PointsWithDate,
    color: '#0099BC',
    opacity: 0.7,
    lineOptions: {
      strokeWidth: 2,
      strokeDasharray: '5 5',
    },
  },
  {
    legend: 'legend2',
    data: chart2PointsWithDate,
    color: '#77004D',
    opacity: 0.8,
    lineOptions: {
      strokeWidth: 5,
      stroke: '#002050',
    },
  },
];

const negativeChart1Points = [
  {
    x: 20,
    y: -9,
  },
  {
    x: 25,
    y: -14,
  },
  {
    x: 30,
    y: -14,
  },
  {
    x: 35,
    y: -23,
  },
  {
    x: 40,
    y: -20,
  },
  {
    x: 45,
    y: -31,
  },
  {
    x: 50,
    y: -29,
  },
  {
    x: 55,
    y: -27,
  },
  {
    x: 60,
    y: -37,
  },
  {
    x: 65,
    y: -51,
  },
];

const negativeChart2Points = [
  {
    x: 20,
    y: -21,
  },
  {
    x: 25,
    y: -25,
  },
  {
    x: 30,
    y: -10,
  },
  {
    x: 35,
    y: -10,
  },
  {
    x: 40,
    y: -14,
  },
  {
    x: 45,
    y: -18,
  },
  {
    x: 50,
    y: -9,
  },
  {
    x: 55,
    y: -23,
  },
  {
    x: 60,
    y: -7,
  },
  {
    x: 65,
    y: -55,
  },
];

const negativeChart3Points = [
  {
    x: 20,
    y: -30,
  },
  {
    x: 25,
    y: -35,
  },
  {
    x: 30,
    y: -33,
  },
  {
    x: 35,
    y: -40,
  },
  {
    x: 40,
    y: -10,
  },
  {
    x: 45,
    y: -40,
  },
  {
    x: 50,
    y: -34,
  },
  {
    x: 55,
    y: -40,
  },
  {
    x: 60,
    y: -60,
  },
  {
    x: 65,
    y: -40,
  },
];

const negativeChartPoints = [
  {
    legend: 'legend1',
    data: negativeChart1Points,
    color: 'green',
  },
  {
    legend: 'legend2',
    data: negativeChart2Points,
    color: 'yellow',
  },
  {
    legend: 'legend3',
    data: negativeChart3Points,
    color: 'blue',
  },
];

const negativeChartData = {
  chartTitle: 'Area chart multiple negative y value example',
  lineChartData: negativeChartPoints,
};

const chartDataWithDates = {
  chartTitle: 'Area chart styled example',
  lineChartData: chartPointsWithDate,
  pointOptions: { r: 10, strokeWidth: 3, opacity: 1, stroke: '#002050' },
  pointLineOptions: { strokeWidth: 2, strokeDasharray: '10 10', stroke: '#002050' },
};

const secondaryYScalePoints = [{ yMaxValue: 50000, yMinValue: 10000 }];

describe('Area chart rendering', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);

  testWithoutWait(
    'Should render the area chart with numeric x-axis data',
    AreaChart,
    { data: chartData },
    container => {
      expect(container).toMatchSnapshot();
    },
  );

  testWithoutWait(
    'Should render the Area chart with secondary Y axis',
    AreaChart,
    { data: chartData, secondaryYScaleOptions: secondaryYScalePoints },
    container => {
      // Assert
      expect(getById(container, /yAxisGElementSecondarychart_/i)).toBeDefined();
      expect(container).toMatchSnapshot();
    },
  );

  testWithoutWait(
    'Should render the Area Chart with negative y values',
    AreaChart,
    { data: negativeChartData, supportNegativeData: true },
    container => {
      //Asset
      expect(container).toMatchSnapshot();
    },
  );

  testWithoutWait(
    'Should render the Area Chart with tozeroy mode',
    AreaChart,
    { data: chartData, mode: 'tozeroy' },
    container => {
      //Asset
      expect(container).toMatchSnapshot();
    },
  );
});

describe.skip('Area chart rendering with date x-axis data', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);

  testWithoutWait(
    `Should render the area chart with date x-axis data`,
    AreaChart,
    { data: chartDataWithDates },
    container => {
      expect(container).toMatchSnapshot();
    },
  );
});

describe('Area chart - Subcomponent Area', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);
  testWithoutWait('Should render the Areas with the specified colors', AreaChart, { data: chartData }, container => {
    const areas = getById(container, /graph-areaChart/i);
    // Assert
    expect(areas[0].getAttribute('fill')).toEqual('green');
    expect(areas[1].getAttribute('fill')).toEqual('yellow');
    expect(areas[2].getAttribute('fill')).toEqual('blue');
  });
});

describe('Area chart - Subcomponent legend', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);
  testWithoutWait(
    'Should highlight the corresponding Area on mouse over on legends',
    AreaChart,
    { data: chartData },
    container => {
      const legend = screen.queryByText('legend1');
      expect(legend).toBeDefined();
      fireEvent.mouseOver(legend!);
      // Assert
      const areas = getById(container, /graph-areaChart/i);
      expect(areas[0].getAttribute('fill-opacity')).toEqual('0.7');
      expect(areas[1].getAttribute('fill-opacity')).toEqual('0.1');
      expect(areas[2].getAttribute('fill-opacity')).toEqual('0.1');
    },
  );

  testWithoutWait(
    'Should reduce opacity of the other lines in Area chat and opacity should be zero for selected Area',
    AreaChart,
    { data: chartData },
    container => {
      const legend = screen.queryByText('legend1');
      expect(legend).toBeDefined();
      fireEvent.mouseOver(legend!);
      // Assert
      const areaLines = getById(container, /line-areaChart/i);
      expect(areaLines[0].getAttribute('opacity')).toEqual('0');
      expect(areaLines[1].getAttribute('opacity')).toEqual('0.1');
      expect(areaLines[2].getAttribute('opacity')).toEqual('0.1');
    },
  );

  testWithoutWait(
    'Should highlight the corresponding Legend on mouse over on legends',
    AreaChart,
    { data: chartData },
    container => {
      const legend1 = screen.queryByText('legend1');
      expect(legend1).toBeDefined();
      fireEvent.mouseOver(legend1!);
      // Assert
      expect(screen.queryByText('legend2')).toHaveStyle('opacity: 0.67');
    },
  );

  testWithoutWait(
    'Should select legend on single mouse click on legends',
    AreaChart,
    { data: chartData, hideLegend: false },
    container => {
      const legend = screen.queryByText('legend1');
      expect(legend).toBeDefined();
      fireEvent.click(legend!);
      // Assert
      expect(getById(container, /graph-areaChart/i)[1]).toHaveAttribute('fill-opacity', '0.1');
      const firstLegend = screen.queryByText('legend1')?.closest('button');
      expect(firstLegend).toHaveAttribute('aria-selected', 'true');
    },
  );

  testWithoutWait(
    'Should deselect legend on double mouse click on legends',
    AreaChart,
    { data: chartData, hideLegend: false },
    container => {
      const legend = screen.queryByText('legend1');
      expect(legend).toBeDefined();

      //single click on first legend
      fireEvent.click(legend!);
      expect(getById(container, /graph-areaChart/i)[1]).toHaveAttribute('fill-opacity', '0.1');
      const firstLegend = screen.queryByText('legend1')?.closest('button');
      expect(firstLegend).toHaveAttribute('aria-selected', 'true');
      // double click on same first legend
      fireEvent.click(legend!);
      // Assert
      expect(firstLegend).toHaveAttribute('aria-selected', 'false');
    },
  );

  testWithoutWait(
    'Should select multiple legends on single mouse click on legends',
    AreaChart,
    { data: chartData, legendProps: { canSelectMultipleLegends: true } },
    container => {
      const legend1 = screen.queryByText('legend1')?.closest('button');
      expect(legend1).toBeDefined();
      const legend2 = screen.queryByText('legend2')?.closest('button');
      expect(legend2).toBeDefined();

      fireEvent.click(legend1!);
      fireEvent.click(legend2!);

      // Assert
      expect(legend1).toHaveAttribute('aria-selected', 'true');
      expect(legend2).toHaveAttribute('aria-selected', 'true');
      expect(getById(container, /graph-areaChart/i)[0]).toHaveAttribute('fill-opacity', '0.7');
      expect(getById(container, /graph-areaChart/i)[1]).toHaveAttribute('fill-opacity', '0.7');
      expect(getById(container, /graph-areaChart/i)[2]).toHaveAttribute('fill-opacity', '0.1');
    },
  );
});

describe('Screen resolution', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);

  testWithWait(
    'Should remain unchanged on zoom in',
    AreaChart,
    { data: chartData, rotateXAxisLables: true, width: 300, height: 300 },
    container => {
      // Arrange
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
    AreaChart,
    { data: chartData, rotateXAxisLables: true, width: 300, height: 300 },
    container => {
      // Arrange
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

describe('AreaChart - Accessibility tests', () => {
  test('Should pass accessibility tests', async () => {
    const { container } = render(<AreaChart data={chartData} />);
    let axeResults;
    await act(async () => {
      axeResults = await axe(container);
    });
    expect(axeResults).toHaveNoViolations();
  });
});

const emptyPoint = [
  {
    legend: 'metaData1',
    data: [],
    color: 'red',
  },
];
export const emptyChartPoints = {
  chartTitle: 'EmptyAreaChart',
  lineChartData: emptyPoint,
};

const singlePoint = [
  {
    legend: 'metaData1',
    data: [{ x: 20, y: 50 }],
    color: 'red',
  },
];
const singleChartPoint = {
  chartTitle: 'AreaChart',
  lineChartData: singlePoint,
};

const points: LineChartPoints[] = [
  {
    legend: 'metaData1',
    data: [
      { x: 20, y: 50 },
      { x: 40, y: 80 },
    ],
    color: 'red',
  },
];

describe('AreaChart snapShot testing', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);
  it('renders Areachart correctly', async () => {
    const wrapper = render(<AreaChart data={chartData} />);
    expect(wrapper).toMatchSnapshot();
  });

  it('renders hideLegend correctly', async () => {
    const wrapper = render(<AreaChart data={chartData} hideLegend={true} />);
    expect(wrapper).toMatchSnapshot();
  });

  it('renders hideTooltip correctly', async () => {
    const wrapper = render(<AreaChart data={chartData} hideTooltip={true} />);
    expect(wrapper).toMatchSnapshot();
  });

  it('renders enabledLegendsWrapLines correctly', async () => {
    const wrapper = render(<AreaChart data={chartData} enabledLegendsWrapLines={true} />);
    expect(wrapper).toMatchSnapshot();
  });

  it('renders yAxisTickFormat correctly', async () => {
    const wrapper = render(<AreaChart data={chartData} yAxisTickFormat={'.1f'} />);
    expect(wrapper).toMatchSnapshot();
  });

  it('renders Areachart with single point correctly', async () => {
    const wrapper = render(<AreaChart data={singleChartPoint} />);
    expect(wrapper).toMatchSnapshot();
  });

  it('Should render with default colors when line color is not provided', async () => {
    const lineColor = points[0].color;
    delete points[0].color;
    const wrapper = render(<AreaChart data={{ chartTitle: 'AreaChart', lineChartData: chartPoints }} />);
    expect(wrapper).toMatchSnapshot();
    points[0].color = lineColor;
  });

  it('Should not render circles when optimizeLargeData is true', async () => {
    const wrapper = render(<AreaChart data={chartData} optimizeLargeData />);
    expect(wrapper).toMatchSnapshot();
  });

  it('renders showXAxisLablesTooltip correctly', async () => {
    const wrapper = render(<AreaChart data={chartData} showXAxisLablesTooltip={true} />);
    expect(wrapper).toMatchSnapshot();
  });

  it('renders wrapXAxisLables correctly', async () => {
    const mockGetComputedTextLength = jest.fn().mockReturnValue(100);

    // Replace the original method with the mock implementation
    Object.defineProperty(
      Object.getPrototypeOf(document.createElementNS('http://www.w3.org/2000/svg', 'tspan')),
      'getComputedTextLength',
      {
        value: mockGetComputedTextLength,
      },
    );
    const wrapper = render(<AreaChart data={chartData} wrapXAxisLables={true} />);
    expect(wrapper).toMatchSnapshot();
  });
});

describe('AreaChart - basic props', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);
  it('Should not mount legend when hideLegend true ', () => {
    const wrapper = render(<AreaChart data={chartData} hideLegend={true} />);
    const hideLegendDOM = wrapper!.container.querySelectorAll('[class^="legendContainer"]');
    expect(hideLegendDOM!.length).toBe(0);
  });

  it('Should mount legend when hideLegend false ', () => {
    const wrapper = render(<AreaChart data={chartData} />);
    const hideLegendDOM = wrapper!.container.querySelectorAll('[class^="legendContainer"]');
    expect(hideLegendDOM).toBeDefined();
  });
  it('Should mount callout when hideTootip false ', () => {
    const wrapper = render(<AreaChart data={chartData} />);
    const hideLegendDOM = wrapper!.container.querySelectorAll('[class^="ms-Layer"]');
    expect(hideLegendDOM).toBeDefined();
  });
  it('Should not mount callout when hideTootip true ', () => {
    const wrapper = render(<AreaChart data={chartData} hideTooltip={true} />);
    const hideLegendDOM = wrapper!.container.querySelectorAll('[class^="ms-Layer"]');
    expect(hideLegendDOM.length).toBe(0);
  });

  it('Should render onRenderCalloutPerStack ', () => {
    const wrapper = render(
      <AreaChart
        data={chartData}
        onRenderCalloutPerStack={(props: CustomizedCalloutData) =>
          props ? (
            <div className="onRenderCalloutPerStack">
              <p>Custom Callout Content</p>
            </div>
          ) : null
        }
      />,
    );
    const renderedDOM = wrapper!.container.getElementsByClassName('.onRenderCalloutPerStack');
    expect(renderedDOM).toBeDefined();
  });
  it('Should not render onRenderCalloutPerStack ', () => {
    const wrapper = render(<AreaChart data={chartData} />);
    const renderedDOM = wrapper!.container.getElementsByClassName('.onRenderCalloutPerStack');
    expect(renderedDOM!.length).toBe(0);
  });

  it('Should render onRenderCalloutPerDataPoint ', () => {
    const wrapper = render(
      <AreaChart
        data={chartData}
        onRenderCalloutPerDataPoint={(props: CustomizedCalloutData) =>
          props ? (
            <div className="onRenderCalloutPerDataPoint">
              <p>Custom Callout Content</p>
            </div>
          ) : null
        }
      />,
    );
    const renderedDOM = wrapper!.container.getElementsByClassName('.onRenderCalloutPerDataPoint');
    expect(renderedDOM).toBeDefined();
  });

  it('Should not render onRenderCalloutPerDataPoint ', () => {
    const wrapper = render(<AreaChart data={chartData} />);
    const renderedDOM = wrapper!.container.getElementsByClassName('.onRenderCalloutPerDataPoint');
    expect(renderedDOM!.length).toBe(0);
  });
});

describe('Render calling with respective to props', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);
  it('No prop changes', () => {
    const props = {
      data: { chartTitle: 'AreaChart', lineChartData: chartPoints },
      height: 300,
      width: 600,
    };
    const { rerender, container } = render(<AreaChart {...props} />);
    const htmlBefore = container.innerHTML;
    rerender(<AreaChart {...props} />);
    const htmlAfter = container.innerHTML;
    expect(htmlAfter).toBe(htmlBefore);
  });

  it('prop changes', () => {
    const props = {
      data: { chartTitle: 'AreaChart', lineChartData: chartPoints },
      height: 300,
      width: 600,
      hideLegend: true,
    };
    const { rerender, container } = render(<AreaChart {...props} />);
    const htmlBefore = container.innerHTML;
    rerender(<AreaChart {...props} hideLegend={false} />);
    const htmlAfter = container.innerHTML;
    expect(htmlAfter).not.toBe(htmlBefore);
  });
});

describe('AreaChart - mouse events', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);
  it('Should render callout correctly on mouseover', () => {
    const wrapper = render(<AreaChart data={chartData} />);
    const bars = wrapper.container.querySelectorAll('rect');
    fireEvent.mouseOver(bars[0]);
    expect(wrapper).toMatchSnapshot();
  });

  it.skip('Should render callout correctly on mousemove', () => {
    global.ResizeObserver = class ResizeObserver {
      public observe() {
        // do nothing
      }
      public unobserve() {
        // do nothing
      }
      public disconnect() {
        // do nothing
      }
    };

    const wrapper = render(<AreaChart data={chartData} />);
    const bars = wrapper.container.querySelectorAll('rect');
    fireEvent.mouseMove(bars[0], { clientX: 40, clientY: 0 });
    const html1 = wrapper.container.innerHTML;
    fireEvent.mouseMove(bars[0], { clientX: -80, clientY: 0 });
    const html2 = wrapper.container.innerHTML;
    expect(html1).not.toBe(html2);
  });

  it('Should render customized callout on mouseover', () => {
    const wrapper = render(
      <AreaChart
        data={chartData}
        onRenderCalloutPerDataPoint={(props: CustomizedCalloutData) =>
          props ? (
            <div>
              <pre>{JSON.stringify(props, null, 2)}</pre>
            </div>
          ) : null
        }
      />,
    );

    const bars = wrapper.container.querySelectorAll('rect');
    fireEvent.mouseOver(bars[0]);
    expect(wrapper).toMatchSnapshot();
  });

  it('Should render customized callout per stack on mouseover', () => {
    const wrapper = render(
      <AreaChart
        data={chartData}
        onRenderCalloutPerStack={(props: CustomizedCalloutData) =>
          props ? (
            <div>
              <pre>{JSON.stringify(props, null, 2)}</pre>
            </div>
          ) : null
        }
      />,
    );
    const bars = wrapper.container.querySelectorAll('rect');
    fireEvent.mouseOver(bars[0]);
    expect(wrapper).toMatchSnapshot();
  });
});

describe('Render empty chart aria label div when chart is empty', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);
  it('No empty chart aria label div rendered', () => {
    const wrapper = render(<AreaChart data={chartData} />);
    const renderedDOM = wrapper!.container.querySelectorAll('[aria-label="Graph has no data to display"]');
    expect(renderedDOM!.length).toBe(0);
  });

  it('Empty chart aria label div rendered', () => {
    const wrapper = render(<AreaChart data={emptyChartPoints} />);
    const renderedDOM = wrapper!.container.querySelectorAll('[aria-label="Graph has no data to display"]');
    expect(renderedDOM!.length).toBe(1);
  });
});

describe('Area chart rendering with duplicate values', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);

  testWithoutWait(
    'Should render duplicate "__proto__" x-axis values',
    AreaChart,
    {
      data: {
        chartTitle: 'Prototype pollution regression',
        lineChartData: [
          {
            legend: 'Series 1',
            data: [
              { x: '__proto__', y: 10 },
              { x: '__proto__', y: 20 },
            ],
          },
        ],
      },
    },
    container => {
      expect(getById(container, /circle/i)).toHaveLength(2);
    },
  );

  testWithoutWait(
    'Should return the correct dataset for duplicate values',
    AreaChart,
    {
      data: {
        chartTitle: 'Area chart duplicate values example',
        lineChartData: [
          {
            legend: 'Legend 1',
            data: [
              { x: 1, y: 10 },
              { x: 2, y: 20 },
              { x: 2, y: 30 },
              { x: 3, y: 40 },
            ],
          },
        ],
      },
    },
    container => {
      const points = getById(container, /circle/i);
      expect(points).toHaveLength(4);
      console.log(points);
      expect(points[0].getAttribute('aria-label')).toMatchSnapshot();
      expect(points[1].getAttribute('aria-label')).toMatchSnapshot();
      expect(points[2].getAttribute('aria-label')).toMatchSnapshot();
      expect(points[3].getAttribute('aria-label')).toMatchSnapshot();
    },
  );
});

describe('AreaChart - series with different x values', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);

  const day = (d: number) => new Date(2026, 11, d);
  const getData = () => ({
    lineChartData: [
      {
        legend: 'first',
        data: [
          { x: day(20), y: 1 },
          { x: day(24), y: 2 },
        ],
      },
      {
        legend: 'second',
        data: [
          { x: day(22), y: 3 },
          { x: day(24), y: 4 },
        ],
      },
    ],
  });
  const paths = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('path[id*="areaChart"]'), path => path.getAttribute('d'));
  const names = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('circle[role="option"]'), circle => circle.getAttribute('aria-label'));

  it('should draw the dates when the locale writes the day first', () => {
    const toLocaleString = Date.prototype.toLocaleString;
    const spy = jest.spyOn(Date.prototype, 'toLocaleString').mockImplementation(function (this: Date) {
      return toLocaleString.call(this, 'en-GB');
    });
    const { container } = render(<AreaChart data={getData()} />);
    spy.mockRestore();

    expect(paths(container)).toHaveLength(4);
    expect(paths(container).join()).not.toContain('NaN');
  });

  it('should not add points to the data of the app', () => {
    const data = getData();
    render(<AreaChart data={data} />);

    expect(data.lineChartData.map(line => line.data.length)).toEqual([2, 2]);
  });

  it('should name every point and show the popover of a filled one, from the first render on', () => {
    const { container } = render(<AreaChart data={getData()} />);
    expect(names(container)).toHaveLength(6);
    expect(names(container)).not.toContain(null);

    // The second point of the first series is on a date that only the second series has
    fireEvent.focus(container.querySelectorAll('circle[role="option"]')[1]);
    const callout = getByClass(container, /calloutContentRoot/i)[0];
    expect(callout).toHaveTextContent(day(22).toLocaleDateString('en-US'));
  });

  it('should treat dates within the same second as one x value', () => {
    const series = (legend: string, ms: number) => ({
      legend,
      data: [0, 1, 2].map(minute => ({ x: new Date(2026, 11, 20, 0, minute, 0, ms), y: 1 })),
    });
    const { container } = render(<AreaChart data={{ lineChartData: [series('first', 120), series('second', 480)] }} />);

    expect(names(container)).toHaveLength(6);
  });

  it('should render with an invalid date', () => {
    const data = {
      lineChartData: [{ legend: 'a', data: [day(20), new Date('bad'), day(22)].map(x => ({ x, y: 1 })) }],
    };
    const { container } = render(<AreaChart data={data} />);

    expect(names(container)).toHaveLength(3);
  });

  it('should keep the order of dates around 1970 with enablePerfOptimization', () => {
    const data = { lineChartData: [{ legend: 'a', data: [-2000, 2000].map(ms => ({ x: new Date(ms), y: 1 })) }] };
    const { container } = render(<AreaChart data={data} enablePerfOptimization />);
    const [first, second] = Array.from(container.querySelectorAll('circle[role="option"]'), c => c.getAttribute('cx'));

    expect(Number(first)).toBeLessThan(Number(second));
  });
});

describe('AreaChart - the data of a drawn point', () => {
  beforeEach(updateChartWidthAndHeight);
  afterEach(sharedAfterEach);

  // Every point has a name of its own, and reports it on click
  const series = (legend: string, xs: number[], onClick: (id: string) => void) => ({
    legend,
    data: xs.map((x, i) => ({
      x,
      y: (legend === 'a' ? 100 : 200) + i,
      onDataPointClick: () => onClick(legend + x),
      callOutAccessibilityData: { ariaLabel: legend + x },
    })),
  });
  // The circles of one series from left to right
  const circles = (container: HTMLElement, index: number) =>
    Array.from(container.querySelectorAll('g[role="listbox"]')[index].querySelectorAll('circle')).sort(
      (a, b) => Number(a.getAttribute('cx')) - Number(b.getAttribute('cx')),
    );
  const name = (circle: Element) => circle.getAttribute('aria-label');

  it('should name, click and focus the point that is drawn with enablePerfOptimization', () => {
    const onClick = jest.fn();
    const data = { lineChartData: [series('a', [0.5, 2], onClick), series('b', [1, 2], onClick)] };
    const { container } = render(<AreaChart data={data} enablePerfOptimization />);
    const [half, one, two] = circles(container, 0);

    expect([name(half), name(two)]).toEqual(['a0.5', 'a2']);
    expect(name(one)).toContain(', 0.');

    userEvent.click(half);
    userEvent.click(two);
    expect(onClick.mock.calls).toEqual([['a0.5'], ['a2']]);

    fireEvent.blur(two);
    fireEvent.focus(half);
    expect(getByClass(container, /calloutContentRoot/i)[0]).toHaveTextContent('100');
  });

  it('should find the data of a series that lists the x values in another order', () => {
    const data = { lineChartData: [series('a', [1, 2, 3], jest.fn()), series('b', [3, 1, 2], jest.fn())] };
    const { container } = render(<AreaChart data={data} />);

    expect(circles(container, 1).map(name)).toEqual(['b1', 'b2', 'b3']);
  });

  it('should find the data of the point near the pointer with optimizeLargeData', () => {
    const onClick = jest.fn();
    const data = { lineChartData: [series('a', [1, 2, 3], onClick), series('b', [3, 1, 2], onClick)] };
    const { container } = render(<AreaChart data={data} optimizeLargeData />);

    fireEvent.mouseMove(container.querySelector('rect[id^="rectangle"]')!, { clientX: 0, clientY: 0 });
    const shown = container.querySelectorAll('circle[id^="circle"]');
    expect(shown).toHaveLength(2);
    fireEvent.click(shown[1]);

    // The second series has its point for x=1 in the middle of its data
    expect(onClick.mock.calls).toEqual([['b1']]);
  });
});
