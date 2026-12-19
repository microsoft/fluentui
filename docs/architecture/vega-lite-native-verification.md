# Native Fluent chart geometry: verification and side-by-side analysis

Companion to the [Vega-Lite semantic fidelity architecture guide](vega-lite-semantic-fidelity.md). This is checkout evidence, not a published-version guarantee. Commands run from the repository root on Windows PowerShell. `CI=1` keeps Nx deterministic; `--excludeTaskDependencies` uses already-built dependency artifacts and does not certify a clean dependency-inclusive build.

## Automated verification

```powershell
$env:CI = '1'
yarn nx run react-charts:type-check --skipNxCache --excludeTaskDependencies
yarn nx run react-charts:lint --skipNxCache --excludeTaskDependencies --quiet
yarn nx run react-charts-stories:type-check --skipNxCache --excludeTaskDependencies
yarn nx run react-charts-stories:lint --skipNxCache --excludeTaskDependencies --quiet
$env:__FORCE_API_MD_UPDATE__ = '1'
yarn nx run react-charts:generate-api --skipNxCache --excludeTaskDependencies
Remove-Item Env:__FORCE_API_MD_UPDATE__
yarn nx run react-charts:build --skipNxCache --excludeTaskDependencies
yarn nx run react-charts:test --skipNxCache --runInBand --silent
```

Focused native/Vega parity; overlapping totals must not be added to the full suite:

```powershell
yarn nx run react-charts:test --skipNxCache --runInBand --runTestsByPath src/components/GeometryChart/GeometryChart.test.tsx src/components/VegaDeclarativeChart/VegaDeclarativeChartSemantic.test.tsx src/components/VegaDeclarativeChart/VegaLiteRangedChart.test.tsx src/components/VegaDeclarativeChart/VegaLiteCenteredArea.test.tsx src/components/VegaDeclarativeChart/VegaLiteTooltipFilterIntegration.test.tsx src/components/VegaDeclarativeChart/VegaLiteCapabilities.test.ts src/components/VegaDeclarativeChart/VegaDeclarativeChartArchitecture.test.tsx
yarn nx run react-charts:test --skipNxCache --runInBand --runTestsByPath src/components/VegaDeclarativeChart/VegaLiteViewTree.test.ts
yarn nx run react-charts:test --skipNxCache --runInBand --runTestsByPath src/components/AreaChart/AreaChart.test.tsx src/components/VerticalBarChart/VerticalBarChart.test.tsx src/components/HorizontalBarChartWithAxis/HorizontalBarChartWithAxis.test.tsx
```

| Gate                                                | Result / qualification                                                                                                                                                                                    |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full chart package Jest, before final RTL addition  | **61 suites passed, 1 skipped; 3,176 tests passed, 84 skipped; 321 snapshots passed**. The final RTL-specific native tests were run afterward; this is not a new full-suite run after RTL.                |
| Final focused native/Vega/semantics                 | **460 passed across 7 suites**; includes ranged, centered, tooltips, native API parity, architecture and semantic integration.                                                                            |
| View-tree suite                                     | **64 passed**; includes facet Cartesian cells, headers, shared domains and parent transforms.                                                                                                             |
| Chart-family regression suite                       | **127 passed, 11 skipped, 53 snapshots passed**.                                                                                                                                                          |
| Native RTL tests                                    | **5/5 passed** in `GeometryChart.test.tsx`; geometry/axes mirror while axis text remains readable.                                                                                                        |
| Geometry family parity controls                     | `GeometryChart.test.tsx` verifies direct/family parity and confirms `hideLegend` + `hideTooltip` remain effective in geometry mode for `AreaChart`, `VerticalBarChart`, and `HorizontalBarChartWithAxis`. |
| Chart and stories type checks/lint; chart build/API | Passed. `--quiet` enforces errors but suppresses warnings; it is not zero-warning certification.                                                                                                          |
| Dependency-inclusive build                          | Not certified: unchanged `react-overflow:build` API extraction reports `Unable to analyze the export "useOverflow_unstable"`. Chart build used existing dependency artifacts.                             |

## Bundle size: exact Monosize commands

```powershell
yarn nx run react-charts:bundle-size --skipNxCache --excludeTaskDependencies
yarn nx run react-charts:bundle-size --skipNxCache --excludeTaskDependencies --fixtures '{AreaChart,HorizontalBarChartWithAxis,VerticalBarChart,VegaDeclarativeChart,NativeGeometryFamilies}.fixture.js'
```

The full target measures **22 fixtures** using Webpack/Monosize; the focused target measures the identical baseline/current consumer set. Root imports are from `@fluentui/react-charts`; React peers are externalized by the workspace config. The machine-readable current artifact is `packages/charts/react-charts/library/dist/bundle-size/monosize.json` (gitignored). The horizontal fixture originally imported the nonexistent `HorizontalBarChartWithAxisChart`; it was corrected before the baseline/current comparison. Baseline `6c9861c734` was built in a detached worktree with shared dependency outputs, then measured with identical fixture imports. The temporary worktree was removed; the main working tree was not changed for the baseline run.

| Consumer fixture             |       Baseline minified/gzip | Current minified/gzip |                                                                                                         Gzip delta |
| ---------------------------- | ---------------------------: | --------------------: | -----------------------------------------------------------------------------------------------------------------: |
| `AreaChart`                  |            403,652 / 126,110 |     454,125 / 141,861 |                                                                                                  +15,751 (+12.49%) |
| `HorizontalBarChartWithAxis` |            391,265 / 122,125 |     445,287 / 138,974 |                                                                                                  +16,849 (+13.80%) |
| `VerticalBarChart`           |            431,092 / 128,242 |     487,586 / 146,076 |                                                                                                  +17,834 (+13.91%) |
| `NativeGeometryFamilies`     |            468,078 / 139,291 |     540,067 / 162,027 |                                                                                                  +22,736 (+16.32%) |
| `VegaDeclarativeChart`       |            871,573 / 257,346 |     874,709 / 258,454 |                                                                                                    +1,108 (+0.43%) |
| `GeometryChart`              |           No baseline export |     384,744 / 117,829 |                                                                                              New native public API |
| `NativeGeometryVega`         | No identical baseline import |     875,628 / 258,224 | 230 gzip bytes smaller than current Vega-only due to emitted module/ordering differences; not a baseline reduction |

Family opt-ins share shell, interaction, legends, styles and field helpers; each family imports only ranged or centered implementation as appropriate. Do not report the absolute current figures as increases. No claim that native-family additions are zero-cost or that the combined consumer is smaller than a baseline that did not export `GeometryChart`.

## Storybook: browser commands and side-by-side analysis

Start or reuse the existing chart Storybook at `http://localhost:6317`. The native examples are in [GeometryChart stories](../../packages/charts/react-charts/stories/src/GeometryChart/GeometryChart.stories.tsx); the Vega examples are in [Vega semantic stories](../../packages/charts/react-charts/stories/src/VegaDeclarativeChart/VegaDeclarativeChartSemantics.stories.tsx). For comparisons, open separate tabs at identical viewport/theme/direction. The browser audit uses 1440 × 1100, desktop, light, en-US and UTC by default.

| Storybook URL (append to `http://localhost:6317`)                | Observed / comparison                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/?path=/story/charts-geometrychart--ranged-bars`                | Three native marks: `Week: 1 to 5, task: Design`, `Week: 3 to 8, task: Build`, `Week: 7 to 10, task: Ship`.                                                                                                                                            |
| `/?path=/story/charts-geometrychart--vertical-ranges`            | The same three marks and labels via `VerticalBarChart.geometry`; same ranged spec as generic `GeometryChart`.                                                                                                                                          |
| `/?path=/story/charts-geometrychart--centered-area`              | `AreaChart.geometry`: two series and six points; visible `A`/`B` legend; labels include `x: 0; amount: 2; series: A` and `x: 2; amount: 2; series: B`.                                                                                                 |
| `/?path=/story/charts-vegadeclarativechart--ranged-grouped-bars` | Six marks (three regions × two scenarios); scenario `xOffset` is independent from team color. The audit captures Current-first, Proposed-first and restored states.                                                                                    |
| `/?path=/story/charts-vegadeclarativechart--centered-area`       | Ten points with Search/Storage; toggling Storage leaves five Search points; restoring returns ten. Week one starts at 6 when maximum weekly total is 32. This uses different data from the native example; compare the behavior, not identical pixels. |

The automated side-by-side parity in [GeometryChart.test.tsx](../../packages/charts/react-charts/library/src/components/GeometryChart/GeometryChart.test.tsx) uses the **same data/spec**: generic `GeometryChart` versus `VerticalBarChart`/`HorizontalBarChartWithAxis` compares exact ranged SVG `d` paths; native `AreaChart` versus `VegaDeclarativeChart` compares exact centered-area series `d` paths, point counts and ARIA labels. The separate Storybook fixtures are visual smoke evidence for each public API, not a pixel golden or upstream Vega oracle. The existing audit also checks source-derived geometry, colors, legend order and initial/toggled/restored states.

The browser audit supports `--self-test`, `--mode=all|stories|docs` and `--filter=...`. Output is configured via `VEGA_VISUAL_OUTPUT`, **not** CLI `--output`; a `--output` attempt was rejected as an unknown argument. Relative output resolves against `packages/charts/react-charts/stories` and is gitignored. Use a fresh directory per run.

```powershell
$env:VEGA_STORYBOOK_URL = 'http://localhost:6317'
yarn nx run react-charts-stories:test-browser:vega --args='--self-test'
$env:VEGA_VISUAL_OUTPUT = 'test-results/vega-visual-native-migration'
yarn nx run react-charts-stories:test-browser:vega --args='--mode=all'
$env:VEGA_VISUAL_OUTPUT = 'test-results/vega-visual-native-migration-facet-retry'
yarn nx run react-charts-stories:test-browser:vega --args='--filter=FacetMissingCells'
```

## 2026-12-17 browser results and remaining gates

- The browser-free harness self-test passed: **36 story IDs**, metadata/index parity, native x/y, exact scatter colors/endpoints, binned geometry, point visibility, stack fractions/domain legends, tooltip shadow/viewport and negative controls. Its intentional negative-control `FAIL` output is not a failure of that self-test.
- The initial real `--mode=all` audit discovered **36/36 story IDs**; **35 story reports passed** and it exited **1** because `FacetMissingCells` timed out in `toggled: ready` (45 seconds). The standalone `CorpusFacetMissingCells` passed. Two filtered retries repeated that failure. These original runs are retained as before-fix evidence.
- The failing state had the switch checked=false and the expected known-regions-only summary but `svgCount=1` (the ignored switch icon), `plotCount=0`, `cells=[]`, no alerts and zero page/console errors. The story used the field-validity filter, whose finite/coercible semantics reject nominal text `North`/`South`; it now uses the supported nominal `isValid(datum.region)` expression, which preserves those strings and excludes absent values. The post-fix filtered audit passed both facet stories; the full real-browser rerun then passed **36/36 with zero failures**.
- Post-fix output: `packages/charts/react-charts/stories/test-results/vega-visual-native-migration-fixed/{summary.json,index.json,*.png}`; focused post-fix evidence: `vega-visual-native-migration-facet-fixed`. Original failure output remains in `vega-visual-native-migration`, with filtered retries `vega-visual-native-migration-facet-retry` and `vega-visual-native-migration-facet-retry-two`. The failed state includes `charts-vegadeclarativechart--facet-missing-cells--toggled--full-page.png`.
- Historical deployed evidence is separate: [shell legend/tooltip before and after](../../packages/charts/react-charts/stories/test-results/vega-shell-review.md); [November deployed facet/tooltip observations](../../packages/charts/react-charts/stories/test-results/reported-20261113/findings.md); [three-repeat deployed check and 36 per-cell viewport checks](../../packages/charts/react-charts/stories/test-results/repeated-20261116-c06540aa487d440bb6890603a54fdf85/README.md). Those reports are gitignored local artifacts, not published CI artifacts or proof that December’s local failure is fixed.
- Screen-reader, cross-browser/mobile/forced-colors, hydration, performance and upstream Vega pixel-equivalence remain separate open gates. Visual captures are evidence for human review, not pixel goldens.
