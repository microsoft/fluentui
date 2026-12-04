import * as React from 'react';
import * as ReactDOM from 'react-dom';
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
      // `fireEvent` returns false when the event was default-prevented, which would stop the button activating.
      expect(fireEvent.keyDown(getByText('Inner'), { key: 'Enter' })).toBe(true);
      expect(onSelectionChange).not.toHaveBeenCalled();
    });

    it('still toggles on Enter on the card and calls a consumer onKeyDown for inner controls', () => {
      const onSelectionChange = jest.fn();
      const onKeyDown = jest.fn();
      const { getByRole, getByText } = render(
        <Card selected={false} onSelectionChange={onSelectionChange} onKeyDown={onKeyDown}>
          <button>Inner</button>
        </Card>,
      );
      fireEvent.keyDown(getByText('Inner'), { key: 'Enter' });
      expect(onKeyDown).toHaveBeenCalledTimes(1);
      expect(onSelectionChange).not.toHaveBeenCalled();

      fireEvent.keyDown(getByRole('group'), { key: 'Enter' });
      expect(onKeyDown).toHaveBeenCalledTimes(2);
      expect(onSelectionChange).toHaveBeenCalledTimes(1);
    });

    it('does not toggle selection when a native control with tabIndex -1 is clicked', () => {
      const onSelectionChange = jest.fn();
      const { getByText } = render(
        <Card selected={false} onSelectionChange={onSelectionChange}>
          <button tabIndex={-1}>Inner</button>
        </Card>,
      );
      fireEvent.click(getByText('Inner'));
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

    it.each([
      ['a label wrapping an input', <label key="l">Inner</label>],
      [
        'a contenteditable descendant',
        <div key="c" contentEditable suppressContentEditableWarning>
          <b>Inner</b>
        </div>,
      ],
    ])('does not toggle selection when %s is clicked', (_, control) => {
      const onSelectionChange = jest.fn();
      const { getByText } = render(
        <Card selected={false} onSelectionChange={onSelectionChange}>
          {control}
        </Card>,
      );
      fireEvent.click(getByText('Inner'));
      expect(onSelectionChange).not.toHaveBeenCalled();
    });

    it('does not toggle selection when portaled content is clicked', () => {
      const onSelectionChange = jest.fn();
      const Portaled = () => ReactDOM.createPortal(<span>Portaled</span>, document.body);
      const { getByText } = render(
        <Card selected={false} onSelectionChange={onSelectionChange}>
          <Portaled />
        </Card>,
      );
      fireEvent.click(getByText('Portaled'));
      expect(onSelectionChange).not.toHaveBeenCalled();
    });

    it('does not toggle selection when a control inside a shadow root is clicked', () => {
      const onSelectionChange = jest.fn();
      const { container } = render(
        <Card selected={false} onSelectionChange={onSelectionChange}>
          <span data-host />
        </Card>,
      );
      const button = document.createElement('button');
      container.querySelector('[data-host]')!.attachShadow({ mode: 'open' }).appendChild(button);
      button.click();
      expect(onSelectionChange).not.toHaveBeenCalled();
    });

    it('uses the default restriction when shouldRestrictTriggerAction is undefined', () => {
      const onSelectionChange = jest.fn();
      const { getByText } = render(
        <Card selected={false} onSelectionChange={onSelectionChange} shouldRestrictTriggerAction={undefined}>
          <button>Inner</button>
        </Card>,
      );
      fireEvent.click(getByText('Inner'));
      expect(onSelectionChange).not.toHaveBeenCalled();
    });

    it('lets a consumer shouldRestrictTriggerAction override the default', () => {
      const onSelectionChange = jest.fn();
      const { getByText } = render(
        <Card selected={false} onSelectionChange={onSelectionChange} shouldRestrictTriggerAction={() => false}>
          <button>Inner</button>
        </Card>,
      );
      fireEvent.click(getByText('Inner'));
      expect(onSelectionChange).toHaveBeenCalledTimes(1);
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
