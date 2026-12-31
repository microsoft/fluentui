import { expect, test } from '../../test/playwright/index.js';
import { tagName as ListboxTagName } from '../listbox/listbox.options.js';
import type { DropdownOption } from '../option/option.js';
import { tagName as OptionTagName } from '../option/option.options.js';
import type { Dropdown } from './dropdown.js';
import { tagName } from './dropdown.options.js';

test.describe('Dropdown', () => {
  test.use({
    tagName,
    innerHTML: /* html */ `
      <${ListboxTagName}>
        <${OptionTagName} value="apple">Apple</${OptionTagName}>
        <${OptionTagName} value="banana">Banana</${OptionTagName}>
        <${OptionTagName} value="orange">Orange</${OptionTagName}>
        <${OptionTagName} value="mango">Mango</${OptionTagName}>
        <${OptionTagName} value="kiwi">Kiwi</${OptionTagName}>
        <${OptionTagName} value="cherry">Cherry</${OptionTagName}>
        <${OptionTagName} value="grapefruit">Grapefruit</${OptionTagName}>
        <${OptionTagName} value="papaya">Papaya</${OptionTagName}>
      </${ListboxTagName}>
    `,
    waitFor: [ListboxTagName, OptionTagName],
  });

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

  test('should render a dropdown', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate();

    await expect(element).toHaveCount(1);
  });

  test('should have element identity', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate();

    await expect(element).toHaveJSProperty('constructor.elementIdentity', 'dropdown');
  });

  test('should render a dropdown with options', async ({ fastPage }) => {
    const { element } = fastPage;
    const options = element.locator(OptionTagName);

    await fastPage.setTemplate();

    await expect(options).toHaveCount(8);
  });

  test.describe('anchor positioning', () => {
    test.beforeEach(async ({ page }) => {
      const supported = await page.evaluate(() => CSS.supports('anchor-name', '--a'));
      test.skip(!supported, 'CSS anchor positioning is not supported');
    });

    test('should preserve an anchor name set before the listbox connects', async ({ fastPage }) => {
      const { element } = fastPage;
      const listbox = element.locator(ListboxTagName);

      await fastPage.setTemplate({ attributes: { style: 'anchor-name: --consumer-anchor' } });

      await expect(element).toHaveCSS('anchor-name', '--consumer-anchor');
      await expect(listbox).toHaveCSS('position-anchor', '--consumer-anchor');
    });

    test('should generate a shared anchor name when the dropdown has no anchor name', async ({ fastPage }) => {
      const { element } = fastPage;
      const listbox = element.locator(ListboxTagName);

      await fastPage.setTemplate();

      await expect(element).toHaveCSS('anchor-name', /^--dropdown-anchor-/);

      const anchorName = await element.evaluate(el => getComputedStyle(el).getPropertyValue('anchor-name'));
      await expect(listbox).toHaveCSS('position-anchor', anchorName);
    });
  });

  test('should render a dropdown with a button when the type is not specified', async ({ fastPage }) => {
    const { element } = fastPage;
    const button = element.locator('button');

    await fastPage.setTemplate();

    await expect(button).toHaveCount(1);
  });

  test('should render an input when the type attribute is set to "combobox"', async ({ fastPage }) => {
    const { element } = fastPage;
    const input = element.locator('input');

    await fastPage.setTemplate({ attributes: { type: 'combobox' } });

    await expect(input).toHaveCount(1);
  });

  test('should set `aria-expanded` to "false" on the button control before it is first opened', async ({
    fastPage,
  }) => {
    const { element } = fastPage;
    const control = element.locator('[role=combobox]');

    await fastPage.setTemplate();

    await expect(control).toHaveAttribute('aria-expanded', 'false');

    await control.click();

    await expect(control).toHaveAttribute('aria-expanded', 'true');

    await control.click();

    await expect(control).toHaveAttribute('aria-expanded', 'false');
  });

  test('should set `aria-expanded` to "false" on the input control before it is first opened', async ({ fastPage }) => {
    const { element } = fastPage;
    const control = element.locator('[role=combobox]');

    await fastPage.setTemplate({ attributes: { type: 'combobox' } });

    await expect(control).toHaveAttribute('aria-expanded', 'false');

    await control.click();

    await expect(control).toHaveAttribute('aria-expanded', 'true');
  });

  test('should open the dropdown on click', async ({ fastPage }) => {
    const { element } = fastPage;
    const listbox = element.locator(ListboxTagName);

    await fastPage.setTemplate();

    await expect(listbox).toBeHidden();

    await element.click();

    await expect(listbox).toBeVisible();
  });

  test('should close the dropdown on click', async ({ fastPage }) => {
    const { element } = fastPage;
    const listbox = element.locator(ListboxTagName);
    const button = element.locator('[role=combobox]');

    await fastPage.setTemplate();

    await button.click();

    await expect(listbox).toBeVisible();

    await button.click();

    await expect(listbox).toBeHidden();
  });

  test('should open the dropdown when the space key is pressed', async ({ fastPage }) => {
    const { element } = fastPage;
    const listbox = element.locator(ListboxTagName);
    const button = element.locator('[role=combobox]');

    await fastPage.setTemplate();

    await button.press(' ');

    await expect(listbox).toBeVisible();
  });

  test('should open the dropdown when a character is pressed', async ({ fastPage }) => {
    const { element } = fastPage;
    const listbox = element.locator(ListboxTagName);
    const button = element.locator('[role=combobox]');

    await fastPage.setTemplate();

    await button.press('a');

    await expect(listbox).toBeVisible();
  });

  test('should update the active option attribute during keyboard navigation', async ({ fastPage }) => {
    const { element } = fastPage;
    const options = element.locator(OptionTagName);

    await fastPage.setTemplate();

    await element.click();
    await element.press('ArrowDown');

    await expect(options.nth(0)).toHaveAttribute('active');
    await expect(options.nth(1)).not.toHaveAttribute('active');

    await element.press('ArrowDown');

    await expect(options.nth(0)).not.toHaveAttribute('active');
    await expect(options.nth(1)).toHaveAttribute('active');
  });

  test('should not open the dropdown when a character is pressed with Meta, Alt, or Ctrl', async ({ fastPage }) => {
    const { element } = fastPage;
    const listbox = element.locator(ListboxTagName);
    const button = element.locator('[role=combobox]');

    await fastPage.setTemplate();

    await button.press('Meta+a');

    await expect(listbox).toBeHidden();

    await button.press('Alt+a');

    await expect(listbox).toBeHidden();

    await button.press('Control+a');

    await expect(listbox).toBeHidden();
  });

  test("should set the `name` property on options when it's set on the dropdown", async ({ fastPage }) => {
    const { element } = fastPage;
    const options = element.locator(OptionTagName);

    await fastPage.setTemplate({ attributes: { name: 'fruit' } });

    for (const option of await options.all()) {
      await expect(option).toHaveJSProperty('name', 'fruit');
    }
  });

  test.describe('when in a form', () => {
    test('should submit the value when the form is submitted', async ({ fastPage, page }) => {
      const { element } = fastPage;
      const submitButton = page.locator('button[type=submit]');

      await fastPage.setTemplate(/* html */ `
        <form action="foo">
          <${tagName} name="fruit">
            <${ListboxTagName}>
              <${OptionTagName} value="apple">Apple</${OptionTagName}>
              <${OptionTagName} value="banana">Banana</${OptionTagName}>
              <${OptionTagName} value="orange">Orange</${OptionTagName}>
              <${OptionTagName} value="mango">Mango</${OptionTagName}>
              <${OptionTagName} value="kiwi">Kiwi</${OptionTagName}>
              <${OptionTagName} value="cherry">Cherry</${OptionTagName}>
              <${OptionTagName} value="grapefruit">Grapefruit</${OptionTagName}>
              <${OptionTagName} value="papaya">Papaya</${OptionTagName}>
            </${ListboxTagName}>
          </${tagName}>
          <button type="submit">Submit</button>
        </form>
      `);

      await element.click();

      await expect(element.locator(ListboxTagName)).toBeVisible();

      await element.locator(`${OptionTagName}[value=cherry]`).click();

      await expect(element.locator(`${OptionTagName}[value=cherry]`)).toHaveJSProperty('selected', true);

      await submitButton.click();

      await expect(page).toHaveURL(/fruit=cherry/);
    });

    test('should NOT submit the value when the dropdown is disabled', async ({ fastPage, page }) => {
      const { element } = fastPage;
      const submitButton = page.locator('button[type=submit]');

      await fastPage.setTemplate(/* html */ `
        <form action="foo">
          <${tagName} name="fruit" disabled>
            <${ListboxTagName}>
              <${OptionTagName} value="apple">Apple</${OptionTagName}>
              <${OptionTagName} value="banana">Banana</${OptionTagName}>
              <${OptionTagName} value="orange">Orange</${OptionTagName}>
              <${OptionTagName} value="mango">Mango</${OptionTagName}>
              <${OptionTagName} value="kiwi">Kiwi</${OptionTagName}>
              <${OptionTagName} value="cherry" selected>Cherry</${OptionTagName}>
              <${OptionTagName} value="grapefruit">Grapefruit</${OptionTagName}>
              <${OptionTagName} value="papaya">Papaya</${OptionTagName}>
            </${ListboxTagName}>
          </${tagName}>
          <button type="submit">Submit</button>
        </form>
      `);

      await element.click();

      await expect(element.locator(ListboxTagName)).toBeHidden();

      await submitButton.click();

      await expect(page).not.toHaveURL(/fruit=cherry/);
    });

    test('should NOT submit multiple values when the `multiple` attribute is NOT set and multiple options are selected', async ({
      fastPage,
      page,
    }) => {
      const { element } = fastPage;
      const submitButton = page.locator('button[type=submit]');

      await fastPage.setTemplate(/* html */ `
        <form action="foo">
          <${tagName} name="fruit">
            <${ListboxTagName}>
              <${OptionTagName} value="apple">Apple</${OptionTagName}>
              <${OptionTagName} value="banana">Banana</${OptionTagName}>
              <${OptionTagName} value="orange">Orange</${OptionTagName}>
              <${OptionTagName} value="mango" selected>Mango</${OptionTagName}>
              <${OptionTagName} value="kiwi" selected>Kiwi</${OptionTagName}>
              <${OptionTagName} value="cherry">Cherry</${OptionTagName}>
              <${OptionTagName} value="grapefruit">Grapefruit</${OptionTagName}>
              <${OptionTagName} value="papaya">Papaya</${OptionTagName}>
            </${ListboxTagName}>
          </${tagName}>
          <button type="submit">Submit</button>
        </form>
      `);

      await element.click();

      await expect(element.locator(ListboxTagName)).toBeVisible();

      await submitButton.click();

      await expect(page).toHaveURL(/fruit=mango/);

      await expect(page).not.toHaveURL(/fruit=kiwi/);
    });

    test('should submit multiple values when the `multiple` attribute is set and multiple options are selected', async ({
      fastPage,
      page,
    }) => {
      const { element } = fastPage;
      const submitButton = page.locator('button[type=submit]');

      await fastPage.setTemplate(/* html */ `
        <form action="foo">
          <${tagName} name="fruit" multiple>
            <${ListboxTagName}>
              <${OptionTagName} value="apple">Apple</${OptionTagName}>
              <${OptionTagName} value="banana">Banana</${OptionTagName}>
              <${OptionTagName} value="orange">Orange</${OptionTagName}>
              <${OptionTagName} value="mango" selected>Mango</${OptionTagName}>
              <${OptionTagName} value="kiwi" selected>Kiwi</${OptionTagName}>
              <${OptionTagName} value="cherry">Cherry</${OptionTagName}>
              <${OptionTagName} value="grapefruit">Grapefruit</${OptionTagName}>
              <${OptionTagName} value="papaya">Papaya</${OptionTagName}>
            </${ListboxTagName}>
          </${tagName}>
          <button type="submit">Submit</button>
        </form>
      `);

      await expect(element.locator(`${OptionTagName}[value=mango]`)).toHaveJSProperty('selected', true);
      await expect(element.locator(`${OptionTagName}[value=mango]`)).toHaveAttribute('selected');

      await expect(element.locator(`${OptionTagName}[value=kiwi]`)).toHaveJSProperty('selected', true);
      await expect(element.locator(`${OptionTagName}[value=kiwi]`)).toHaveAttribute('selected');

      await submitButton.click();

      await expect(page).toHaveURL(/fruit=mango/);

      await expect(page).toHaveURL(/fruit=kiwi/);
    });

    test('should reset the value when the form is reset', async ({ fastPage, page }) => {
      const { element } = fastPage;
      const resetButton = page.locator('button[type=reset]');

      await fastPage.setTemplate(/* html */ `
        <form action="foo">
          <${tagName} name="fruit">
            <${ListboxTagName}>
              <${OptionTagName} value="apple">Apple</${OptionTagName}>
              <${OptionTagName} value="banana">Banana</${OptionTagName}>
              <${OptionTagName} value="orange">Orange</${OptionTagName}>
              <${OptionTagName} value="mango" selected>Mango</${OptionTagName}>
              <${OptionTagName} value="kiwi">Kiwi</${OptionTagName}>
              <${OptionTagName} value="cherry">Cherry</${OptionTagName}>
              <${OptionTagName} value="grapefruit">Grapefruit</${OptionTagName}>
              <${OptionTagName} value="papaya">Papaya</${OptionTagName}>
            </${ListboxTagName}>
          </${tagName}>
          <button type="reset">Reset</button>
        </form>
      `);

      await element.click();

      await expect(element.locator(ListboxTagName)).toBeVisible();

      await element.locator(`${OptionTagName}[value=kiwi]`).click();

      await expect(element.locator(`${OptionTagName}[value=kiwi]`)).toHaveJSProperty('selected', true);

      await expect(element.locator(`${OptionTagName}[value=mango]`)).toHaveJSProperty('selected', false);

      await resetButton.click();

      await expect(element.locator(`${OptionTagName}[value=mango]`)).toHaveJSProperty('selected', true);

      await expect(element.locator(`${OptionTagName}[value=kiwi]`)).toHaveJSProperty('selected', false);
    });

    test('should reset the values when the form is reset and the `multiple` attribute is present', async ({
      fastPage,
      page,
    }) => {
      const { element } = fastPage;
      const resetButton = page.locator('button[type=reset]');

      await fastPage.setTemplate(/* html */ `
        <form action="foo">
          <${tagName} name="fruit" multiple>
            <${ListboxTagName}>
              <${OptionTagName} value="apple">Apple</${OptionTagName}>
              <${OptionTagName} value="banana">Banana</${OptionTagName}>
              <${OptionTagName} value="orange">Orange</${OptionTagName}>
              <${OptionTagName} value="mango" selected>Mango</${OptionTagName}>
              <${OptionTagName} value="kiwi" selected>Kiwi</${OptionTagName}>
              <${OptionTagName} value="cherry">Cherry</${OptionTagName}>
              <${OptionTagName} value="grapefruit">Grapefruit</${OptionTagName}>
              <${OptionTagName} value="papaya">Papaya</${OptionTagName}>
            </${ListboxTagName}>
          </${tagName}>
          <button type="reset">Reset</button>
        </form>
      `);

      await element.click();

      await expect(element.locator(ListboxTagName)).toBeVisible();

      await element.locator(`${OptionTagName}[value=apple]`).click();

      await expect(element.locator(`${OptionTagName}[value=kiwi]`)).toHaveJSProperty('selected', true);

      await expect(element.locator(`${OptionTagName}[value=mango]`)).toHaveJSProperty('selected', true);

      await expect(element.locator(`${OptionTagName}[value=apple]`)).toHaveJSProperty('selected', true);

      await resetButton.click();

      await expect(element.locator(`${OptionTagName}[value=mango]`)).toHaveJSProperty('selected', true);

      await expect(element.locator(`${OptionTagName}[value=kiwi]`)).toHaveJSProperty('selected', true);

      await expect(element.locator(`${OptionTagName}[value=apple]`)).toHaveJSProperty('selected', false);
    });

    test('should display a validation message when the dropdown is required and the form is submitted without a value', async ({
      fastPage,
      page,
      browserName,
    }) => {
      const { element } = fastPage;
      const options = element.locator(OptionTagName);
      const submitButton = page.locator('button[type=submit]');

      const messages: Record<string, string> = {
        chromium: 'Please select one of these options.',
        edge: 'Please select one of these options.',
        firefox: 'Please select one of these options.',
        webkit: 'Select one of these options',
      };

      await fastPage.setTemplate(/* html */ `
        <form action="foo">
          <${tagName} name="fruit" required>
            <${ListboxTagName}>
              <${OptionTagName} value="apple">Apple</${OptionTagName}>
              <${OptionTagName} value="banana">Banana</${OptionTagName}>
              <${OptionTagName} value="orange">Orange</${OptionTagName}>
              <${OptionTagName} value="mango">Mango</${OptionTagName}>
              <${OptionTagName} value="kiwi">Kiwi</${OptionTagName}>
              <${OptionTagName} value="cherry">Cherry</${OptionTagName}>
              <${OptionTagName} value="grapefruit">Grapefruit</${OptionTagName}>
              <${OptionTagName} value="papaya">Papaya</${OptionTagName}>
            </${ListboxTagName}>
          </${tagName}>
          <button type="submit">Submit</button>
        </form>
      `);

      await expect.soft(element).toHaveJSProperty('validationMessage', messages[browserName]);

      await element.click();

      await options.first().click();

      await expect(element).toHaveJSProperty('validationMessage', '');

      await submitButton.click();
    });
  });

  test.describe('type="combobox"', () => {
    test('should select an option when the user types the value', async ({ fastPage }) => {
      const { element } = fastPage;
      const input = element.locator('input');
      const listbox = element.locator(ListboxTagName);
      const kiwiOption = element.locator(`${OptionTagName}[value=kiwi]`);

      await fastPage.setTemplate({ attributes: { type: 'combobox' } });

      await input.fill('kiwi');

      await expect(listbox).toBeVisible();

      const kiwiOptionId = await kiwiOption.evaluate(el => el.id);

      await expect(input).toHaveAttribute('aria-activedescendant', kiwiOptionId);

      await expect(kiwiOption).toHaveJSProperty('selected', false);

      await input.press('Enter');

      await expect(kiwiOption).toHaveJSProperty('selected', true);

      await expect(input).toHaveValue('Kiwi');
    });

    test('should emit a `change` event when the value changes and the control loses focus via blur', async ({
      fastPage,
      page,
    }) => {
      const { element } = fastPage;
      const input = element.locator('input');
      const listbox = element.locator(ListboxTagName);

      await fastPage.setTemplate({ attributes: { type: 'combobox' } });

      await input.fill('kiwi');

      await expect(listbox).toBeVisible();

      await expect(input).toHaveValue('kiwi');

      await expect(input).toBeFocused();

      await element.evaluate((el: Dropdown) => {
        el.addEventListener('change', () => el.insertAdjacentText('afterend', 'changed'), { once: true });
      });

      await input.blur();

      await expect(page.locator('text=changed')).toBeVisible();
    });
  });

  test('should emit a `change` event when value changes and the control loses focus via click', async ({
    fastPage,
    page,
  }) => {
    const { element } = fastPage;
    const listbox = element.locator(ListboxTagName);

    await fastPage.setTemplate();

    await element.click();

    await expect(listbox).toBeVisible();

    await expect(page.locator('text=changed')).toHaveCount(0);

    await element.evaluate((el: Dropdown) => {
      el.addEventListener('change', () => el.insertAdjacentText('afterend', 'changed'), { once: true });
    });

    await expect(page.locator('text=changed')).toHaveCount(0);

    await element.locator('[value=kiwi]').click();

    await expect(page.locator('text=changed')).toHaveCount(1);

    await expect(page.locator('text=changed')).toBeVisible();
  });

  test('should emit a `change` event when the value is confirmed by pressing Enter', async ({ fastPage }) => {
    const { element } = fastPage;
    const listbox = element.locator(ListboxTagName);

    await fastPage.setTemplate();

    await element.click();

    await expect(listbox).toBeVisible();

    await element.press('ArrowDown');
    await element.press('ArrowDown');
    await element.press('ArrowDown');
    await element.press('ArrowDown');
    await element.press('ArrowDown');

    await expect(element).toHaveJSProperty('activeIndex', 4);

    const [wasChanged] = await Promise.all([
      element.evaluate(
        el =>
          new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject('change event was not emitted'), 1000);
            el.addEventListener(
              'change',
              () => {
                clearTimeout(timeout);
                resolve('changed');
              },
              { once: true },
            );
          }),
      ),
      element.evaluate(el => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))),
    ]);

    expect(wasChanged).toBe('changed');
  });

  test('should NOT emit a `change` event when the value is changed programmatically', async ({ fastPage, page }) => {
    const { element } = fastPage;

    await fastPage.setTemplate();

    await element.evaluate((el: Dropdown) => {
      el.addEventListener('change', () => el.insertAdjacentText('afterend', 'changed'), { once: true });
    });

    await element.evaluate((el: Dropdown) => {
      el.value = 'kiwi';
    });

    await expect(page.locator('text=changed')).toHaveCount(0);

    await expect(element).toHaveJSProperty('value', 'kiwi');

    await expect(element.locator(`${OptionTagName}[value=kiwi]`)).toHaveJSProperty('selected', true);
  });

  test('should not focus listbox when tabbing from dropdown', async ({ fastPage, page }) => {
    const { element } = fastPage;

    await fastPage.setTemplate();

    const listbox = element.locator(ListboxTagName);

    await element.focus();
    await page.keyboard.press('Tab');

    await expect(listbox).toBeHidden();
  });

  test.describe('search options by printable characters', () => {
    test.use({
      innerHTML: /* html */ `
        <${ListboxTagName}>
          <${OptionTagName} id="o1">Afoo</${OptionTagName}>
          <${OptionTagName} id="o2">Bfoo</${OptionTagName}>
          <${OptionTagName} id="o3">Bbfoo</${OptionTagName}>
          <${OptionTagName} id="o4">Bcfoo</${OptionTagName}>
          <${OptionTagName} id="o5">Cfoo</${OptionTagName}>
        </${ListboxTagName}>
      `,
    });

    test('should set active descendant based on user typing', async ({ fastPage }) => {
      const { element, page } = fastPage;
      const combobox = element.getByRole('combobox');

      await fastPage.setTemplate();

      await combobox.focus();
      await page.keyboard.press('b', { delay: 500 });

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o2');

      await page.keyboard.press('a', { delay: 500 });

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o1');

      await page.keyboard.press('c', { delay: 500 });

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o5');

      await page.keyboard.press('d');

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o5');
    });

    test('should cycle through matching options as active descendant based on user typing', async ({ fastPage }) => {
      const { element, page } = fastPage;
      const combobox = element.getByRole('combobox');

      await fastPage.setTemplate();

      await combobox.focus();
      await page.keyboard.press('b');

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o2');

      await page.keyboard.press('b');

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o3');

      await page.keyboard.press('b');

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o4');

      await page.keyboard.press('b');

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o2');
    });

    test('should set active descendant if its label has repeated character', async ({ fastPage }) => {
      const { element, page } = fastPage;
      const combobox = element.getByRole('combobox');

      await fastPage.setTemplate();

      await combobox.focus();
      await page.keyboard.type('bb', { delay: 100 });

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o3');

      await page.waitForTimeout(500);

      await page.keyboard.type('bb', { delay: 100 });

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o3');

      await page.waitForTimeout(500);

      await page.keyboard.type('bb', { delay: 600 });

      await expect(combobox).toHaveAttribute('aria-activedescendant', 'o2');
    });
  });

  test('should show the selected option in the combobox input from the start', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { type: 'combobox' },
      innerHTML: /* html */ `
        <${ListboxTagName}>
          <${OptionTagName} value="apple">Apple</${OptionTagName}>
          <${OptionTagName} value="banana" selected>Banana</${OptionTagName}>
        </${ListboxTagName}>
      `,
    });

    await expect(element.locator('input')).toHaveValue('Banana');
    await expect(element).toHaveJSProperty('value', 'banana');
  });

  test('should show a selected option that is added later in the combobox input', async ({ fastPage }) => {
    const { element } = fastPage;
    const input = element.locator('input');
    const listbox = element.locator(ListboxTagName);

    await fastPage.setTemplate({
      attributes: { type: 'combobox' },
      innerHTML: /* html */ `<${ListboxTagName}></${ListboxTagName}>`,
    });

    await expect(input).toHaveValue('');
    await expect(element).toHaveJSProperty('value', null);

    await listbox.evaluate((node, optionTagName) => {
      node.insertAdjacentHTML('beforeend', `<${optionTagName} value="cherry" selected>Cherry</${optionTagName}>`);
    }, OptionTagName);

    await expect(input).toHaveValue('Cherry');
  });

  test('should show an option that a script selects in the combobox input', async ({ fastPage }) => {
    const { element } = fastPage;
    const input = element.locator('input');
    const options = element.locator(OptionTagName);

    await fastPage.setTemplate({ attributes: { type: 'combobox' } });

    await options.nth(1).evaluate((node: DropdownOption) => {
      node.selected = true;
    });

    await expect(input).toHaveValue('Banana');
  });

  test('should keep typed text in the combobox input when a script selects an option', async ({ fastPage }) => {
    const { element } = fastPage;
    const input = element.locator('input');
    const options = element.locator(OptionTagName);

    await fastPage.setTemplate({ attributes: { type: 'combobox' } });

    await input.focus();
    await input.pressSequentially('ap');

    await options.nth(1).evaluate((node: DropdownOption) => {
      node.selected = true;
    });

    // The default value follows the selection, the shown text belongs to the user
    await expect(input).toHaveAttribute('value', 'Banana');
    await expect(input).toHaveValue('ap');
  });

  test('should keep a picked option in the combobox input when a script selects another one', async ({ fastPage }) => {
    const { element } = fastPage;
    const input = element.locator('input');
    const options = element.locator(OptionTagName);

    await fastPage.setTemplate({ attributes: { type: 'combobox' } });

    await input.click();
    await options.nth(0).click();
    await expect(input).toHaveValue('Apple');

    await options.nth(1).evaluate((node: DropdownOption) => {
      node.selected = true;
    });

    // The default value follows the selection, the shown text belongs to the user
    await expect(input).toHaveAttribute('value', /Banana/);
    await expect(input).toHaveValue('Apple');
  });

  test('should not style typed text in a combobox as a placeholder', async ({ fastPage }) => {
    const { element } = fastPage;
    const input = element.locator('input');

    await fastPage.setTemplate({ attributes: { type: 'combobox' } });
    await input.focus();
    await input.pressSequentially('ap');

    await expect(input).toHaveValue('ap');
    expect(await element.evaluate(node => node.matches(':state(placeholder-shown)'))).toBe(false);
  });

  test('should prefer the value attribute over the selected option in the combobox input', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { type: 'combobox', value: 'Typed' },
      innerHTML: /* html */ `
        <${ListboxTagName}>
          <${OptionTagName} value="banana" selected>Banana</${OptionTagName}>
        </${ListboxTagName}>
      `,
    });

    await expect(element.locator(OptionTagName)).toHaveJSProperty('selected', true);
    await expect(element.locator('input')).toHaveValue('Typed');
  });

  test('should keep the input of a multiple combobox empty', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { type: 'combobox', multiple: true },
      innerHTML: /* html */ `
        <${ListboxTagName}>
          <${OptionTagName} value="banana" selected>Banana</${OptionTagName}>
        </${ListboxTagName}>
      `,
    });

    await expect(element.locator(OptionTagName)).toHaveJSProperty('selected', true);
    await expect(element.locator('input')).toHaveValue('');
  });
});
