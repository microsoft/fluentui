import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { InteractionTag } from '../InteractionTag';
import { TagGroup } from '../TagGroup';
import { InteractionTagPrimary } from './InteractionTagPrimary';

const requiredProps = {
  media: 'media',
  icon: 'i',
  primaryText: 'Primary text',
  secondaryText: 'Secondary text',
};

describe('InteractionTagPrimary', () => {
  isConformant({
    Component: InteractionTagPrimary,
    displayName: 'InteractionTagPrimary',
    requiredProps,
  });

  it('selects the tag and calls onClick', () => {
    const onClick = jest.fn();
    const onTagSelect = jest.fn();
    const { getByRole } = render(
      <TagGroup onTagSelect={onTagSelect}>
        <InteractionTag value="a">
          <InteractionTagPrimary onClick={onClick}>A</InteractionTagPrimary>
        </InteractionTag>
      </TagGroup>,
    );

    fireEvent.click(getByRole('button'));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onTagSelect).toHaveBeenCalledTimes(1);
    expect(onTagSelect).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ value: 'a' }));
    expect(getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  it('does not select the tag when onClick prevents the default', () => {
    const onTagSelect = jest.fn();
    const { getByRole } = render(
      <TagGroup onTagSelect={onTagSelect}>
        <InteractionTag value="a">
          <InteractionTagPrimary onClick={ev => ev.preventDefault()}>A</InteractionTagPrimary>
        </InteractionTag>
      </TagGroup>,
    );

    fireEvent.click(getByRole('button'));

    expect(onTagSelect).not.toHaveBeenCalled();
    expect(getByRole('button').getAttribute('aria-pressed')).toBe('false');
  });
});
