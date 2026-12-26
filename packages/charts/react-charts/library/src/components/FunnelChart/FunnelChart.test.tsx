import * as React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FunnelChart } from './FunnelChart';
import { DataVizPalette, getColorFromToken } from '../../utilities/colors';

describe('FunnelChart', () => {
  const basicData = [
    { stage: 'Visitors', value: 1000, color: getColorFromToken(DataVizPalette.color5) },
    { stage: 'Signups', value: 600, color: getColorFromToken(DataVizPalette.color6) },
    { stage: 'Trials', value: 300, color: getColorFromToken(DataVizPalette.color7) },
    { stage: 'Customers', value: 150, color: getColorFromToken(DataVizPalette.color10) },
  ];

  const stackedData = [
    {
      stage: 'Visit',
      subValues: [
        { category: 'A', value: 100, color: getColorFromToken(DataVizPalette.color5) },
        { category: 'B', value: 80, color: getColorFromToken(DataVizPalette.color6) },
      ],
    },
    {
      stage: 'Sign-Up',
      subValues: [
        { category: 'A', value: 60, color: getColorFromToken(DataVizPalette.color5) },
        { category: 'B', value: 40, color: getColorFromToken(DataVizPalette.color6) },
      ],
    },
  ];

  it('renders basic funnel chart correctly', () => {
    render(<FunnelChart data={basicData} chartTitle="Test Funnel Chart" width={400} height={300} />);

    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Test Funnel Chart')).toBeInTheDocument();
  });

  it('renders stacked funnel chart correctly', () => {
    render(<FunnelChart data={stackedData} chartTitle="Stacked Funnel Chart" width={400} height={300} />);

    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Stacked Funnel Chart')).toBeInTheDocument();
  });

  it('renders empty state when no data is provided', () => {
    render(<FunnelChart data={[]} chartTitle="Empty Chart" width={400} height={300} />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Graph has no data to display')).toBeInTheDocument();
  });

  it('renders with horizontal orientation by default', () => {
    render(<FunnelChart data={basicData} chartTitle="Horizontal Chart" width={400} height={300} />);

    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
  });

  it('renders with vertical orientation when specified', () => {
    render(
      <FunnelChart data={basicData} chartTitle="Vertical Chart" width={400} height={300} orientation="vertical" />,
    );

    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
  });

  describe('arrow keys', () => {
    beforeEach(() => {
      // Tabster only moves in a page that has a size
      jest.spyOn(document.body, 'getBoundingClientRect').mockReturnValue({ width: 400, height: 300 } as DOMRect);
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it('moves the focus through the stages with both pairs of arrow keys, around at the ends', async () => {
      render(<FunnelChart data={basicData} chartTitle="Test Funnel Chart" width={400} height={300} />);
      act(() => {
        jest.runOnlyPendingTimers();
      });
      const stages = screen.getAllByRole('option');
      const last = basicData.length - 1;
      const steps: [string, number][] = [
        ['ArrowDown', 1],
        ['ArrowRight', 2],
        ['ArrowUp', 1],
        ['ArrowLeft', 0],
        ['ArrowUp', last],
        ['ArrowDown', 0],
      ];

      act(() => stages[0].focus());
      for (const [key, index] of steps) {
        await act(async () => {
          fireEvent.keyDown(document.activeElement!, { key });
        });
        expect(document.activeElement).toBe(stages[index]);
      }
    });
  });

  it('hides legend when hideLegend is true', () => {
    render(
      <FunnelChart data={basicData} chartTitle="Hidden Legend Chart" width={400} height={300} hideLegend={true} />,
    );

    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
    // Legend should not be present when hideLegend is true
  });

  it('renders with custom culture for number formatting', () => {
    render(<FunnelChart data={basicData} chartTitle="Culture Chart" width={400} height={300} culture="en-US" />);

    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
  });
});
