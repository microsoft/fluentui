import { dialogAdapter } from './dialogAdapter';

const createDialog = () => {
  const dialog = document.createElement('dialog');
  document.body.append(dialog);
  return dialog;
};

describe('dialogAdapter.show for mode="modal"', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('does not open a disconnected dialog', () => {
    const dialog = document.createElement('dialog');
    const showModal = jest.spyOn(dialog, 'showModal');

    expect(dialogAdapter.show(dialog, 'modal')).toBe(false);
    expect(showModal).not.toHaveBeenCalled();
  });

  it('closes a dialog open non-modally before opening it modally', () => {
    const dialog = createDialog();
    dialog.setAttribute('open', '');
    // Open, but not modal
    jest.spyOn(dialog, 'matches').mockImplementation(selector => selector !== ':modal');
    const calls: string[] = [];
    jest.spyOn(dialog, 'close').mockImplementation(() => {
      calls.push('close');
      dialog.removeAttribute('open');
    });
    jest.spyOn(dialog, 'showModal').mockImplementation(() => {
      if (dialog.open) {
        throw new DOMException('Already open', 'InvalidStateError');
      }
      calls.push('showModal');
      dialog.setAttribute('open', '');
    });

    expect(dialogAdapter.show(dialog, 'modal')).toBe(true);
    expect(calls).toEqual(['close', 'showModal']);
  });

  it('reports a showModal() that throws as not shown', () => {
    const dialog = createDialog();
    jest.spyOn(dialog, 'showModal').mockImplementation(() => {
      throw new DOMException('Blocked', 'InvalidStateError');
    });

    expect(() => dialogAdapter.show(dialog, 'modal')).not.toThrow();
    expect(dialogAdapter.show(dialog, 'modal')).toBe(false);
  });
});
