## Test SSR utility

## Usage

```shell
test-ssr "./stories/**/*.stories.tsx"

# Exclude specific patterns
test-ssr "./stories/**/*.stories.tsx" --exclude "**/react-portal/**" --exclude "**/Virtualization.stories.tsx"

# Multiple exclude patterns can be specified
test-ssr "./stories/**/*.stories.tsx" --exclude "**/react-portal/**" "**/react-positioning/stories/src/UseSafeZoneArea/**"
```

### Options

- `stories` (required): A glob pattern that contains story files to test
- `--exclude`: Glob patterns to exclude from testing. Can be specified multiple times or as an array. Stories matching these patterns will be skipped during SSR testing.

On Windows, story patterns accept either slash style as a path separator. On POSIX,
backslashes escape glob characters, for example `'**/Button\[Primary\].stories.tsx'`
matches a filename containing literal brackets. Quote patterns so the shell does not expand them.
Relative exclusions match paths relative to the working directory, so glob characters
in the checkout's directory name stay literal. Absolute exclusion patterns are also supported.

The utility produces assets for testing, this includes:

- CommonJS output user for server rendering
- ES Modules output used for serving in a browser
- `index.html` with generated markup (simulates server's behavior)

Assets are stored in `node_modules/.cache/ssr-tests` folder and generated based on stories passed. Assets are served in a real browser to ensure that there are no errors in console related to SSR.

```mermaid
flowchart TB
    b1(Take stories and generate an application)

    subgraph Build an application
        b21(Build CommonJS output)
        b22(Build ESM output)
    end

    subgraph Test an application

      t1(Open a browser)
      t2(Open a page and run JS)
      t3(Ensure that console is empty)
      t1-->t2
      t2-->t3
    end

    b1-->b21
    b1-->b22
    b21-->t1
    b22-->t1
```

#### Debugging

All assets are available in `node_modules/.cache/ssr-tests` folder. You can open `./node_modules/.cache/ssr-tests/index.html` in any browser and debug relevant issues.

#### Webpack-only loaders supported during SSR

`buildAssets.ts` registers a custom esbuild plugin (`src/utils/esbuild-plugin.ts`) so stories that work in webpack-driven Storybook also work in the SSR pipeline:

- `*.module.css` imports — shimmed to a `Proxy` whose getter echoes the property name (so `styles.foo === 'foo'`). Sufficient for SSR snapshots without running the full CSS-Modules transform.

If a story authors needs another webpack-only loader (e.g. `?inline`, custom asset modules), extend the plugins in `src/utils/esbuild-plugin.ts` rather than excluding the package from `testSSR`.
