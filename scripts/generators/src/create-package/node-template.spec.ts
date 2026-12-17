import * as fs from 'fs';
import * as path from 'path';

import * as ts from 'typescript';

describe('Node package template', () => {
  let root: string;

  beforeEach(() => {
    const tmpRoot = path.join(__dirname, '../../tmp');
    fs.mkdirSync(tmpRoot, { recursive: true });
    root = fs.mkdtempSync(path.join(tmpRoot, 'node-template-'));
    fs.cpSync(path.join(__dirname, 'plop-templates-node'), root, { recursive: true });
    fs.writeFileSync(
      path.join(root, 'src/index.ts'),
      `import { basename } from 'node:path';\nexport const name = basename('package/index');\n`,
    );
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it.each([
    ['commonjs', ts.ModuleKind.CommonJS, 'lib-commonjs'],
    ['esnext', ts.ModuleKind.ESNext, 'lib'],
  ] as const)('should compile with the shared task %s override', (_module, module, outputPath) => {
    const configPath = path.join(root, 'tsconfig.json');
    const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);
    expect(error).toBeUndefined();
    const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root, {
      module,
      outDir: path.join(root, outputPath),
    });
    const program = ts.createProgram(parsed.fileNames, parsed.options);
    const result = program.emit();
    const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program), ...result.diagnostics];

    expect(diagnostics.map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))).toEqual([]);
    expect(result.emitSkipped).toBe(false);
    const output = fs.readFileSync(path.join(root, outputPath, 'index.js'), 'utf-8');
    expect(output).toContain(module === ts.ModuleKind.CommonJS ? 'require("node:path")' : "from 'node:path'");
    expect(fs.readFileSync(path.join(root, outputPath, 'index.d.ts'), 'utf-8')).toContain(
      'export declare const name: string;',
    );
    expect(JSON.parse(fs.readFileSync(path.join(root, outputPath, 'index.js.map'), 'utf-8')).sources).toEqual([
      '../src/index.ts',
    ]);
  });
});
