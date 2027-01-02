import { type BuildExecutorSchema } from '../build/schema';

export interface GenerateApiExecutorSchema {
  config?: string;
  local?: boolean;
  diagnostics?: boolean;
  exportSubpaths?: boolean | { apiReport?: boolean };
  assets?: BuildExecutorSchema['assets'];
}
