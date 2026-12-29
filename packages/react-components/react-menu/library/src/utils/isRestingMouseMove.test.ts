import type * as React from 'react';
import { isRestingMouseMove } from './isRestingMouseMove';

describe('isRestingMouseMove', () => {
  const button = document.createElement('button');

  // A trusted event can't be dispatched from a script
  const getEvent = (movementX = 0) =>
    ({ isTrusted: true, movementX, movementY: 0, currentTarget: button } as unknown as React.MouseEvent);

  beforeEach(() => {
    document.body.append(button);
    button.focus();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    button.removeAttribute('data-fui-focus-visible');
    button.remove();
  });

  it.each([true, false])('depends on :focus-visible for a movement of 0 (%s)', isFocusVisible => {
    jest.spyOn(button, 'matches').mockReturnValue(isFocusVisible);

    expect(isRestingMouseMove(getEvent())).toBe(isFocusVisible);
  });

  it('is false for a mouse that moves', () => {
    jest.spyOn(button, 'matches').mockReturnValue(true);

    expect(isRestingMouseMove(getEvent(1))).toBe(false);
  });

  it('uses the attribute of FluentProvider in a browser without :focus-visible', () => {
    jest.spyOn(button, 'matches').mockImplementation(() => {
      throw new SyntaxError("':focus-visible' is not a valid selector");
    });

    expect(isRestingMouseMove(getEvent())).toBe(false);

    button.setAttribute('data-fui-focus-visible', '');
    expect(isRestingMouseMove(getEvent())).toBe(true);
  });
});
