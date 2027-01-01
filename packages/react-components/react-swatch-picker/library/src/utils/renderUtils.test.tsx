import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SwatchPicker } from '..';
import { SwatchPickerRow, ColorSwatch } from '..';
import { swatchCSSVars } from '../components/ColorSwatch/ColorSwatch.constants';
import type { SwatchProps } from './renderUtils';
import { renderSwatchPickerGrid } from './renderUtils';

const colors: SwatchProps[] = [
  { color: '#FF1921', value: 'FF1921', 'aria-label': 'red' },
  { color: '#FF7A00', value: '#FF7A00', 'aria-label': 'orange' },
  { color: '#90D057', value: '90D057', 'aria-label': 'light green' },
  { color: '#00B053', value: '00B053', 'aria-label': 'green' },
  { color: '#00AFED', value: '00AFED', 'aria-label': 'light blue' },
  { color: '#006EBD', value: '006EBD', 'aria-label': 'blue' },
];

const images: SwatchProps[] = [
  {
    src: 'https://fabricweb.azureedge.net/fabric-website/assets/images/swatch-picker/sea-swatch.jpg',
    value: 'sea',
    'aria-label': 'sea',
  },
  {
    src: 'https://fabricweb.azureedge.net/fabric-website/assets/images/swatch-picker/bridge-swatch.jpg',
    value: 'bridge',
    'aria-label': 'bridge',
  },
  {
    src: 'https://fabricweb.azureedge.net/fabric-website/assets/images/swatch-picker/park-swatch.jpg',
    value: 'park',
    'aria-label': 'park',
  },
];

const items: SwatchProps[] = [...colors, ...images];

describe('Render utils of SwatchPicker', () => {
  it('renders default grid layout', () => {
    const result = render(
      <SwatchPicker layout="grid" aria-label="SwatchPicker grid layout">
        {renderSwatchPickerGrid({
          items,
          columnCount: 3,
        })}
      </SwatchPicker>,
    );
    expect(result.container).toMatchSnapshot();
  });

  it('renders custom row', () => {
    const result = render(
      <SwatchPicker layout="grid" aria-label="SwatchPicker grid layout">
        {renderSwatchPickerGrid({
          items,
          columnCount: 3,
          renderRow: ({ children, rowId }) => (
            <SwatchPickerRow className="custom-row" key={rowId}>
              {children}
            </SwatchPickerRow>
          ),
        })}
      </SwatchPicker>,
    );
    expect(result.container).toMatchSnapshot();
  });

  it('renders custom swatch', () => {
    const result = render(
      <SwatchPicker layout="grid" aria-label="SwatchPicker grid layout">
        {renderSwatchPickerGrid({
          items: colors,
          columnCount: 3,
          renderSwatch: item => (
            <ColorSwatch className="custom-swatch" key={item.value} color={item.color || ''} {...item} />
          ),
        })}
      </SwatchPicker>,
    );
    expect(result.container).toMatchSnapshot();
  });

  it('forwards known swatch props in the default renderer', () => {
    const { getByRole } = render(
      <SwatchPicker layout="grid" aria-label="SwatchPicker grid layout">
        {renderSwatchPickerGrid({
          items: [
            {
              color: '#FF1921',
              value: 'red',
              'aria-label': 'red',
              borderColor: '#000000',
              className: 'color-swatch',
              style: { margin: '1px' },
              icon: <span data-testid="icon" />,
            },
            {
              color: '#00B053',
              value: 'green',
              'aria-label': 'green',
              disabled: true,
              disabledIcon: <span data-testid="disabled-icon" />,
            },
            {
              src: 'sea.jpg',
              value: 'sea',
              'aria-label': 'sea',
              disabled: true,
              className: 'image-swatch',
              style: { margin: '2px' },
            },
          ],
          columnCount: 3,
        })}
      </SwatchPicker>,
    );

    const red = getByRole('gridcell', { name: 'red' });
    expect(red).toHaveClass('color-swatch');
    expect(red).toHaveStyle({ margin: '1px' });
    expect(red.style.getPropertyValue(swatchCSSVars.color)).toBe('#FF1921');
    expect(red.style.getPropertyValue(swatchCSSVars.borderColor)).toBe('#000000');
    expect(red.querySelector('[data-testid="icon"]')).toBeInTheDocument();

    const green = getByRole('gridcell', { name: 'green' });
    expect(green).toBeDisabled();
    expect(green.querySelector('[data-testid="disabled-icon"]')).toBeInTheDocument();

    const sea = getByRole('gridcell', { name: 'sea' });
    expect(sea).toBeDisabled();
    expect(sea).toHaveClass('image-swatch');
    expect(sea).toHaveStyle({ margin: '2px', backgroundImage: 'url(sea.jpg)' });
  });

  it.each<[string, SwatchProps]>([
    ['color', { color: '#FF1921', value: 'red', 'aria-label': 'swatch' }],
    ['image', { src: 'sea.jpg', value: 'sea', 'aria-label': 'swatch' }],
  ])('does not forward unknown item fields to the %s swatch', (_, item) => {
    const onMouseEnter = jest.fn();
    const unknownFields = { id: 'item-id', label: 'item label', 'data-source': 'api', onMouseEnter };

    const { getByRole } = render(
      <SwatchPicker layout="grid" aria-label="SwatchPicker grid layout">
        {renderSwatchPickerGrid({ items: [{ ...item, ...unknownFields }], columnCount: 1 })}
      </SwatchPicker>,
    );

    const swatch = getByRole('gridcell', { name: 'swatch' });
    fireEvent.mouseEnter(swatch);

    expect(swatch).not.toHaveAttribute('id');
    expect(swatch).not.toHaveAttribute('label');
    expect(swatch).not.toHaveAttribute('data-source');
    expect(onMouseEnter).not.toHaveBeenCalled();
  });

  it('passes the whole item to a custom renderSwatch', () => {
    const item = { color: '#FF1921', value: 'red', 'data-source': 'api' };
    const renderSwatch = jest.fn(({ value }: SwatchProps) => <ColorSwatch key={value} color="red" value={value} />);

    renderSwatchPickerGrid({ items: [item], columnCount: 1, renderSwatch });

    expect(renderSwatch.mock.calls[0][0]).toBe(item);
  });
});
