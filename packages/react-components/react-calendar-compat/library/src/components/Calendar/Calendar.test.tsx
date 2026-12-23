import * as React from 'react';
import { act, render, screen } from '@testing-library/react';
import { setVirtualParent } from '@fluentui/react-utilities';
import { Calendar } from './Calendar';
import { isConformant } from '../../testing/isConformant';
import type { ICalendar } from './Calendar.types';

describe('Calendar', () => {
  isConformant({
    Component: Calendar,
    displayName: 'Calendar',
    disabledTests: [
      // compat components that are closer to their v8 counterparts do not adhere to this test
      'consistent-callback-args',
      // Calendar is not exported at the top level since it's an internal component
      'exported-top-level',
      // Calendar classnames are not exported since they are internal and are used differently compared to how v9
      // uses classnames
      'component-has-static-classnames-object',
    ],
  });

  it('should render without crashing when value is undefined', () => {
    expect(() => render(<Calendar value={undefined} />)).not.toThrow();
  });

  it('should render correctly when value is undefined', () => {
    const { container } = render(<Calendar value={undefined} />);
    expect(container.querySelector('[role="grid"]')).not.toBeNull();
  });

  describe('componentRef.focus()', () => {
    const nextFrame = () =>
      act(
        () =>
          new Promise<void>(resolve => {
            requestAnimationFrame(() => resolve());
          }),
      );

    const renderCalendar = (wrap: (calendar: React.ReactElement) => React.ReactElement) => {
      const componentRef = React.createRef<ICalendar>();
      render(wrap(<Calendar componentRef={componentRef} />));

      return () => componentRef.current?.focus();
    };

    it('moves the focus to the calendar on the next frame', async () => {
      const focusCalendar = renderCalendar(calendar => calendar);

      focusCalendar();
      expect(document.activeElement).toBe(document.body);

      await nextFrame();
      expect(screen.getAllByRole('grid')[0].contains(document.activeElement)).toBe(true);
    });

    it('leaves the focus in another modal that took it in the meantime', async () => {
      const focusCalendar = renderCalendar(calendar => (
        <>
          <button>Field</button>
          {calendar}
          <div role="alertdialog" aria-modal="true">
            <button>OK</button>
          </div>
        </>
      ));

      screen.getByText('Field').focus();
      focusCalendar();
      screen.getByText('OK').focus();

      await nextFrame();
      expect(document.activeElement).toBe(screen.getByText('OK'));
    });

    it('leaves the focus in a portal of another modal that took it in the meantime', async () => {
      const focusCalendar = renderCalendar(calendar => (
        <>
          <button>Field</button>
          {calendar}
          <div role="alertdialog" aria-modal="true" />
          <div role="menu">
            <button>Menu item</button>
          </div>
        </>
      ));

      setVirtualParent(screen.getByRole('menu'), screen.getByRole('alertdialog'));
      screen.getByText('Field').focus();
      focusCalendar();
      screen.getByText('Menu item').focus();

      await nextFrame();
      expect(document.activeElement).toBe(screen.getByText('Menu item'));
    });

    it('leaves the focus in another modal in a shadow root that took it in the meantime', async () => {
      const focusCalendar = renderCalendar(calendar => (
        <>
          <button>Field</button>
          {calendar}
          <div data-testid="host" />
        </>
      ));

      const shadowRoot = screen.getByTestId('host').attachShadow({ mode: 'open' });
      const modal = document.createElement('div');
      modal.setAttribute('role', 'alertdialog');
      modal.setAttribute('aria-modal', 'true');
      const button = modal.appendChild(document.createElement('button'));
      shadowRoot.appendChild(modal);

      screen.getByText('Field').focus();
      focusCalendar();
      button.focus();

      await nextFrame();
      expect(shadowRoot.activeElement).toBe(button);
    });

    it('moves the focus to the calendar when an element outside of a modal took it in the meantime', async () => {
      const focusCalendar = renderCalendar(calendar => (
        <>
          <button>Field</button>
          {calendar}
          <button>Menu trigger</button>
        </>
      ));

      screen.getByText('Field').focus();
      focusCalendar();
      screen.getByText('Menu trigger').focus();

      await nextFrame();
      expect(screen.getAllByRole('grid')[0].contains(document.activeElement)).toBe(true);
    });

    it('moves the focus to the calendar when the modal around the calendar took it in the meantime', async () => {
      const focusCalendar = renderCalendar(calendar => (
        <div role="dialog" aria-modal="true">
          <button>Menu trigger</button>
          {calendar}
        </div>
      ));

      // An element outside of the modal has the focus at the request
      const field = document.body.appendChild(document.createElement('button'));
      field.focus();
      focusCalendar();
      field.remove();
      screen.getByText('Menu trigger').focus();

      await nextFrame();
      expect(screen.getAllByRole('grid')[0].contains(document.activeElement)).toBe(true);
    });

    it('moves the focus to the calendar when a menu in another modal gives the focus back to its trigger', async () => {
      const focusCalendar = renderCalendar(calendar => (
        <>
          {calendar}
          <div role="dialog" aria-modal="true">
            <button>Menu trigger</button>
          </div>
          <div role="menu">
            <button>Pick a date</button>
          </div>
        </>
      ));

      // The popover of a Menu is in a portal, which links it to the modal that the Menu is in
      const menu = screen.getByRole('menu');
      setVirtualParent(menu, screen.getByRole('dialog'));
      screen.getByText('Pick a date').focus();
      focusCalendar();
      setVirtualParent(menu, undefined);
      screen.getByText('Menu trigger').focus();

      await nextFrame();
      expect(screen.getAllByRole('grid')[0].contains(document.activeElement)).toBe(true);
    });

    it('moves the focus to the calendar when nothing had the focus at the request', async () => {
      const focusCalendar = renderCalendar(calendar => (
        <>
          {calendar}
          <div role="dialog" aria-modal="true">
            <button>Menu trigger</button>
          </div>
        </>
      ));

      // A Menu without a motion removes its popover before the request, and focuses its trigger after it
      focusCalendar();
      screen.getByText('Menu trigger').focus();

      await nextFrame();
      expect(screen.getAllByRole('grid')[0].contains(document.activeElement)).toBe(true);
    });

    it('moves the focus to the calendar when another modal already had it', async () => {
      const focusCalendar = renderCalendar(calendar => (
        <>
          {calendar}
          <div role="dialog" aria-modal="true">
            <button>Pick a date and close</button>
          </div>
        </>
      ));

      screen.getByText('Pick a date and close').focus();
      focusCalendar();

      await nextFrame();
      expect(screen.getAllByRole('grid')[0].contains(document.activeElement)).toBe(true);
    });
  });
});
