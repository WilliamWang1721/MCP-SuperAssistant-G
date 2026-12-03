import type { dynamicEnvValues } from './index.js';

interface ICebEnv {
  readonly CEB_EXAMPLE: string;
  readonly CEB_DEV_LOCALE: string;
}

interface ICebCliEnv {
  readonly CLI_CEB_DEV: string;
  readonly CLI_CEB_FIREFOX: string;
  readonly CLI_CEB_SAFARI: string;
}

export type IEnv = ICebEnv & ICebCliEnv & typeof dynamicEnvValues;
