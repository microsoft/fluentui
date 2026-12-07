import type { ElementViewTemplate } from '@microsoft/fast-element';
import { expect, test } from '../../test/playwright/index.js';
import type { Radio } from '../radio/index.js';
import { tagName as RadioTagName } from '../radio/radio.options.js';
import type { RadioGroup } from './radio-group.js';
import { tagName } from './radio-group.options.js';

test.describe('RadioGroup', () => {
  test.use({
    tagName,
    waitFor: [RadioTagName],
  });

  test('should set default host attributes when connected', async ({ fastPage }) => {
    await fastPage.setTemplate();

    await expect(fastPage.element).toHaveAttribute('focusgroup', 'radiogroup wrap');
  });

  for (const focusgroup of ['none', '']) {
    test(`should preserve authored host attributes when connected with focusgroup="${focusgroup}"`, async ({
      fastPage,
    }) => {
      await fastPage.setTemplate({ attributes: { focusgroup } });

      await expect(fastPage.element).toHaveAttribute('focusgroup', focusgroup);
    });
  }

  test('should create with document.createElement()', async ({ page, fastPage }) => {
    await fastPage.setTemplate();

    let hasError = false;

    page.on('pageerror', () => {
      hasError = true;
    });

    await page.evaluate(tagName => {
      document.createElement(tagName);
    }, tagName);

    expect(hasError).toBe(false);
  });

  test('should have a role of `radiogroup`', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate();

    await expect(element).toHaveJSProperty('elementInternals.role', 'radiogroup');
  });

  test('should support radio and radio group subclasses with unrelated tag names', async ({ fastPage, page }) => {
    await fastPage.setTemplate();

    await fastPage.element.evaluate(async (node: RadioGroup, radioTagName) => {
      const radio = node.ownerDocument.createElement(radioTagName) as Radio;
      const RadioClass = radio.constructor as typeof Radio;
      const RadioGroupClass = node.constructor as typeof RadioGroup;

      class Swatch extends RadioClass {}
      class SwatchGroup extends RadioGroupClass {}

      await Swatch.define({
        name: 'test-swatch',
        template: radio.$fastController.definition.template as ElementViewTemplate<Radio>,
        styles: radio.$fastController.definition.styles,
      });
      await SwatchGroup.define({
        name: 'test-swatch-group',
        template: node.$fastController.definition.template as ElementViewTemplate<RadioGroup>,
        styles: node.$fastController.definition.styles,
      });

      const group = node.ownerDocument.createElement('test-swatch-group');
      group.innerHTML = `
        <test-swatch value="first" checked>First</test-swatch>
        <test-swatch value="second">Second</test-swatch>
        <unrelated-radio></unrelated-radio>
        <input type="radio">
      `;
      node.replaceWith(group);
    }, RadioTagName);

    const group = page.locator('test-swatch-group');
    const swatches = group.locator('test-swatch');

    await expect(group).toHaveJSProperty('constructor.elementIdentity', 'radio-group');
    await expect(swatches.first()).toHaveJSProperty('constructor.elementIdentity', 'radio');
    await expect.poll(() => group.evaluate((node: RadioGroup) => node.radios?.length)).toBe(2);
    await expect(group).toHaveJSProperty('value', 'first');

    await swatches.nth(1).click();

    await expect(group).toHaveJSProperty('value', 'second');
    await expect(swatches.first()).toHaveJSProperty('checked', false);
    await expect(swatches.nth(1)).toHaveJSProperty('checked', true);

    await group.evaluate(node => node.setAttribute('disabled', ''));

    await expect(swatches.first()).toHaveJSProperty('disabled', true);
    await expect(swatches.nth(1)).toHaveJSProperty('disabled', true);
  });

  test('should set a default `aria-orientation` value when `orientation` is not defined', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate();

    await expect(element).toHaveJSProperty('elementInternals.ariaOrientation', 'horizontal');
  });

  test('should preserve group validity when radio custom validity is cleared', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radio = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} required>
          <${RadioTagName}></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await expect(radio).toHaveJSProperty('validity.valueMissing', true);
    const nativeValidationMessage = await radio.evaluate((node: Radio) => node.validationMessage);

    await radio.evaluate((node: Radio) => {
      node.setCustomValidity('Custom error');
    });

    await expect(radio).toHaveJSProperty('validity.customError', true);
    await expect(radio).toHaveJSProperty('validity.valueMissing', true);

    await element.evaluate((node: RadioGroup) => {
      node.disabled = true;
    });

    await expect(radio).toHaveJSProperty('validity.valid', true);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(true);

    await element.evaluate((node: RadioGroup) => {
      node.disabled = false;
    });

    await expect(radio).toHaveJSProperty('validity.customError', true);
    await expect(radio).toHaveJSProperty('validity.valueMissing', true);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(false);

    await element.evaluate((node: RadioGroup) => {
      node.setValidity();
    });

    await expect(radio).toHaveJSProperty('validity.customError', true);
    await expect(radio).toHaveJSProperty('validity.valueMissing', true);

    await radio.evaluate((node: Radio) => {
      node.setCustomValidity('');
    });

    await expect(radio).toHaveJSProperty('validity.customError', false);
    await expect(radio).toHaveJSProperty('validity.valueMissing', true);
    await expect(radio).toHaveJSProperty('validationMessage', nativeValidationMessage);
  });

  test('should restore the submitted value after the group is re-enabled', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radios.nth(1).click();
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('bar');

    await element.evaluate((node: RadioGroup) => {
      node.disabled = true;
    });

    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe(null);

    await element.evaluate((node: RadioGroup) => {
      node.disabled = false;
    });

    await expect(element).toHaveJSProperty('checkedIndex', 1);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('bar');
  });

  test('should restore the submitted value after a selected radio is re-enabled', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radios.nth(1).click();

    await radios.nth(1).evaluate((node: Radio) => {
      node.disabled = true;
    });

    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe(null);

    await radios.nth(1).evaluate((node: Radio) => {
      node.disabled = false;
    });

    await expect(element).toHaveJSProperty('checkedIndex', 1);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('bar');
  });

  test('should clear group validity from disabled radios after a valid selection', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} required>
          <${RadioTagName}></${RadioTagName}>
          <${RadioTagName}></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await expect(radios.first()).toHaveJSProperty('validity.valueMissing', true);

    await radios.first().evaluate((node: Radio) => {
      node.disabled = true;
    });
    await radios.nth(1).click();

    await expect(radios.first()).toHaveJSProperty('validity.valueMissing', false);

    await radios.first().evaluate((node: Radio) => {
      node.disabled = false;
    });

    await expect(radios.first()).toHaveJSProperty('validity.valueMissing', false);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(true);
  });

  test('should recalculate group validity when a radio is checked programmatically', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radio = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} required>
          <${RadioTagName}></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await expect(radio).toHaveJSProperty('validity.valueMissing', true);

    await radio.evaluate((node: Radio) => {
      node.setCustomValidity('Custom error');
      node.checked = true;
    });

    await expect(radio).toHaveJSProperty('validity.customError', true);
    await expect(radio).toHaveJSProperty('validity.valueMissing', false);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(false);

    await radio.evaluate((node: Radio) => {
      node.setCustomValidity('');
    });

    await expect(radio).toHaveJSProperty('validity.valid', true);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(true);
  });

  test('should reconcile and submit direct checked assignments', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radios.first().evaluate((node: Radio) => {
      node.checked = true;
    });

    await expect(element).toHaveJSProperty('checkedIndex', 0);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('foo');

    await radios.nth(1).evaluate((node: Radio) => {
      node.checked = true;
    });

    await expect(radios.first()).toHaveJSProperty('checked', false);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
    await expect(element).toHaveJSProperty('checkedIndex', 1);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('bar');
  });

  test('should preserve the enabled checked radio when a disabled radio clears custom validity', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radios.first().click();
    await radios.first().evaluate((node: Radio) => {
      node.disabled = true;
    });
    await radios.nth(1).evaluate((node: Radio) => {
      node.checked = true;
      node.setCustomValidity('Enabled error');
    });

    await radios.first().evaluate((node: Radio) => {
      node.setCustomValidity('Disabled error');
      node.setCustomValidity('');
    });

    await expect(radios.first()).toHaveJSProperty('checked', true);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
    await expect(radios.first()).toHaveJSProperty('validity.customError', false);
    await expect(radios.nth(1)).toHaveJSProperty('validity.customError', true);
    await expect(element).toHaveJSProperty('checkedIndex', 0);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('bar');
  });

  test('should revalidate once for group-owned checked updates', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      `,
    });

    const validityUpdates = await element.evaluate((node: RadioGroup) => {
      const setValidity = node.setValidity.bind(node);
      let calls = 0;
      node.setValidity = (...args) => {
        calls++;
        setValidity(...args);
      };

      node.checkRadio(1, true);
      return calls;
    });

    expect(validityUpdates).toBe(1);
  });

  test('should revalidate once for group-owned disabled updates', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      `,
    });

    await element.evaluate((node: RadioGroup & { validityCallState?: { calls: number } }) => {
      const setValidity = node.setValidity.bind(node);
      const state = { calls: 0 };
      node.validityCallState = state;
      node.setValidity = (...args) => {
        state.calls++;
        setValidity(...args);
      };

      node.disabled = true;
    });

    await expect
      .poll(() =>
        element.evaluate(
          (node: RadioGroup & { validityCallState?: { calls: number } }) => node.validityCallState?.calls,
        ),
      )
      .toBe(1);

    await element.evaluate((node: RadioGroup & { validityCallState?: { calls: number } }) => {
      node.validityCallState!.calls = 0;
      node.disabled = false;
    });

    await expect
      .poll(() =>
        element.evaluate(
          (node: RadioGroup & { validityCallState?: { calls: number } }) => node.validityCallState?.calls,
        ),
      )
      .toBe(1);
  });

  test('should revalidate once when initializing a disabled group with radios', async ({ fastPage }) => {
    const { element } = fastPage;
    const radioCount = 10;

    await fastPage.setTemplate({ attributes: { disabled: true } });

    await element.evaluate(
      (node: RadioGroup & { validityCallState?: { calls: number } }, radioTagName) => {
        const setValidity = node.setValidity.bind(node);
        const state = { calls: 0 };
        node.validityCallState = state;
        node.setValidity = (...args) => {
          state.calls++;
          setValidity(...args);
        };
        node.innerHTML = Array.from(
          { length: radioTagName.count },
          () => `<${radioTagName.name}></${radioTagName.name}>`,
        ).join('');
      },
      { name: RadioTagName, count: radioCount },
    );

    await expect.poll(() => element.evaluate((node: RadioGroup) => node.radios?.length)).toBe(radioCount);
    await expect
      .poll(() =>
        element.evaluate(
          (node: RadioGroup & { validityCallState?: { calls: number } }) => node.validityCallState?.calls,
        ),
      )
      .toBe(1);
    await expect(element.locator(RadioTagName)).toHaveCount(radioCount);
    for (const radio of await element.locator(RadioTagName).all()) {
      await expect(radio).toHaveJSProperty('disabled', true);
    }
  });

  test('should revalidate once when a populated group reconnects', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <div id="host">
        <${tagName}>
          <${RadioTagName}></${RadioTagName}>
          <${RadioTagName}></${RadioTagName}>
          <${RadioTagName}></${RadioTagName}>
        </${tagName}>
      </div>
    `);

    const validityUpdates = await element.evaluate(async (node: RadioGroup) => {
      const host = node.parentElement!;
      const setValidity = node.setValidity.bind(node);
      let calls = 0;
      node.setValidity = (...args) => {
        calls++;
        setValidity(...args);
      };

      node.remove();
      host.append(node);
      node.remove();
      host.append(node);
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

      return calls;
    });

    expect(validityUpdates).toBe(1);

    await radios.nth(1).evaluate((node: Radio) => {
      node.checked = true;
    });

    await expect(radios.first()).toHaveJSProperty('checked', false);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
    await expect(radios.nth(2)).toHaveJSProperty('checked', false);
  });

  test('should preserve custom validity across group reconnect', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radio = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form id="host">
        <${tagName} name="radio" required>
          <${RadioTagName} value="foo"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radio.evaluate((node: Radio) => {
      node.setCustomValidity('Custom error');
    });

    await element.evaluate((node: RadioGroup) => {
      const form = node.closest('form')!;
      node.remove();
      form.append(node);
    });

    await expect(radio).toHaveJSProperty('validity.customError', true);
    await expect(radio).toHaveJSProperty('validationMessage', 'Custom error');
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(false);

    await radio.evaluate((node: Radio) => {
      node.setCustomValidity('Updated error');
    });

    await expect(radio).toHaveJSProperty('validity.customError', true);
    await expect(radio).toHaveJSProperty('validationMessage', 'Updated error');
  });

  test('should apply direct user updates made during reconnect', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form id="host">
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    const validityUpdates = await element.evaluate(async (node: RadioGroup) => {
      const form = node.closest('form')!;
      const setValidity = node.setValidity.bind(node);
      let calls = 0;
      node.setValidity = (...args) => {
        calls++;
        setValidity(...args);
      };
      node.remove();
      form.append(node);
      node.radios[1].checked = true;
      node.radios[1].setCustomValidity('Updated during reconnect');
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return calls;
    });

    expect(validityUpdates).toBe(1);
    await expect(radios.first()).toHaveJSProperty('checked', false);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
    await expect(radios.nth(1)).toHaveJSProperty('validity.customError', true);
    await expect(radios.nth(1)).toHaveJSProperty('validationMessage', 'Updated during reconnect');
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('bar');
  });

  test('should apply first initialization semantics after reconnecting an empty group', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <div id="host">
        <${tagName} value="bar"></${tagName}>
      </div>
    `);

    await element.evaluate((node: RadioGroup, radioTagName) => {
      const host = node.parentElement!;
      node.remove();
      host.append(node);
      node.innerHTML = `
        <${radioTagName} value="foo"></${radioTagName}>
        <${radioTagName} value="bar"></${radioTagName}>
      `;
    }, RadioTagName);

    await expect(radios.first()).toHaveJSProperty('checked', false);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
    await expect(element).toHaveJSProperty('checkedIndex', 1);
  });

  test('should clear custom validity synchronously before a reconnecting group detaches', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate(/* html */ `
      <form id="host">
        <${tagName} required>
          <${RadioTagName}></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    const validity = await element.evaluate((node: RadioGroup) => {
      const form = node.closest('form')!;
      const radio = node.radios[0];
      radio.setCustomValidity('Custom error');
      node.remove();
      form.append(node);
      radio.setCustomValidity('');
      node.remove();

      return {
        customError: radio.validity.customError,
        message: radio.validationMessage,
      };
    });

    expect(validity.customError).toBe(false);
    expect(validity.message).not.toBe('Custom error');
  });

  test('should prefer the enabled checked radio when reconnecting', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form id="host">
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radios.first().click();
    await radios.first().evaluate((node: Radio) => {
      node.setAttribute('disabled', '');
    });
    await radios.nth(1).evaluate((node: Radio) => {
      node.checked = true;
    });

    await element.evaluate((node: RadioGroup) => {
      const form = node.closest('form')!;
      node.remove();
      form.append(node);
    });

    await expect(radios.first()).toHaveJSProperty('checked', false);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
    await expect(element).toHaveJSProperty('checkedIndex', 0);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('bar');
  });

  test('should commit the restored checked index when reconnecting', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <div id="host">
        <${tagName}>
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </div>
    `);

    await radios.first().click();

    await element.evaluate(async (node: RadioGroup) => {
      const host = node.parentElement!;
      node.remove();
      node.radios[0].checked = false;
      node.radios[1].checked = true;
      host.append(node);
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });

    await expect(element).toHaveJSProperty('checkedIndex', 1);

    await element.evaluate((node: RadioGroup) => {
      node.checkRadio();
    });

    await expect(radios.first()).toHaveJSProperty('checked', false);
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
  });

  test('should clear custom validity while the group is detached', async ({ fastPage }) => {
    const { element } = fastPage;
    const radio = element.locator(RadioTagName);

    await fastPage.setTemplate({
      attributes: { required: true },
      innerHTML: /* html */ `<${RadioTagName}></${RadioTagName}>`,
    });

    await radio.evaluate((node: Radio) => {
      node.setCustomValidity('Custom error');
    });

    const detachedValidity = await element.evaluate((node: RadioGroup) => {
      const child = node.radios[0];
      node.remove();
      child.setCustomValidity('');
      return {
        customError: child.validity.customError,
        message: child.validationMessage,
      };
    });

    expect(detachedValidity.customError).toBe(false);
    expect(detachedValidity.message).not.toBe('Custom error');
  });

  test('should transfer group validity when the first unchecked radio leaves the group', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} required>
          <${RadioTagName}></${RadioTagName}>
          <${RadioTagName}></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await expect(radios.first()).toHaveJSProperty('validity.valueMissing', true);

    await radios.first().evaluate((node: Radio) => {
      node.closest('form')?.append(node);
    });

    await expect(radios).toHaveCount(1);
    await expect(radios).toHaveJSProperty('validity.valueMissing', true);
    await expect(form.locator(RadioTagName).nth(1)).toHaveJSProperty('validity.valueMissing', false);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(false);
  });

  test('should clear group validity when a radio leaves the group', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radio = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} required>
          <${RadioTagName}></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radio.evaluate((node: Radio) => {
      node.setCustomValidity('Custom error');
    });

    await radio.evaluate((node: Radio) => {
      node.closest('form')?.append(node);
    });

    const movedRadio = form.locator(RadioTagName);

    await expect(movedRadio).toHaveJSProperty('validity.customError', true);
    await expect(movedRadio).toHaveJSProperty('validity.valueMissing', false);

    await movedRadio.evaluate((node: Radio) => {
      node.setCustomValidity('');
    });

    await expect(movedRadio).toHaveJSProperty('validity.valid', true);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => node.checkValidity())).toBe(true);
  });

  test('should set the `aria-orientation` attribute to `horizontal` when the `orientation` attribute is set to `horizontal`', async ({
    fastPage,
  }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { orientation: 'horizontal' },
    });

    await expect(element).toHaveJSProperty('elementInternals.ariaOrientation', 'horizontal');
  });

  test('should set the `aria-orientation` attribute to `vertical` when the `orientation` attribute is set to `vertical`', async ({
    fastPage,
  }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { orientation: 'vertical' },
    });

    await expect(element).toHaveJSProperty('elementInternals.ariaOrientation', 'vertical');
  });

  test('should set the `aria-setsize` and `aria-posinset` attributes on the radios', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      `,
    });

    await expect(radios.nth(0)).toHaveAttribute('aria-posinset', '1');
    await expect(radios.nth(0)).toHaveAttribute('aria-setsize', '3');

    await expect(radios.nth(1)).toHaveAttribute('aria-posinset', '2');
    await expect(radios.nth(1)).toHaveAttribute('aria-setsize', '3');

    await expect(radios.nth(2)).toHaveAttribute('aria-posinset', '3');
    await expect(radios.nth(2)).toHaveAttribute('aria-setsize', '3');
  });

  test('should NOT modify the "disabled" state for child radios when the `disabled` attribute is present', async ({
    fastPage,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const firstRadio = radios.nth(0);
    const secondRadio = radios.nth(1);
    const thirdRadio = radios.nth(2);

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName} disabled></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      `,
    });

    await expect(element).not.toHaveAttribute('disabled');

    await expect(firstRadio).not.toHaveAttribute('disabled');

    await expect(secondRadio).toHaveAttribute('disabled');

    await expect(thirdRadio).not.toHaveAttribute('disabled');

    element.evaluate((node: RadioGroup) => {
      node.toggleAttribute('disabled');
    });

    await expect(element).toHaveAttribute('disabled');

    await expect(firstRadio).not.toHaveAttribute('disabled');

    await expect(secondRadio).toHaveAttribute('disabled');

    await expect(thirdRadio).not.toHaveAttribute('disabled');
  });

  test('should NOT be focusable when disabled', async ({ fastPage, page }) => {
    const { element } = fastPage;

    const first = page.locator('button', { hasText: 'First' });
    const second = page.locator('button', { hasText: 'Second' });

    await fastPage.setTemplate(/* html */ `
      <button tabindex="0">First</button>
      <${tagName} disabled>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      </${tagName}>
      <button tabindex="0">Second</button>
    `);

    await expect(element).toHaveAttribute('disabled');

    await first.focus();

    await expect(first).toBeFocused();

    await first.press('Tab');

    await expect(second).toBeFocused();
  });

  test('should NOT be focusable via click when disabled', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const button = page.locator('button', { hasText: 'Button' });

    await fastPage.setTemplate(/* html */ `
      <button>Button</button>
      <${tagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      </${tagName}>
    `);

    await button.focus();
    await expect(button).toBeFocused();

    for (const radio of await radios.all()) {
      await radio.click();
      await expect(radio).toBeFocused();
    }

    await element.evaluate(node => node.setAttribute('disabled', ''));

    const isDisabled = await element.evaluate((node: Element) => node.hasAttribute('disabled'));

    expect(isDisabled).toBe(true);

    for (const radio of await radios.all()) {
      // Using page.evaluate to manually simulate what would happen with a click event
      const isClickable = await page.evaluate(el => {
        const event = new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          view: window,
        });

        // The return value of dispatchEvent will be false if any event listener called preventDefault, or true otherwise.
        return el?.dispatchEvent(event);
      }, await radio.elementHandle());

      // Since the radio group is disabled, the click event should be canceled, so we expect isClickable to be false
      expect(isClickable).toBe(false);
    }
  });

  test('should set tabindex of 0 to a child radio with a matching `value`', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      attributes: {
        value: 'foo',
      },
      innerHTML: /* html */ `
        <${RadioTagName} value="foo"></${RadioTagName}>
        <${RadioTagName} value="bar"></${RadioTagName}>
        <${RadioTagName} value="baz"></${RadioTagName}>
      `,
    });

    await expect(radios.nth(0)).toHaveAttribute('tabindex', '0');
  });

  test("should set tabindex of 0 to a child radio that's initially checked", async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName} value="foo"></${RadioTagName}>
        <${RadioTagName} value="bar" checked></${RadioTagName}>
        <${RadioTagName} value="baz"></${RadioTagName}>
      `,
    });

    await expect(radios.nth(1)).toHaveAttribute('tabindex', '0');
  });

  test('should check the first radio with a matching `value`', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      attributes: { value: 'bar' },
      innerHTML: /* html */ `
        <${RadioTagName} id="radio-1" name="radio" value="foo"></${RadioTagName}>
        <${RadioTagName} id="radio-2" name="radio" value="bar"></${RadioTagName}>
        <${RadioTagName} id="radio-3" name="radio" value="baz"></${RadioTagName}>
      `,
    });

    await expect(radios.nth(0)).toHaveJSProperty('checked', false);

    await expect(radios.nth(1)).toHaveJSProperty('checked', true);

    await expect(radios.nth(2)).toHaveJSProperty('checked', false);
  });

  test('radio should remain checked after it is set to disabled and uncheck when a new radio is checked', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <${tagName}>
        <${RadioTagName} id="radio-1" name="radio" value="foo"></${RadioTagName}>
        <${RadioTagName} id="radio-2" name="radio" value="bar"></${RadioTagName}>
        <${RadioTagName} id="radio-3" name="radio" value="baz"></${RadioTagName}>
      </${tagName}>
    `);

    await radios.nth(0).evaluate((node: Radio) => {
      node.checked = true;
      node.disabled = true;
    });

    await expect(radios.nth(0)).toHaveJSProperty('checked', true);

    await radios.nth(1).click();

    await expect(radios.nth(1)).toBeFocused();

    await page.keyboard.press('ArrowRight');

    await expect(radios.nth(0)).toHaveJSProperty('checked', false);
    await expect(radios.nth(1)).toHaveJSProperty('checked', false);
    await expect(radios.nth(2)).toHaveJSProperty('checked', true);
  });

  test('should emit `change` event when using keyboard', async ({ fastPage, page }) => {
    const element = page.locator(tagName);
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName} id="radio-1" name="radio" value="foo"></${RadioTagName}>
        <${RadioTagName} id="radio-2" name="radio" value="bar"></${RadioTagName}>
        <${RadioTagName} id="radio-3" name="radio" value="baz"></${RadioTagName}>
      `,
    });

    const wasChanged = element.evaluate((node: RadioGroup) => {
      return new Promise(resolve => {
        node.addEventListener('change', () => resolve(true), { once: true });
      });
    });

    await radios.nth(1).click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowRight');
    await expect(wasChanged).resolves.toBeTruthy();
  });

  test('should commit form state before emitting `change` from keyboard selection', async ({ fastPage, page }) => {
    const element = page.locator(tagName);
    const radios = element.locator(RadioTagName);
    const before = page.getByTestId('before');
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <button data-testid="before" type="button">before</button>
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    const selectedValue = element.evaluate((node: RadioGroup) => {
      const form = node.closest('form')!;
      return new Promise(resolve => {
        node.addEventListener('change', () => resolve(new FormData(form).get('radio')), { once: true });
      });
    });

    await before.focus();
    await page.keyboard.press('Tab');
    await expect(radios.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowRight');

    await expect(selectedValue).resolves.toBe('bar');
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('bar');
  });

  test('should reconcile member state before skipping a radio change transaction', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radios.first().click();
    await radios.first().evaluate((node: Radio) => {
      node.checked = false;
    });
    await radios.nth(1).evaluate((node: Radio) => {
      node.checked = true;
    });

    await radios.first().click();

    await expect(radios.first()).toHaveJSProperty('checked', true);
    await expect(radios.nth(1)).toHaveJSProperty('checked', false);
    await expect(element).toHaveJSProperty('checkedIndex', 0);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('foo');
  });

  test('should clear the checked index when all radios are unchecked', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const form = page.locator('form');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    await radios.first().click();
    await element.evaluate((node: RadioGroup) => {
      node.checkRadio(-1);
    });

    await expect(radios.first()).toHaveJSProperty('checked', false);
    await expect(radios.nth(1)).toHaveJSProperty('checked', false);
    await expect(element).toHaveJSProperty('checkedIndex', -1);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe(null);

    await radios.first().click();

    await expect(element).toHaveJSProperty('checkedIndex', 0);
    await expect.poll(() => form.evaluate((node: HTMLFormElement) => new FormData(node).get('radio'))).toBe('foo');
  });

  test('should set a child radio with a matching `value` to `checked` when value changes', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      attributes: {
        value: 'foo',
      },
      innerHTML: /* html */ `
        <${RadioTagName} value="foo"></${RadioTagName}>
        <${RadioTagName} value="bar"></${RadioTagName}>
        <${RadioTagName} value="baz"></${RadioTagName}>
      `,
    });

    await element.evaluate((node: RadioGroup) => {
      node.value = 'bar';
    });

    await expect(radios.nth(0)).toHaveJSProperty('checked', false);

    await expect(radios.nth(1)).toHaveJSProperty('checked', true);

    await expect(radios.nth(2)).toHaveJSProperty('checked', false);
  });

  test('should mark only the last radio defaulted to checked as checked', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName} value="foo" checked></${RadioTagName}>
        <${RadioTagName} value="bar" checked></${RadioTagName}>
        <${RadioTagName} value="baz" checked></${RadioTagName}>
      `,
    });

    expect(await radios.evaluateAll((radios: Radio[]) => radios.filter(radio => radio.checked).length)).toBe(1);

    await expect(radios.nth(0)).toHaveJSProperty('checked', false);

    await expect(radios.nth(1)).toHaveJSProperty('checked', false);

    await expect(radios.nth(2)).toHaveJSProperty('checked', true);
  });

  test('should mark radio matching value on radio-group over any checked attributes', async ({ fastPage }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      attributes: { value: 'foo' },
      innerHTML: /* html */ `
        <${RadioTagName} value="foo"></${RadioTagName}>
        <${RadioTagName} value="bar" checked></${RadioTagName}>
        <${RadioTagName} value="baz"></${RadioTagName}>
      `,
    });

    expect(await radios.evaluateAll((radios: Radio[]) => radios.filter(radio => radio.checked).length)).toBe(1);

    await expect(radios.nth(0)).toHaveJSProperty('checked', true);

    await expect(radios.nth(1)).toHaveJSProperty('checked', false);

    await expect(radios.nth(1)).toHaveAttribute('checked');

    await expect(radios.nth(2)).toHaveJSProperty('checked', false);
  });

  test('should allow resetting of elements by the parent form', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName}>
          <${RadioTagName} name="radio" value="foo"></${RadioTagName}>
          <${RadioTagName} name="radio" value="bar" checked></${RadioTagName}>
          <${RadioTagName} name="radio" value="baz"></${RadioTagName}>
        </${tagName}>
      </form>
    `);

    const form = page.locator('form');

    await expect(radios.nth(0)).toHaveJSProperty('checked', false);

    await expect(radios.nth(1)).toHaveJSProperty('checked', true);

    await expect(radios.nth(2)).toHaveJSProperty('checked', false);

    await radios.nth(2).click();

    await expect(radios.nth(0)).toHaveJSProperty('checked', false);

    await expect(radios.nth(1)).toHaveJSProperty('checked', false);

    await expect(radios.nth(2)).toHaveJSProperty('checked', true);

    await form.evaluate((node: HTMLFormElement) => {
      node.reset();
    });

    await expect(radios.nth(0)).toHaveJSProperty('checked', false);

    await expect(radios.nth(1)).toHaveJSProperty('checked', true);

    await expect(radios.nth(2)).toHaveJSProperty('checked', false);
  });

  test('should focus the first radio when the radio group is focused', async ({ fastPage, page }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      `,
    });

    await page.keyboard.press('Tab');

    await expect(radios.nth(0)).toBeFocused();
  });

  test('should focus the second radio when the radio group is focused and the first radio is disabled', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName} disabled></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      `,
    });

    await page.keyboard.press('Tab');

    await expect(radios.nth(1)).toBeFocused();
  });

  test('should focus the third radio when the radio group is focused and the first two radios are disabled', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName} disabled></${RadioTagName}>
        <${RadioTagName} disabled></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      `,
    });

    await page.keyboard.press('Tab');

    await expect(radios.nth(2)).toBeFocused();
  });

  test('should NOT focus any radio when the radio group is focused and all radios are disabled', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName} disabled></${RadioTagName}>
        <${RadioTagName} disabled></${RadioTagName}>
        <${RadioTagName} disabled></${RadioTagName}>
      `,
    });

    await page.keyboard.press('Tab');

    await expect(element).not.toBeFocused();
  });

  test('should move focus to the next radio when the radio group is focused and the arrow down key is pressed', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <button data-testid="before">before</button>
      <${tagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      </${tagName}>
    `);

    await page.getByTestId('before').focus();
    await page.keyboard.press('Tab');

    await expect(radios.nth(0)).toBeFocused();

    await page.keyboard.press('ArrowDown');

    await expect(radios.nth(1)).toBeFocused();

    await test.step('should move focus to the next radio when the radio group is focused and the arrow down key is pressed', async () => {
      await page.keyboard.press('ArrowDown');

      await expect(radios.nth(2)).toBeFocused();
    });

    await test.step('should move focus to the first radio when the last radio is focused and the arrow down key is pressed', async () => {
      await page.keyboard.press('ArrowDown');

      await expect(radios.nth(0)).toBeFocused();
    });
  });

  test('should adopt the `name` of the radios when every radio has the same `name` and the radio group has no `name` attribute', async ({
    fastPage,
  }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName} name="foo"></${RadioTagName}>
        <${RadioTagName} name="foo"></${RadioTagName}>
        <${RadioTagName} name="foo"></${RadioTagName}>
      `,
    });

    await expect(element).toHaveJSProperty('name', 'foo');
  });

  test('should NOT adopt the `name` of the radios when the radios have different `name` attributes', async ({
    fastPage,
  }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <${RadioTagName} name="foo"></${RadioTagName}>
        <${RadioTagName} name="bar"></${RadioTagName}>
        <${RadioTagName} name="baz"></${RadioTagName}>
      `,
    });

    await expect(element).not.toHaveAttribute('name');
  });

  test('should set the `name` attribute of the radios to the `name` attribute of the radio group', async ({
    fastPage,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      attributes: { name: 'foo' },
      innerHTML: /* html */ `
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
        <${RadioTagName}></${RadioTagName}>
      `,
    });

    for (const radio of await radios.all()) {
      await expect(radio).toHaveAttribute('name', 'foo');

      await expect(radio).toHaveJSProperty('name', 'foo');
    }
  });

  test('should override the `name` attribute of the radios with the `name` attribute of the radio group', async ({
    fastPage,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate({
      attributes: { name: 'foo' },
      innerHTML: /* html */ `
        <${RadioTagName} name="bar"></${RadioTagName}>
        <${RadioTagName} name="baz"></${RadioTagName}>
        <${RadioTagName} name="qux"></${RadioTagName}>
      `,
    });

    await expect(element).toHaveAttribute('name', 'foo');

    for (const radio of await radios.all()) {
      await expect(radio).toHaveAttribute('name', 'foo');

      await expect(radio).toHaveJSProperty('name', 'foo');
    }
  });

  test('should submit the value of the checked radio when the radio group is in a form and the form is submitted', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio">
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
          <${RadioTagName} value="baz"></${RadioTagName}>
        </${tagName}>
        <button type="submit">submit</button>
      </form>
    `);

    const button = page.locator('button');

    await radios.nth(1).click();

    await button.click();

    await expect(page).toHaveURL(/radio=bar/);
  });

  test('should NOT submit the value of the checked radio when the radio group is in a form and the form is submitted and the radio group is disabled', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio" disabled>
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
          <${RadioTagName} value="baz"></${RadioTagName}>
        </${tagName}>
        <button type="submit">submit</button>
      </form>
    `);

    const button = page.locator('button');

    await radios.nth(1).click();

    await button.click();

    await expect(page).not.toHaveURL(/radio=/);
  });

  test('should NOT submit the value of the checked radio when the radio group is in a form and the form is submitted and the radio group has no name', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName}>
          <${RadioTagName} value="foo"></${RadioTagName}>
          <${RadioTagName} value="bar"></${RadioTagName}>
          <${RadioTagName} value="baz"></${RadioTagName}>
        </${tagName}>
        <button type="submit">submit</button>
      </form>
    `);

    const button = page.locator('button');

    await radios.nth(1).click();

    await button.click();

    await expect(page).not.toHaveURL(/radio=/);
  });

  test('should NOT submit the value of the checked radio when the radio group is in a form and the form is submitted and the radio group has no radios', async ({
    fastPage,
    page,
  }) => {
    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio" value="foo"></${tagName}>
        <button type="submit">submit</button>
      </form>
    `);

    const button = page.locator('button');

    await button.click();

    await expect(page).not.toHaveURL(/radio=/);
  });

  test('should NOT submit the value of the checked radio when the radio group is in a form and the form is submitted and the radio group has no enabled radios', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const button = page.locator('button');

    await fastPage.setTemplate(/* html */ `
      <form>
        <${tagName} name="radio">
          <${RadioTagName} disabled value="foo"></${RadioTagName}>
          <${RadioTagName} disabled value="bar"></${RadioTagName}>
          <${RadioTagName} disabled value="baz"></${RadioTagName}>
        </${tagName}>
        <button type="submit">submit</button>
      </form>
    `);

    await radios.nth(1).click();

    await expect(radios.nth(1)).toHaveJSProperty('checked', false);

    await button.click();

    await expect(page).not.toHaveURL(/radio=/);
  });

  test('should NOT check the first radio when the group gains focus and check when space is hit', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const before = page.getByTestId('before');

    await fastPage.setTemplate(/* html */ `
      <button data-testid="before">before</button>
      <${tagName} name="radio">
        <${RadioTagName} value="foo"></${RadioTagName}>
        <${RadioTagName} value="bar"></${RadioTagName}>
        <${RadioTagName} value="baz"></${RadioTagName}>
      </${tagName}>
    `);

    await before.focus();
    await page.keyboard.press('Tab');

    await expect(radios.nth(0)).toBeFocused();
    await expect(radios.nth(0)).toHaveJSProperty('checked', false);

    await page.keyboard.press('Space');
    await expect(radios.nth(0)).toHaveJSProperty('checked', true);
  });

  test('should check the second radio when the focus is moved to it by directional navigation', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const radios = element.locator(RadioTagName);
    const before = page.getByTestId('before');

    await fastPage.setTemplate(/* html */ `
      <button data-testid="before">before</button>
      <${tagName} name="radio">
        <${RadioTagName} value="foo"></${RadioTagName}>
        <${RadioTagName} value="bar"></${RadioTagName}>
        <${RadioTagName} value="baz"></${RadioTagName}>
      </${tagName}>
    `);

    await before.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowRight');

    await expect(radios.nth(1)).toBeFocused();
    await expect(radios.nth(1)).toHaveJSProperty('checked', true);
  });
});
