import * as React from 'react';
import type { JSXElement } from '@fluentui/react-utilities';
import { ColorSwatch, SwatchPickerRow, ImageSwatch } from '../';
import type { ColorSwatchProps, ImageSwatchProps } from '../';

export type SwatchProps = ImageSwatchProps | ColorSwatchProps;

export type SwatchPickerGridProps = {
  items: SwatchProps[];
  columnCount: number;
  renderRow?: (props: { children: JSXElement[]; rowId: string | number }) => JSXElement;
  renderSwatch?: (item: SwatchProps) => JSXElement;
};

const isImageSwatch = (item: SwatchProps): item is ImageSwatchProps => !!(item as ImageSwatchProps).src;

// Grid items often come from data, so only the known swatch props are forwarded to the rendered swatch.
const renderDefaultSwatch = (item: SwatchProps): JSXElement => {
  const commonProps = {
    value: item.value,
    disabled: item.disabled,
    size: item.size,
    shape: item.shape,
    className: item.className,
    style: item.style,
    'aria-label': item['aria-label'],
  };

  if (isImageSwatch(item)) {
    return <ImageSwatch key={item.value} {...commonProps} src={item.src} />;
  }

  const { color, borderColor, icon, disabledIcon } = item as ColorSwatchProps;

  return (
    <ColorSwatch
      key={item.value}
      {...commonProps}
      color={color || ''}
      borderColor={borderColor}
      icon={icon}
      disabledIcon={disabledIcon}
    />
  );
};

export const renderSwatchPickerGrid = (props: SwatchPickerGridProps): JSXElement[] => {
  const { items, columnCount, renderRow, renderSwatch } = props;
  const _renderRow = renderRow || (({ children, rowId }) => <SwatchPickerRow key={rowId}>{children}</SwatchPickerRow>);
  const _renderSwatch = renderSwatch || renderDefaultSwatch;

  const rowCount = Math.ceil(items.length / columnCount);
  const rows = Array.from({ length: rowCount }, (_, i) => {
    const start = i * columnCount;
    const end = start + columnCount;
    return items.slice(start, end);
  });

  return rows.map((row, index) => _renderRow({ children: row.map(_renderSwatch), rowId: index }));
};
