import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { TeachingPopoverCarouselFooterButton } from './TeachingPopoverCarouselFooterButton';
import type { TeachingPopoverCarouselFooterButtonProps } from './TeachingPopoverCarouselFooterButton.types';

describe('TeachingPopoverCarouselFooterButton', () => {
  isConformant({
    Component: TeachingPopoverCarouselFooterButton as React.FunctionComponent<TeachingPopoverCarouselFooterButtonProps>,
    displayName: 'TeachingPopoverCarouselFooterButton',
  });

  // TODO add more tests here, and create visual regression tests in /apps/vr-tests

  it('renders a default state', () => {
    const result = render(
      <TeachingPopoverCarouselFooterButton navType="next" altText="altText">
        Default TeachingPopoverCarouselFooterButton
      </TeachingPopoverCarouselFooterButton>,
    );
    expect(result.container).toMatchSnapshot();
  });
});

describe('TeachingPopoverCarouselFooterButton DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <TeachingPopoverCarouselFooterButton
        navType="next"
        altText="Finish"
        appearance="primary"
        disabledFocusable={false}
        icon={<span />}
        iconPosition="after"
        shape="circular"
        size="large"
      >
        Next
      </TeachingPopoverCarouselFooterButton>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual(['class', 'type']);
  });
});

describe('TeachingPopoverCarouselFooterButton type', () => {
  const renderInForm = (element: React.ReactElement) => {
    const onSubmit = jest.fn((event: React.FormEvent) => event.preventDefault());
    const result = render(<form onSubmit={onSubmit}>{element}</form>);
    return { ...result, onSubmit, root: result.container.querySelector('form')!.firstElementChild as HTMLElement };
  };

  it('keeps type="button" when type is explicitly undefined, so it does not submit a form', () => {
    const { root, onSubmit } = renderInForm(
      <TeachingPopoverCarouselFooterButton navType="next" altText="Finish" type={undefined}>
        Next
      </TeachingPopoverCarouselFooterButton>,
    );

    expect(root.getAttribute('type')).toBe('button');
    fireEvent.click(root);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('preserves an explicit type="submit"', () => {
    const { root, onSubmit } = renderInForm(
      <TeachingPopoverCarouselFooterButton navType="next" altText="Finish" type="submit">
        Next
      </TeachingPopoverCarouselFooterButton>,
    );

    expect(root.getAttribute('type')).toBe('submit');
    fireEvent.click(root);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('does not add type="button" to an anchor', () => {
    const { root } = renderInForm(
      <TeachingPopoverCarouselFooterButton as="a" href="#next" navType="next" altText="Finish">
        Next
      </TeachingPopoverCarouselFooterButton>,
    );

    expect(root.tagName).toBe('A');
    expect(root.hasAttribute('type')).toBe(false);
  });
});
