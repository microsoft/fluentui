export interface LintExecutorSchema {
  lintTargets?: string[];
  fix?: boolean;
  quiet?: boolean;
  maxWarnings?: number;
  outputFile?: string;
  format?: string;
  maxBatchSize?: number;
  batchConcurrency?: number;
  __unparsed__?: string[];
  [key: string]: unknown;
}
