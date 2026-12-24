import type * as React from 'react';
import { getDropdownActionFromKey } from './dropdownKeyActions';

const keydown = (key: string, init: KeyboardEventInit = {}) => new KeyboardEvent('keydown', { key, ...init });

describe('getDropdownActionFromKey', () => {
  it.each([
    ['Enter', 'CloseSelect'],
    ['Escape', 'Close'],
    ['ArrowDown', 'Next'],
    ['ArrowUp', 'Previous'],
  ])('maps %s to %s when not composing', (key, action) => {
    expect(getDropdownActionFromKey(keydown(key))).toBe(action);
  });

  it.each(['Enter', 'Escape', 'ArrowDown', 'ArrowUp', 'Home', 'End'])(
    'returns None for %s while an IME is composing',
    key => {
      expect(getDropdownActionFromKey(keydown(key, { isComposing: true }))).toBe('None');
      expect(getDropdownActionFromKey(keydown(key, { isComposing: true }), { open: false })).toBe('None');
    },
  );

  it('returns None for the keydown with keyCode 229 that ends a composition', () => {
    expect(getDropdownActionFromKey(keydown('Enter', { keyCode: 229 }))).toBe('None');
  });

  it('returns Type for a character that starts or continues a composition', () => {
    expect(getDropdownActionFromKey(keydown('ㅎ', { keyCode: 229 }), { open: false })).toBe('Type');
    expect(getDropdownActionFromKey(keydown('ㅏ', { isComposing: true, keyCode: 229 }))).toBe('Type');
  });

  it('reads isComposing from nativeEvent for React keyboard events', () => {
    const nativeEvent = keydown('Enter', { isComposing: true });
    const event = {
      key: 'Enter',
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      nativeEvent,
    } as unknown as React.KeyboardEvent;
    expect(getDropdownActionFromKey(event)).toBe('None');
  });
});
