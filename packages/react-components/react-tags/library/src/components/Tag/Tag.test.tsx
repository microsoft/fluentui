import * as React from 'react';
import { Tag } from './Tag';
import { isConformant } from '../../testing/isConformant';
import type { TagProps } from './Tag.types';
import { render } from '@testing-library/react';

const requiredProps: TagProps = {
  dismissible: true,
  icon: 'i',
  media: 'media',
  primaryText: 'Primary text',
  secondaryText: 'Secondary text',
};

describe('Tag', () => {
  isConformant<TagProps>({
    Component: Tag,
    displayName: 'Tag',
    requiredProps,
  });

  it('should render root as a span', () => {
    const { getByTestId } = render(<Tag data-testid="testid">Tag</Tag>);
    expect(getByTestId('testid').tagName).toBe('SPAN');
  });

  it('should render root as a button for dismissible tag', () => {
    const { queryByRole } = render(<Tag dismissible>Tag</Tag>);
    expect(queryByRole('button')).not.toBe(null);
  });
});

describe('Tag DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <Tag
        appearance="brand"
        disabled
        dismissIcon="d"
        icon="i"
        media="m"
        primaryText="p"
        secondaryText="s"
        selected
        shape="circular"
        size="small"
        value="tag-value"
      />,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual([
      'aria-pressed',
      'class',
      'id',
    ]);
  });

  it('renders disabled on a dismissible root', () => {
    const { container } = render(<Tag dismissible disabled value="tag-value" />);

    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual([
      'class',
      'disabled',
      'id',
      'type',
    ]);
  });

  it('renders disabled on a button root override', () => {
    const { getByRole } = render(<Tag as="button" disabled />);

    expect((getByRole('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('keeps native button type behavior for a non-dismissible button root override', () => {
    const onSubmit = jest.fn((ev: React.FormEvent) => ev.preventDefault());
    const { getByRole } = render(
      <form onSubmit={onSubmit}>
        <Tag as="button">tag</Tag>
      </form>,
    );

    const button = getByRole('button') as HTMLButtonElement;
    expect(button.hasAttribute('type')).toBe(false);
    button.click();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('does not render disabled on a span root override', () => {
    const { getByTestId } = render(<Tag as="span" dismissible disabled data-testid="tag" />);

    expect(getByTestId('tag').tagName).toBe('SPAN');
    expect(getByTestId('tag').hasAttribute('disabled')).toBe(false);
    expect(getByTestId('tag').hasAttribute('type')).toBe(false);
  });

  it('defaults dismissIcon role to img only when aria-label or aria-labelledby is provided', () => {
    const { getByTestId } = render(
      <>
        <Tag dismissible dismissIcon={{ 'data-testid': 'plain' } as TagProps['dismissIcon']}>
          Plain
        </Tag>
        <Tag
          dismissible
          dismissIcon={{ 'aria-label': undefined, 'data-testid': 'undefined-label' } as TagProps['dismissIcon']}
        >
          UndefinedLabel
        </Tag>
        <Tag dismissible dismissIcon={{ 'aria-label': 'Remove', 'data-testid': 'labeled' } as TagProps['dismissIcon']}>
          Labeled
        </Tag>
        <Tag
          dismissible
          dismissIcon={{ 'aria-labelledby': 'remove-id', 'data-testid': 'labelledby' } as TagProps['dismissIcon']}
        >
          LabelledBy
        </Tag>
        <Tag
          dismissible
          dismissIcon={
            { 'aria-label': 'Remove', role: 'presentation', 'data-testid': 'custom-role' } as TagProps['dismissIcon']
          }
        >
          CustomRole
        </Tag>
      </>,
    );

    expect(getByTestId('plain').getAttribute('role')).toBeNull();
    expect(getByTestId('undefined-label').getAttribute('role')).toBeNull();
    expect(getByTestId('labeled').getAttribute('role')).toBe('img');
    expect(getByTestId('labelledby').getAttribute('role')).toBe('img');
    expect(getByTestId('custom-role').getAttribute('role')).toBe('presentation');
  });
});
