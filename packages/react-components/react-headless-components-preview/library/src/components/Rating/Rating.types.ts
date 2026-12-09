import type { RatingBaseState } from '@fluentui/react-rating';

export type { RatingSlots, RatingBaseProps as RatingProps, RatingContextValues } from '@fluentui/react-rating';

/**
 * Rating component state
 */
export type RatingState = RatingBaseState & {
  root: {
    /**
     * Data attribute set when the rating is invalid, e.g. inside a `<Field validationState="error">`.
     */
    'data-invalid'?: string;
  };
};
