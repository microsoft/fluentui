'use client';

import * as React from 'react';
import { Option } from '../Option';
import { getIntrinsicElementProps } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type { OptionProps } from '../Option';

type UseComboboxFilterConfig<T extends { children: React.ReactNode; value: string } | string> = {
  /** Provides a custom filter for the option. */
  filter?: (optionText: string, query: string) => boolean;

  /** Provides a custom message to display when there are no options. */
  noOptionsMessage?: React.ReactNode;

  /** Provides a way to map an option object to a React key. By default, "value" is used. */
  optionToReactKey?: (option: T) => string;

  /** Provides a way to map an option object to a text used for search. By default, "value" is used. */
  optionToText?: (option: T) => string;

  /** Provides a custom render for the option. */
  renderOption?: (option: T) => JSXElement;
};

function defaultFilter(optionText: string, query: string) {
  if (query === '') {
    return true;
  }

  return optionText.toLowerCase().includes(query.toLowerCase());
}

function defaultToString(option: string | { value: string }) {
  return typeof option === 'string' ? option : option.value;
}

// v9's native props allow-list only contains bubble-phase event handlers, so capture variants
// (e.g. `onPointerDownCapture`) are forwarded when their base handler would be.
const getDivProps = (props: object): Record<string, unknown> => {
  const result: Record<string, unknown> = getIntrinsicElementProps('div', props);

  for (const [key, value] of Object.entries(props)) {
    if (/^on[A-Z]\w*Capture$/.test(key) && !(key in result)) {
      const baseName = key.slice(0, -'Capture'.length);

      if (baseName in getIntrinsicElementProps('div', { [baseName]: value })) {
        result[key] = value;
      }
    }
  }

  return result;
};

/**
 * @internal
 */
export function useComboboxFilter<T extends { children: React.ReactNode; value: string } | string>(
  query: string,
  options: T[],
  config: UseComboboxFilterConfig<T>,
): JSXElement[] {
  const {
    filter = defaultFilter,
    noOptionsMessage = "We couldn't find any matches.",
    optionToReactKey = defaultToString,
    optionToText = defaultToString,

    renderOption = (option: T) => {
      if (typeof option === 'string') {
        return <Option key={option}>{option}</Option>;
      }

      const optionProps = option as unknown as OptionProps;

      // Options may be arbitrary data records, so only native DOM props (including capture event handlers) and Option-specific props
      // are forwarded
      return (
        <Option
          {...getDivProps(optionProps)}
          checkIcon={optionProps.checkIcon}
          disabled={optionProps.disabled}
          key={optionToReactKey(option)}
          text={optionToText(option)}
          value={option.value}
        >
          {option.children}
        </Option>
      );
    },
  } = config;

  const filteredOptions = React.useMemo(() => {
    const searchValue = query.trim();

    return options.filter(option => filter(optionToText(option), searchValue));
  }, [options, optionToText, filter, query]);

  if (filteredOptions.length === 0) {
    return [
      <Option aria-disabled="true" key="no-results" text="">
        {noOptionsMessage}
      </Option>,
    ];
  }

  return filteredOptions.map(option => renderOption(option));
}
