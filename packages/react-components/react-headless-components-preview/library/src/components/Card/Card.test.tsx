import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { Card } from './Card';
import { CardHeader } from './CardHeader';
import { CardFooter } from './CardFooter';
import { CardPreview } from './CardPreview';

describe('Card', () => {
  isConformant({
    Component: Card,
    displayName: 'Card',
  });

  it('renders a default state', () => {
    const { getByRole } = render(<Card>Default Card</Card>);
    expect(getByRole('group')).toHaveTextContent('Default Card');

    // by default the card should not have the `data-selected` attribute
    expect(getByRole('group')).not.toHaveAttribute('data-selected');
  });

  it('renders a card with header, preview, and footer', () => {
    const { getByRole } = render(
      <Card>
        <CardPreview>Card Preview</CardPreview>
        <CardHeader header="Card Header" />
        <CardFooter>Card Footer</CardFooter>
      </Card>,
    );
    expect(getByRole('group')).toHaveTextContent('Card Preview');
    expect(getByRole('group')).toHaveTextContent('Card Header');
    expect(getByRole('group')).toHaveTextContent('Card Footer');
  });

  it('renders a selected card', () => {
    const { getByRole } = render(<Card selected>Selected Card</Card>);
    expect(getByRole('group')).toHaveAttribute('data-selected');
  });

  describe('inner controls and focus', () => {
    it('does not toggle selection when an inner control is activated', () => {
      const onSelectionChange = jest.fn();
      const { getByText } = render(
        <Card selected={false} onSelectionChange={onSelectionChange}>
          <button>Inner</button>
        </Card>,
      );
      fireEvent.click(getByText('Inner'));
      fireEvent.keyDown(getByText('Inner'), { key: 'Enter' });
      expect(onSelectionChange).not.toHaveBeenCalled();
    });

    it('toggles selection when non-focusable content is clicked', () => {
      const onSelectionChange = jest.fn();
      const { getByText } = render(
        <Card selected={false} onSelectionChange={onSelectionChange}>
          <span>Text</span>
          <button>Inner</button>
        </Card>,
      );
      fireEvent.click(getByText('Text'));
      expect(onSelectionChange).toHaveBeenCalledTimes(1);
      expect(onSelectionChange).toHaveBeenCalledWith(expect.anything(), { selected: true });
    });

    it('is focusable when interactive', () => {
      const { getByRole } = render(<Card onClick={jest.fn()}>text</Card>);
      expect(getByRole('group')).toHaveAttribute('tabindex', '0');
    });

    it('keeps a consumer tabIndex', () => {
      const { getByRole } = render(
        <Card onClick={jest.fn()} tabIndex={-1}>
          text
        </Card>,
      );
      expect(getByRole('group')).toHaveAttribute('tabindex', '-1');
    });

    it('is not focusable when not interactive or disabled', () => {
      const { getAllByRole } = render(
        <>
          <Card>text</Card>
          <Card onClick={jest.fn()} disabled>
            text
          </Card>
        </>,
      );
      getAllByRole('group').forEach(el => expect(el).not.toHaveAttribute('tabindex'));
    });
  });
});
