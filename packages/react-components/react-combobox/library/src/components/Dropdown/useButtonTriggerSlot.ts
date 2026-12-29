'use client';

import * as React from 'react';
import { Escape } from '@fluentui/keyboard-keys';
import { useTimeout, mergeCallbacks } from '@fluentui/react-utilities';
import type { Slot, ExtractSlotProps, SlotComponentType } from '@fluentui/react-utilities';
import type { ActiveDescendantImperativeRef } from '@fluentui/react-aria';
import type { UseTriggerSlotState } from '../../utils/useTriggerSlot';
import { useTriggerSlot } from '../../utils/useTriggerSlot';
import { getDropdownActionFromKey } from '../../utils/dropdownKeyActions';

type UseButtonTriggerSlotOptions = {
  state: UseTriggerSlotState;
  defaultProps: unknown;
  activeDescendantController: ActiveDescendantImperativeRef;
};

/**
 * useButtonTriggerSlot returns a tuple of trigger/listbox shorthand,
 * with the semantics and event handlers needed for the Combobox and Dropdown components.
 * The element type of the ref should always match the element type used in the trigger shorthand.
 *
 * @internal
 */
export function useButtonTriggerSlot(
  triggerFromProps: NonNullable<Slot<'button'>>,
  ref: React.Ref<HTMLButtonElement>,
  options: UseButtonTriggerSlotOptions,
): SlotComponentType<ExtractSlotProps<Slot<'button'>>> {
  const {
    state: { open, setOpen, getOptionById },
    defaultProps,
    activeDescendantController,
  } = options;

  // jump to matching option based on typing
  const searchString = React.useRef('');
  const [setKeyTimeout] = useTimeout();
  const searchOnOpen = React.useRef(false);

  const moveToNextMatchingOption = (
    matcher: (optionText: string) => boolean,
    opt: { startFromNext: boolean; startFromFirst: boolean },
  ) => {
    const { startFromNext, startFromFirst } = opt;
    const isMatch = (id: string) => {
      const option = getOptionById(id);
      return !!option && matcher(option.text);
    };

    return (
      activeDescendantController.find(isMatch, {
        startFrom: startFromFirst
          ? undefined
          : startFromNext
          ? activeDescendantController.next({ passive: true })
          : activeDescendantController.active(),
      }) ||
      // Cycle back to first match
      activeDescendantController.find(isMatch)
    );
  };

  const moveToNextMatchingOptionWithSameCharacterHandling = (startFromFirst = false) => {
    if (
      moveToNextMatchingOption(
        optionText => {
          return optionText.toLocaleLowerCase().indexOf(searchString.current) === 0;
        },
        {
          // Slowly pressing the same key will cycle through options
          startFromNext: searchString.current.length === 1,
          startFromFirst,
        },
      )
    ) {
      return true;
    }

    // if there are no direct matches, check if the search is all the same letter, e.g. "aaa"
    if (
      allCharactersSame(searchString.current) &&
      moveToNextMatchingOption(
        optionText => {
          return optionText.toLocaleLowerCase().indexOf(searchString.current[0]) === 0;
        },
        {
          // if the search is all the same letter, cycle through options starting with that letter
          startFromNext: true,
          startFromFirst,
        },
      )
    ) {
      return true;
    }

    return false;
  };

  // Opening the list moves the active option to the selected or the first one, so the search has to run after that
  React.useEffect(() => {
    if (open && searchOnOpen.current) {
      searchOnOpen.current = false;
      moveToNextMatchingOptionWithSameCharacterHandling(true);
    }
  });

  // The app can refuse to open the list, or open it later. A click or a blur in between has nothing to do with the letter
  const cancelSearchOnOpen = () => {
    searchOnOpen.current = false;
  };

  const onTriggerKeyDown = (ev: React.KeyboardEvent<HTMLButtonElement>) => {
    const action = getDropdownActionFromKey(ev, { open });
    const isSearchPending = searchOnOpen.current;
    // Escape does nothing on a closed list, but it still cancels a waiting letter
    if (action !== 'None' || ev.key === Escape) {
      cancelSearchOnOpen();
    }

    // if the key was a char key, update search string
    if (action === 'Type') {
      // letters that were typed before the list was closed don't count
      if (!open && !isSearchPending) {
        searchString.current = '';
      }

      // update search string
      searchString.current += ev.key.toLowerCase();
      setKeyTimeout(() => {
        searchString.current = '';
        searchOnOpen.current = false;
      }, 500);

      if (!open) {
        searchOnOpen.current = true;
        setOpen(ev, true);
      } else if (!moveToNextMatchingOptionWithSameCharacterHandling()) {
        activeDescendantController.blur();
      }
    }
  };

  const trigger = useTriggerSlot(triggerFromProps, ref, {
    state: options.state,
    defaultProps,
    elementType: 'button',
    activeDescendantController,
  });
  // eslint-disable-next-line react-hooks/immutability, react-hooks/refs
  trigger.onKeyDown = mergeCallbacks(onTriggerKeyDown, trigger.onKeyDown);
  // eslint-disable-next-line react-hooks/immutability, react-hooks/refs
  trigger.onClick = mergeCallbacks(trigger.onClick, cancelSearchOnOpen);
  // eslint-disable-next-line react-hooks/immutability, react-hooks/refs
  trigger.onBlur = mergeCallbacks(trigger.onBlur, cancelSearchOnOpen);

  return trigger;
}

/**
 * @returns - whether every character in the string is the same
 */
function allCharactersSame(str: string) {
  for (let i = 1; i < str.length; i++) {
    if (str[i] !== str[i - 1]) {
      return false;
    }
  }

  return true;
}
