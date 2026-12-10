import type { JSXElement } from '@fluentui/react-utilities';
import type { YValueHover } from '../../index';
import type { PositioningShorthand } from '@fluentui/react-positioning';

export interface ChartPopoverProps {
  clickPosition?: { x: number; y: number };
  isPopoverOpen?: boolean;
  xCalloutValue?: string;
  legend?: string | number | Date;
  yCalloutValue?: string;
  YValue?: string | number | Date;
  XValue?: string;
  color?: string;
  culture?: string;
  customCallout?: {
    customizedCallout?: JSXElement;
    customCalloutProps?: ChartPopoverProps;
  };
  isCalloutForStack?: boolean;
  xAxisCalloutAccessibilityData?: { ariaLabel?: string; data?: string };
  hoverXValue?: string | number;
  YValueHover?: YValueHover[];
  descriptionMessage?: string;
  ratio?: [number, number];
  isCartesian?: boolean;
  styles?: Partial<PopoverComponentStyles>;
  positioning?: PositioningShorthand;
  /**
   * When true, opening the popover will not steal focus into popover content.
   * A `true` value on the outer `ChartPopoverProps` takes precedence over nested `customCalloutProps`.
   */
  disableAutoFocus?: boolean;
}

export interface PopoverComponentStyles {
  calloutContentRoot: string;
  calloutDateTimeContainer: string;
  calloutContentX: string;
  calloutBlockContainer: string;
  calloutBlockContainertoDrawShapefalse: string;
  calloutBlockContainertoDrawShapetrue: string;
  shapeStyles: string;
  calloutlegendText: string;
  calloutContentY: string;
  descriptionMessage: string;
  ratio: string;
  numerator: string;
  denominator: string;
  calloutInfoContainer: string;
  calloutContainer: string;
}
