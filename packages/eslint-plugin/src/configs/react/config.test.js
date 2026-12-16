// @ts-check
const { Linter } = require('eslint');
const config = require('./config');

describe('React Griffel configuration', () => {
  it.each([
    ['useStyles', false],
    ['styles', true],
  ])('checks hook naming for %s', (name, invalid) => {
    const messages = new Linter().verify(
      `import { makeStyles } from '@griffel/react'; const ${name} = makeStyles({ root: {} });`,
      config,
      { filename: 'Component.styles.ts' },
    );

    expect(messages.some(message => message.ruleId === '@griffel/hook-naming')).toBe(invalid);
    expect(messages.some(message => message.fatal)).toBe(false);
  });
});
