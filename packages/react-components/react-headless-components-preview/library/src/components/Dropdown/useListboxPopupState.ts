'use client';

import * as React from 'react';
import { slot, useMergedRefs } from '@fluentui/react-utilities';
import type { ExtractSlotProps, Slot, SlotComponentType } from '@fluentui/react-utilities';
import { type FieldControlPropsOptions, useFieldControlProps_unstable } from '@fluentui/react-field';
import { useActiveDescendant, type ActiveDescendantImperativeRef } from '@fluentui/react-aria';
import {
  isComboboxOptionElement,
  useComboboxBaseState,
  type ComboboxBaseProps,
  type ComboboxBaseState,
} from '@fluentui/react-combobox';

import { resolvePositioningShorthand, usePositioning } from '../../positioning';
import type { Listbox } from './Listbox';
import { useListboxSlot } from './useListboxSlot';
import { useLayerPresence } from '../../hooks/top-layer/useLayerPresence';

type TriggerElement = HTMLButtonElement | HTMLInputElement;

type RootSlot = SlotComponentType<ExtractSlotProps<Slot<'div'>>>;

type ListboxSlot = ReturnType<typeof useListboxSlot>;

/**
 * Minimum prop shape this hook needs from the consumer (Dropdown / Combobox).
 *
 * The consumer's full props type extends this — for example `DropdownProps` adds `button` and
 * `clearButton`, while `ComboboxProps` adds `input` and `clearIcon`.
 */
export type ListboxPopupBaseProps = ComboboxBaseProps &
  Pick<
    React.HTMLAttributes<HTMLElement>,
    'id' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid' | 'aria-required' | 'style' | 'className'
  > & {
    root?: Slot<'div'>;
    listbox?: Slot<typeof Listbox>;
    children?: React.ReactNode;
  };

/** Extras accepted by `useComboboxBaseState` beyond `ComboboxBaseProps`. */
type ComboboxBaseStateExtras = Partial<ComboboxBaseProps> & {
  freeform?: boolean;
  editable?: boolean;
};

export type UseListboxPopupStateOptions<TProps extends ListboxPopupBaseProps> = {
  /** Tag name of the primary slot: only an `input` trigger takes the `placeholder` attribute. */
  primarySlotTagName: 'button' | 'input';
  /** Options forwarded to `useFieldControlProps_unstable`. */
  fieldControlOptions: FieldControlPropsOptions;
  /**
   * Extra props merged into the `useComboboxBaseState` call (after field control merging).
   * For example, Dropdown forces `freeform: false`; Combobox derives `editable` from `multiselect`.
   */
  baseStateExtras?: (mergedProps: TProps) => ComboboxBaseStateExtras;
  /**
   * Extra default props for the root slot. For example, Dropdown places its children on the root
   * (the option list); Combobox does not.
   */
  rootDefaultProps?: (mergedProps: TProps) => Record<string, unknown>;
};

export type UseListboxPopupStateReturn<TProps extends ListboxPopupBaseProps, TTrigger extends TriggerElement> = {
  /** Props after merging with the surrounding `<Field>`, if any. */
  props: TProps;
  triggerRef: React.RefObject<TTrigger | null>;
  activeParentRef: React.Ref<TTrigger>;
  activeDescendantController: ActiveDescendantImperativeRef;
  triggerNativeProps: Omit<TProps, 'children'>;
  internalState: ComboboxBaseState;
  listbox: ListboxSlot;
  /** Whether to render the listbox. Stays true until its exit animations end. */
  shouldRenderListbox: boolean;
  rootSlot: RootSlot;
};

/**
 * Shared core for `useDropdown` and `useCombobox`. Owns positioning, active-descendant wiring,
 * the listbox slot, the root slot, and the dev-only warning about unsupported
 * `clearable + multiselect` combinations.
 *
 * Consumers layer their own trigger and clear slots on top of the returned pieces.
 *
 * @internal
 */
export function useListboxPopupState<TProps extends ListboxPopupBaseProps, TTrigger extends TriggerElement>(
  initialProps: TProps,
  options: UseListboxPopupStateOptions<TProps>,
): UseListboxPopupStateReturn<TProps, TTrigger> {
  const { primarySlotTagName, fieldControlOptions, baseStateExtras, rootDefaultProps } = options;

  const positioningOptions = resolvePositioningShorthand(initialProps.positioning);
  const { targetRef: comboboxTargetRef, containerRef: comboboxPopupRef } = usePositioning(positioningOptions);

  const props = useFieldControlProps_unstable(initialProps, fieldControlOptions) as TProps;

  const {
    listboxRef: activeDescendantListboxRef,
    activeParentRef,
    controller: activeDescendantController,
  } = useActiveDescendant<TTrigger, HTMLDivElement>({
    matchOption: isComboboxOptionElement,
  });

  const internalState = useComboboxBaseState({
    ...props,
    ...baseStateExtras?.(props),
    activeDescendantController,
  });
  const { clearable, multiselect, open } = internalState;

  const { primary: triggerNativeProps, root: rootNativeProps } = partitionTriggerProps(props, primarySlotTagName);

  const triggerRef = React.useRef<TTrigger>(null);

  const listboxRef = React.useRef<HTMLDivElement>(null);
  const { shouldRender: shouldRenderListbox } = useLayerPresence(listboxRef, { open });

  const listbox = useListboxSlot(
    props.listbox,
    useMergedRefs(comboboxPopupRef, activeDescendantListboxRef, listboxRef),
    {
      state: internalState,
      triggerRef,
      defaultProps: {
        children: props.children,
      },
    },
  );

  const rootSlot = slot.always(props.root ?? undefined, {
    defaultProps: {
      'aria-owns': open ? listbox?.id : undefined,
      ...rootDefaultProps?.(props),
      ...rootNativeProps,
    },
    elementType: 'div',
  }) as RootSlot;
  rootSlot.ref = useMergedRefs(rootSlot.ref, comboboxTargetRef);

  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- "process.env" does not change in runtime
    React.useEffect(() => {
      if (clearable && multiselect) {
        // eslint-disable-next-line no-console
        console.error(
          `[@fluentui/react-headless-components-preview] "clearable" prop is not supported in multiselect mode.`,
        );
      }
    }, [clearable, multiselect]);
  }

  return {
    props,
    triggerRef,
    activeParentRef,
    activeDescendantController,
    triggerNativeProps: triggerNativeProps as Omit<TProps, 'children'>,
    internalState,
    listbox,
    shouldRenderListbox,
    rootSlot,
  };
}

/**
 * Splits the props between the root (`style` and `className`) and the trigger (every other attribute).
 * The component props and slots below are not attributes of either element, so neither receives them.
 */
function partitionTriggerProps(
  props: ListboxPopupBaseProps & Record<string, unknown>,
  primarySlotTagName: 'button' | 'input',
): { root: Pick<ListboxPopupBaseProps, 'style' | 'className'>; primary: Record<string, unknown> } {
  const {
    style,
    className,
    children: _children,
    placeholder,
    // slots
    root: _root,
    button: _button,
    input: _input,
    listbox: _listbox,
    expandIcon: _expandIcon,
    clearButton: _clearButton,
    clearIcon: _clearIcon,
    // component props
    appearance: _appearance,
    clearable: _clearable,
    defaultOpen: _defaultOpen,
    defaultSelectedOptions: _defaultSelectedOptions,
    defaultValue: _defaultValue,
    disableAutoFocus: _disableAutoFocus,
    freeform: _freeform,
    inlinePopup: _inlinePopup,
    mountNode: _mountNode,
    multiselect: _multiselect,
    onActiveOptionChange: _onActiveOptionChange,
    onOpenChange: _onOpenChange,
    onOptionSelect: _onOptionSelect,
    open: _open,
    positioning: _positioning,
    selectedOptions: _selectedOptions,
    size: _size,
    ...primary
  } = props;

  // A Dropdown shows its placeholder as the button's content; a Combobox input takes it as an attribute.
  if (primarySlotTagName === 'input' && placeholder !== undefined) {
    primary.placeholder = placeholder;
  }

  return { root: { style, className }, primary };
}
