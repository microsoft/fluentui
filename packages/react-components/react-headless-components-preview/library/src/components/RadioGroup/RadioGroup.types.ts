import type {
  RadioGroupBaseProps,
  RadioGroupBaseState,
  RadioGroupProps as RadioGroupFullProps,
} from '@fluentui/react-radio';

export type { RadioGroupSlots, RadioGroupContextValues } from '@fluentui/react-radio';

/**
 * RadioGroup props
 */
export type RadioGroupProps = RadioGroupBaseProps & Pick<RadioGroupFullProps, 'layout'>;

/**
 * RadioGroup state
 */
export type RadioGroupState = RadioGroupBaseState &
  Required<Pick<RadioGroupProps, 'layout'>> & {
    root: {
      /**
       * Data attribute set when the radio group is disabled.
       */
      'data-disabled'?: string;

      /**
       * Data attribute set when the radio group is invalid.
       */
      'data-invalid'?: string;

      /**
       * Data attribute with the radio group's orientation, `horizontal` for both horizontal layouts.
       */
      'data-orientation'?: string;
    };
  };
