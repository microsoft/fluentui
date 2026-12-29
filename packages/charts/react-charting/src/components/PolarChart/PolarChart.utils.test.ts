import { createRadialScale } from './PolarChart.utils';

describe('createRadialScale', () => {
  const ticks = { tickValues: [0, 1, 10, 100], tickText: ['none', 'one', 'ten', 'hundred'] };

  it('should leave out the tick values that a log axis cannot place, with their tick text', () => {
    const { scale, tickValues, tickLabels } = createRadialScale('log', [1, 100], [0, 200], ticks);

    expect(tickValues).toEqual([1, 10, 100]);
    expect(tickLabels).toEqual(['one', 'ten', 'hundred']);
    expect((tickValues as number[]).map(scale as (value: number) => number)).toEqual([0, 100, 200]);
  });

  it('should keep every tick value on a linear axis', () => {
    const { tickValues, tickLabels } = createRadialScale('linear', [0, 100], [0, 200], ticks);

    expect(tickValues).toEqual(ticks.tickValues);
    expect(tickLabels).toEqual(ticks.tickText);
  });
});
