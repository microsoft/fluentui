/* eslint-disable no-undef */
// ***********************************************************
// This example support/index.js is processed and
// loaded automatically before your test files.
//
// This is a great place to put global configuration and
// behavior that modifies Cypress.
//
// You can change the location of this file or turn off
// automatically serving support files with the
// 'supportFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/configuration
// ***********************************************************

// Import commands.js using ES2015 syntax:
import 'cypress-real-events/support.js';
import './commands.js';

// Alternatively you can use CommonJS syntax:
// require('./commands')

/**
 * When Cypress 14.4.1 takes the screenshot of a failed test, it stops the screencast that keeps the hidden Electron
 * window rendering, and the rest of the file runs at about one frame per second. This starts it again.
 * Remove it with the upgrade to Cypress 16.4.0 or later (https://github.com/cypress-io/cypress/pull/35466).
 *
 * @see https://github.com/microsoft/fluentui/issues/37447
 */
if (
  Cypress.version.startsWith('14.') &&
  Cypress.isBrowser('electron') &&
  !Cypress.config('isInteractive') &&
  !Cypress.config('video')
) {
  afterEach(function () {
    if (this.currentTest?.state !== 'failed') {
      return;
    }

    return Cypress.automation('remote:debugger:protocol', {
      command: 'Page.startScreencast',
      params: { format: 'jpeg', everyNthFrame: 2 ** 31 - 1, quality: 0 },
    }).catch(() => undefined);
  });
}
