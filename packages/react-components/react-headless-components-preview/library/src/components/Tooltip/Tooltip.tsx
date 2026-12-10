'use client';

import type * as React from 'react';
import type { FluentTriggerComponent, RefAttributes } from '@fluentui/react-utilities';
import { useTooltip } from './useTooltip';
import { renderTooltip } from './renderTooltip';
import { composeComponent } from '../../utils/composeComponent';
import type { TooltipProps } from './Tooltip.types';

/**
 * Tooltip renders a non-modal floating label or description anchored to a trigger element.
 * Its ref, and the props an outer trigger component forwards to it, are applied to the trigger child.
 */
export const Tooltip: React.ForwardRefExoticComponent<TooltipProps & RefAttributes<HTMLElement>> =
  /*#__PURE__*/ composeComponent('Tooltip', useTooltip, renderTooltip);

/**
 * Marks the Tooltip component as a FluentTriggerComponent by setting the isFluentTriggerComponent flag.
 * Uses type-casting to avoid exposing internal types in the public API.
 */
(Tooltip as FluentTriggerComponent).isFluentTriggerComponent = true;
