/* eslint-disable @typescript-eslint/no-explicit-any */
import * as React from 'react';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DefaultPalette, resetIds } from '@fluentui/react';
import { VerticalBarChart } from './VerticalBarChart';
import { VerticalBarChartBase } from './VerticalBarChart.base';
import { DarkTheme } from '@fluentui/theme-samples';
import { ThemeProvider } from '@fluentui/react';
import {
  forEachTimezone,
  getByClass,
  getById,
  isTimezoneSet,
  testScreenResolutionChanges,
  testWithWait,
  testWithoutWait,
} from '../../utilities/TestUtility.test';
import { IVerticalBarChartProps } from './VerticalBarChart.types';
import { IVerticalBarChartDataPoint } from '../../index';
import { allNegativeChartPointsVBC, chartPointsVBC, negativeChartPointsVBC } from '../../utilities/test-data';
import { axe, toHaveNoViolations } from 'jest-axe';
const { Timezone } = require('../../../scripts/constants');
const env = require('../../../config/tests');

expect.extend(toHaveNoViolations);

beforeEach(() => {
  // When adding a new snapshot test, it's observed that other snapshots may fail due to
  // components sharing a common global counter for IDs. To prevent this from happening,
  // we should reset the IDs before each test execution.
  resetIds();
});

const originalRAF = window.requestAnimationFrame;

function sharedBeforeEach() {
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
  // Run the fake timers that are still pending first. Under React 17 the scheduler can be waiting on one of them,
  // and if it is dropped, work that later tests give React, such as showing the lazily loaded callout content,
  // never runs.
  act(() => {
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
  window.requestAnimationFrame = originalRAF;
}

const pointsWithLine = [
  {
    x: 0,
    y: 10000,
    legend: 'Oranges',
    color: DefaultPalette.accent,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '10%',
    lineData: {
      y: 7000,
      yAxisCalloutData: '34%',
    },
  },
  {
    x: 10000,
    y: 50000,
    legend: 'Dogs',
    color: DefaultPalette.blueDark,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '20%',
    lineData: {
      y: 30000,
    },
  },
  {
    x: 25000,
    y: 30000,
    legend: 'Apples',
    color: DefaultPalette.blueMid,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '37%',
    lineData: {
      y: 3000,
      yAxisCalloutData: '43%',
    },
  },
  {
    x: 40000,
    y: 13000,
    legend: 'Bananas',
    color: DefaultPalette.blueLight,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '88%',
  },
  {
    x: 52000,
    y: 43000,
    legend: 'Giraffes',
    color: DefaultPalette.blue,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '71%',
    lineData: {
      y: 30000,
    },
  },
  {
    x: 68000,
    y: 30000,
    legend: 'Cats',
    color: DefaultPalette.blueDark,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '40%',
    lineData: {
      y: 5000,
    },
  },
  {
    x: 80000,
    y: 20000,
    legend: 'Elephants',
    color: DefaultPalette.blue,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '87%',
    lineData: {
      y: 16000,
    },
  },
  {
    x: 92000,
    y: 45000,
    legend: 'Monkeys',
    color: DefaultPalette.blueLight,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '33%',
    lineData: {
      y: 40000,
      yAxisCalloutData: '45%',
    },
  },
];

const datePointsWithLine = [
  {
    x: new Date('2018/01/01'),
    y: 10000,
    legend: 'Oranges',
    color: DefaultPalette.accent,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '10%',
    lineData: {
      y: 7000,
      yAxisCalloutData: '34%',
    },
  },
  {
    x: new Date('2018/03/01'),
    y: 50000,
    legend: 'Dogs',
    color: DefaultPalette.blueDark,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '20%',
    lineData: {
      y: 30000,
    },
  },
  {
    x: new Date('2018/05/01'),
    y: 30000,
    legend: 'Apples',
    color: DefaultPalette.blueMid,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '37%',
    lineData: {
      y: 3000,
      yAxisCalloutData: '43%',
    },
  },
  {
    x: new Date('2018/07/01'),
    y: 13000,
    legend: 'Bananas',
    color: DefaultPalette.blueLight,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '88%',
  },
  {
    x: new Date('2018/09/01'),
    y: 43000,
    legend: 'Giraffes',
    color: DefaultPalette.blue,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '71%',
    lineData: {
      y: 30000,
    },
  },
  {
    x: new Date('2018/11/01'),
    y: 30000,
    legend: 'Cats',
    color: DefaultPalette.blueDark,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '40%',
    lineData: {
      y: 5000,
    },
  },
  {
    x: new Date('2019/02/01'),
    y: 20000,
    legend: 'Elephants',
    color: DefaultPalette.blue,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '87%',
    lineData: {
      y: 16000,
    },
  },
  {
    x: new Date('2019/04/01'),
    y: 45000,
    legend: 'Monkeys',
    color: DefaultPalette.blueLight,
    xAxisCalloutData: '2020/04/30',
    yAxisCalloutData: '33%',
    lineData: {
      y: 40000,
      yAxisCalloutData: '45%',
    },
  },
];

const simplePoints = [
  {
    x: 'This is a medium long label. ',
    y: 3500,
    color: '#627CEF',
  },
  {
    x: 'This is a long label This is a long label',
    y: 2500,
    color: '#C19C00',
  },
  {
    x: 'This label is as long as the previous one',
    y: 1900,
    color: '#E650AF',
  },
  {
    x: 'A short label',
    y: 2800,
    color: '#0E7878',
  },
];

const simpleDatePoints = [
  {
    x: new Date('2019/02/01'),
    y: 3500,
    color: '#627CEF',
  },
  {
    x: new Date('2019/05/01'),
    y: 2500,
    color: '#C19C00',
  },
  {
    x: new Date('2019/08/01'),
    y: 1900,
    color: '#E650AF',
  },
];

const secondaryYScalePoints = [{ yMaxValue: 50000, yMinValue: 10000 }];

describe('Vertical bar chart rendering', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);

  testWithoutWait(
    'Should render the vertical bar chart with numeric x-axis data',
    VerticalBarChart,
    { data: chartPointsVBC },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
  );

  testWithoutWait(
    'Should render the vertical bar chart with string x-axis data',
    VerticalBarChart,
    { data: simplePoints },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
  );

  forEachTimezone((tzName, tzIdentifier) => {
    testWithoutWait(
      `Should render the vertical bar chart with Date x-axis data in ${tzName} timezone`,
      VerticalBarChart,
      { data: simpleDatePoints },
      container => {
        // Assert
        expect(container).toMatchSnapshot();
      },
      undefined,
      undefined,
      !(isTimezoneSet(tzIdentifier) && env === 'TEST'),
    );
  });

  testWithoutWait(
    'Should render the vertical bar chart with formatted Date x-axis data',
    VerticalBarChart,
    {
      data: datePointsWithLine,
      tickFormat: '%m/%d',
      tickValues: [new Date('01-01-2018'), new Date('01-03-2018'), new Date('01-05-2018')],
    },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
    undefined,
    undefined,
    !(isTimezoneSet(Timezone.UTC) && env === 'TEST'),
  );

  testWithoutWait(
    'Should render the vertical bar chart with Date x-axis data when tick Values not given',
    VerticalBarChart,
    {
      data: datePointsWithLine,
      tickFormat: '%m/%d',
    },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
    undefined,
    undefined,
    !(isTimezoneSet(Timezone.UTC) && env === 'TEST'),
  );

  testWithoutWait(
    'Should render the vertical bar chart with Date x-axis data when tick format not given',
    VerticalBarChart,
    {
      data: datePointsWithLine,
      tickValues: [new Date('01-01-2018'), new Date('01-03-2018'), new Date('01-05-2018')],
    },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
    undefined,
    undefined,
    !(isTimezoneSet(Timezone.UTC) && env === 'TEST'),
  );

  testWithoutWait(
    'Should render the vertical bar chart with Date x-axis data when tick values and tick format not given',
    VerticalBarChart,
    {
      data: datePointsWithLine,
    },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
    undefined,
    undefined,
    !(isTimezoneSet(Timezone.UTC) && env === 'TEST'),
  );

  testWithoutWait(
    'Should render the vertical bar chart with secondary Y axis',
    VerticalBarChart,
    { data: chartPointsVBC, secondaryYScaleOptions: secondaryYScalePoints },
    container => {
      // Assert
      expect(getById(container, /yAxisGElementSecondarychart_/i)).toBeDefined();
      expect(container).toMatchSnapshot();
    },
  );

  testWithoutWait(
    'Should render the vertical bar chart with all negative y value bars correctly',
    VerticalBarChart,
    { data: allNegativeChartPointsVBC, supportNegativeData: true },
    container => {
      //Asset
      expect(container).toMatchSnapshot();
    },
  );

  testWithoutWait(
    'should render the vertical bar chart with some positive and some negative y value bars correctly',
    VerticalBarChart,
    { data: negativeChartPointsVBC, supportNegativeData: true },
    container => {
      //Asset
      expect(container).toMatchSnapshot();
    },
  );
});

describe('Vertical bar chart - Subcomponent bar', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);

  testWithWait(
    'Should render the bar with the given width',
    VerticalBarChart,
    { data: chartPointsVBC, barWidth: 100, maxBarWidth: 200 },
    container => {
      // Assert
      const bars = getById(container, /_VBC_bar/i);
      expect(bars).toHaveLength(3);
      expect(bars[0].getAttribute('width')).toEqual('100');
      expect(bars[1].getAttribute('width')).toEqual('100');
      expect(bars[2].getAttribute('width')).toEqual('100');
    },
  );

  test('Should render the bar with the given xAxisInnerPadding and check x attribute differences', async () => {
    // Arrange
    const { container, rerender } = render(
      <VerticalBarChart data={simplePoints} xAxisInnerPadding={0.5} xAxisOuterPadding={0.5} />,
    );

    // Act
    const bars = container.querySelectorAll('rect');
    const x1Iteration1 = parseFloat(bars[0].getAttribute('x') || '0');
    const x2Iteration1 = parseFloat(bars[1].getAttribute('x') || '0');
    const iteration1Diff = x2Iteration1 - x1Iteration1;

    // Re-render with different xAxisInnerPadding
    rerender(<VerticalBarChart data={simplePoints} xAxisInnerPadding={0.75} xAxisOuterPadding={0.5} />);
    const barsUpdated = container.querySelectorAll('rect');
    const x1Iteration2 = parseFloat(barsUpdated[0].getAttribute('x') || '0');
    const x2Iteration2 = parseFloat(barsUpdated[1].getAttribute('x') || '0');
    const iteration2Diff = x2Iteration2 - x1Iteration2;

    // Assert
    expect(iteration1Diff).toBeLessThan(iteration2Diff);
  });

  testWithWait(
    'Should render the bar with the given width with Date X-Axis',
    VerticalBarChart,
    {
      data: simpleDatePoints,
      barWidth: 10,
    },
    async container => {
      // Assert
      const bars = getById(container, /_VBC_bar/i);
      expect(bars).toHaveLength(3);
      expect(bars[0].getAttribute('width')).toEqual('10');
      expect(bars[1].getAttribute('width')).toEqual('10');
      expect(bars[2].getAttribute('width')).toEqual('10');
    },
  );

  testWithWait(
    'Should render the bars with the specified colors',
    VerticalBarChart,
    { data: chartPointsVBC },
    container => {
      // colors mentioned in the data points itself
      // Assert
      const bars = getById(container, /_VBC_bar/i);
      expect(bars[0].getAttribute('fill')).toEqual('#0078d4');
      expect(bars[1].getAttribute('fill')).toEqual('#002050');
      expect(bars[2].getAttribute('fill')).toEqual('#00188f');
    },
  );

  testWithWait(
    'Should render the bars with the a single color',
    VerticalBarChart,
    { data: chartPointsVBC, useSingleColor: true },
    container => {
      // Assert
      const bars = getById(container, /_VBC_bar/i);
      expect(bars[0].getAttribute('fill')).toEqual('#00bcf2');
      expect(bars[1].getAttribute('fill')).toEqual('#00bcf2');
      expect(bars[2].getAttribute('fill')).toEqual('#00bcf2');
    },
  );

  testWithWait(
    'Should render the bars with labels hidden',
    VerticalBarChart,
    { data: chartPointsVBC, hideLabels: true },
    container => {
      // Assert
      expect(getByClass(container, /barLabel/i)).toHaveLength(0);
    },
  );
});

describe('Vertical bar chart - Subcomponent line', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);

  testWithoutWait('Should render line along with bars', VerticalBarChart, { data: pointsWithLine }, container => {
    const line = getById(container, /_VBC_line/i);
    const points = getById(container, /_VBC_point/i);
    // Assert
    expect(line).toHaveLength(1);
    expect(points).toHaveLength(7);
  });
  testWithoutWait(
    'Should highlight the data points and not render the corresponding callout',
    VerticalBarChart,
    { data: pointsWithLine },
    container => {
      const firstPointonLine = getById(container, /_VBC_point/i)[0];
      expect(firstPointonLine).toBeDefined();
      fireEvent.mouseOver(firstPointonLine);
      // Assert
      expect(firstPointonLine.getAttribute('visibility')).toEqual('visibility');
      expect(getById(container, /toolTipcallout/i)).toHaveLength(0);
    },
  );

  testWithoutWait(
    'Should render line along with bars using Date X-Axis',
    VerticalBarChart,
    { data: datePointsWithLine },
    container => {
      const line = getById(container, /_VBC_line/i);
      const points = getById(container, /_VBC_point/i);
      // Assert
      expect(line).toHaveLength(1);
      expect(points).toHaveLength(7);
    },
  );
  testWithoutWait(
    'Should highlight the data points and not render the corresponding callout using Date X-Axis',
    VerticalBarChart,
    { data: datePointsWithLine },
    container => {
      const firstPointonLine = getById(container, /_VBC_point/i)[0];
      expect(firstPointonLine).toBeDefined();
      fireEvent.mouseOver(firstPointonLine);
      // Assert
      expect(firstPointonLine.getAttribute('visibility')).toEqual('visibility');
      expect(getById(container, /toolTipcallout/i)).toHaveLength(0);
    },
  );
});

describe.skip('Vertical bar chart - Subcomponent Legends', () => {
  beforeEach(() => {
    resetIds();
  });
  testWithoutWait(
    'Should not show any rendered legends when hideLegend is true',
    VerticalBarChart,
    { data: pointsWithLine, hideLegend: true },
    container => {
      // Legends have 'rect' as a part of their classname
      expect(getByClass(container, /rect/i)).toHaveLength(0);
    },
  );
  testWithWait(
    'Should reduce the opacity of the other bars/lines and their legends on mouse over a line legend',
    VerticalBarChart,
    { data: pointsWithLine, lineLegendText: 'just line' },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      const line = getById(container, /_VBC_line/i)[0];
      const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      expect(line).toBeDefined();
      expect(bars).toHaveLength(8);
      expect(legends).toHaveLength(9);
      fireEvent.mouseOver(screen.getByText('just line'));
      expect(line.getAttribute('opacity')).toEqual('1');
      expect(screen.getByText('Oranges')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Dogs')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Apples')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Bananas')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Giraffes')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Cats')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Elephants')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Monkeys')).toHaveStyle('opacity: 0.67');
      expect(line).toBeDefined();
      expect(bars[0]).toBeDefined();
      expect(bars[0]).toHaveStyle('opacity: 0.1');
      expect(bars[1]).toBeDefined();
      expect(bars[1]).toHaveStyle('opacity: 0.1');
      expect(bars[2]).toBeDefined();
      expect(bars[2]).toHaveStyle('opacity: 0.1');
      expect(bars[3]).toBeDefined();
      expect(bars[3]).toHaveStyle('opacity: 0.1');
      expect(bars[4]).toBeDefined();
      expect(bars[4]).toHaveStyle('opacity: 0.1');
      expect(bars[5]).toBeDefined();
      expect(bars[5]).toHaveStyle('opacity: 0.1');
      expect(bars[6]).toBeDefined();
      expect(bars[6]).toHaveStyle('opacity: 0.1');
      expect(bars[7]).toBeDefined();
      expect(bars[7]).toHaveStyle('opacity: 0.1');
    },
  );
  testWithWait(
    'Should reduce the opacity of the other bars/lines and their legends on mouse over a bar legend',
    VerticalBarChart,
    { data: pointsWithLine, lineLegendText: 'just line' },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      const line = getById(container, /_VBC_line/i);
      const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      expect(line).toBeDefined();
      expect(bars).toHaveLength(8);
      expect(legends).toHaveLength(9);
      fireEvent.mouseOver(screen.getByText('Oranges'));
      expect(screen.getByText('just line')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Dogs')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Apples')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Bananas')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Giraffes')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Cats')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Elephants')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Monkeys')).toHaveStyle('opacity: 0.67');
      expect(line).toBeDefined();
      expect(bars[1]).toBeDefined();
      expect(bars[1]).toHaveStyle('opacity: 0.1');
      expect(bars[2]).toBeDefined();
      expect(bars[2]).toHaveStyle('opacity: 0.1');
      expect(bars[3]).toBeDefined();
      expect(bars[3]).toHaveStyle('opacity: 0.1');
      expect(bars[4]).toBeDefined();
      expect(bars[4]).toHaveStyle('opacity: 0.1');
      expect(bars[5]).toBeDefined();
      expect(bars[5]).toHaveStyle('opacity: 0.1');
      expect(bars[6]).toBeDefined();
      expect(bars[6]).toHaveStyle('opacity: 0.1');
      expect(bars[7]).toBeDefined();
      expect(bars[7]).toHaveStyle('opacity: 0.1');
    },
  );

  testWithWait(
    'Should reduce the opacity of the other bars/lines and their legends on mouse over multiple legends',
    VerticalBarChart,
    { data: pointsWithLine, lineLegendText: 'just line', legendProps: { canSelectMultipleLegends: true } },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      const line = getById(container, /_VBC_line/i)[0];
      const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      expect(line).toBeDefined();
      expect(bars).toHaveLength(8);
      expect(legends).toHaveLength(9);
      fireEvent.click(screen.getByText('just line'));
      fireEvent.click(screen.getByText('Oranges'));
      expect(line.getAttribute('opacity')).toEqual('1');
      expect(screen.getByText('Oranges')).not.toHaveAttribute('opacity');
      expect(screen.getByText('Dogs')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Apples')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Bananas')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Giraffes')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Cats')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Elephants')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Monkeys')).toHaveStyle('opacity: 0.67');
      expect(line).toBeDefined();
      expect(bars[0]).toBeDefined();
      expect(bars[0]).not.toHaveAttribute('opacity');
      expect(bars[1]).toBeDefined();
      expect(bars[1]).toHaveStyle('opacity: 0.1');
      expect(bars[2]).toBeDefined();
      expect(bars[2]).toHaveStyle('opacity: 0.1');
      expect(bars[3]).toBeDefined();
      expect(bars[3]).toHaveStyle('opacity: 0.1');
      expect(bars[4]).toBeDefined();
      expect(bars[4]).toHaveStyle('opacity: 0.1');
      expect(bars[5]).toBeDefined();
      expect(bars[5]).toHaveStyle('opacity: 0.1');
      expect(bars[6]).toBeDefined();
      expect(bars[6]).toHaveStyle('opacity: 0.1');
      expect(bars[7]).toBeDefined();
      expect(bars[7]).toHaveStyle('opacity: 0.1');
    },
  );

  testWithWait(
    'Should reduce the opacity of the other bars/lines and their legends on mouse over multiple legends',
    VerticalBarChart,
    { data: pointsWithLine, lineLegendText: 'just line', legendProps: { canSelectMultipleLegends: true } },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      const line = getById(container, /_VBC_line/i)[0];
      const legends = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'button');
      expect(line).toBeDefined();
      expect(bars).toHaveLength(8);
      expect(legends).toHaveLength(9);
      fireEvent.click(screen.getByText('just line'));
      fireEvent.click(screen.getByText('Oranges'));
      expect(line.getAttribute('opacity')).toEqual('1');
      expect(screen.getByText('Dogs')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Apples')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Bananas')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Giraffes')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Cats')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Elephants')).toHaveStyle('opacity: 0.67');
      expect(screen.getByText('Monkeys')).toHaveStyle('opacity: 0.67');
      expect(line).toBeDefined();
      expect(bars[1]).toBeDefined();
      expect(bars[1]).toHaveStyle('opacity: 0.1');
      expect(bars[2]).toBeDefined();
      expect(bars[2]).toHaveStyle('opacity: 0.1');
      expect(bars[3]).toBeDefined();
      expect(bars[3]).toHaveStyle('opacity: 0.1');
      expect(bars[4]).toBeDefined();
      expect(bars[4]).toHaveStyle('opacity: 0.1');
      expect(bars[5]).toBeDefined();
      expect(bars[5]).toHaveStyle('opacity: 0.1');
      expect(bars[6]).toBeDefined();
      expect(bars[6]).toHaveStyle('opacity: 0.1');
      expect(bars[7]).toBeDefined();
      expect(bars[7]).toHaveStyle('opacity: 0.1');
    },
  );
});

describe('Vertical bar chart - Subcomponent callout', () => {
  beforeEach(() => {
    resetIds();
  });

  test('Should call the handler on mouse over bar and on mouse leave from bar', async () => {
    // Arrange
    const handleMouseOver = jest.spyOn(VerticalBarChartBase.prototype as any, '_onBarHover');
    const { container } = render(<VerticalBarChart data={pointsWithLine} calloutProps={{ doNotLayer: true }} />);
    await waitFor(() => {
      const bars = getById(container, /_VBC_bar/i);
      expect(bars).toHaveLength(8);
      fireEvent.mouseOver(bars[0]);
      // Assert
      expect(handleMouseOver).toHaveBeenCalled();
    });
  });

  testWithWait(
    'Should show the callout over the bar on mouse over',
    VerticalBarChart,
    { data: pointsWithLine, calloutProps: { doNotLayer: true } },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      expect(bars).toHaveLength(8);
      fireEvent.mouseOver(bars[0]);
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
    },
  );

  testWithWait(
    'Should show the callout over the line on mouse over',
    VerticalBarChart,
    { data: pointsWithLine, calloutProps: { doNotLayer: true } },
    container => {
      const line = getById(container, /_VBC_line/i)[0];
      expect(line).toBeDefined();
      fireEvent.mouseOver(line);
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
    },
  );

  testWithWait(
    'Should show the custom callout over the bar on mouse over',
    VerticalBarChart,
    {
      data: pointsWithLine,
      calloutProps: { doNotLayer: true },
      onRenderCalloutPerDataPoint: (props: IVerticalBarChartProps) =>
        props ? (
          <div className="onRenderCalloutPerDataPoint">
            <p>Custom Callout Content</p>
          </div>
        ) : null,
    },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      expect(bars).toHaveLength(8);
      fireEvent.mouseOver(bars[0]);
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
      expect(screen.queryByText('Custom Callout Content')).toBeDefined();
    },
  );

  testWithWait(
    'Should not show the custom callout over the line on mouse over',
    VerticalBarChart,
    {
      data: pointsWithLine,
      calloutProps: { doNotLayer: true },
      onRenderCalloutPerDataPoint: (props: IVerticalBarChartProps) =>
        props ? (
          <div className="onRenderCalloutPerDataPoint">
            <p>Custom Callout Content</p>
          </div>
        ) : null,
    },
    container => {
      const line = getById(container, /_VBC_line/i)[0];
      expect(line).toBeDefined();
      fireEvent.mouseOver(line);
      // Assert
      expect(getById(container, /toolTipcallout/i)).toBeDefined();
      expect(screen.queryByText('Custom Callout Content')).toBeNull();
    },
  );
});

describe('Vertical bar chart - Keyboard focus', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);

  // The bar of Tue has no height, so it is not drawn.
  const pointsWithEmptyBar = (legend?: string): IVerticalBarChartDataPoint[] => [
    { x: 'Mon', y: 20, legend: legend ?? 'Rooms Mon' },
    { x: 'Tue', y: 0, legend: legend ?? 'Rooms Tue' },
    { x: 'Wed', y: 30, legend: legend ?? 'Rooms Wed' },
    { x: 'Thu', y: 25, legend: legend ?? 'Rooms Thu' },
  ];
  const calloutText = () => document.querySelector('.ms-Callout')?.textContent;

  test('Should show the callout of the focused bar when a bar before it is not drawn', async () => {
    const { container } = render(<VerticalBarChart data={pointsWithEmptyBar()} calloutProps={{ doNotLayer: true }} />);
    await waitFor(() => expect(getById(container, /_VBC_bar/i)).toHaveLength(3));
    const bars = getById(container, /_VBC_bar/i);

    fireEvent.focus(bars[0]);
    await waitFor(() => expect(calloutText()).toContain('Rooms Mon'));

    fireEvent.focus(bars[1]);
    await waitFor(() => expect(calloutText()).toContain('Rooms Wed'));
    expect(calloutText()).not.toContain('Rooms Mon');

    fireEvent.focus(bars[2]);
    await waitFor(() => expect(calloutText()).toContain('Rooms Thu'));
    expect(calloutText()).not.toContain('Rooms Wed');
  });

  test('Should place the callout at the focused bar when a bar before it is not drawn', async () => {
    // With one legend for all bars the callout had the right content, but it was placed at another bar.
    const { container } = render(
      <VerticalBarChart data={pointsWithEmptyBar('Rooms')} calloutProps={{ doNotLayer: true }} />,
    );
    await waitFor(() => expect(getById(container, /_VBC_bar/i)).toHaveLength(3));
    const bars = getById(container, /_VBC_bar/i);
    // The callout measures its target to find its position.
    const measured = bars.map(bar => jest.spyOn(bar, 'getBoundingClientRect'));

    fireEvent.focus(bars[1]);
    await waitFor(() => expect(calloutText()).toContain('Wed'));
    await waitFor(() => expect(measured[1]).toHaveBeenCalled());
    expect(measured[0]).not.toHaveBeenCalled();
    expect(measured[2]).not.toHaveBeenCalled();
  });

  test('Should show the callout of the focused bar when a negative bar is not drawn', async () => {
    // Without supportNegativeData the bar of Tue is not drawn.
    const points: IVerticalBarChartDataPoint[] = [
      { x: 'Mon', y: 20, legend: 'Rooms Mon' },
      { x: 'Tue', y: -5, legend: 'Rooms Tue' },
      { x: 'Wed', y: 30, legend: 'Rooms Wed' },
    ];
    const { container } = render(<VerticalBarChart data={points} calloutProps={{ doNotLayer: true }} />);
    await waitFor(() => expect(getById(container, /_VBC_bar/i)).toHaveLength(2));
    const bars = getById(container, /_VBC_bar/i);

    fireEvent.focus(bars[0]);
    await waitFor(() => expect(calloutText()).toContain('Rooms Mon'));

    fireEvent.focus(bars[1]);
    await waitFor(() => expect(calloutText()).toContain('Rooms Wed'));
    expect(calloutText()).not.toContain('Rooms Mon');
  });
});

describe('Vertical bar chart - Line point of a bar that is not drawn', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);

  // The bar of Tue has no height, so it is not drawn.
  const pointsWithEmptyBar: IVerticalBarChartDataPoint[] = [
    { x: 'Mon', y: 20, legend: 'Rooms Mon', lineData: { y: 10 } },
    { x: 'Tue', y: 0, legend: 'Rooms Tue', lineData: { y: 15 } },
    { x: 'Wed', y: 30, legend: 'Rooms Wed', lineData: { y: 12 } },
  ];
  const calloutText = () => document.querySelector('.ms-Callout')?.textContent;

  test('Should make the line point focusable when no legend is highlighted', async () => {
    const { container } = render(<VerticalBarChart data={pointsWithEmptyBar} lineLegendText="Target" />);
    await waitFor(() => expect(getById(container, /_VBC_point/i)).toHaveLength(3));
    const [mon, tue, wed] = getById(container, /_VBC_point/i);

    expect(tue.getAttribute('data-is-focusable')).toBe('true');
    expect(tue.getAttribute('role')).toBe('img');
    expect(tue.getAttribute('aria-label')).toBe('Tue. Rooms Tue, 0. Target, 15.');
    // An element with visibility: hidden cannot take focus, and opacity: 0 would hide its focus outline.
    expect(tue.getAttribute('visibility')).toBeNull();
    expect(tue.getAttribute('opacity')).toBeNull();
    expect(tue.getAttribute('fill-opacity')).toBe('0');
    expect(tue.getAttribute('stroke-opacity')).toBe('0');

    // The line points of the bars that are drawn stay as they are.
    [mon, wed].forEach(point => {
      expect(point.getAttribute('data-is-focusable')).toBe('false');
      expect(point.getAttribute('role')).toBeNull();
      expect(point.getAttribute('visibility')).toBe('hidden');
    });
  });

  test('Should show the callout of the x-axis point when the line point gets focus', async () => {
    const { container } = render(
      <VerticalBarChart data={pointsWithEmptyBar} lineLegendText="Target" calloutProps={{ doNotLayer: true }} />,
    );
    await waitFor(() => expect(getById(container, /_VBC_point/i)).toHaveLength(3));

    fireEvent.focus(getById(container, /_VBC_point/i)[1]);
    await waitFor(() => expect(calloutText()).toContain('Rooms Tue'));
    expect(calloutText()).toContain('Target');
    // The line point is shown while it has focus.
    expect(getById(container, /_VBC_point/i)[1].getAttribute('fill-opacity')).toBeNull();
  });

  test('Should make the line point focusable when a negative bar is not drawn', async () => {
    // Without supportNegativeData the bar of Tue is not drawn.
    const points = pointsWithEmptyBar.map(point => (point.x === 'Tue' ? { ...point, y: -5 } : point));
    const { container } = render(<VerticalBarChart data={points} lineLegendText="Target" />);
    await waitFor(() => expect(getById(container, /_VBC_point/i)).toHaveLength(3));
    const tue = getById(container, /_VBC_point/i)[1];

    expect(tue.getAttribute('data-is-focusable')).toBe('true');
    expect(tue.getAttribute('aria-label')).toBe('Tue. Rooms Tue, -5. Target, 15.');
  });

  test('Should not make the line point focusable when a negative bar is drawn', async () => {
    // With supportNegativeData the bar of Tue is drawn, so its callout shows the line value.
    const points = pointsWithEmptyBar.map(point => (point.x === 'Tue' ? { ...point, y: -5 } : point));
    const { container } = render(<VerticalBarChart data={points} lineLegendText="Target" supportNegativeData />);
    await waitFor(() => expect(getById(container, /_VBC_point/i)).toHaveLength(3));
    const tue = getById(container, /_VBC_point/i)[1];

    expect(tue.getAttribute('data-is-focusable')).toBe('false');
    expect(tue.getAttribute('role')).toBeNull();
    expect(tue.getAttribute('visibility')).toBe('hidden');
  });

  test('Should make the line point a button when it has an onClick', async () => {
    const onClick = jest.fn();
    const points = pointsWithEmptyBar.map(point => ({ ...point, lineData: { y: point.lineData!.y, onClick } }));
    const { container } = render(<VerticalBarChart data={points} lineLegendText="Target" />);
    await waitFor(() => expect(getById(container, /_VBC_point/i)).toHaveLength(3));
    const tue = getById(container, /_VBC_point/i)[1];

    expect(tue.getAttribute('role')).toBe('button');
    // FocusZone turns Enter into a click
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    fireEvent.keyDown(tue, { key: 'Enter', keyCode: 13, which: 13 });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('Should give every line point a name when the line legend is selected', async () => {
    const { container } = render(<VerticalBarChart data={pointsWithEmptyBar} lineLegendText="Target" />);
    await waitFor(() => expect(getById(container, /_VBC_point/i)).toHaveLength(3));

    fireEvent.click(screen.getByText('Target'));
    getById(container, /_VBC_point/i).forEach((point: Element, index: number) => {
      expect(point.getAttribute('data-is-focusable')).toBe('true');
      expect(point.getAttribute('role')).toBe('img');
      expect(point.getAttribute('aria-label')).toContain(pointsWithEmptyBar[index].legend);
    });
  });

  test('Should not make the line point focusable when the tooltip is hidden', async () => {
    const { container } = render(<VerticalBarChart data={pointsWithEmptyBar} lineLegendText="Target" hideTooltip />);
    await waitFor(() => expect(getById(container, /_VBC_point/i)).toHaveLength(3));
    const tue = getById(container, /_VBC_point/i)[1];

    expect(tue.getAttribute('data-is-focusable')).toBe('false');
    expect(tue.getAttribute('role')).toBeNull();
    expect(tue.getAttribute('visibility')).toBe('hidden');
  });
});

describe('Vertical bar chart - Subcomponent xAxis Labels', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);

  testWithWait(
    'Should show the x-axis labels tooltip when hovered',
    VerticalBarChart,
    { data: pointsWithLine, showXAxisLablesTooltip: true },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      expect(bars).toHaveLength(8);
      fireEvent.mouseOver(bars[0]);
      // Assert
      const tickLabels = container.querySelectorAll('tspan');
      expect(tickLabels).toHaveLength(6);
      expect(tickLabels[1].textContent).toEqual('20,0...');
    },
  );

  testWithWait(
    'Should show rotated x-axis labels',
    VerticalBarChart,
    { data: simplePoints, rotateXAxisLables: true },
    container => {
      // Arrange
      expect(getByClass(container, /tick/i)[0].getAttribute('transform')).toContain('rotate(-45)');
    },
  );
});

describe('Screen resolution', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);

  testScreenResolutionChanges(() => {
    const { container } = render(<VerticalBarChart data={chartPointsVBC} width={300} height={300} />);
    // Assert
    expect(container).toMatchSnapshot();
  });
});

describe('Theme Change', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);
  test('Should reflect theme change', () => {
    // Arrange
    const { container } = render(
      <ThemeProvider theme={DarkTheme}>
        <VerticalBarChart culture={window.navigator.language} data={chartPointsVBC} />
      </ThemeProvider>,
    );
    // Assert
    expect(container).toMatchSnapshot();
  });
});

describe('Vertical bar chart re-rendering', () => {
  beforeEach(sharedBeforeEach);
  afterEach(sharedAfterEach);

  test('Should re-render the vertical bar chart with data', async () => {
    // Arrange
    const { container, rerender } = render(<VerticalBarChart data={[]} />);
    // Assert
    expect(container).toMatchSnapshot();
    expect(getById(container, /_VBC_empty/i)).toHaveLength(1);
    // Act
    rerender(<VerticalBarChart data={chartPointsVBC} />);
    await waitFor(() => {
      // Assert
      expect(container).toMatchSnapshot();
      expect(getById(container, /_VBC_empty/i)).toHaveLength(0);
    });
  });
});

describe.skip('VerticalBarChart - mouse events', () => {
  beforeEach(() => {
    resetIds();
  });

  testWithWait(
    'Should render callout correctly on mouseover',
    VerticalBarChart,
    { data: chartPointsVBC, calloutProps: { doNotLayer: true }, enabledLegendsWrapLines: true },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      expect(bars).toHaveLength(3);
      fireEvent.mouseOver(bars[1]);
      expect(container).toMatchSnapshot();
    },
  );

  testWithWait(
    'Should render customized callout on mouseover',
    VerticalBarChart,
    {
      data: chartPointsVBC,
      calloutProps: { doNotLayer: true },
      enabledLegendsWrapLines: true,
      onRenderCalloutPerDataPoint: (props: IVerticalBarChartDataPoint) =>
        props ? (
          <div>
            <pre>{JSON.stringify(props, null, 2)}</pre>
          </div>
        ) : null,
    },
    container => {
      const bars = getById(container, /_VBC_bar/i);
      expect(bars).toHaveLength(3);
      fireEvent.mouseOver(bars[1]);
      expect(container).toMatchSnapshot();
    },
  );
});

describe('VerticalBarChart - accessibility', () => {
  beforeEach(() => {
    resetIds();
  });

  test('Should pass accessibility tests', async () => {
    const { container } = render(<VerticalBarChart data={chartPointsVBC} />);
    let axeResults;
    await act(async () => {
      axeResults = await axe(container);
    });
    expect(axeResults).toHaveNoViolations();
  });
});
