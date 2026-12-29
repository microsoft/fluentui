'use client';

import * as React from 'react';
import { useId, slot, useMergedRefs, mergeCallbacks } from '@fluentui/react-utilities';
import type { ColorAreaBaseProps, ColorAreaBaseState, ColorAreaProps, ColorAreaState } from './ColorArea.types';
import type { HsvColor } from '../../types/color';
import { colorAreaCSSVars } from './ColorArea.constants';
import { useEventCallback, useControllableState } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useFocusWithin } from '@fluentui/react-tabster';
import { INITIAL_COLOR_HSV } from '../../utils/constants';
import { getCoordinates } from '../../utils/getCoordinates';
import { useColorPickerContextValue_unstable } from '../../contexts/colorPicker';
import { createHslColorString } from '../../utils/createHslColor';

/**
 * Create the state required to render unstyled ColorArea.
 *
 * The returned state can be modified with hooks before being passed to renderColorArea_unstable.
 *
 * @param props - props from this instance of ColorArea
 * @param ref - reference to root HTMLDivElement of ColorArea
 */
export const useColorAreaBase_unstable = (
  props: ColorAreaBaseProps,
  ref: React.Ref<HTMLDivElement>,
): ColorAreaBaseState => {
  const { targetDocument, dir } = useFluent();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const xRef = React.useRef<HTMLInputElement>(null);
  const yRef = React.useRef<HTMLInputElement>(null);
  const onChangeFromContext = useColorPickerContextValue_unstable(ctx => ctx.requestChange);
  const colorFromContext = useColorPickerContextValue_unstable(ctx => ctx.color);

  const {
    onChange = onChangeFromContext as unknown as ColorAreaProps['onChange'],
    // Slots
    inputX,
    inputY,
    thumb,
    color,
    defaultColor,
    ...rest
  } = props;

  const [hsvColor, setColor] = useControllableState<HsvColor>({
    defaultState: defaultColor,
    state: color || colorFromContext,
    initialState: INITIAL_COLOR_HSV,
  });
  const saturation = Math.round(hsvColor.s * 100);
  const value = Math.round(hsvColor.v * 100);

  const [activeAxis, setActiveAxis] = React.useState<'x' | 'y' | null>(null);

  const requestColorChange = useEventCallback((event: PointerEvent) => {
    if (!rootRef.current) {
      return;
    }

    const coordinates = getCoordinates(rootRef.current, event, dir);
    if (!coordinates) {
      return;
    }

    const newColor: HsvColor = {
      ...hsvColor,
      s: coordinates.x,
      v: coordinates.y,
    };

    setColor(newColor);
    onChange?.(event, {
      type: 'change',
      event,
      color: newColor,
    });
  });

  // Detaches the document listeners of the drag in progress, if any.
  const stopDraggingRef = React.useRef<(() => void) | null>(null);
  const stopDragging = React.useCallback(() => {
    stopDraggingRef.current?.();
    stopDraggingRef.current = null;
  }, []);

  const handleRootOnPointerDown: React.PointerEventHandler<HTMLDivElement> = useEventCallback(event => {
    // Only the primary button (left mouse button, touch or pen contact) starts a drag.
    if (event.button !== 0) {
      return;
    }

    event.stopPropagation();
    event.preventDefault();

    requestColorChange(event.nativeEvent);

    // A previous drag may still be attached if its end event never arrived.
    stopDragging();

    // Prefer the element's own document so dragging works when rendered into an iframe.
    const doc = event.currentTarget.ownerDocument ?? targetDocument;
    if (!doc) {
      return;
    }

    const handlePointerMove = (moveEvent: PointerEvent) => {
      // No buttons pressed: the pointer was released where we could not observe it (e.g. outside the window).
      if (moveEvent.buttons === 0) {
        stopDragging();
        return;
      }
      requestColorChange(moveEvent);
    };

    doc.addEventListener('pointermove', handlePointerMove);
    doc.addEventListener('pointerup', stopDragging);
    doc.addEventListener('pointercancel', stopDragging);

    stopDraggingRef.current = () => {
      doc.removeEventListener('pointermove', handlePointerMove);
      doc.removeEventListener('pointerup', stopDragging);
      doc.removeEventListener('pointercancel', stopDragging);
    };
  });

  // Never leave document listeners behind after unmount.
  React.useEffect(() => stopDragging, [stopDragging]);

  const handleInputOnChange: React.ChangeEventHandler<HTMLInputElement> = useEventCallback(event => {
    const targetValue = Number(event.target.value) / 100;
    const newColor: HsvColor = {
      ...hsvColor,
      ...(event.target === xRef.current && { s: targetValue }),
      ...(event.target === yRef.current && { v: targetValue }),
    };

    setColor(newColor);
    onChange?.(event, { type: 'change', event, color: newColor });
  });

  const handleRootOnKeyDown = useEventCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    let deltaX = 0;
    let deltaY = 0;
    let axis: 'x' | 'y' = 'x';
    // The x axis is visually mirrored in RTL, so horizontal arrow keys must be mirrored too.
    const horizontalDirection = dir === 'rtl' ? -1 : 1;

    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault();

        axis = 'y';
        deltaY = 1;

        break;
      case 'ArrowDown':
        event.preventDefault();

        axis = 'y';
        deltaY = -1;

        break;
      case 'ArrowLeft':
        event.preventDefault();

        axis = 'x';
        deltaX = -horizontalDirection;

        break;
      case 'ArrowRight':
        event.preventDefault();

        axis = 'x';
        deltaX = horizontalDirection;

        break;
    }

    if (deltaX === 0 && deltaY === 0) {
      return;
    }

    const newColor: HsvColor = {
      ...hsvColor,
      s: Math.min(Math.max(hsvColor.s + deltaX / 100, 0), 1),
      v: Math.min(Math.max(hsvColor.v + deltaY / 100, 0), 1),
    };

    setColor(newColor);
    setActiveAxis(axis);

    // Keep DOM focus on the input of the axis being adjusted so assistive technologies announce it.
    const axisInput = axis === 'x' ? xRef.current : yRef.current;
    if (axisInput && axisInput !== event.target) {
      axisInput.focus();
    }

    onChange?.(event, { type: 'change', event, color: newColor });
  });

  const rootVariables = {
    [colorAreaCSSVars.areaXProgressVar]: `${saturation}%`,
    [colorAreaCSSVars.areaYProgressVar]: `${value}%`,
    [colorAreaCSSVars.thumbColorVar]: createHslColorString(hsvColor),
    [colorAreaCSSVars.mainColorVar]: `hsl(${hsvColor.h}, 100%, 50%)`,
  };
  const state: ColorAreaBaseState = {
    components: {
      inputX: 'input',
      inputY: 'input',
      root: 'div',
      thumb: 'div',
    },
    root: slot.always(
      {
        ref,
        ...rest,
      },
      { elementType: 'div' },
    ),
    inputX: slot.always(inputX, {
      defaultProps: {
        id: useId('sliderX-'),
        type: 'range',
        ...(activeAxis && { tabIndex: activeAxis === 'x' ? 0 : -1 }),
      },
      elementType: 'input',
    }),
    inputY: slot.always(inputY, {
      defaultProps: {
        id: useId('sliderY-'),
        type: 'range',
        'aria-orientation': 'vertical',
        tabIndex: activeAxis && activeAxis === 'y' ? 0 : -1,
      },
      elementType: 'input',
    }),
    thumb: slot.always(thumb, { elementType: 'div' }),
  };

  state.root.ref = useMergedRefs(state.root.ref, rootRef);
  state.inputX.ref = useMergedRefs(state.inputX.ref, xRef);
  state.inputY.ref = useMergedRefs(state.inputY.ref, yRef);

  state.root.style = {
    ...state.root.style,
    ...rootVariables,
  };

  state.root.onPointerDown = useEventCallback(mergeCallbacks(state.root.onPointerDown, handleRootOnPointerDown));
  state.root.onKeyDown = useEventCallback(mergeCallbacks(state.root.onKeyDown, handleRootOnKeyDown));
  state.inputX.onChange = useEventCallback(mergeCallbacks(state.inputX.onChange, handleInputOnChange));
  state.inputY.onChange = useEventCallback(mergeCallbacks(state.inputY.onChange, handleInputOnChange));

  state.inputX.value = saturation;
  state.inputY.value = value;

  return state;
};

/**
 * Create the state required to render ColorArea.
 *
 * The returned state can be modified with hooks such as useColorAreaStyles_unstable,
 * before being passed to renderColorArea_unstable.
 *
 * @param props - props from this instance of ColorArea
 * @param ref - reference to root HTMLDivElement of ColorArea
 */
export const useColorArea_unstable = (props: ColorAreaProps, ref: React.Ref<HTMLDivElement>): ColorAreaState => {
  const shapeFromContext = useColorPickerContextValue_unstable(ctx => ctx.shape);

  const { shape = shapeFromContext, ...rest } = props;

  const state: ColorAreaState = {
    ...useColorAreaBase_unstable(rest, ref),
    shape,
  };

  // Focus-within ref drives the styled focus outline; applied here rather than in the base hook
  // so the base hook does not depend on react-tabster (keyborg).
  state.thumb.ref = useMergedRefs(state.thumb.ref, useFocusWithin());

  return state;
};
