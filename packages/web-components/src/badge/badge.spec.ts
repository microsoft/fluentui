import { expect, test } from '../../test/playwright/index.js';
import { tagName } from './badge.options.js';

const transparent = 'rgba(0, 0, 0, 0)';
const semanticColors = ['success', 'danger', 'important', 'informative', 'severe', 'subtle', 'warning'];

test.describe('Badge', () => {
  test.use({
    tagName,
    innerHTML: 'Badge',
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

  test('should keep transparent background for outline appearance with semantic colors', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({ attributes: { appearance: 'outline', color: semanticColors[0] } });
    await expect(element).toHaveCSS('background-color', transparent);

    for (const color of semanticColors.slice(1)) {
      await element.evaluate((node, value) => node.setAttribute('color', value), color);
      await expect(element).toHaveCSS('background-color', transparent);
    }
  });

  test('should keep transparent background for ghost appearance with semantic colors', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({ attributes: { appearance: 'ghost', color: semanticColors[0] } });
    await expect(element).toHaveCSS('background-color', transparent);

    for (const color of semanticColors.slice(1)) {
      await element.evaluate((node, value) => node.setAttribute('color', value), color);
      await expect(element).toHaveCSS('background-color', transparent);
    }
  });
});
