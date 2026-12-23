# Change Log - @fluentui/web-components

<!-- This log was last generated on Mon, 21 Dec 2026 04:58:45 GMT and should not be manually modified. -->

<!-- Start content -->

## [3.3.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.3.0)

Mon, 21 Dec 2026 04:58:45 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.8..@fluentui/web-components_v3.3.0)

### Minor changes

- fix(web-components): preserve native navigation, focus, and ARIA attributes for anchor buttons and links ([PR #37171](https://github.com/microsoft/fluentui/pull/37171) by 863023+radium-v@users.noreply.github.com)

## [3.2.8](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.8)

Fri, 18 Dec 2026 04:35:26 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.7..@fluentui/web-components_v3.2.8)

### Patches

- Fix RadioGroup changing selection before pointer activation completes. ([PR #37472](https://github.com/microsoft/fluentui/pull/37472) by 13071055+chrisdholt@users.noreply.github.com)

## [3.2.7](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.7)

Tue, 15 Dec 2026 04:09:22 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.6..@fluentui/web-components_v3.2.7)

### Patches

- Preserve RadioGroup selection on Tab entry and form reset without redundant change events, keep Tab exit working after focused value assignments, and keep visible radios tabbable when a hidden radio is selected. ([PR #37448](https://github.com/microsoft/fluentui/pull/37448) by 13071055+chrisdholt@users.noreply.github.com)

## [3.2.6](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.6)

Wed, 09 Dec 2026 04:08:13 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.5..@fluentui/web-components_v3.2.6)

### Patches

- fix: set aria-expanded="false" on the combobox control before the dropdown is first opened ([PR #37340](https://github.com/microsoft/fluentui/pull/37340) by 46439089+harshrajput018@users.noreply.github.com)

## [3.2.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.5)

Thu, 26 Nov 2026 04:08:33 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.4..@fluentui/web-components_v3.2.5)

### Patches

- fix: restore menu list keyboard navigation after reconnect ([PR #36871](https://github.com/microsoft/fluentui/pull/36871) by aseebshibin4@gmail.com)
- fix: stop setTheme from retaining every theme object and element-scoped style sheet ([PR #37151](https://github.com/microsoft/fluentui/pull/37151) by eruvalca@outlook.com)
- Fix `spellcheck` conversion and propagation for TextInput and TextArea. ([PR #36500](https://github.com/microsoft/fluentui/pull/36500) by 863023+radium-v@users.noreply.github.com)

## [3.2.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.4)

Wed, 25 Nov 2026 04:08:53 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.3..@fluentui/web-components_v3.2.4)

### Patches

- fix: remove disabled tabs from native focusgroup navigation when deselected ([PR #37169](https://github.com/microsoft/fluentui/pull/37169) by paulmardling@microsoft.com)

## [3.2.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.3)

Tue, 24 Nov 2026 04:08:16 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.2..@fluentui/web-components_v3.2.3)

### Patches

- Recognize radio subclasses by element identity regardless of tag name and deprecate the tag-name-based isRadio helper. ([PR #37208](https://github.com/microsoft/fluentui/pull/37208) by 13071055+chrisdholt@users.noreply.github.com)

## [3.2.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.2)

Mon, 23 Nov 2026 04:10:36 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.1..@fluentui/web-components_v3.2.2)

### Patches

- refactor: move default attributes from template into connectedCallback while preserving consumer overrides ([PR #37181](https://github.com/microsoft/fluentui/pull/37181) by machi@microsoft.com)

## [3.2.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.1)

Tue, 10 Nov 2026 04:11:16 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.2.0..@fluentui/web-components_v3.2.1)

### Patches

- fix: preserve tablist selection when a disabled tab receives focus or a programmatic click ([PR #37095](https://github.com/microsoft/fluentui/pull/37095) by paulmardling@microsoft.com)

## [3.2.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.2.0)

Wed, 04 Nov 2026 17:13:29 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.1.3..@fluentui/web-components_v3.2.0)

### Minor changes

- feat: removes imperative property assignment for attributes which are presentational only ([PR #36808](https://github.com/microsoft/fluentui/pull/36808) by 13071055+chrisdholt@users.noreply.github.com)

### Patches

- feat: use server-provided initial-display attribute value as the initial display value in SSR context and stabilize control layout ([PR #36851](https://github.com/microsoft/fluentui/pull/36851) by machi@microsoft.com)
- fix: improve phone number initials handling ([PR #36711](https://github.com/microsoft/fluentui/pull/36711) by paulmardling@microsoft.com)
- Add Node.js 26 to supported engines ([PR #37072](https://github.com/microsoft/fluentui/pull/37072) by 7559015+janechu@users.noreply.github.com)
- fix(web-components): fix broken tooltip positioning API ([PR #36810](https://github.com/microsoft/fluentui/pull/36810) by 13071055+chrisdholt@users.noreply.github.com)
- fix: make sure change event fires before submit event during implicit form submission ([PR #36881](https://github.com/microsoft/fluentui/pull/36881) by machi@microsoft.com)
- fix: keep dropdown anchor stable for tooltips ([PR #36810](https://github.com/microsoft/fluentui/pull/36810) by 13071055+chrisdholt@users.noreply.github.com)
- fix(switch): keep the indicator visible in forced-colors mode ([PR #36742](https://github.com/microsoft/fluentui/pull/36742) by jiayin.3zh@gmail.com)
- fix: connect dropdown labels to the inserted combobox control ([PR #36826](https://github.com/microsoft/fluentui/pull/36826) by machi@microsoft.com)
- fix: height for empty vertical divider ([PR #36981](https://github.com/microsoft/fluentui/pull/36981) by machi@microsoft.com)
- fix: MenuList icon columns in Firefox ([PR #36893](https://github.com/microsoft/fluentui/pull/36893) by lhi25wy@163.com)

## [3.1.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.1.3)

Tue, 22 Sep 2026 11:25:47 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.1.2..@fluentui/web-components_v3.1.3)

### Patches

- fix: correct submenu sizing in WebKit ([PR #36603](https://github.com/microsoft/fluentui/pull/36603) by machi@microsoft.com)
- fix: focus menu items immediately after connecting a menu list ([PR #36678](https://github.com/microsoft/fluentui/pull/36678) by machi@microsoft.com)
- fix: show TextArea scrollbar for overflowing content ([PR #36621](https://github.com/microsoft/fluentui/pull/36621) by 198982749+Copilot@users.noreply.github.com)

## [3.1.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.1.2)

Fri, 21 Aug 2026 04:08:41 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.1.1..@fluentui/web-components_v3.1.2)

### Patches

- fix(web-components): prevent unsafe theme token values from injecting CSS ([PR #36600](https://github.com/microsoft/fluentui/pull/36600) by machi@microsoft.com)

## [3.1.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.1.1)

Wed, 19 Aug 2026 04:08:27 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.1.0..@fluentui/web-components_v3.1.1)

### Patches

- fix: remove padding-block-start in multiline dismiss slot to fix alignment ([PR #36547](https://github.com/microsoft/fluentui/pull/36547) by jibinjose884@gmail.com)

## [3.1.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.1.0)

Thu, 13 Aug 2026 04:10:22 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.3..@fluentui/web-components_v3.1.0)

### Minor changes

- Remove max-width from MessageBar component ([PR #36521](https://github.com/microsoft/fluentui/pull/36521) by jolud@microsoft.com)

## [3.0.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.3)

Mon, 10 Aug 2026 17:06:42 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.2..@fluentui/web-components_v3.0.3)

### Patches

- remove using data-indent for styling ([PR #36457](https://github.com/microsoft/fluentui/pull/36457) by machi@microsoft.com)
- make native disabled state support SSR better ([PR #36441](https://github.com/microsoft/fluentui/pull/36441) by machi@microsoft.com)
- fix: select a tab when click() is called on it ([PR #36395](https://github.com/microsoft/fluentui/pull/36395) by machi@microsoft.com)

## [3.0.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.2)

Mon, 13 Jul 2026 04:09:41 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.1..@fluentui/web-components_v3.0.2)

### Patches

- fix focusgroup in tree when focusgroup is natively supported ([PR #36379](https://github.com/microsoft/fluentui/pull/36379) by machi@microsoft.com)

## [3.0.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.1)

Tue, 07 Jul 2026 04:09:49 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0..@fluentui/web-components_v3.0.1)

### Patches

- fix: selected indocator position in vertical tablist ([PR #36371](https://github.com/microsoft/fluentui/pull/36371) by machi@microsoft.com)

## [3.0.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0)

Mon, 29 Jun 2026 22:18:05 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.31..@fluentui/web-components_v3.0.0)

### Patches

- Promote @fluentui/web-components to 3.0.0 stable release. ([PR #36356](https://github.com/microsoft/fluentui/pull/36356) by 7559015+janechu@users.noreply.github.com)

## [3.0.0-rc.31](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.31)

Mon, 29 Jun 2026 04:08:41 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.30..@fluentui/web-components_v3.0.0-rc.31)

### Changes

- refactor: migrate async definitions to fast-element v3 declarative API ([PR #36351](https://github.com/microsoft/fluentui/pull/36351) by 863023+radium-v@users.noreply.github.com)
- fix: set focus on autofocus element when a dialog is open ([PR #36355](https://github.com/microsoft/fluentui/pull/36355) by machi@microsoft.com)
- fix: update link style to latest treatment ([PR #36352](https://github.com/microsoft/fluentui/pull/36352) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-rc.30](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.30)

Thu, 25 Jun 2026 04:09:26 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.29..@fluentui/web-components_v3.0.0-rc.30)

### Changes

- fix: ensure toggle button text is visible in high contrast modes ([PR #36338](https://github.com/microsoft/fluentui/pull/36338) by 13071055+chrisdholt@users.noreply.github.com)
- refactor: replace compose() with plain definition objects ([PR #36337](https://github.com/microsoft/fluentui/pull/36337) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.29](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.29)

Wed, 24 Jun 2026 04:08:03 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.28..@fluentui/web-components_v3.0.0-rc.29)

### Changes

- fix: ensure message bar color is visible in dark mode themes ([PR #36340](https://github.com/microsoft/fluentui/pull/36340) by 13071055+chrisdholt@users.noreply.github.com)
- fix: ensure accordion item content is visible in dark mode' ([PR #36339](https://github.com/microsoft/fluentui/pull/36339) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-rc.28](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.28)

Fri, 19 Jun 2026 04:05:26 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.27..@fluentui/web-components_v3.0.0-rc.28)

### Changes

- fix anchor positioning for rtl ([PR #36321](https://github.com/microsoft/fluentui/pull/36321) by machi@microsoft.com)

## [3.0.0-rc.27](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.27)

Fri, 12 Jun 2026 04:07:42 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.26..@fluentui/web-components_v3.0.0-rc.27)

### Changes

- feat(web-components): generate SSR templates and stylesheets into src/ and copy into dist during compile ([PR #36259](https://github.com/microsoft/fluentui/pull/36259) by 863023+radium-v@users.noreply.github.com)
- fix: make sure autofocus works on all focusable custom elements during initial page load ([PR #36296](https://github.com/microsoft/fluentui/pull/36296) by machi@microsoft.com)

## [3.0.0-rc.26](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.26)

Thu, 11 Jun 2026 04:07:32 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.25..@fluentui/web-components_v3.0.0-rc.26)

### Changes

- docs: update storybook and CEM docs" ([PR #36271](https://github.com/microsoft/fluentui/pull/36271) by rupertdavid@microsoft.com)

## [3.0.0-rc.25](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.25)

Wed, 10 Jun 2026 04:08:48 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.24..@fluentui/web-components_v3.0.0-rc.25)

### Changes

- avoid dialog from focusing on non-active tab upon showing ([PR #36278](https://github.com/microsoft/fluentui/pull/36278) by machi@microsoft.com)

## [3.0.0-rc.24](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.24)

Mon, 08 Jun 2026 04:10:19 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.23..@fluentui/web-components_v3.0.0-rc.24)

### Changes

- make anchor position target fixed position ([PR #36258](https://github.com/microsoft/fluentui/pull/36258) by machi@microsoft.com)

## [3.0.0-rc.23](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.23)

Wed, 03 Jun 2026 04:07:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.22..@fluentui/web-components_v3.0.0-rc.23)

### Changes

- add keyboard support for printable characters in Dropdown ([PR #36232](https://github.com/microsoft/fluentui/pull/36232) by machi@microsoft.com)

## [3.0.0-rc.22](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.22)

Thu, 28 May 2026 04:09:42 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.21..@fluentui/web-components_v3.0.0-rc.22)

### Changes

- prevent text input from submitting its associated form twice when Enter is pressed ([PR #36240](https://github.com/microsoft/fluentui/pull/36240) by machi@microsoft.com)
- remove tooltip id from target’s aria-describedby attribute when the tooltip is removed from DOM ([PR #36241](https://github.com/microsoft/fluentui/pull/36241) by machi@microsoft.com)
- feat(web-components): add SSR support via Declarative Shadow DOM modules ([PR #36247](https://github.com/microsoft/fluentui/pull/36247) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.21](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.21)

Wed, 27 May 2026 04:07:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.20..@fluentui/web-components_v3.0.0-rc.21)

### Changes

- feat(web-components): switch e2e test harness to @microsoft/fast-test-harness ([PR #36105](https://github.com/microsoft/fluentui/pull/36105) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.20](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.20)

Tue, 19 May 2026 04:10:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.19..@fluentui/web-components_v3.0.0-rc.20)

### Changes

- Adds white-space normal to dropdown .control div to prevent text overflow issues. ([PR #36210](https://github.com/microsoft/fluentui/pull/36210) by mibaraka@microsoft.com)
- feat: implement BaseCounterBadge class and update CounterBadge component structure ([PR #36209](https://github.com/microsoft/fluentui/pull/36209) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.19](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.19)

Wed, 13 May 2026 04:08:40 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.18..@fluentui/web-components_v3.0.0-rc.19)

### Changes

- fix: remove hoisted peer dependency entries ([PR #36184](https://github.com/microsoft/fluentui/pull/36184) by 863023+radium-v@users.noreply.github.com)
- fix: enhance accessibility attributes for drawer component ([PR #36191](https://github.com/microsoft/fluentui/pull/36191) by 863023+radium-v@users.noreply.github.com)
- fix keyboard navigation regressions for tree and menu-list ([PR #36118](https://github.com/microsoft/fluentui/pull/36118) by machi@microsoft.com)
- fix: synchronize compound-button template with button template ([PR #36191](https://github.com/microsoft/fluentui/pull/36191) by 863023+radium-v@users.noreply.github.com)
- fix: enhance accessibility attributes for dialog component ([PR #36191](https://github.com/microsoft/fluentui/pull/36191) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.18](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.18)

Mon, 11 May 2026 04:09:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.17..@fluentui/web-components_v3.0.0-rc.18)

### Changes

- fix: migrate to esbuild for CDN bundle, enable setTheme on globalThis ([PR #36113](https://github.com/microsoft/fluentui/pull/36113) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-rc.17](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.17)

Wed, 06 May 2026 19:08:42 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.16..@fluentui/web-components_v3.0.0-rc.17)

### Changes

- fix menu not closing when menu list loses keyboard focus ([PR #36111](https://github.com/microsoft/fluentui/pull/36111) by machi@microsoft.com)
- fix: remove deprecated fast-web-utilities references ([PR #36106](https://github.com/microsoft/fluentui/pull/36106) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-rc.16](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.16)

Wed, 06 May 2026 04:07:34 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.15..@fluentui/web-components_v3.0.0-rc.16)

### Changes

- fix: remove behaviors in favor of direct css inclusion ([PR #36092](https://github.com/microsoft/fluentui/pull/36092) by 13071055+chrisdholt@users.noreply.github.com)
- adopt focusgroup and polyfill ([PR #35884](https://github.com/microsoft/fluentui/pull/35884) by machi@microsoft.com)
- fix components for native focusgroup implementation ([PR #36107](https://github.com/microsoft/fluentui/pull/36107) by machi@microsoft.com)
- fix: stopImmediatePropagation on internalProxyAnchors ([PR #36085](https://github.com/microsoft/fluentui/pull/36085) by rupertdavid@microsoft.com)
- update import references to point directly to non-barrel files ([PR #36093](https://github.com/microsoft/fluentui/pull/36093) by 13071055+chrisdholt@users.noreply.github.com)
- fix: add tagName export in options and leverage for consistent name implementation ([PR #36095](https://github.com/microsoft/fluentui/pull/36095) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-rc.15](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.15)

Fri, 01 May 2026 04:08:47 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.14..@fluentui/web-components_v3.0.0-rc.15)

### Changes

- fix: remove unnecessary id property mappings in accordion-item ([PR #36060](https://github.com/microsoft/fluentui/pull/36060) by 863023+radium-v@users.noreply.github.com)
- fix: remove errant preventDefault causing element interactions to be blocked inside drawer ([PR #36032](https://github.com/microsoft/fluentui/pull/36032) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-rc.14](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.14)

Wed, 29 Apr 2026 19:07:13 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.13..@fluentui/web-components_v3.0.0-rc.14)

### Changes

- fix: improve SSR compatibility and component lifecycle management for Menu, Accordion, Dropdown, Tablist, and waitForConnectedDescendants ([PR #36018](https://github.com/microsoft/fluentui/pull/36018) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.13](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.13)

Thu, 09 Apr 2026 04:07:27 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.12..@fluentui/web-components_v3.0.0-rc.13)

### Changes

- add base classes for menu-list and radio-group ([PR #35965](https://github.com/microsoft/fluentui/pull/35965) by machi@microsoft.com)

## [3.0.0-rc.12](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.12)

Tue, 07 Apr 2026 20:44:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.11..@fluentui/web-components_v3.0.0-rc.12)

### Changes

- feat: enhance Accordion component with improved item handling and lifecycle management ([PR #35954](https://github.com/microsoft/fluentui/pull/35954) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.11](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.11)

Mon, 06 Apr 2026 22:24:42 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.10..@fluentui/web-components_v3.0.0-rc.11)

### Changes

- fix: harden component lifecycle for SSR/DSD hydration scenarios ([PR #35838](https://github.com/microsoft/fluentui/pull/35838) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.10](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.10)

Wed, 01 Apr 2026 04:08:06 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.9..@fluentui/web-components_v3.0.0-rc.10)

### Changes

- remove deprecated tabs and tab-panel components ([PR #35936](https://github.com/microsoft/fluentui/pull/35936) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-rc.9](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.9)

Thu, 12 Mar 2026 04:08:49 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.8..@fluentui/web-components_v3.0.0-rc.9)

### Changes

- fix(web-components): resolve auto-resize issues for TextArea in Firefox ([PR #35849](https://github.com/microsoft/fluentui/pull/35849) by 198982749+Copilot@users.noreply.github.com)

## [3.0.0-rc.8](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.8)

Tue, 03 Mar 2026 04:07:49 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.7..@fluentui/web-components_v3.0.0-rc.8)

### Changes

- fix: reflect ariaLabel on dialog ([PR #35806](https://github.com/microsoft/fluentui/pull/35806) by rupertdavid@microsoft.com)

## [3.0.0-rc.7](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.7)

Wed, 25 Feb 2026 04:09:17 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.6..@fluentui/web-components_v3.0.0-rc.7)

### Changes

- fix: add setTheme export ([PR #35778](https://github.com/microsoft/fluentui/pull/35778) by rupertdavid@microsoft.com)

## [3.0.0-rc.6](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.6)

Mon, 23 Feb 2026 04:08:20 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.5..@fluentui/web-components_v3.0.0-rc.6)

### Changes

- fix(web-components): prevent double tab open on Ctrl+click in BaseAnchor by calling e.preventDefault() when opening in a new tab ([PR #35745](https://github.com/microsoft/fluentui/pull/35745) by zoghadya@microsoft.com)
- [fix]: menu-items programmatically added to menu-list do not  properly get assigned data indent. ([PR #35765](https://github.com/microsoft/fluentui/pull/35765) by jes@microsoft.com)

## [3.0.0-rc.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.5)

Wed, 04 Feb 2026 04:08:37 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.4..@fluentui/web-components_v3.0.0-rc.5)

### Changes

- fix: remove extraneous closing parentheses in avatar CSS ([PR #35716](https://github.com/microsoft/fluentui/pull/35716) by 198982749+Copilot@users.noreply.github.com)

## [3.0.0-rc.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.4)

Fri, 23 Jan 2026 04:07:04 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.3..@fluentui/web-components_v3.0.0-rc.4)

### Changes

- Update CAP DR tokens ([PR #35574](https://github.com/microsoft/fluentui/pull/35574) by jukapsia@microsoft.com)

## [3.0.0-rc.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.3)

Wed, 14 Jan 2026 04:07:26 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.2..@fluentui/web-components_v3.0.0-rc.3)

### Changes

- chore: upgrade to storybook 9 ([PR #35459](https://github.com/microsoft/fluentui/pull/35459) by dmytrokirpa@microsoft.com)

## [3.0.0-rc.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.2)

Mon, 12 Jan 2026 04:07:48 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-rc.1..@fluentui/web-components_v3.0.0-rc.2)

### Changes

- fix: remove empty text nodes from avatar ([PR #33963](https://github.com/microsoft/fluentui/pull/33963) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-rc.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-rc.1)

Wed, 26 Nov 2025 04:06:59 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.133..@fluentui/web-components_v3.0.0-rc.1)

### Changes

- move web components package from beta to release candidate ([PR #35499](https://github.com/microsoft/fluentui/pull/35499) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.133](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.133)

Wed, 12 Nov 2025 04:07:28 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.132..@fluentui/web-components_v3.0.0-beta.133)

### Changes

- fix: ensure required radio error message is announced by assistive technology ([PR #35468](https://github.com/microsoft/fluentui/pull/35468) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.132](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.132)

Fri, 07 Nov 2025 04:12:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.131..@fluentui/web-components_v3.0.0-beta.132)

### Changes

- fix: avoid global type leaks into production assets compilation ([PR #35434](https://github.com/microsoft/fluentui/pull/35434) by martinhochel@microsoft.com)

## [3.0.0-beta.131](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.131)

Mon, 03 Nov 2025 04:07:38 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.130..@fluentui/web-components_v3.0.0-beta.131)

### Changes

- fix: hide dropdown indicator and support native collapse behavior on click ([PR #35439](https://github.com/microsoft/fluentui/pull/35439) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.130](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.130)

Mon, 20 Oct 2025 04:08:15 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.129..@fluentui/web-components_v3.0.0-beta.130)

### Changes

- fix: update dropdown forced-colors mode states ([PR #35340](https://github.com/microsoft/fluentui/pull/35340) by rupertdavid@microsoft.com)

## [3.0.0-beta.129](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.129)

Thu, 16 Oct 2025 04:09:10 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.128..@fluentui/web-components_v3.0.0-beta.129)

### Changes

- fix(web-components): ensure menu initialization is queued ([PR #35328](https://github.com/microsoft/fluentui/pull/35328) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.128](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.128)

Wed, 15 Oct 2025 04:07:30 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.127..@fluentui/web-components_v3.0.0-beta.128)

### Changes

- exclude node_modules and dist so CEM type parser maps types properly ([PR #35326](https://github.com/microsoft/fluentui/pull/35326) by jes@microsoft.com)

## [3.0.0-beta.127](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.127)

Tue, 14 Oct 2025 04:06:46 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.126..@fluentui/web-components_v3.0.0-beta.127)

### Changes

- remove aria-hidden from field labels to zoom text accessibility works, remove field text-input and text-area examples from storybook ([PR #35308](https://github.com/microsoft/fluentui/pull/35308) by jes@microsoft.com)
- [chore]: bump min version of node from 20 to 22 ([PR #35286](https://github.com/microsoft/fluentui/pull/35286) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.126](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.126)

Fri, 10 Oct 2025 04:08:57 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.125..@fluentui/web-components_v3.0.0-beta.126)

### Changes

- [fix]: voice over in navigation mode was not announcing tabs belonging to a disabled tablist as disabled ([PR #35299](https://github.com/microsoft/fluentui/pull/35299) by jes@microsoft.com)

## [3.0.0-beta.125](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.125)

Mon, 06 Oct 2025 04:08:36 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.124..@fluentui/web-components_v3.0.0-beta.125)

### Changes

- Fix Node version to be compaditible with CEM analyzer so parsedTypes get properly written. ([PR #35277](https://github.com/microsoft/fluentui/pull/35277) by jes@microsoft.com)

## [3.0.0-beta.124](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.124)

Thu, 18 Sep 2025 04:07:17 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.123..@fluentui/web-components_v3.0.0-beta.124)

### Changes

- fix: bug in switch checked story in forced-colors mode ([PR #35204](https://github.com/microsoft/fluentui/pull/35204) by rupertdavid@microsoft.com)

## [3.0.0-beta.123](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.123)

Fri, 05 Sep 2025 04:09:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.122..@fluentui/web-components_v3.0.0-beta.123)

### Changes

- fix: use defined selector in waitForConnectedDescendants ([PR #35142](https://github.com/microsoft/fluentui/pull/35142) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.122](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.122)

Thu, 04 Sep 2025 04:07:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.121..@fluentui/web-components_v3.0.0-beta.122)

### Changes

- feat: enable SSR for rating-display ([PR #35126](https://github.com/microsoft/fluentui/pull/35126) by machi@microsoft.com)

## [3.0.0-beta.121](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.121)

Wed, 03 Sep 2025 04:08:39 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.120..@fluentui/web-components_v3.0.0-beta.121)

### Changes

- refactor: replace slotted with slotchange for tree and tree-item ([PR #35138](https://github.com/microsoft/fluentui/pull/35138) by machi@microsoft.com)

## [3.0.0-beta.120](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.120)

Mon, 01 Sep 2025 04:08:19 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.119..@fluentui/web-components_v3.0.0-beta.120)

### Changes

- fix: add focus-ring to dropdown ([PR #35116](https://github.com/microsoft/fluentui/pull/35116) by rupertdavid@microsoft.com)
- fix(dropdown): use slotchange events instead of manual slot assignment ([PR #35125](https://github.com/microsoft/fluentui/pull/35125) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.119](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.119)

Wed, 27 Aug 2025 04:06:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.118..@fluentui/web-components_v3.0.0-beta.119)

### Changes

- feat: make tree and tree-item SSR compatible ([PR #35091](https://github.com/microsoft/fluentui/pull/35091) by machi@microsoft.com)

## [3.0.0-beta.118](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.118)

Tue, 26 Aug 2025 04:07:19 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.117..@fluentui/web-components_v3.0.0-beta.118)

### Changes

- fix: remove unnecessary type check and avoid using instanceof in menu-list ([PR #35074](https://github.com/microsoft/fluentui/pull/35074) by machi@microsoft.com)
- fix: make tablist more ssr compatible ([PR #35072](https://github.com/microsoft/fluentui/pull/35072) by machi@microsoft.com)

## [3.0.0-beta.117](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.117)

Mon, 25 Aug 2025 04:07:50 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.116..@fluentui/web-components_v3.0.0-beta.117)

### Changes

- fix: remove unnecessary type check for better ssr compatibility ([PR #35073](https://github.com/microsoft/fluentui/pull/35073) by machi@microsoft.com)

## [3.0.0-beta.116](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.116)

Wed, 13 Aug 2025 04:08:18 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.115..@fluentui/web-components_v3.0.0-beta.116)

### Changes

- feat: make components ready for ssr support ([PR #34996](https://github.com/microsoft/fluentui/pull/34996) by machi@microsoft.com)

## [3.0.0-beta.115](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.115)

Mon, 04 Aug 2025 04:07:50 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.114..@fluentui/web-components_v3.0.0-beta.115)

### Changes

- fix: avoid setting tabindex before button is connected ([PR #34960](https://github.com/microsoft/fluentui/pull/34960) by machi@microsoft.com)

## [3.0.0-beta.114](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.114)

Fri, 25 Jul 2025 04:07:23 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.113..@fluentui/web-components_v3.0.0-beta.114)

### Changes

- a11y: remove vertical margins on dialog to support 400% zoom ([PR #34906](https://github.com/microsoft/fluentui/pull/34906) by rupertdavid@microsoft.com)

## [3.0.0-beta.113](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.113)

Mon, 21 Jul 2025 04:07:39 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.112..@fluentui/web-components_v3.0.0-beta.113)

### Changes

- fix: remove unnecessary tabindex logic from switch template ([PR #34877](https://github.com/microsoft/fluentui/pull/34877) by machi@microsoft.com)
- fix: vertical slider in rtl has the opposite value than the visual ([PR #34876](https://github.com/microsoft/fluentui/pull/34876) by machi@microsoft.com)

## [3.0.0-beta.112](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.112)

Fri, 04 Jul 2025 04:08:39 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.111..@fluentui/web-components_v3.0.0-beta.112)

### Changes

- fix: initially checked radio should be focusable ([PR #34776](https://github.com/microsoft/fluentui/pull/34776) by machi@microsoft.com)

## [3.0.0-beta.111](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.111)

Tue, 01 Jul 2025 04:08:27 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.110..@fluentui/web-components_v3.0.0-beta.111)

### Changes

- refactor: move tabindex logic into JS class ([PR #34741](https://github.com/microsoft/fluentui/pull/34741) by machi@microsoft.com)

## [3.0.0-beta.110](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.110)

Tue, 24 Jun 2025 04:06:55 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.109..@fluentui/web-components_v3.0.0-beta.110)

### Changes

- fix start and end slot for tabs ([PR #34704](https://github.com/microsoft/fluentui/pull/34704) by jes@microsoft.com)
- fix(dropdown): add anchor positioning fallback logic ([PR #34647](https://github.com/microsoft/fluentui/pull/34647) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.109](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.109)

Fri, 20 Jun 2025 04:06:30 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.108..@fluentui/web-components_v3.0.0-beta.109)

### Changes

- fix: progress bar when value is missing in firefox and safari ([PR #34684](https://github.com/microsoft/fluentui/pull/34684) by machi@microsoft.com)

## [3.0.0-beta.108](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.108)

Thu, 19 Jun 2025 04:06:30 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.107..@fluentui/web-components_v3.0.0-beta.108)

### Changes

- refactor: use css attr func to calculate progress indicator width ([PR #34674](https://github.com/microsoft/fluentui/pull/34674) by machi@microsoft.com)

## [3.0.0-beta.107](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.107)

Mon, 02 Jun 2025 04:07:10 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.106..@fluentui/web-components_v3.0.0-beta.107)

### Changes

- fix: various field interaction bugs ([PR #34555](https://github.com/microsoft/fluentui/pull/34555) by 863023+radium-v@users.noreply.github.com)
- occasionally focusing off of combobox would open and focus listbox ([PR #34404](https://github.com/microsoft/fluentui/pull/34404) by jes@microsoft.com)

## [3.0.0-beta.106](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.106)

Wed, 28 May 2025 04:06:58 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.105..@fluentui/web-components_v3.0.0-beta.106)

### Changes

- Co-located types with ES modules. This should not affect users. ([PR #34487](https://github.com/microsoft/fluentui/pull/34487) by burtonsmith@microsoft.com)
- Accesible name and title for dialog ([PR #34519](https://github.com/microsoft/fluentui/pull/34519) by jes@microsoft.com)

## [3.0.0-beta.105](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.105)

Mon, 26 May 2025 04:07:35 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.104..@fluentui/web-components_v3.0.0-beta.105)

### Changes

- fix: dialog click event prevents default for arbitrary content clicks ([PR #34511](https://github.com/microsoft/fluentui/pull/34511) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.104](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.104)

Fri, 23 May 2025 04:06:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.103..@fluentui/web-components_v3.0.0-beta.104)

### Changes

- fix: updated rating-display icon color tokens to match the React version. ([PR #34513](https://github.com/microsoft/fluentui/pull/34513) by 601470+mlijanto@users.noreply.github.com)
- fix: better fallback positioning for sub menu ([PR #34499](https://github.com/microsoft/fluentui/pull/34499) by machi@microsoft.com)

## [3.0.0-beta.103](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.103)

Thu, 22 May 2025 04:06:51 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.102..@fluentui/web-components_v3.0.0-beta.103)

### Changes

- Fixed compound-button high contrast text colors. ([PR #34490](https://github.com/microsoft/fluentui/pull/34490) by 601470+mlijanto@users.noreply.github.com)
- Adds click event to close slot of drawer ([PR #34479](https://github.com/microsoft/fluentui/pull/34479) by jes@microsoft.com)

## [3.0.0-beta.102](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.102)

Wed, 21 May 2025 04:07:25 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.101..@fluentui/web-components_v3.0.0-beta.102)

### Changes

- manage focus only when menu is open ([PR #34486](https://github.com/microsoft/fluentui/pull/34486) by machi@microsoft.com)

## [3.0.0-beta.101](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.101)

Tue, 20 May 2025 04:06:48 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.100..@fluentui/web-components_v3.0.0-beta.101)

### Changes

- fixes accesibility issues with dialog close button ([PR #34469](https://github.com/microsoft/fluentui/pull/34469) by jes@microsoft.com)

## [3.0.0-beta.100](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.100)

Mon, 19 May 2025 04:07:24 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.99..@fluentui/web-components_v3.0.0-beta.100)

### Changes

- Include Custom Elements Manifest in package exports ([PR #34460](https://github.com/microsoft/fluentui/pull/34460) by burtonsmith@microsoft.com)

## [3.0.0-beta.99](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.99)

Thu, 15 May 2025 04:06:34 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.98..@fluentui/web-components_v3.0.0-beta.99)

### Changes

- Add tree exports to main index ([PR #34448](https://github.com/microsoft/fluentui/pull/34448) by jes@microsoft.com)

## [3.0.0-beta.98](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.98)

Fri, 09 May 2025 04:07:03 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.97..@fluentui/web-components_v3.0.0-beta.98)

### Changes

- fix the selected primary focus state ([PR #34400](https://github.com/microsoft/fluentui/pull/34400) by jes@microsoft.com)

## [3.0.0-beta.97](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.97)

Wed, 07 May 2025 04:08:26 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.96..@fluentui/web-components_v3.0.0-beta.97)

### Changes

- [fix]: Hitting escape once should close alert dialog ([PR #34382](https://github.com/microsoft/fluentui/pull/34382) by jes@microsoft.com)
- fix: text-input setValidity fails if control is not available ([PR #34372](https://github.com/microsoft/fluentui/pull/34372) by 863023+radium-v@users.noreply.github.com)
- [fix] drawer title should use h2 tag ([PR #34380](https://github.com/microsoft/fluentui/pull/34380) by jes@microsoft.com)

## [3.0.0-beta.96](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.96)

Wed, 30 Apr 2025 04:06:34 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.95..@fluentui/web-components_v3.0.0-beta.96)

### Changes

- feat: add endpoint for f2 design token exports ([PR #34344](https://github.com/microsoft/fluentui/pull/34344) by rupertdavid@microsoft.com)

## [3.0.0-beta.95](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.95)

Thu, 24 Apr 2025 04:06:27 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.94..@fluentui/web-components_v3.0.0-beta.95)

### Changes

- support callback for expand change ([PR #34234](https://github.com/microsoft/fluentui/pull/34234) by HangWhy@outlook.com)

## [3.0.0-beta.94](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.94)

Tue, 22 Apr 2025 04:07:05 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.93..@fluentui/web-components_v3.0.0-beta.94)

### Changes

- Added custom elements manifest to project and included it in published package ([PR #34283](https://github.com/microsoft/fluentui/pull/34283) by burtonsmith@microsoft.com)

## [3.0.0-beta.93](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.93)

Fri, 18 Apr 2025 04:06:38 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.92..@fluentui/web-components_v3.0.0-beta.93)

### Changes

- fix tabs animation starting position ([PR #34185](https://github.com/microsoft/fluentui/pull/34185) by 1981616118@qq.com)
- [fix] only set expanded is expanded is not set ([PR #34282](https://github.com/microsoft/fluentui/pull/34282) by jes@microsoft.com)

## [3.0.0-beta.92](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.92)

Thu, 17 Apr 2025 04:07:28 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.91..@fluentui/web-components_v3.0.0-beta.92)

### Changes

- tree item initial selection, tree item expands for sub selected item ([PR #34258](https://github.com/microsoft/fluentui/pull/34258) by jes@microsoft.com)

## [3.0.0-beta.91](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.91)

Tue, 15 Apr 2025 04:06:21 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.90..@fluentui/web-components_v3.0.0-beta.91)

### Changes

- fix: dropdown validation message and add missing validity functions ([PR #34219](https://github.com/microsoft/fluentui/pull/34219) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.90](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.90)

Thu, 10 Apr 2025 04:07:19 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.89..@fluentui/web-components_v3.0.0-beta.90)

### Changes

- feat: remove use of custom states for presentational styling ([PR #34168](https://github.com/microsoft/fluentui/pull/34168) by 13071055+chrisdholt@users.noreply.github.com)
- fix typo in avatar styles for beige color ([PR #34221](https://github.com/microsoft/fluentui/pull/34221) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.89](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.89)

Wed, 09 Apr 2025 04:06:41 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.88..@fluentui/web-components_v3.0.0-beta.89)

### Changes

- deprecate tabs and tab-panel in favor of tablist ([PR #34206](https://github.com/microsoft/fluentui/pull/34206) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.88](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.88)

Fri, 21 Mar 2025 04:07:36 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.87..@fluentui/web-components_v3.0.0-beta.88)

### Changes

- fix: emit change event on tablist only when active tab changed ([PR #34055](https://github.com/microsoft/fluentui/pull/34055) by machi@microsoft.com)

## [3.0.0-beta.87](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.87)

Thu, 20 Mar 2025 04:07:02 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.86..@fluentui/web-components_v3.0.0-beta.87)

### Changes

- [chore]: move core functionality to base dropdown ([PR #34033](https://github.com/microsoft/fluentui/pull/34033) by jes@microsoft.com)

## [3.0.0-beta.86](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.86)

Fri, 14 Mar 2025 04:07:05 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.85..@fluentui/web-components_v3.0.0-beta.86)

### Changes

- refactor out base classes for tree and tree item ([PR #33990](https://github.com/microsoft/fluentui/pull/33990) by jes@microsoft.com)
- move filtering for tree-items to template ([PR #33989](https://github.com/microsoft/fluentui/pull/33989) by jes@microsoft.com)

## [3.0.0-beta.85](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.85)

Thu, 13 Mar 2025 04:07:37 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.84..@fluentui/web-components_v3.0.0-beta.85)

### Changes

- fix: export AnchorButtonStyles in its index.ts ([PR #33957](https://github.com/microsoft/fluentui/pull/33957) by wes.ngrongsen@gmail.com)

## [3.0.0-beta.84](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.84)

Mon, 10 Mar 2025 21:05:03 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.83..@fluentui/web-components_v3.0.0-beta.84)

### Changes

- fix: move base classes to a separate file and provide export paths for improved tree shaking ([PR #33962](https://github.com/microsoft/fluentui/pull/33962) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.83](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.83)

Wed, 05 Mar 2025 04:07:03 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.82..@fluentui/web-components_v3.0.0-beta.83)

### Changes

- feat: auto associate tabpanels with tabs ([PR #33939](https://github.com/microsoft/fluentui/pull/33939) by machi@microsoft.com)

## [3.0.0-beta.82](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.82)

Fri, 28 Feb 2025 04:07:19 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.81..@fluentui/web-components_v3.0.0-beta.82)

### Changes

- Fixed button start and end slots inline spacing. ([PR #33917](https://github.com/microsoft/fluentui/pull/33917) by 601470+mlijanto@users.noreply.github.com)
- fix: position thumb properly at pointer coordinates ([PR #33916](https://github.com/microsoft/fluentui/pull/33916) by machi@microsoft.com)
- fix: enable keyboard interactions after clicking on thumb ([PR #33922](https://github.com/microsoft/fluentui/pull/33922) by machi@microsoft.com)

## [3.0.0-beta.81](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.81)

Tue, 25 Feb 2025 04:07:15 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.80..@fluentui/web-components_v3.0.0-beta.81)

### Changes

- fix: dropdown should emit a change event when the value changes via user input ([PR #33885](https://github.com/microsoft/fluentui/pull/33885) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.80](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.80)

Thu, 13 Feb 2025 04:06:52 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.79..@fluentui/web-components_v3.0.0-beta.80)

### Changes

- makes direction change observable for slider ([PR #33834](https://github.com/microsoft/fluentui/pull/33834) by jes@microsoft.com)

## [3.0.0-beta.79](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.79)

Fri, 07 Feb 2025 04:07:35 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.78..@fluentui/web-components_v3.0.0-beta.79)

### Changes

- remove unnecessary filtering in menu-item ([PR #33795](https://github.com/microsoft/fluentui/pull/33795) by jes@microsoft.com)

## [3.0.0-beta.78](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.78)

Tue, 04 Feb 2025 04:07:18 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.77..@fluentui/web-components_v3.0.0-beta.78)

### Changes

- add Dropdown, Listbox, and Option components ([PR #32116](https://github.com/microsoft/fluentui/pull/32116) by 863023+radium-v@users.noreply.github.com)
- fix: dropdown opens then closes on space key ([PR #33767](https://github.com/microsoft/fluentui/pull/33767) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.77](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.77)

Fri, 17 Jan 2025 04:07:40 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.76..@fluentui/web-components_v3.0.0-beta.77)

### Changes

- fix: revert logical properties in spinner to support rtl" ([PR #33654](https://github.com/microsoft/fluentui/pull/33654) by rupertdavid@microsoft.com)
- fix: update disabled switch styles to GrayText for high-contrast mode ([PR #33637](https://github.com/microsoft/fluentui/pull/33637) by rupertdavid@microsoft.com)

## [3.0.0-beta.76](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.76)

Thu, 09 Jan 2025 04:07:00 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.75..@fluentui/web-components_v3.0.0-beta.76)

### Changes

- Allow field states to be set regardless of connection status ([PR #33023](https://github.com/microsoft/fluentui/pull/33023) by 863023+radium-v@users.noreply.github.com)
- fix: radio-group emit change with keyboard and disabled radio unchecks ([PR #33585](https://github.com/microsoft/fluentui/pull/33585) by jes@microsoft.com)

## [3.0.0-beta.75](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.75)

Mon, 23 Dec 2024 04:07:55 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.74..@fluentui/web-components_v3.0.0-beta.75)

### Changes

- fix tooltip positioning styles for 'below-end' option ([PR #33494](https://github.com/microsoft/fluentui/pull/33494) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.74](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.74)

Fri, 06 Dec 2024 04:07:47 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.73..@fluentui/web-components_v3.0.0-beta.74)

### Changes

- add current-value attribute to text-input ([PR #33144](https://github.com/microsoft/fluentui/pull/33144) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.73](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.73)

Thu, 07 Nov 2024 04:07:40 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.72..@fluentui/web-components_v3.0.0-beta.73)

### Changes

- feat: add Tooltip component ([PR #32852](https://github.com/microsoft/fluentui/pull/32852) by rupertdavid@microsoft.com)

## [3.0.0-beta.72](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.72)

Wed, 30 Oct 2024 04:06:53 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.71..@fluentui/web-components_v3.0.0-beta.72)

### Changes

- add swapStates function for attribute-driven internal states ([PR #33156](https://github.com/microsoft/fluentui/pull/33156) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.71](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.71)

Tue, 29 Oct 2024 04:06:49 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.70..@fluentui/web-components_v3.0.0-beta.71)

### Changes

- replace state partials with stateSelector function ([PR #33037](https://github.com/microsoft/fluentui/pull/33037) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.70](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.70)

Fri, 25 Oct 2024 20:54:39 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.69..@fluentui/web-components_v3.0.0-beta.70)

### Changes

- fix: move proper menu positioning for split button into component css ([PR #33140](https://github.com/microsoft/fluentui/pull/33140) by machi@microsoft.com)
- fix: change to new css anchor positioning properties ([PR #33139](https://github.com/microsoft/fluentui/pull/33139) by machi@microsoft.com)

## [3.0.0-beta.69](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.69)

Tue, 15 Oct 2024 04:07:48 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.68..@fluentui/web-components_v3.0.0-beta.69)

### Changes

- Fix: menu-item emit current state when checked change event fires ([PR #33029](https://github.com/microsoft/fluentui/pull/33029) by jes@microsoft.com)
- fix prefers-reduced-motion media query in button ([PR #33034](https://github.com/microsoft/fluentui/pull/33034) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.68](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.68)

Mon, 07 Oct 2024 04:08:32 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.67..@fluentui/web-components_v3.0.0-beta.68)

### Changes

- feat: adds split-button ([PR #32948](https://github.com/microsoft/fluentui/pull/32948) by jes@microsoft.com)

## [3.0.0-beta.67](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.67)

Fri, 04 Oct 2024 04:09:02 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.66..@fluentui/web-components_v3.0.0-beta.67)

### Changes

- fix: removes display inheritance so all html elements can render ([PR #32874](https://github.com/microsoft/fluentui/pull/32874) by jes@microsoft.com)

## [3.0.0-beta.66](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.66)

Fri, 27 Sep 2024 04:07:03 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.65..@fluentui/web-components_v3.0.0-beta.66)

### Changes

- feat: add support for custom icons and colors to rating-display ([PR #32907](https://github.com/microsoft/fluentui/pull/32907) by mlijanto@microsoft.com)

## [3.0.0-beta.65](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.65)

Wed, 11 Sep 2024 04:08:18 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.64..@fluentui/web-components_v3.0.0-beta.65)

### Changes

- docs: reflect setTheme change ([PR #32490](https://github.com/microsoft/fluentui/pull/32490) by machi@microsoft.com)

## [3.0.0-beta.64](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.64)

Thu, 05 Sep 2024 04:07:18 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.63..@fluentui/web-components_v3.0.0-beta.64)

### Changes

- chore: add missing export for textarea ([PR #32450](https://github.com/microsoft/fluentui/pull/32450) by rupertdavid@microsoft.com)

## [3.0.0-beta.63](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.63)

Wed, 04 Sep 2024 04:08:17 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.62..@fluentui/web-components_v3.0.0-beta.63)

### Changes

- normalize export paths ([PR #32451](https://github.com/microsoft/fluentui/pull/32451) by 863023+radium-v@users.noreply.github.com)
- restore define modules as default exports ([PR #32452](https://github.com/microsoft/fluentui/pull/32452) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.62](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.62)

Fri, 30 Aug 2024 04:07:03 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.61..@fluentui/web-components_v3.0.0-beta.62)

### Changes

- fix: add primary button state and improved button disabled state in forced-colors mode ([PR #32419](https://github.com/microsoft/fluentui/pull/32419) by rupertdavid@microsoft.com)

## [3.0.0-beta.61](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.61)

Thu, 29 Aug 2024 04:07:09 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.60..@fluentui/web-components_v3.0.0-beta.61)

### Changes

- chore: add missing exports for LinkStyles and MessageBar and remove default option from DividerApperance and ImageFit ([PR #32405](https://github.com/microsoft/fluentui/pull/32405) by rupertdavid@microsoft.com)

## [3.0.0-beta.60](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.60)

Wed, 28 Aug 2024 04:06:49 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.59..@fluentui/web-components_v3.0.0-beta.60)

### Changes

- feat: adjust slider sliding range ([PR #32350](https://github.com/microsoft/fluentui/pull/32350) by machi@microsoft.com)

## [3.0.0-beta.59](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.59)

Wed, 21 Aug 2024 04:07:11 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.58..@fluentui/web-components_v3.0.0-beta.59)

### Changes

- feat: update fast-element to latest stable version ([PR #32344](https://github.com/microsoft/fluentui/pull/32344) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.58](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.58)

Tue, 20 Aug 2024 04:06:57 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.57..@fluentui/web-components_v3.0.0-beta.58)

### Changes

- feat: enabling setting theme on an individual element and unsetting themes ([PR #31973](https://github.com/microsoft/fluentui/pull/31973) by machi@microsoft.com)

## [3.0.0-beta.57](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.57)

Fri, 16 Aug 2024 04:08:15 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.56..@fluentui/web-components_v3.0.0-beta.57)

### Changes

- export BaseCheckbox class ([PR #32302](https://github.com/microsoft/fluentui/pull/32302) by rupertdavid@microsoft.com)

## [3.0.0-beta.56](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.56)

Wed, 14 Aug 2024 04:07:35 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.55..@fluentui/web-components_v3.0.0-beta.56)

### Changes

- feat(web-components): add fluent-textarea component ([PR #32037](https://github.com/microsoft/fluentui/pull/32037) by machi@microsoft.com)
- export BaseAnchor class ([PR #32295](https://github.com/microsoft/fluentui/pull/32295) by rupertdavid@microsoft.com)

## [3.0.0-beta.55](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.55)

Thu, 08 Aug 2024 04:07:16 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.54..@fluentui/web-components_v3.0.0-beta.55)

### Changes

- [chore]: [rating-display] move size, color and generate icons out of base class ([PR #32239](https://github.com/microsoft/fluentui/pull/32239) by jes@microsoft.com)

## [3.0.0-beta.54](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.54)

Tue, 06 Aug 2024 04:07:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.53..@fluentui/web-components_v3.0.0-beta.54)

### Changes

- Add Tablist component ([PR #32098](https://github.com/microsoft/fluentui/pull/32098) by rupertdavid@microsoft.com)

## [3.0.0-beta.53](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.53)

Mon, 05 Aug 2024 04:08:39 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.52..@fluentui/web-components_v3.0.0-beta.53)

### Changes

- fix(web-components): detach design tokens from existing themes ([PR #32130](https://github.com/microsoft/fluentui/pull/32130) by machi@microsoft.com)

## [3.0.0-beta.52](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.52)

Fri, 02 Aug 2024 04:07:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.51..@fluentui/web-components_v3.0.0-beta.52)

### Changes

- Export patterns. ([PR #32182](https://github.com/microsoft/fluentui/pull/32182) by mlijanto@microsoft.com)
- feat: abstracts layout api from field class ([PR #32203](https://github.com/microsoft/fluentui/pull/32203) by jes@microsoft.com)

## [3.0.0-beta.51](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.51)

Mon, 29 Jul 2024 04:07:23 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.50..@fluentui/web-components_v3.0.0-beta.51)

### Changes

- chore: move size and generate initials out of base class ([PR #32123](https://github.com/microsoft/fluentui/pull/32123) by jes@microsoft.com)
- fix: reference accordion item base class in accordion ([PR #32117](https://github.com/microsoft/fluentui/pull/32117) by jes@microsoft.com)

## [3.0.0-beta.50](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.50)

Fri, 26 Jul 2024 04:08:24 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.49..@fluentui/web-components_v3.0.0-beta.50)

### Changes

- [chore]: create base class for accordion item and remove style and layout specific api ([PR #32102](https://github.com/microsoft/fluentui/pull/32102) by jes@microsoft.com)

## [3.0.0-beta.49](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.49)

Thu, 25 Jul 2024 04:08:33 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.48..@fluentui/web-components_v3.0.0-beta.49)

### Changes

- chore: create avatar base class to abstract style specfic api ([PR #32083](https://github.com/microsoft/fluentui/pull/32083) by jes@microsoft.com)
- chore: create base class for textinput and remove style and layout specific api ([PR #32080](https://github.com/microsoft/fluentui/pull/32080) by jes@microsoft.com)

## [3.0.0-beta.48](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.48)

Wed, 24 Jul 2024 04:07:07 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.47..@fluentui/web-components_v3.0.0-beta.48)

### Changes

- chore: create base class for progress bar and remove style and layout specfic api ([PR #32066](https://github.com/microsoft/fluentui/pull/32066) by jes@microsoft.com)
- feat(web-components): relax setTheme() argument type to allow custom tokens ([PR #32087](https://github.com/microsoft/fluentui/pull/32087) by machi@microsoft.com)
- chore: create base class for spinner and remove style and layout specfic api ([PR #32067](https://github.com/microsoft/fluentui/pull/32067) by jes@microsoft.com)

## [3.0.0-beta.47](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.47)

Tue, 23 Jul 2024 04:07:05 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.46..@fluentui/web-components_v3.0.0-beta.47)

### Changes

- fix: move spinner animation off of main thread ([PR #32056](https://github.com/microsoft/fluentui/pull/32056) by rupertdavid@microsoft.com)
- chore: create divider base class to abstract style specfic api ([PR #32065](https://github.com/microsoft/fluentui/pull/32065) by jes@microsoft.com)

## [3.0.0-beta.46](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.46)

Fri, 19 Jul 2024 04:08:32 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.45..@fluentui/web-components_v3.0.0-beta.46)

### Changes

- chore: [button] move style related api out of base class ([PR #32049](https://github.com/microsoft/fluentui/pull/32049) by jes@microsoft.com)

## [3.0.0-beta.45](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.45)

Thu, 18 Jul 2024 04:06:50 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.44..@fluentui/web-components_v3.0.0-beta.45)

### Changes

- fix: removed padding from field host element ([PR #32002](https://github.com/microsoft/fluentui/pull/32002) by jes@microsoft.com)

## [3.0.0-beta.44](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.44)

Wed, 17 Jul 2024 04:07:52 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.43..@fluentui/web-components_v3.0.0-beta.44)

### Changes

- chore: cleanup drawer storybook ([PR #31991](https://github.com/microsoft/fluentui/pull/31991) by rupertdavid@microsoft.com)

## [3.0.0-beta.43](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.43)

Tue, 16 Jul 2024 04:08:02 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.42..@fluentui/web-components_v3.0.0-beta.43)

### Changes

- fix: scope menu fallback positioning to non-anchor browsers only ([PR #32000](https://github.com/microsoft/fluentui/pull/32000) by rupertdavid@microsoft.com)
- fix: expose tabindex as an overriden attribute with a default value of 0' ([PR #32007](https://github.com/microsoft/fluentui/pull/32007) by 13071055+chrisdholt@users.noreply.github.com)
- fix: support tabindex values from implementors on buttons ([PR #32003](https://github.com/microsoft/fluentui/pull/32003) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.42](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.42)

Thu, 11 Jul 2024 04:07:36 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.41..@fluentui/web-components_v3.0.0-beta.42)

### Changes

- feat: update slider to use ElementInternals for form association ([PR #31933](https://github.com/microsoft/fluentui/pull/31933) by machi@microsoft.com)

## [3.0.0-beta.41](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.41)

Tue, 09 Jul 2024 04:07:26 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.40..@fluentui/web-components_v3.0.0-beta.41)

### Changes

- convert menu list and menu item to use element internals ([PR #31932](https://github.com/microsoft/fluentui/pull/31932) by 13071055+chrisdholt@users.noreply.github.com)
- fix: export drawer and drawer body from root package and package exports ([PR #31931](https://github.com/microsoft/fluentui/pull/31931) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.40](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.40)

Thu, 04 Jul 2024 04:08:13 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.39..@fluentui/web-components_v3.0.0-beta.40)

### Changes

- feat: update radio and radio-group to use ElementInternals for form association ([PR #31783](https://github.com/microsoft/fluentui/pull/31783) by 863023+radium-v@users.noreply.github.com)
- fix for setTheme in Firefox ([PR #31911](https://github.com/microsoft/fluentui/pull/31911) by rupertdavid@microsoft.com)
- refactor(web-components): cleanup accordion and convert to element internals for states ([PR #31866](https://github.com/microsoft/fluentui/pull/31866) by rupertdavid@microsoft.com)

## [3.0.0-beta.39](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.39)

Wed, 03 Jul 2024 04:08:00 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.38..@fluentui/web-components_v3.0.0-beta.39)

### Changes

- fix(web-components): fix popover positioning in firefox, add docs ([PR #31895](https://github.com/microsoft/fluentui/pull/31895) by rupertdavid@microsoft.com)
- expose field in webcomponents to package exports ([PR #31904](https://github.com/microsoft/fluentui/pull/31904) by mmansour@microsoft.com)
- fix text-input focus handling when focusable slotted start and end elements are present ([PR #31903](https://github.com/microsoft/fluentui/pull/31903) by 863023+radium-v@users.noreply.github.com)
- fix(web-components): fix menu enterkey interaction  ([PR #31894](https://github.com/microsoft/fluentui/pull/31894) by rupertdavid@microsoft.com)

## [3.0.0-beta.38](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.38)

Mon, 01 Jul 2024 04:08:12 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.37..@fluentui/web-components_v3.0.0-beta.38)

### Changes

- Make utils a package export since it replaces fluentui/foundation ([PR #31865](https://github.com/microsoft/fluentui/pull/31865) by mmansour@microsoft.com)

## [3.0.0-beta.37](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.37)

Fri, 28 Jun 2024 04:07:17 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.36..@fluentui/web-components_v3.0.0-beta.37)

### Changes

- refactor setTheme() to use adoptedStyleSheets ([PR #31713](https://github.com/microsoft/fluentui/pull/31713) by machi@microsoft.com)
- Add rating-display component ([PR #31625](https://github.com/microsoft/fluentui/pull/31625) by email not defined)
- Adds MessageBar component to Fluent Web Components ([PR #31708](https://github.com/microsoft/fluentui/pull/31708) by ryan@ryanmerrill.net)
- chore: use tokens directly in css for badge partial ([PR #31847](https://github.com/microsoft/fluentui/pull/31847) by mmansour@microsoft.com)
- fix: ensure menu keydown logic allows shift+tab to navigate as expected ([PR #31849](https://github.com/microsoft/fluentui/pull/31849) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.36](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.36)

Wed, 26 Jun 2024 04:07:58 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.35..@fluentui/web-components_v3.0.0-beta.36)

### Changes

- feat(drawer): add drawer web component ([PR #31521](https://github.com/microsoft/fluentui/pull/31521) by email not defined)

## [3.0.0-beta.35](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.35)

Tue, 25 Jun 2024 04:06:35 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.34..@fluentui/web-components_v3.0.0-beta.35)

### Changes

- updates the Text component to use Element Internals custom states for presentational attributes ([PR #31770](https://github.com/microsoft/fluentui/pull/31770) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.34](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.34)

Mon, 24 Jun 2024 04:06:02 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.33..@fluentui/web-components_v3.0.0-beta.34)

### Changes

- Refactor Menu, MenuList, and MenuItem components ([PR #31674](https://github.com/microsoft/fluentui/pull/31674) by rupertdavid@microsoft.com)

## [3.0.0-beta.33](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.33)

Fri, 21 Jun 2024 04:06:58 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.32..@fluentui/web-components_v3.0.0-beta.33)

### Changes

- feat: make fast-element a peer dependencies of the web-components package ([PR #31772](https://github.com/microsoft/fluentui/pull/31772) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.32](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.32)

Wed, 19 Jun 2024 04:07:31 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.31..@fluentui/web-components_v3.0.0-beta.32)

### Changes

- feat: update progress bar to use element internals custom states for visual states ([PR #31739](https://github.com/microsoft/fluentui/pull/31739) by 13071055+chrisdholt@users.noreply.github.com)
- feat: update divider to use custom states ([PR #31735](https://github.com/microsoft/fluentui/pull/31735) by 13071055+chrisdholt@users.noreply.github.com)
- feat: update link to use Element Internals custom states for presentational attributes ([PR #31752](https://github.com/microsoft/fluentui/pull/31752) by 13071055+chrisdholt@users.noreply.github.com)
- feat: update checkbox to use Element Internals custom states for presentational attributes ([PR #31756](https://github.com/microsoft/fluentui/pull/31756) by 13071055+chrisdholt@users.noreply.github.com)
- feat: update text input to use Element Internals custom states for presentational attributes ([PR #31753](https://github.com/microsoft/fluentui/pull/31753) by 13071055+chrisdholt@users.noreply.github.com)
- update image to use element internals custom states for visual states ([PR #31737](https://github.com/microsoft/fluentui/pull/31737) by 13071055+chrisdholt@users.noreply.github.com)
- feat: update spinner to use Element Internals for presentational styling ([PR #31741](https://github.com/microsoft/fluentui/pull/31741) by 13071055+chrisdholt@users.noreply.github.com)
- update label to use element internals custom states for styling ([PR #31738](https://github.com/microsoft/fluentui/pull/31738) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.31](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.31)

Tue, 18 Jun 2024 04:05:31 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.30..@fluentui/web-components_v3.0.0-beta.31)

### Changes

- feat: update button and anchor button to leverage custom states for variants ([PR #31718](https://github.com/microsoft/fluentui/pull/31718) by 13071055+chrisdholt@users.noreply.github.com)
- update badge to use element internals custom states ([PR #31733](https://github.com/microsoft/fluentui/pull/31733) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.30](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.30)

Fri, 14 Jun 2024 04:06:06 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.29..@fluentui/web-components_v3.0.0-beta.30)

### Changes

- update avatar to use ElementInternals for role and states for color ([PR #31693](https://github.com/microsoft/fluentui/pull/31693) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.29](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.29)

Thu, 13 Jun 2024 04:06:41 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.28..@fluentui/web-components_v3.0.0-beta.29)

### Changes

- refactor setTheme() to reduce code duplication ([PR #31679](https://github.com/microsoft/fluentui/pull/31679) by machi@microsoft.com)
- add link as a new web component ([PR #31676](https://github.com/microsoft/fluentui/pull/31676) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.28](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.28)

Wed, 12 Jun 2024 04:06:09 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.27..@fluentui/web-components_v3.0.0-beta.28)

### Changes

- refactor anchor-button to use ElementInternals, remove disabled and disabledFocusable ([PR #31653](https://github.com/microsoft/fluentui/pull/31653) by 13071055+chrisdholt@users.noreply.github.com)
- refactor progress bar to use ElementInternals ([PR #31652](https://github.com/microsoft/fluentui/pull/31652) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.27](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.27)

Tue, 11 Jun 2024 04:06:29 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.26..@fluentui/web-components_v3.0.0-beta.27)

### Changes

- feat: update divider to leverage ElementInternals ([PR #31627](https://github.com/microsoft/fluentui/pull/31627) by 13071055+chrisdholt@users.noreply.github.com)
- fix: show default title action in dialog-body for modal dialogs ([PR #31648](https://github.com/microsoft/fluentui/pull/31648) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.26](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.26)

Mon, 10 Jun 2024 04:07:58 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.25..@fluentui/web-components_v3.0.0-beta.26)

### Changes

- feat: refactor Switch to use ElementInternals by extending BaseCheckbox ([PR #31613](https://github.com/microsoft/fluentui/pull/31613) by 13071055+chrisdholt@users.noreply.github.com)
- fixes the border-color for switch when in the checked state on rest ([PR #31628](https://github.com/microsoft/fluentui/pull/31628) by 13071055+chrisdholt@users.noreply.github.com)
- add try-catch block to ensure that registered properties can be updated dynamically ([PR #31629](https://github.com/microsoft/fluentui/pull/31629) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.25](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.25)

Fri, 07 Jun 2024 04:06:31 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.24..@fluentui/web-components_v3.0.0-beta.25)

### Changes

- Use ElementInternals for Checkbox component ([PR #31468](https://github.com/microsoft/fluentui/pull/31468) by 863023+radium-v@users.noreply.github.com)
- Move dialog border styles to forcedColors mode ([PR #31609](https://github.com/microsoft/fluentui/pull/31609) by rupertdavid@microsoft.com)

## [3.0.0-beta.24](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.24)

Thu, 06 Jun 2024 04:06:19 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.23..@fluentui/web-components_v3.0.0-beta.24)

### Changes

- add @floating-ui/dom as a dependency ([PR #31590](https://github.com/microsoft/fluentui/pull/31590) by zacky.ma@microsoft.com)
- fix disabled button styles ([PR #31585](https://github.com/microsoft/fluentui/pull/31585) by rupertdavid@microsoft.com)

## [3.0.0-beta.23](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.23)

Wed, 05 Jun 2024 04:06:41 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.22..@fluentui/web-components_v3.0.0-beta.23)

### Changes

- chore: migrate to package.json#files for npm publish scope" ([PR #31519](https://github.com/microsoft/fluentui/pull/31519) by martinhochel@microsoft.com)
- Refactor fluent-dialog and add fluent-dialog-body ([PR #31512](https://github.com/microsoft/fluentui/pull/31512) by rupertdavid@microsoft.com)
- fix(web-components): remove tabindex from slider thumb causing duplicate focus regions ([PR #31402](https://github.com/microsoft/fluentui/pull/31402) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.22](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.22)

Mon, 03 Jun 2024 04:06:55 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.21..@fluentui/web-components_v3.0.0-beta.22)

### Changes

- chore: Export component definitions from rollup bundle ([PR #31403](https://github.com/microsoft/fluentui/pull/31403) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.21](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.21)

Fri, 24 May 2024 04:06:21 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.20..@fluentui/web-components_v3.0.0-beta.21)

### Changes

- Use ElementInternals for the TextInput component ([PR #31201](https://github.com/microsoft/fluentui/pull/31201) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.20](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.20)

Wed, 22 May 2024 04:06:55 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.19..@fluentui/web-components_v3.0.0-beta.20)

### Changes

- chore(web-components): update README.md and add initial developer quick start pages ([PR #31416](https://github.com/microsoft/fluentui/pull/31416) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.19](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.19)

Tue, 21 May 2024 04:06:11 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.18..@fluentui/web-components_v3.0.0-beta.19)

### Changes

- Use click() instead of press() in button keydownHandler ([PR #31428](https://github.com/microsoft/fluentui/pull/31428) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.18](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.18)

Mon, 20 May 2024 04:07:06 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.17..@fluentui/web-components_v3.0.0-beta.18)

### Changes

- adds high contrast styles to badge web component ([PR #31234](https://github.com/microsoft/fluentui/pull/31234) by ryanmerrill@microsoft.com)

## [3.0.0-beta.17](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.17)

Fri, 17 May 2024 04:06:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.16..@fluentui/web-components_v3.0.0-beta.17)

### Changes

- fix(web-components): remove determinate from spinner implementation ([PR #31404](https://github.com/microsoft/fluentui/pull/31404) by 13071055+chrisdholt@users.noreply.github.com)
- Fix compound disabled selector in fluent-button and fluent-anchor-button ([PR #31302](https://github.com/microsoft/fluentui/pull/31302) by rupertdavid@microsoft.com)

## [3.0.0-beta.16](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.16)

Thu, 16 May 2024 04:07:03 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.15..@fluentui/web-components_v3.0.0-beta.16)

### Changes

- Synchronize design token exports ([PR #31382](https://github.com/microsoft/fluentui/pull/31382) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.15](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.15)

Wed, 01 May 2024 04:09:09 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.14..@fluentui/web-components_v3.0.0-beta.15)

### Changes

- fix(web-components): remove all barrell exports with exception of design tokens ([PR #31069](https://github.com/microsoft/fluentui/pull/31069) by =)

## [3.0.0-beta.14](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.14)

Fri, 26 Apr 2024 04:07:24 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.13..@fluentui/web-components_v3.0.0-beta.14)

### Changes

- create CSS partials for named typography styles ([PR #31164](https://github.com/microsoft/fluentui/pull/31164) by 13071055+chrisdholt@users.noreply.github.com)

## [3.0.0-beta.13](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.13)

Thu, 25 Apr 2024 04:09:24 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.12..@fluentui/web-components_v3.0.0-beta.13)

### Changes

- ensure buttons with long text maintain center alignment ([PR #31179](https://github.com/microsoft/fluentui/pull/31179) by =)

## [3.0.0-beta.12](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.12)

Tue, 23 Apr 2024 04:09:06 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.11..@fluentui/web-components_v3.0.0-beta.12)

### Changes

- Use ElementInternals for Button components ([PR #30999](https://github.com/microsoft/fluentui/pull/30999) by 863023+radium-v@users.noreply.github.com)

## [3.0.0-beta.11](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.11)

Mon, 15 Apr 2024 04:09:34 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.10..@fluentui/web-components_v3.0.0-beta.11)

### Changes

- fix(web-components): remove final dependencies on fast-foundation ([PR #31009](https://github.com/microsoft/fluentui/pull/31009) by =)

## [3.0.0-beta.10](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.10)

Tue, 09 Apr 2024 04:08:05 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.9..@fluentui/web-components_v3.0.0-beta.10)

### Changes

- revert design token syntax change for DX ([PR #30819](https://github.com/microsoft/fluentui/pull/30819) by =)

## [3.0.0-beta.9](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.9)

Mon, 08 Apr 2024 04:08:59 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.8..@fluentui/web-components_v3.0.0-beta.9)

### Changes

- chore: setup perf benchmarking in web components ([PR #30972](https://github.com/microsoft/fluentui/pull/30972) by =)
- Bump @fluentui/tokens to v1.0.0-alpha.2 ([PR #30972](https://github.com/microsoft/fluentui/pull/30972) by beachball)

## [3.0.0-beta.8](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.8)

Mon, 12 Feb 2024 04:08:06 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.7..@fluentui/web-components_v3.0.0-beta.8)

### Changes

- Removes dependancy on fast-foundation classes and templates ([PR #30090](https://github.com/microsoft/fluentui/pull/30090) by jes@microsoft.com)

## [3.0.0-beta.7](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.7)

Fri, 09 Feb 2024 04:08:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.6..@fluentui/web-components_v3.0.0-beta.7)

### Changes

- feat: remove JS design token implementation in favor of platform css variables ([PR #30002](https://github.com/microsoft/fluentui/pull/30002) by chhol@microsoft.com)

## [3.0.0-beta.6](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.6)

Thu, 26 Oct 2023 04:16:51 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.5..@fluentui/web-components_v3.0.0-beta.6)

### Changes

- feat(dialog): add dialog web component ([PR #28569](https://github.com/microsoft/fluentui/pull/28569) by brian.christopher.brady@gmail.com)

## [3.0.0-beta.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.5)

Thu, 19 Oct 2023 04:18:07 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.4..@fluentui/web-components_v3.0.0-beta.5)

### Changes

- Updates package with Menu component sideEffect. ([PR #29581](https://github.com/microsoft/fluentui/pull/29581) by hale.rankin@microsoft.com)

## [3.0.0-beta.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.4)

Fri, 13 Oct 2023 04:17:27 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.3..@fluentui/web-components_v3.0.0-beta.4)

### Changes

- fix: update switch to use margin instead of transform for the checked state to support RTL ([PR #29505](https://github.com/microsoft/fluentui/pull/29505) by chhol@microsoft.com)

## [3.0.0-beta.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.3)

Thu, 28 Sep 2023 04:18:49 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.2..@fluentui/web-components_v3.0.0-beta.3)

### Changes

- feat(menu): adds menu web component ([PR #27906](https://github.com/microsoft/fluentui/pull/27906) by brian.christopher.brady@gmail.com)

## [3.0.0-beta.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.2)

Mon, 28 Aug 2023 04:19:02 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-beta.1..@fluentui/web-components_v3.0.0-beta.2)

### Changes

- Fixed pathing to types for package exports ([PR #28986](https://github.com/microsoft/fluentui/pull/28986) by mmansour@microsoft.com)

## [3.0.0-beta.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-beta.1)

Fri, 25 Aug 2023 04:19:39 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.31..@fluentui/web-components_v3.0.0-beta.1)

### Changes

- Bump version to beta ([PR #28976](https://github.com/microsoft/fluentui/pull/28976) by miroslav.stastny@microsoft.com)

## [3.0.0-alpha.31](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.31)

Wed, 23 Aug 2023 04:18:01 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.30..@fluentui/web-components_v3.0.0-alpha.31)

### Changes

- feat(web-components): add explicit named exports for design tokens and package export path for theme utils ([PR #28952](https://github.com/microsoft/fluentui/pull/28952) by chhol@microsoft.com)

## [3.0.0-alpha.30](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.30)

Tue, 22 Aug 2023 04:17:13 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.29..@fluentui/web-components_v3.0.0-alpha.30)

### Changes

- feat(web-components): update core component files to use foundation export paths and update package exports to include extensions ([PR #28912](https://github.com/microsoft/fluentui/pull/28912) by chhol@microsoft.com)

## [3.0.0-alpha.29](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.29)

Tue, 15 Aug 2023 04:16:11 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.28..@fluentui/web-components_v3.0.0-alpha.29)

### Changes

- fix(web-components): update latest versions of fast packages and fix unallowed attributes issue for fluent-divider ([PR #28837](https://github.com/microsoft/fluentui/pull/28837) by chhol@microsoft.com)

## [3.0.0-alpha.28](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.28)

Wed, 09 Aug 2023 04:16:56 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.27..@fluentui/web-components_v3.0.0-alpha.28)

### Changes

- fix(web-components): enumerate side-effects for package export paths ([PR #28748](https://github.com/microsoft/fluentui/pull/28748) by chhol@microsoft.com)

## [3.0.0-alpha.27](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.27)

Tue, 08 Aug 2023 04:18:02 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.26..@fluentui/web-components_v3.0.0-alpha.27)

### Changes

- (accessibility): high contrast fixes ([PR #28717](https://github.com/microsoft/fluentui/pull/28717) by brian.christopher.brady@gmail.com)
- Fixes low contrast in dark mode for web component badge ([PR #28766](https://github.com/microsoft/fluentui/pull/28766) by ryan@ryanmerrill.net)

## [3.0.0-alpha.26](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.26)

Mon, 07 Aug 2023 04:17:07 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.25..@fluentui/web-components_v3.0.0-alpha.26)

### Changes

- feat: Add support for scoped theming ([PR #28441](https://github.com/microsoft/fluentui/pull/28441) by miroslav.stastny@microsoft.com)

## [3.0.0-alpha.25](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.25)

Wed, 19 Jul 2023 04:18:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.24..@fluentui/web-components_v3.0.0-alpha.25)

### Changes

- fix(web-components): check if component is connected before calling setAttribute in attribute changed callback ([PR #28500](https://github.com/microsoft/fluentui/pull/28500) by chhol@microsoft.com)
- feat(checkbox): Add checkbox web component ([PR #27450](https://github.com/microsoft/fluentui/pull/27450) by brianbrady@microsoft.com)

## [3.0.0-alpha.24](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.24)

Mon, 12 Jun 2023 04:17:30 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.23..@fluentui/web-components_v3.0.0-alpha.24)

### Changes

- export fluent design system from web-components package ([PR #27905](https://github.com/microsoft/fluentui/pull/27905) by chhol@microsoft.com)

## [3.0.0-alpha.23](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.23)

Thu, 08 Jun 2023 04:18:00 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.22..@fluentui/web-components_v3.0.0-alpha.23)

### Changes

- feat(text-input): add TextInput as a new web component ([PR #27348](https://github.com/microsoft/fluentui/pull/27348) by brianbrady@microsoft.com)

## [3.0.0-alpha.22](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.22)

Wed, 24 May 2023 04:19:34 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.21..@fluentui/web-components_v3.0.0-alpha.22)

### Changes

- feat(menu-item): export MenuItemRole constants ([PR #27941](https://github.com/microsoft/fluentui/pull/27941) by harankin@microsoft.com)

## [3.0.0-alpha.21](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.21)

Mon, 15 May 2023 04:19:56 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.20..@fluentui/web-components_v3.0.0-alpha.21)

### Changes

- Fixes exports in Switch ([PR #27821](https://github.com/microsoft/fluentui/pull/27821) by ryan@ryanmerrill.net)

## [3.0.0-alpha.20](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.20)

Mon, 08 May 2023 04:19:58 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.19..@fluentui/web-components_v3.0.0-alpha.20)

### Changes

- feat(radio): add radio and radio-group web components ([PR #27113](https://github.com/microsoft/fluentui/pull/27113) by brianbrady@microsoft.com)

## [3.0.0-alpha.19](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.19)

Fri, 21 Apr 2023 04:19:22 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.18..@fluentui/web-components_v3.0.0-alpha.19)

### Changes

- feat(menu-list): Add menu-list and menu-item web components ([PR #26765](https://github.com/microsoft/fluentui/pull/26765) by brianbrady@microsoft.com)

## [3.0.0-alpha.18](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.18)

Thu, 20 Apr 2023 04:20:30 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.17..@fluentui/web-components_v3.0.0-alpha.18)

### Changes

- Image component style updates ([PR #27567](https://github.com/microsoft/fluentui/pull/27567) by harankin@microsoft.com)

## [3.0.0-alpha.17](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.17)

Wed, 12 Apr 2023 04:19:35 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.16..@fluentui/web-components_v3.0.0-alpha.17)

### Changes

- feat(toggle-button): add toggle button web component ([PR #27405](https://github.com/microsoft/fluentui/pull/27405) by chhol@microsoft.com)
- feat(compound-button): add compound button as new web component ([PR #27407](https://github.com/microsoft/fluentui/pull/27407) by chhol@microsoft.com)
- feat(anchor-button): add anchor button to web components ([PR #27395](https://github.com/microsoft/fluentui/pull/27395) by chhol@microsoft.com)

## [3.0.0-alpha.16](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.16)

Tue, 11 Apr 2023 04:24:57 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.15..@fluentui/web-components_v3.0.0-alpha.16)

### Changes

- Adding Tabs, Tab and Tab-Panel ([PR #27505](https://github.com/microsoft/fluentui/pull/27505) by mibaraka@microsoft.com)

## [3.0.0-alpha.15](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.15)

Fri, 07 Apr 2023 04:17:30 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.14..@fluentui/web-components_v3.0.0-alpha.15)

### Changes

- feat(label): adds label as a new web component ([PR #27344](https://github.com/microsoft/fluentui/pull/27344) by brianbrady@microsoft.com)

## [3.0.0-alpha.14](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.14)

Thu, 06 Apr 2023 04:22:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.13..@fluentui/web-components_v3.0.0-alpha.14)

### Changes

- Adding TabList, Tab, and TabPanel web components ([PR #27167](https://github.com/microsoft/fluentui/pull/27167) by mibaraka@microsoft.com)
- feat(menu-button): add menu button as new component ([PR #27396](https://github.com/microsoft/fluentui/pull/27396) by chhol@microsoft.com)

## [3.0.0-alpha.13](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.13)

Fri, 31 Mar 2023 04:19:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.12..@fluentui/web-components_v3.0.0-alpha.13)

### Changes

- update fast-element and fast-foundation dependencies ([PR #27392](https://github.com/microsoft/fluentui/pull/27392) by chhol@microsoft.com)
- feat(button): add button web component ([PR #27278](https://github.com/microsoft/fluentui/pull/27278) by chhol@microsoft.com)

## [3.0.0-alpha.12](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.12)

Tue, 28 Mar 2023 04:20:01 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.11..@fluentui/web-components_v3.0.0-alpha.12)

### Changes

- Adds Slider as a web component ([PR #27165](https://github.com/microsoft/fluentui/pull/27165) by ryan@ryanmerrill.net)

## [3.0.0-alpha.11](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.11)

Tue, 14 Mar 2023 04:21:22 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.10..@fluentui/web-components_v3.0.0-alpha.11)

### Changes

- update FAST dependencies to latest package versions ([PR #27187](https://github.com/microsoft/fluentui/pull/27187) by chhol@microsoft.com)
- Adds css containment to implemented web components ([PR #27190](https://github.com/microsoft/fluentui/pull/27190) by chhol@microsoft.com)

## [3.0.0-alpha.10](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.10)

Thu, 09 Mar 2023 04:19:45 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.9..@fluentui/web-components_v3.0.0-alpha.10)

### Changes

- fix: [text] block breaks the style attribute ([PR #27129](https://github.com/microsoft/fluentui/pull/27129) by jes@microsoft.com)

## [3.0.0-alpha.9](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.9)

Wed, 01 Mar 2023 04:20:20 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.8..@fluentui/web-components_v3.0.0-alpha.9)

### Changes

- Redo of PR of Slider spec after merge error ([PR #26981](https://github.com/microsoft/fluentui/pull/26981) by ryan@ryanmerrill.net)

## [3.0.0-alpha.8](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.8)

Tue, 28 Feb 2023 04:25:15 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.7..@fluentui/web-components_v3.0.0-alpha.8)

### Changes

- updates wc3 accordion and accordion item docs ([PR #26938](https://github.com/microsoft/fluentui/pull/26938) by brianbrady@microsoft.com)

## [3.0.0-alpha.7](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.7)

Mon, 27 Feb 2023 04:27:02 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.6..@fluentui/web-components_v3.0.0-alpha.7)

### Changes

- feat(avatar): add Avatar web component ([PR #26729](https://github.com/microsoft/fluentui/pull/26729) by chhol@microsoft.com)
- feat(divider): Add divider web component ([PR #26901](https://github.com/microsoft/fluentui/pull/26901) by harankin@microsoft.com)
- feat(image): Add image web component ([PR #26936](https://github.com/microsoft/fluentui/pull/26936) by harankin@microsoft.com)

## [3.0.0-alpha.6](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.6)

Fri, 24 Feb 2023 04:20:32 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.5..@fluentui/web-components_v3.0.0-alpha.6)

### Changes

- feat(switch): Add switch web component ([PR #26517](https://github.com/microsoft/fluentui/pull/26517) by brianbrady@microsoft.com)

## [3.0.0-alpha.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.5)

Wed, 22 Feb 2023 04:22:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.4..@fluentui/web-components_v3.0.0-alpha.5)

### Changes

- feat(accordion): Add accordion web component ([PR #26547](https://github.com/microsoft/fluentui/pull/26547) by brianbrady@microsoft.com)

## [3.0.0-alpha.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.4)

Thu, 16 Feb 2023 16:51:48 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.3..@fluentui/web-components_v3.0.0-alpha.4)

### Changes

- fix(web-components): dont ship non production assets to npm registry ([PR #26854](https://github.com/microsoft/fluentui/pull/26854) by martinhochel@microsoft.com)

## [3.0.0-alpha.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.3)

Wed, 15 Feb 2023 04:24:51 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.2..@fluentui/web-components_v3.0.0-alpha.3)

### Changes

- Adds Spinner as a web component ([PR #26392](https://github.com/microsoft/fluentui/pull/26392) by ryan@ryanmerrill.net)
- update fast element and foundation versions ([PR #26844](https://github.com/microsoft/fluentui/pull/26844) by chhol@microsoft.com)

## [3.0.0-alpha.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.2)

Wed, 25 Jan 2023 17:42:30 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v3.0.0-alpha.1..@fluentui/web-components_v3.0.0-alpha.2)

### Changes

- feat: export theme ([PR #26500](https://github.com/microsoft/fluentui/pull/26500) by miroslav.stastny@microsoft.com)

## [3.0.0-alpha.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v3.0.0-alpha.1)

Wed, 25 Jan 2023 14:49:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.8..@fluentui/web-components_v3.0.0-alpha.1)

### Changes

- add progressbar as new component ([PR #26329](https://github.com/microsoft/fluentui/pull/26329) by ryan@ryanmerrill.net)
- Add initial theme ([PR #25660](https://github.com/microsoft/fluentui/pull/25660) by miroslav.stastny@microsoft.com)
- add badge and counter badge as new components ([PR #26357](https://github.com/microsoft/fluentui/pull/26357) by chhol@microsoft.com)
- add text as a new component ([PR #26090](https://github.com/microsoft/fluentui/pull/26090) by chhol@microsoft.com)

## [2.6.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.6.1)

Wed, 10 Apr 2024 07:28:55 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.6.0..@fluentui/web-components_v2.6.1)

### Patches

- fix(web-components): fix toolbar stealing focus when document has moved focus to another element ([PR #30997](https://github.com/microsoft/fluentui/pull/30997) by =)

## [2.6.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.6.0)

Wed, 27 Mar 2024 07:26:49 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.17..@fluentui/web-components_v2.6.0)

### Minor changes

- export design token with rollup bundle ([PR #30784](https://github.com/microsoft/fluentui/pull/30784) by =)

## [2.5.17](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.17)

Fri, 01 Mar 2024 07:26:28 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.16..@fluentui/web-components_v2.5.17)

### Patches

- updates fast-foundation to fix a memory leak within form associated disconnected callback ([PR #29806](https://github.com/microsoft/fluentui/pull/29806) by chhol@microsoft.com)

## [2.5.16](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.16)

Thu, 20 Jul 2023 07:35:18 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.15..@fluentui/web-components_v2.5.16)

### Patches

- fix(web-components): ensures that text area size responds to rows and cols attributes ([PR #28135](https://github.com/microsoft/fluentui/pull/28135) by vnbaaij@outlook.com)

## [2.5.15](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.15)

Thu, 01 Jun 2023 07:38:37 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.14..@fluentui/web-components_v2.5.15)

### Patches

- fix listbox-option selected indicator position in RTL instances ([PR #27894](https://github.com/microsoft/fluentui/pull/27894) by chhol@microsoft.com)

## [2.5.14](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.14)

Mon, 17 Apr 2023 07:40:25 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.13..@fluentui/web-components_v2.5.14)

### Patches

- update FAST dependencies to mitigate Safari 16.4 AdoptedStyleSheets bug ([PR #27578](https://github.com/microsoft/fluentui/pull/27578) by chhol@microsoft.com)

## [2.5.13](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.13)

Tue, 11 Apr 2023 07:43:45 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.12..@fluentui/web-components_v2.5.13)

### Patches

- update fast foundation packages to import bug fixes ([PR #27506](https://github.com/microsoft/fluentui/pull/27506) by chhol@microsoft.com)

## [2.5.12](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.12)

Thu, 26 Jan 2023 07:35:32 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.11..@fluentui/web-components_v2.5.12)

### Patches

- feat: bump tslib to 2.1 to align with rest of monorepo packages ([PR #26457](https://github.com/microsoft/fluentui/pull/26457) by martinhochel@microsoft.com)

## [2.5.11](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.11)

Wed, 11 Jan 2023 07:50:49 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.10..@fluentui/web-components_v2.5.11)

### Patches

- chore: upgrade version of storybook ([PR #26259](https://github.com/microsoft/fluentui/pull/26259) by mgodbolt@microsoft.com)

## [2.5.10](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.10)

Tue, 10 Jan 2023 07:50:14 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.9..@fluentui/web-components_v2.5.10)

### Patches

- fix: layering zindex issue with sub menus ([PR #26260](https://github.com/microsoft/fluentui/pull/26260) by jes@microsoft.com)

## [2.5.9](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.9)

Thu, 05 Jan 2023 07:59:57 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.8..@fluentui/web-components_v2.5.9)

### Patches

- Fix fluent-tooltip not showing anchor pointer when wc prefix is changed ([PR #26154](https://github.com/microsoft/fluentui/pull/26154) by abcy@microsoft.com)

## [2.5.8](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.8)

Wed, 26 Oct 2022 07:52:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.7..@fluentui/web-components_v2.5.8)

### Patches

- emit activeid as part of accordion change event ([PR #25364](https://github.com/microsoft/fluentui/pull/25364) by chhol@microsoft.com)

## [2.5.7](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.7)

Fri, 21 Oct 2022 07:44:53 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.6..@fluentui/web-components_v2.5.7)

### Patches

- Cleaned up shared styles for button and input for improved reuse and color updates ([PR #24929](https://github.com/microsoft/fluentui/pull/24929) by 47367562+bheston@users.noreply.github.com)

## [2.5.6](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.6)

Mon, 19 Sep 2022 07:47:29 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.5..@fluentui/web-components_v2.5.6)

### Patches

- Standardized focus treatment to use `outline` instead of a combination of `border` and `box-shadow` ([PR #24771](https://github.com/microsoft/fluentui/pull/24771) by 47367562+bheston@users.noreply.github.com)

## [2.5.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.5)

Wed, 07 Sep 2022 07:54:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.4..@fluentui/web-components_v2.5.5)

### Patches

- update fast-foundation to latest packages to resovle 24561 ([PR #24657](https://github.com/microsoft/fluentui/pull/24657) by chhol@microsoft.com)

## [2.5.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.4)

Tue, 30 Aug 2022 07:41:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.3..@fluentui/web-components_v2.5.4)

### Patches

- update FAST packages to resolve issues with form constraint validation on form associated elements ([PR #24557](https://github.com/microsoft/fluentui/pull/24557) by chhol@microsoft.com)

## [2.5.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.3)

Thu, 16 Jun 2022 23:03:44 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.2..@fluentui/web-components_v2.5.3)

### Patches

- update to latest stable versions of FAST packages ([PR #23585](https://github.com/microsoft/fluentui/pull/23585) by chhol@microsoft.com)

## [2.5.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.2)

Tue, 07 Jun 2022 07:48:04 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.1..@fluentui/web-components_v2.5.2)

### Patches

- (web-components) Fix issue loading Color Explorer values ([PR #23392](https://github.com/microsoft/fluentui/pull/23392) by 47367562+bheston@users.noreply.github.com)

## [2.5.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.1)

Tue, 17 May 2022 07:45:01 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.5.0..@fluentui/web-components_v2.5.1)

### Patches

- Added the Color Explorer as a web components Storybook page ([PR #22918](https://github.com/microsoft/fluentui/pull/22918) by 47367562+bheston@users.noreply.github.com)

## [2.5.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.5.0)

Fri, 06 May 2022 07:36:53 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.4.0..@fluentui/web-components_v2.5.0)

### Minor changes

- Added support for Segoe UI Variable font with variant configurations Added type ramp helpers to conveniently and consistently apply all necessary font attributes. ([PR #22079](https://github.com/microsoft/fluentui/pull/22079) by 47367562+bheston@users.noreply.github.com)

## [2.4.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.4.0)

Thu, 28 Apr 2022 07:39:56 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.3.1..@fluentui/web-components_v2.4.0)

### Minor changes

- update to latest versions of fast-element and fast-foundation for web components ([PR #22648](https://github.com/microsoft/fluentui/pull/22648) by chhol@microsoft.com)

## [2.3.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.3.1)

Mon, 07 Mar 2022 07:41:14 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.3.0..@fluentui/web-components_v2.3.1)

### Patches

- fix d.ts errors generated by api-extractor ([PR #21945](https://github.com/microsoft/fluentui/pull/21945) by john.kreitlow@microsoft.com)

## [2.3.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.3.0)

Tue, 01 Mar 2022 07:23:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.2.3..@fluentui/web-components_v2.3.0)

### Minor changes

- update package dependencies in web-components ([PR #21895](https://github.com/microsoft/fluentui/pull/21895) by john.kreitlow@microsoft.com)

## [2.2.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.2.3)

Fri, 18 Feb 2022 07:22:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.2.2..@fluentui/web-components_v2.2.3)

### Patches

- Aligned "plus 2" type ramp line height size ([PR #21698](https://github.com/microsoft/fluentui/pull/21698) by 47367562+bheston@users.noreply.github.com)

## [2.2.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.2.2)

Thu, 27 Jan 2022 07:34:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.2.1..@fluentui/web-components_v2.2.2)

### Patches

- Updating fast-foundation to v2.32.0 ([PR #21443](https://github.com/microsoft/fluentui/pull/21443) by robarb@microsoft.com)

## [2.2.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.2.1)

Wed, 12 Jan 2022 07:32:29 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.2.0..@fluentui/web-components_v2.2.1)

### Patches

- Update tab panel to base type size ([PR #21180](https://github.com/microsoft/fluentui/pull/21180) by 47367562+bheston@users.noreply.github.com)

## [2.2.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.2.0)

Fri, 07 Jan 2022 07:27:47 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.1.3..@fluentui/web-components_v2.2.0)

### Minor changes

- feat: add search web component ([PR #21177](https://github.com/microsoft/fluentui/pull/21177) by jes@microsoft.com)

## [2.1.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.1.3)

Wed, 15 Dec 2021 07:31:29 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.1.2..@fluentui/web-components_v2.1.3)

### Patches

- fix: prevent disabled flipper from emitting event ([PR #21003](https://github.com/microsoft/fluentui/pull/21003) by jes@microsoft.com)

## [2.1.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.1.2)

Fri, 10 Dec 2021 07:30:35 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.1.1..@fluentui/web-components_v2.1.2)

### Patches

- fix: z-index in accordion header renders above content ([PR #20587](https://github.com/microsoft/fluentui/pull/20587) by robarb@microsoft.com)

## [2.1.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.1.1)

Thu, 02 Dec 2021 07:36:29 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.1.0..@fluentui/web-components_v2.1.1)

### Patches

- fix: tabpanel shifting in vertical layout ([PR #20641](https://github.com/microsoft/fluentui/pull/20641) by jes@microsoft.com)

## [2.1.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.1.0)

Tue, 23 Nov 2021 07:27:34 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.0.2..@fluentui/web-components_v2.1.0)

### Minor changes

- fix: remove margins from host elements ([PR #20710](https://github.com/microsoft/fluentui/pull/20710) by jes@microsoft.com)

## [2.0.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.0.2)

Tue, 09 Nov 2021 07:38:11 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.0.1..@fluentui/web-components_v2.0.2)

### Patches

- FluentUI calendar component ([PR #20356](https://github.com/microsoft/fluentui/pull/20356) by robarb@microsoft.com)

## [2.0.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.0.1)

Tue, 02 Nov 2021 07:37:01 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v2.0.0..@fluentui/web-components_v2.0.1)

### Patches

- fix web components webpack integration docs and update the package dependencies ([PR #20429](https://github.com/microsoft/fluentui/pull/20429) by chhol@microsoft.com)
- fixed high contrast visual for web components ([PR #20418](https://github.com/microsoft/fluentui/pull/20418) by khamu@microsoft.com)
- change input state styles to fix height and prevent z-index from blocking cursor ([PR #20445](https://github.com/microsoft/fluentui/pull/20445) by chhol@microsoft.com)

## [2.0.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v2.0.0)

Fri, 22 Oct 2021 23:04:22 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.6.3..@fluentui/web-components_v2.0.0)

### Major changes

- Update to Sun Valley visual styling ([PR #19263](https://github.com/microsoft/fluentui/pull/19263) by 47367562+bheston@users.noreply.github.com)

## [1.6.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.6.3)

Fri, 22 Oct 2021 19:30:28 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.6.2..@fluentui/web-components_v1.6.3)

### Patches

- update foundation package and react documentation ([PR #20316](https://github.com/microsoft/fluentui/pull/20316) by chhol@microsoft.com)

## [1.6.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.6.2)

Thu, 14 Oct 2021 00:11:22 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.6.1..@fluentui/web-components_v1.6.2)

### Patches

- remove dependency on lodash-es with fast-web-utilities ([PR #20205](https://github.com/microsoft/fluentui/pull/20205) by chhol@microsoft.com)

## [1.6.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.6.1)

Fri, 08 Oct 2021 07:31:50 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.6.0..@fluentui/web-components_v1.6.1)

### Patches

- add progress animated examples ([PR #20148](https://github.com/microsoft/fluentui/pull/20148) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [1.6.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.6.0)

Thu, 07 Oct 2021 07:30:53 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.5.6..@fluentui/web-components_v1.6.0)

### Minor changes

- create explicit classes for progress ring and progress to prevent conflicts during tagFor retrieval ([PR #20114](https://github.com/microsoft/fluentui/pull/20114) by chhol@microsoft.com)
- Update token file order and deprecations to prepare for vNext ([PR #20114](https://github.com/microsoft/fluentui/pull/20114) by 47367562+bheston@users.noreply.github.com)

### Patches

- add end start selector ([PR #20114](https://github.com/microsoft/fluentui/pull/20114) by khamu@microsoft.com)

## [1.5.6](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.5.6)

Wed, 06 Oct 2021 11:11:56 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.5.5..@fluentui/web-components_v1.5.6)

### Patches

- update web components progress determinate color to accentFillRest ([commit](https://github.com/microsoft/fluentui/commit/19e3ce0c93afbd30b32dca7f07f2a630eb7a01a2) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [1.5.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.5.5)

Tue, 05 Oct 2021 07:37:17 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.5.4..@fluentui/web-components_v1.5.5)

### Patches

- Update installation doc story ([PR #20105](https://github.com/microsoft/fluentui/pull/20105) by brookdozer@gmail.com)
- fix issue where tree item selection was being impacted due to event issues ([PR #20105](https://github.com/microsoft/fluentui/pull/20105) by chhol@microsoft.com)

## [1.5.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.5.4)

Wed, 29 Sep 2021 07:36:23 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.5.3..@fluentui/web-components_v1.5.4)

### Patches

- fix syntax issue causing padding to not be applied to text area ([PR #20013](https://github.com/microsoft/fluentui/pull/20013) by chhol@microsoft.com)

## [1.5.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.5.3)

Thu, 23 Sep 2021 07:35:13 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.5.2..@fluentui/web-components_v1.5.3)

### Patches

- add additional param to allComponents registry ([PR #19891](https://github.com/microsoft/fluentui/pull/19891) by chhol@microsoft.com)

## [1.5.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.5.2)

Fri, 17 Sep 2021 07:35:26 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.5.1..@fluentui/web-components_v1.5.2)

### Patches

- fix slider thumb positioning math ([PR #19840](https://github.com/microsoft/fluentui/pull/19840) by chhol@microsoft.com)
- implement caching mechanism for PaletteRGB.closestIndexOf ([PR #19840](https://github.com/microsoft/fluentui/pull/19840) by nicholasrice@users.noreply.github.com)

## [1.5.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.5.1)

Tue, 14 Sep 2021 20:09:02 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.5.0..@fluentui/web-components_v1.5.1)

### Patches

- add toolbar as new web component ([PR #19155](https://github.com/microsoft/fluentui/pull/19155) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [1.5.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.5.0)

Mon, 13 Sep 2021 07:37:03 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.4.2..@fluentui/web-components_v1.5.0)

### Minor changes

- implement base class for components which extend beyond foundation ([PR #19758](https://github.com/microsoft/fluentui/pull/19758) by chhol@microsoft.com)

## [1.4.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.4.2)

Fri, 10 Sep 2021 07:39:51 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.4.1..@fluentui/web-components_v1.4.2)

### Patches

- fix tab panel display ([PR #19731](https://github.com/microsoft/fluentui/pull/19731) by corylaviska@microsoft.com)
- Updated the default fill color to neutral layer 1 ([PR #19726](https://github.com/microsoft/fluentui/pull/19726) by 47367562+bheston@users.noreply.github.com)

## [1.4.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.4.1)

Fri, 03 Sep 2021 00:13:07 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.4.0..@fluentui/web-components_v1.4.1)

### Patches

- patch: apply fast version updates ([PR #19636](https://github.com/microsoft/fluentui/pull/19636) by jes@microsoft.com)

## [1.4.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.4.0)

Thu, 02 Sep 2021 07:36:46 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.8..@fluentui/web-components_v1.4.0)

### Minor changes

- Increased contrast for small input controls ([PR #19608](https://github.com/microsoft/fluentui/pull/19608) by 47367562+bheston@users.noreply.github.com)

## [1.3.8](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.8)

Tue, 31 Aug 2021 07:37:47 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.7..@fluentui/web-components_v1.3.8)

### Patches

- fix: syntax error in card styles ([PR #19573](https://github.com/microsoft/fluentui/pull/19573) by jes@microsoft.com)
- version bump fast foundation ([PR #19569](https://github.com/microsoft/fluentui/pull/19569) by jes@microsoft.com)

## [1.3.7](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.7)

Mon, 30 Aug 2021 07:35:05 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.6..@fluentui/web-components_v1.3.7)

### Patches

- update dependencies ([PR #19548](https://github.com/microsoft/fluentui/pull/19548) by jes@microsoft.com)

## [1.3.6](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.6)

Thu, 26 Aug 2021 07:35:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.5..@fluentui/web-components_v1.3.6)

### Patches

- fix transform fragments script causing template errors in the bundle ([PR #19504](https://github.com/microsoft/fluentui/pull/19504) by chhol@microsoft.com)

## [1.3.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.5)

Fri, 20 Aug 2021 07:37:28 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.4..@fluentui/web-components_v1.3.5)

### Patches

- update background to Canvas and color to CanvasText ([PR #19368](https://github.com/microsoft/fluentui/pull/19368) by khamu@microsoft.com)

## [1.3.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.4)

Thu, 19 Aug 2021 07:41:35 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.3..@fluentui/web-components_v1.3.4)

### Patches

- ensure card foreground color responds to fill color changes ([PR #19439](https://github.com/microsoft/fluentui/pull/19439) by chhol@microsoft.com)
- fix various style bugs and design token uses ([PR #19418](https://github.com/microsoft/fluentui/pull/19418) by corylaviska@microsoft.com)

## [1.3.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.3)

Thu, 05 Aug 2021 07:34:24 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.2..@fluentui/web-components_v1.3.3)

### Patches

- add border and adjust padding to badge component ([PR #19268](https://github.com/microsoft/fluentui/pull/19268) by khamu@microsoft.com)

## [1.3.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.2)

Wed, 04 Aug 2021 07:34:12 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.1..@fluentui/web-components_v1.3.2)

### Patches

- fix storybook startup issue for Windows ([PR #19236](https://github.com/microsoft/fluentui/pull/19236) by tristan.watanabe@gmail.com)

## [1.3.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.1)

Fri, 30 Jul 2021 07:35:22 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.3.0..@fluentui/web-components_v1.3.1)

### Patches

- fix border styles when control is active ([PR #19184](https://github.com/microsoft/fluentui/pull/19184) by corylaviska@microsoft.com)

## [1.3.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.3.0)

Mon, 26 Jul 2021 07:37:30 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.2.3..@fluentui/web-components_v1.3.0)

### Minor changes

- feat(web-components): improve ergonomics of the fluent design system ([PR #19056](https://github.com/microsoft/fluentui/pull/19056) by roeisenb@microsoft.com)

## [1.2.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.2.3)

Fri, 23 Jul 2021 07:38:19 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.2.2..@fluentui/web-components_v1.2.3)

### Patches

- remove incorrectly added component definition for toolbar ([PR #19087](https://github.com/microsoft/fluentui/pull/19087) by chhol@microsoft.com)

## [1.2.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.2.2)

Thu, 22 Jul 2021 07:36:55 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.2.1..@fluentui/web-components_v1.2.2)

### Patches

- fluent-text-field: start/end display flex ([PR #18969](https://github.com/microsoft/fluentui/pull/18969) by fredrik.rasch@gmail.com)

## [1.2.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.2.1)

Fri, 16 Jul 2021 22:53:17 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.2.0..@fluentui/web-components_v1.2.1)

### Patches

- fixe incorrect css selectors introduced by prettier formatting bug related to template literal interpolatin in css files ([PR #18982](https://github.com/microsoft/fluentui/pull/18982) by chhol@microsoft.com)
- ensure component definitions are resolved and exported ([PR #18985](https://github.com/microsoft/fluentui/pull/18985) by chhol@microsoft.com)

## [1.2.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.2.0)

Fri, 16 Jul 2021 00:35:31 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.1.1..@fluentui/web-components_v1.2.0)

### Minor changes

- add single export object for easily registering all Fluent UI web components ([PR #18962](https://github.com/microsoft/fluentui/pull/18962) by chhol@microsoft.com)
- create and export web component definitions for use with Monaco editor tooling ([PR #18961](https://github.com/microsoft/fluentui/pull/18961) by chhol@microsoft.com)

### Patches

- Fixed ability to set palette base color on DSP ([PR #18958](https://github.com/microsoft/fluentui/pull/18958) by 47367562+bheston@users.noreply.github.com)

## [1.1.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.1.1)

Thu, 15 Jul 2021 07:36:18 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.1.0..@fluentui/web-components_v1.1.1)

### Patches

- update fast-foundation version to fix design token typings ([PR #18948](https://github.com/microsoft/fluentui/pull/18948) by chhol@microsoft.com)

## [1.1.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.1.0)

Tue, 13 Jul 2021 22:32:58 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.0.2..@fluentui/web-components_v1.1.0)

### Minor changes

- add attribute to recreate the accent palette using design system provider ([PR #18922](https://github.com/microsoft/fluentui/pull/18922) by chhol@microsoft.com)
- Added attribute to allow easy update to the neutral palette ([PR #18910](https://github.com/microsoft/fluentui/pull/18910) by 47367562+bheston@users.noreply.github.com)

## [1.0.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.0.2)

Fri, 09 Jul 2021 07:39:31 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.0.1..@fluentui/web-components_v1.0.2)

### Patches

- export horizontal scroll styles ([PR #18858](https://github.com/microsoft/fluentui/pull/18858) by chhol@microsoft.com)

## [1.0.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.0.1)

Wed, 07 Jul 2021 07:32:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v1.0.0..@fluentui/web-components_v1.0.1)

### Patches

- removes duplicate styles for expand-collapse-glyph on tree item causing specificity/ordering issues ([PR #18828](https://github.com/microsoft/fluentui/pull/18828) by chhol@microsoft.com)

## [1.0.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v1.0.0)

Fri, 02 Jul 2021 23:15:55 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.22.1..@fluentui/web-components_v1.0.0)

### Major changes

- add directional stylesheet, css partials, and default slotted content for vNext components ([PR #18275](https://github.com/microsoft/fluentui/pull/18275) by chhol@microsoft.com)
- undefined ([PR #18187](https://github.com/microsoft/fluentui/pull/18187) by chhol@microsoft.com)
- create recipes and tokens on DI and update components to leverage tokens ([PR #18226](https://github.com/microsoft/fluentui/pull/18226) by chhol@microsoft.com)
- migrate DSP to design tokens ([PR #18578](https://github.com/microsoft/fluentui/pull/18578) by nicholasrice@users.noreply.github.com)

### Minor changes

- Updated Card color handling for new design tokens Updated fill-color handling in design-system-provider Added neutral-fill-layer-rest-delta to design-system-provider Updated use of fluent-design-system-provider in samples Cleaned up styles and sorted imports ([PR #18631](https://github.com/microsoft/fluentui/pull/18631) by 47367562+bheston@users.noreply.github.com)
- Updated the neutral fill card color recipe to always be lighter or equal to the container, instead of flipping to go darker over white. ([PR #18444](https://github.com/microsoft/fluentui/pull/18444) by 47367562+bheston@users.noreply.github.com)
- Migrated recipes from DI to Design Tokens Renamed neutralForeground back to neutralForegroundRest Removed the "L" from layer names Added some typing and made `RGB` type imports less specific ([PR #18561](https://github.com/microsoft/fluentui/pull/18561) by 47367562+bheston@users.noreply.github.com)
- correct tabs font size and line height ([PR #18240](https://github.com/microsoft/fluentui/pull/18240) by chhol@microsoft.com)
- add support for sub menus to menu ([PR #18233](https://github.com/microsoft/fluentui/pull/18233) by jes@microsoft.com)
- Removed old color recipes and moved vNext. ([PR #18732](https://github.com/microsoft/fluentui/pull/18732) by 47367562+bheston@users.noreply.github.com)
- Standardized remaining design token recipe types ([PR #18602](https://github.com/microsoft/fluentui/pull/18602) by 47367562+bheston@users.noreply.github.com)
- Rename and clean up of design tokens and recipe: - neutralContrastFill -> neutralFillInverse - neutralFillToggle -> neutralFillContrast - neutralFocus -> focusStrokeOuter - neutralFocusInnerAccent -> focusStrokeInner - outline -> stroke - Removed 'selected' colors ([PR #18410](https://github.com/microsoft/fluentui/pull/18410) by 47367562+bheston@users.noreply.github.com)
- add color-vNext folder with recipes and update specs ([PR #18199](https://github.com/microsoft/fluentui/pull/18199) by chhol@microsoft.com)
- update web component corner radius token value to 4 ([PR #18231](https://github.com/microsoft/fluentui/pull/18231) by chhol@microsoft.com)
- Fixed foregroundOnAccent recipe to work in all states ([PR #18765](https://github.com/microsoft/fluentui/pull/18765) by 47367562+bheston@users.noreply.github.com)

### Patches

- update typings for context and definition, export base classes ([PR #18716](https://github.com/microsoft/fluentui/pull/18716) by chhol@microsoft.com)
- Updated type ramp to latest values. ([PR #16927](https://github.com/microsoft/fluentui/pull/16927) by brheston@microsoft.com)
- fix a bug where the bottom border for select and comobox would visually disappear on active states ([PR #18348](https://github.com/microsoft/fluentui/pull/18348) by chhol@microsoft.com)
- Removed accent fill direction handling to standardize foreground text color ([PR #18789](https://github.com/microsoft/fluentui/pull/18789) by 47367562+bheston@users.noreply.github.com)

## [0.22.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.22.1)

Tue, 08 Jun 2021 07:32:44 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.22.0..@fluentui/web-components_v0.22.1)

### Patches

- set pointer event none on children content ([PR #18473](https://github.com/microsoft/fluentui/pull/18473) by khamu@microsoft.com)

## [0.22.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.22.0)

Fri, 04 Jun 2021 07:37:23 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.21.2..@fluentui/web-components_v0.22.0)

### Minor changes

- Updated the neutral fill card color recipe to always be lighter or equal to the container, instead of flipping to go darker over white. ([PR #18432](https://github.com/microsoft/fluentui/pull/18432) by 47367562+bheston@users.noreply.github.com)

## [0.21.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.21.2)

Thu, 20 May 2021 07:41:54 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.21.1..@fluentui/web-components_v0.21.2)

### Patches

- add active state on accent button for high contrast ([PR #18246](https://github.com/microsoft/fluentui/pull/18246) by khamu@microsoft.com)

## [0.21.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.21.1)

Mon, 17 May 2021 07:33:48 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.21.0..@fluentui/web-components_v0.21.1)

### Patches

- moved disabled styles from pattern styles to button styles ([PR #18195](https://github.com/microsoft/fluentui/pull/18195) by khamu@microsoft.com)
- only show flippers on horizontal scroll when control is hovered ([PR #17460](https://github.com/microsoft/fluentui/pull/17460) by robarb@microsoft.com)

## [0.21.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.21.0)

Fri, 30 Apr 2021 07:42:23 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.20.3..@fluentui/web-components_v0.21.0)

### Minor changes

- content-visibility ([PR #17907](https://github.com/microsoft/fluentui/pull/17907) by qinshuoli@microsoft.com)

## [0.20.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.20.3)

Wed, 21 Apr 2021 07:31:50 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.20.2..@fluentui/web-components_v0.20.3)

### Patches

- add pointer-events none for slotted svgs in buttons and anchors to prevent focus rect on click ([PR #17750](https://github.com/microsoft/fluentui/pull/17750) by chhol@microsoft.com)

## [0.20.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.20.2)

Thu, 01 Apr 2021 07:33:24 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.20.1..@fluentui/web-components_v0.20.2)

### Patches

- update filled style on textfield textarea and numberfield ([PR #17595](https://github.com/microsoft/fluentui/pull/17595) by khamu@microsoft.com)

## [0.20.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.20.1)

Mon, 29 Mar 2021 07:30:29 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.20.0..@fluentui/web-components_v0.20.1)

### Patches

- correct outline color for number field to ensure alignment w/ other inputs ([PR #17576](https://github.com/microsoft/fluentui/pull/17576) by chhol@microsoft.com)

## [0.20.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.20.0)

Fri, 26 Mar 2021 07:32:34 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.19.1..@fluentui/web-components_v0.20.0)

### Minor changes

- create a separate css block for filled appearance and add appearanceBehavior ([PR #17565](https://github.com/microsoft/fluentui/pull/17565) by khamu@microsoft.com)

## [0.19.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.19.1)

Thu, 25 Mar 2021 07:33:24 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.19.0..@fluentui/web-components_v0.19.1)

### Patches

- removed SVGs to use the default ([PR #17527](https://github.com/microsoft/fluentui/pull/17527) by khamu@microsoft.com)

## [0.19.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.19.0)

Tue, 23 Mar 2021 07:31:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.18.0..@fluentui/web-components_v0.19.0)

### Minor changes

- add appearance style sheet behavior ([PR #17516](https://github.com/microsoft/fluentui/pull/17516) by jes@microsoft.com)

### Patches

- remove whitespace causing focus issue on button and anchor controls ([PR #17515](https://github.com/microsoft/fluentui/pull/17515) by chhol@microsoft.com)

## [0.18.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.18.0)

Fri, 19 Mar 2021 07:32:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.17.0..@fluentui/web-components_v0.18.0)

### Minor changes

- created and add number-field files ([PR #17494](https://github.com/microsoft/fluentui/pull/17494) by khamu@microsoft.com)

## [0.17.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.17.0)

Thu, 18 Mar 2021 20:15:34 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.16.2..@fluentui/web-components_v0.17.0)

### Minor changes

- update fixture, storybook and styles for tooltip and anchor region ([PR #16399](https://github.com/microsoft/fluentui/pull/16399) by khamu@microsoft.com)

### Patches

- Exporting FluentHorizontalScroll ([PR #17470](https://github.com/microsoft/fluentui/pull/17470) by robarb@microsoft.com)

## [0.16.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.16.2)

Wed, 17 Mar 2021 07:35:44 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.16.1..@fluentui/web-components_v0.16.2)

### Patches

- Adding horizontal scroll component ([PR #17460](https://github.com/microsoft/fluentui/pull/17460) by robarb@microsoft.com)

## [0.16.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.16.1)

Tue, 16 Mar 2021 07:32:44 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.16.0..@fluentui/web-components_v0.16.1)

### Patches

- add force-colors backgroundStyles and set a few HC colors on button styles ([PR #17231](https://github.com/microsoft/fluentui/pull/17231) by khamu@microsoft.com)

## [0.16.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.16.0)

Fri, 12 Mar 2021 20:04:27 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.15.0..@fluentui/web-components_v0.16.0)

### Minor changes

- add data grid as a new web component ([PR #17390](https://github.com/microsoft/fluentui/pull/17390) by chhol@microsoft.com)

## [0.15.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.15.0)

Sun, 07 Mar 2021 23:34:51 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.14.2..@fluentui/web-components_v0.15.0)

### Minor changes

- add menuitemcheckbox and menuitemradio styling to menu-item ([PR #17305](https://github.com/microsoft/fluentui/pull/17305) by chhol@microsoft.com)
- add combobox as a new web component ([PR #17307](https://github.com/microsoft/fluentui/pull/17307) by chhol@microsoft.com)

## [0.14.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.14.2)

Thu, 25 Feb 2021 01:15:27 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.14.1..@fluentui/web-components_v0.14.2)

### Patches

- update card background color attribute to reflect from view ([PR #17162](https://github.com/microsoft/fluentui/pull/17162) by chhol@microsoft.com)
- undefined ([PR #17162](https://github.com/microsoft/fluentui/pull/17162) by chhol@microsoft.com)

## [0.14.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.14.1)

Mon, 22 Feb 2021 12:26:22 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.14.0..@fluentui/web-components_v0.14.1)

### Patches

- remove hard coded background color in favor of default design system behavior ([PR #17070](https://github.com/microsoft/fluentui/pull/17070) by chhol@microsoft.com)

## [0.14.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.14.0)

Fri, 12 Feb 2021 12:26:20 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.13.1..@fluentui/web-components_v0.14.0)

### Minor changes

- Improved support for design system neutral color - Added a neutralBaseColor property in the design system - Update neutralPalette and accentPalette when respective baseColor changes - Updated Card to base background color on local neutralPalette - Updated Card stories to illustrate use cases ([PR #16899](https://github.com/microsoft/fluentui/pull/16899) by brheston@microsoft.com)

## [0.13.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.13.1)

Thu, 11 Feb 2021 02:38:00 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.13.0..@fluentui/web-components_v0.13.1)

### Patches

- remove duplicate color export from web components package ([PR #16941](https://github.com/microsoft/fluentui/pull/16941) by chhol@microsoft.com)

## [0.13.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.13.0)

Tue, 09 Feb 2021 00:56:52 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.12.1..@fluentui/web-components_v0.13.0)

### Minor changes

- add neutral-contrast-fill recipe ([PR #16824](https://github.com/microsoft/fluentui/pull/16824) by khamu@microsoft.com)

### Patches

- fix: export missing parseColorString util ([PR #16876](https://github.com/microsoft/fluentui/pull/16876) by chhol@microsoft.com)

## [0.12.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.12.1)

Mon, 08 Feb 2021 12:23:08 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.12.0..@fluentui/web-components_v0.12.1)

### Patches

- correct focus visible outline on accent button and anchor styles ([PR #16833](https://github.com/microsoft/fluentui/pull/16833) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [0.12.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.12.0)

Wed, 03 Feb 2021 05:51:40 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.11.0..@fluentui/web-components_v0.12.0)

### Minor changes

- feat: move color recipes into fluent web component package ([PR #16755](https://github.com/microsoft/fluentui/pull/16755) by chhol@microsoft.com)

## [0.11.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.11.0)

Tue, 26 Jan 2021 12:33:19 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.10.6..@fluentui/web-components_v0.11.0)

### Minor changes

- fix: change accordion item region to display block ([PR #16571](https://github.com/microsoft/fluentui/pull/16571) by jes@microsoft.com)

### Patches

- set margin on separator slot ([PR #16575](https://github.com/microsoft/fluentui/pull/16575) by khamu@microsoft.com)

## [0.10.6](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.10.6)

Thu, 21 Jan 2021 12:36:12 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.10.5..@fluentui/web-components_v0.10.6)

### Patches

-  Updating dev dependencies. ([PR #16548](https://github.com/microsoft/fluentui/pull/16548) by dzearing@microsoft.com)

## [0.10.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.10.5)

Wed, 20 Jan 2021 12:22:46 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.10.4..@fluentui/web-components_v0.10.5)

### Patches

- Fixes content shifting when anchor has focus due to 2px bottom border ([PR #16538](https://github.com/microsoft/fluentui/pull/16538) by robarb@microsoft.com)

## [0.10.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.10.4)

Fri, 15 Jan 2021 12:30:40 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.10.3..@fluentui/web-components_v0.10.4)

### Patches

- fix: add hover state for expand collapse button in tree-item ([PR #16375](https://github.com/microsoft/fluentui/pull/16375) by jes@microsoft.com)
- fix slider disabled and readonly cursor ([PR #16374](https://github.com/microsoft/fluentui/pull/16374) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [0.10.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.10.3)

Tue, 12 Jan 2021 12:36:40 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.10.2..@fluentui/web-components_v0.10.3)

### Patches

- update svg fill to use currentcolor so svg defaults to text color, change some currentColor to currentcolor ([PR #16379](https://github.com/microsoft/fluentui/pull/16379) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [0.10.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.10.2)

Tue, 05 Jan 2021 12:29:33 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.10.1..@fluentui/web-components_v0.10.2)

### Patches

- add height clamp and box sizing for select ([PR #16347](https://github.com/microsoft/fluentui/pull/16347) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)
- add select indicator css selector to fix indicator sizing ([PR #16349](https://github.com/microsoft/fluentui/pull/16349) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)
- add padding for focus overlap of state in accordion item ([PR #16350](https://github.com/microsoft/fluentui/pull/16350) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)
- add switch label margin and cursor pointer ([PR #16351](https://github.com/microsoft/fluentui/pull/16351) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)
- move text-field label__hidden styles below main label styles for proper order ([PR #16355](https://github.com/microsoft/fluentui/pull/16355) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)
- add inline start margin for rtl to slider ([PR #16356](https://github.com/microsoft/fluentui/pull/16356) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)
- update start and end to remove fixed width and height ([PR #16359](https://github.com/microsoft/fluentui/pull/16359) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [0.10.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.10.1)

Fri, 18 Dec 2020 12:27:55 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.10.0..@fluentui/web-components_v0.10.1)

### Patches

- fix: focus styling inconsistencies ([PR #16265](https://github.com/microsoft/fluentui/pull/16265) by jes@microsoft.com)

## [0.10.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.10.0)

Thu, 17 Dec 2020 12:30:15 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.9.2..@fluentui/web-components_v0.10.0)

### Minor changes

- add icon only anchor support, update fast packages ([PR #16248](https://github.com/microsoft/fluentui/pull/16248) by chhol@microsoft.com)

### Patches

- fix: broken rtl scenerios ([PR #16247](https://github.com/microsoft/fluentui/pull/16247) by jes@microsoft.com)

## [0.9.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.9.2)

Wed, 16 Dec 2020 12:27:05 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.9.1..@fluentui/web-components_v0.9.2)

### Patches

- update style on aria-current item and adjust margin on last item ([PR #16238](https://github.com/microsoft/fluentui/pull/16238) by khamu@microsoft.com)

## [0.9.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.9.1)

Wed, 09 Dec 2020 12:27:00 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.9.0..@fluentui/web-components_v0.9.1)

### Patches

- set FieldText color on label and status-message ([PR #16106](https://github.com/microsoft/fluentui/pull/16106) by khamu@microsoft.com)

## [0.9.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.9.0)

Wed, 02 Dec 2020 12:37:40 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.8.1..@fluentui/web-components_v0.9.0)

### Minor changes

- add a class to button in shadow DOM when default slotted content is only an svg icon ([PR #16112](https://github.com/microsoft/fluentui/pull/16112) by chhol@microsoft.com)

## [0.8.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.8.1)

Sat, 21 Nov 2020 02:00:44 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.8.0..@fluentui/web-components_v0.8.1)

### Patches

- add forced color adjust to host selector ([PR #16009](https://github.com/microsoft/fluentui/pull/16009) by khamu@microsoft.com)
- update fast packages to latest minor versions ([PR #16012](https://github.com/microsoft/fluentui/pull/16012) by chhol@microsoft.com)
- ensure all web components leverage the body font design token ([PR #16013](https://github.com/microsoft/fluentui/pull/16013) by chhol@microsoft.com)
- feat: add select and related styles ([PR #16021](https://github.com/microsoft/fluentui/pull/16021) by jes@microsoft.com)

## [0.8.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.8.0)

Wed, 18 Nov 2020 12:30:07 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.7.2..@fluentui/web-components_v0.8.0)

### Minor changes

- fix: radio group orientation vertical broken ([PR #15953](https://github.com/microsoft/fluentui/pull/15953) by jes@microsoft.com)

## [0.7.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.7.2)

Tue, 17 Nov 2020 12:36:24 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.7.1..@fluentui/web-components_v0.7.2)

### Patches

- moved high contrast work into common button styles file ([PR #15916](https://github.com/microsoft/fluentui/pull/15916) by khamu@microsoft.com)

## [0.7.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.7.1)

Thu, 05 Nov 2020 12:29:43 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.7.0..@fluentui/web-components_v0.7.1)

### Patches

- flipper cursor should be pointer on hover ([PR #15824](https://github.com/microsoft/fluentui/pull/15824) by chhol@microsoft.com)

## [0.7.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.7.0)

Thu, 29 Oct 2020 12:34:59 GMT 
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.6.3..@fluentui/web-components_v0.7.0)

### Minor changes

- add hover and focus-within elevation change for card ([PR #15751](https://github.com/microsoft/fluentui/pull/15751) by chhol@microsoft.com)

### Patches

- ensure elevated corner radius is applied to dialog ([PR #15752](https://github.com/microsoft/fluentui/pull/15752) by chhol@microsoft.com)

## [0.6.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.6.3)

Wed, 14 Oct 2020 20:26:08 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.6.2..@fluentui/web-components_v0.6.3)

### Patches

- operate dialog in open mode to ensure accessible focus behavior is supported ([PR #15502](https://github.com/microsoft/fluentui/pull/15502) by chhol@microsoft.com)
- remove un-necessary palette generation ([PR #15509](https://github.com/microsoft/fluentui/pull/15509) by nicholasrice@users.noreply.github.com)

## [0.6.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.6.2)

Fri, 09 Oct 2020 18:03:19 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.6.1..@fluentui/web-components_v0.6.2)

### Patches

- removes palette generation for every card and adds better null checking to avoid runtime errors ([PR #15429](https://github.com/microsoft/fluentui/pull/15429) by nicholasrice@users.noreply.github.com)

## [0.6.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.6.1)

Fri, 09 Oct 2020 12:23:45 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.6.0..@fluentui/web-components_v0.6.1)

### Patches

- fix: ensure font properties are inherited to control and start/end content ([PR #15435](https://github.com/microsoft/fluentui/pull/15435) by chhol@microsoft.com)

## [0.6.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.6.0)

Wed, 07 Oct 2020 12:24:30 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.5.0..@fluentui/web-components_v0.6.0)

### Minor changes

- close shadow roots of all web components ([PR #15382](https://github.com/microsoft/fluentui/pull/15382) by nicholasrice@users.noreply.github.com)
- add skeleton as a new component ([PR #15397](https://github.com/microsoft/fluentui/pull/15397) by chhol@microsoft.com)

## [0.5.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.5.0)

Fri, 02 Oct 2020 12:28:46 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.4.0..@fluentui/web-components_v0.5.0)

### Minor changes

- export DesignSystem interface ([PR #15313](https://github.com/microsoft/fluentui/pull/15313) by chhol@microsoft.com)

## [0.4.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.4.0)

Thu, 24 Sep 2020 00:46:56 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.3.1..@fluentui/web-components_v0.4.0)

### Minor changes

- Feat: adds automatic card background color calculation ([PR #15126](https://github.com/microsoft/fluentui/pull/15126) by jes@microsoft.com)

### Patches

- center align the start and end slot on tabs ([PR #14852](https://github.com/microsoft/fluentui/pull/14852) by 37851220+khamudom@users.noreply.github.com)

## [0.3.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.3.1)

Wed, 23 Sep 2020 12:27:48 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.3.0..@fluentui/web-components_v0.3.1)

### Patches

- update sizing on indeterminate indicator ([PR #14836](https://github.com/microsoft/fluentui/pull/14836) by 37851220+khamudom@users.noreply.github.com)

## [0.3.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.3.0)

Thu, 17 Sep 2020 23:15:07 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.2.0..@fluentui/web-components_v0.3.0)

### Minor changes

- fix design system properties inheritance ([PR #15106](https://github.com/microsoft/fluentui/pull/15106) by jes@microsoft.com)

## [0.2.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.2.0)

Thu, 17 Sep 2020 12:25:04 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.1.8..@fluentui/web-components_v0.2.0)

### Minor changes

- Feat: convert card to be design system provider ([PR #15068](https://github.com/microsoft/fluentui/pull/15068) by jes@microsoft.com)

## [0.1.8](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.1.8)

Tue, 01 Sep 2020 12:27:02 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.1.7..@fluentui/web-components_v0.1.8)

### Patches

- update fast packages and add font-family inherit to controls of button and accordion-item ([PR #14828](https://github.com/microsoft/fluentui/pull/14828) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [0.1.7](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.1.7)

Tue, 18 Aug 2020 07:58:00 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.1.5..@fluentui/web-components_v0.1.7)

### Patches

- fix: apply badge appearance styling to control not host element ([PR #14539](https://github.com/microsoft/fluentui/pull/14539) by chhol@microsoft.com)
- update fast element version to leverage latest changes ([PR #14573](https://github.com/microsoft/fluentui/pull/14573) by chhol@microsoft.com)
- fixing publish ([PR #14566](https://github.com/microsoft/fluentui/pull/14566) by kchau@microsoft.com)

## [0.1.5](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.1.5)

Thu, 13 Aug 2020 12:41:58 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.1.4..@fluentui/web-components_v0.1.5)

### Patches

- fix: add full width to text-area and text-field controls to expand properly with component ([PR #14492](https://github.com/microsoft/fluentui/pull/14492) by sethdonohue@Admins-MBP.guest.corp.microsoft.com)

## [0.1.4](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.1.4)

Wed, 12 Aug 2020 18:34:18 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.1.3..@fluentui/web-components_v0.1.4)

### Patches

- fix: ensure radio control does not shrink ([PR #14473](https://github.com/microsoft/fluentui/pull/14473) by chhol@microsoft.com)

## [0.1.3](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.1.3)

Tue, 11 Aug 2020 05:47:07 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.1.2..@fluentui/web-components_v0.1.3)

### Patches

- fix: tab should have pointer as cursor ([PR #14421](https://github.com/microsoft/fluentui/pull/14421) by chhol@microsoft.com)

## [0.1.2](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.1.2)

Mon, 10 Aug 2020 06:19:21 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.1.1..@fluentui/web-components_v0.1.2)

### Patches

- Fix min-width to be equals to thumb size ([PR #14400](https://github.com/microsoft/fluentui/pull/14400) by barahonajm@outlook.com)

## [0.1.1](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.1.1)

Thu, 06 Aug 2020 22:49:13 GMT
[Compare changes](https://github.com/microsoft/fluentui/compare/@fluentui/web-components_v0.1.0..@fluentui/web-components_v0.1.1)

### Patches

- fix: update rollup config and incorrect readme import ([PR #14392](https://github.com/microsoft/fluentui/pull/14392) by chhol@microsoft.com)

## [0.1.0](https://github.com/microsoft/fluentui/tree/@fluentui/web-components_v0.1.0)

Thu, 06 Aug 2020 00:30:40 GMT

### Minor changes

- feat: update package namespace and update control names to prefix with fluent ([PR #14345](https://github.com/microsoft/fluentui/pull/14345) by chhol@microsoft.com)

## [1.2.1](https://github.com/Microsoft/fast/compare/@microsoft/fast-components-msft@1.2.0...@microsoft/fast-components-msft@1.2.1) (2020-06-17)


### Bug Fixes

* inherit font size and line height in hypertext styles ([#3320](https://github.com/Microsoft/fast/issues/3320)) ([98348cb](https://github.com/Microsoft/fast/commit/98348cbfceb35f95cfdba4f9a1706ad985a60540))
* outline button should use outline color recipes ([#3327](https://github.com/Microsoft/fast/issues/3327)) ([70330e4](https://github.com/Microsoft/fast/commit/70330e443e6cc470a3a8d7fa0948d9eaf45127c3))
* remove hypertext styles from button ([#3319](https://github.com/Microsoft/fast/issues/3319)) ([788e299](https://github.com/Microsoft/fast/commit/788e299ffed8fe965212079a01dd53d42a80b894))





# [1.2.0](https://github.com/Microsoft/fast/compare/@microsoft/fast-components-msft@1.1.2...@microsoft/fast-components-msft@1.2.0) (2020-06-15)


### Bug Fixes

* correct anchor and button stylesheets ([#3308](https://github.com/Microsoft/fast/issues/3308)) ([78feda2](https://github.com/Microsoft/fast/commit/78feda2460f814c7995f0168a5180bfe54913a5b))
* ensure all component internals have part names ([#3306](https://github.com/Microsoft/fast/issues/3306)) ([95360a7](https://github.com/Microsoft/fast/commit/95360a76ccb4ec40b2623dc01b55ea123d522b62))
* remove inherited height from lightweight button and anchor ([#3281](https://github.com/Microsoft/fast/issues/3281)) ([3aa506e](https://github.com/Microsoft/fast/commit/3aa506e4074f156db2e2eaa29fff8fa956fed53d))
* update progress from accent fill to accent foreground ([#3277](https://github.com/Microsoft/fast/issues/3277)) ([447c5a3](https://github.com/Microsoft/fast/commit/447c5a3a71e99a6fcfb7cc2ef2e332027c01d96d))


### Features

* adds accordion config to component explorer ([#3276](https://github.com/Microsoft/fast/issues/3276)) ([5e972ca](https://github.com/Microsoft/fast/commit/5e972caed89201aecabb861eb49705458b1385eb))
* design-system-provider now paints CSS color and background color ([#3278](https://github.com/Microsoft/fast/issues/3278)) ([8e97ac4](https://github.com/Microsoft/fast/commit/8e97ac4aae18c8b17b90e61e139ad3fb0b7f7c3d))
* export styles and utils from fast-components-msft ([#3304](https://github.com/Microsoft/fast/issues/3304)) ([54881c0](https://github.com/Microsoft/fast/commit/54881c0ad8ddca25c44b7d7f87c0407d8a12b1d0))
* provides access to the CSS variable created by CSSCustomProprtyBehaviors ([#3256](https://github.com/Microsoft/fast/issues/3256)) ([391f029](https://github.com/Microsoft/fast/commit/391f029da2d5a5502ee484af10aaef771d3c297c))





## [1.1.1](https://github.com/Microsoft/fast/compare/@microsoft/fast-components-msft@1.1.0...@microsoft/fast-components-msft@1.1.1) (2020-06-09)

**Note:** Version bump only for package @microsoft/fast-components-msft





# [1.1.0](https://github.com/Microsoft/fast/compare/@microsoft/fast-components-msft@1.0.0...@microsoft/fast-components-msft@1.1.0) (2020-06-05)


### Bug Fixes

* outline on flipper ([#3204](https://github.com/Microsoft/fast/issues/3204)) ([a703703](https://github.com/Microsoft/fast/commit/a7037032b8c5c9abc43e98eb115383b792a145a4))
* slider vertical navigation and value setting bugs ([#3176](https://github.com/Microsoft/fast/issues/3176)) ([f46d87d](https://github.com/Microsoft/fast/commit/f46d87d8d7dfe9101e0d1d8bec7d8a08097751bb))


### Features

* add accordion web component ([#3067](https://github.com/Microsoft/fast/issues/3067)) ([f551378](https://github.com/Microsoft/fast/commit/f55137803551711bef9eeb2c55c8d6f01a3eb74f))





# 1.0.0 (2020-05-18)


### Bug Fixes

* focus visuals and style clean up ([#3145](https://github.com/Microsoft/fast/issues/3145)) ([34063c9](https://github.com/Microsoft/fast/commit/34063c98a7c4261f9e234d32202c8a8be1803c21))
* remove fast-components dependency in fast-components-msft ([#3157](https://github.com/Microsoft/fast/issues/3157)) ([81d0ec3](https://github.com/Microsoft/fast/commit/81d0ec3945ac0010bebf96b0d54adbd6e07539b9))


### Features

* **web-components:** new build/test/docs setup ([#3156](https://github.com/Microsoft/fast/issues/3156)) ([51d909a](https://github.com/Microsoft/fast/commit/51d909ad6a616cb63f7c62defe1ee1f3d2abaf02))
* add fast-components-msft as a new package ([#3096](https://github.com/Microsoft/fast/issues/3096)) ([0515fff](https://github.com/Microsoft/fast/commit/0515fff5a1b7163e6f63f609e1efdba338e773c7))
* update badge API and styles ([#3147](https://github.com/Microsoft/fast/issues/3147)) ([23eca38](https://github.com/Microsoft/fast/commit/23eca38c0c0ca4ac0d219315fcc1308e093f3363))


### BREAKING CHANGES

* fundamentally changes and breaks the badge component API and styles
