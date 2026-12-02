// @ts-check

import baseConfig from '../../../../monosize.config.mjs';

/** @type {import('monosize').MonoSizeConfig} */
const monosizeConfig = {
  ...baseConfig,
  threshold: '15kb',
};

export default monosizeConfig;
