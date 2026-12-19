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
 * Restarts the screencast that keeps the hidden Electron window rendering, after a failed test.
 *
 * In `cypress run` without video, Cypress 14.3.0 and later start a screencast that never sends a frame, so that the
 * hidden Electron window keeps rendering at full speed. Up to 16.3.x, taking a screenshot also stops that screencast.
 * After a failure screenshot, the rest of the spec file renders at about one animation frame per second on Linux, and
 * some tests that wait for animation frames fail on every retry. Cypress 16.4.0 fixes this
 * (https://github.com/cypress-io/cypress/pull/35466), so this can be removed once the repo is on 16.4.0 or later.
 *
 * @see https://github.com/microsoft/fluentui/issues/37447
 */
const [CYPRESS_MAJOR, CYPRESS_MINOR] = String(Cypress.version).split('.').map(Number);
const SCREENSHOT_STOPS_SCREENCAST =
  (CYPRESS_MAJOR === 14 && CYPRESS_MINOR >= 3) || CYPRESS_MAJOR === 15 || (CYPRESS_MAJOR === 16 && CYPRESS_MINOR < 4);

afterEach(function () {
  if (
    !SCREENSHOT_STOPS_SCREENCAST ||
    this.currentTest?.state !== 'failed' ||
    !Cypress.isBrowser('electron') ||
    Cypress.config('isInteractive') ||
    Cypress.config('video') ||
    !Cypress.config('screenshotOnRunFailure')
  ) {
    return;
  }

  // The same screencast that Cypress starts when it opens the window.
  return Cypress.automation('remote:debugger:protocol', {
    command: 'Page.startScreencast',
    params: { format: 'jpeg', everyNthFrame: 2 ** 31 - 1, quality: 0 },
  }).catch(() => undefined);
});
