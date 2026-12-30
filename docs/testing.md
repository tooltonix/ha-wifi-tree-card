# Testing

## Test-driven workflow

1. Pick a requirement from [spec.md](spec.md).
2. Write a failing test whose title starts with its ID, for example `TREE-4: lists devices without a connection`.
3. Write the smallest code that passes.
4. Refactor with green tests.

A bug fix starts with a test that reproduces the bug.

Strict test-first applies to logic and behaviour. Pure styling is looked at in the browser instead.

## Layers

| Layer | Tool | Covers | Runs |
|---|---|---|---|
| Unit | Vitest | Source, tree, search, filters, problems, signal strength, configuration, device matching, translations | CI |
| Property-based | fast-check | Random meshes: no cycles, no lost or duplicated device, same result for any input order | CI |
| Component | Vitest browser mode | List, panels, details, rows, collapsing, messages, keyboard, more-info event, escaping | CI |
| End-to-end | Playwright | Full path with a real Home Assistant | CI |
| Accessibility | Playwright with axe on the demo page | Every state of the card in both themes and languages: axe, keyboard, accessibility tree, reflow, text size, contrast, forced colours | CI (`npm run build:demo`, then `npm run test:a11y`) |

There are no automatic comparisons of screenshots. Most tests belong in the first two rows. End-to-end tests are slow, so they cover a few complete journeys only.

## Accessibility and usability

axe finds only part of the problems. Each requirement (A11Y-*, USE-*) therefore has a fixed place where it is checked:

| Check | Where | Requirements |
|---|---|---|
| Texts: both languages complete, length | Unit | I18N-1, USE-7 |
| Roles, states, focus after an action, status messages | Component or Accessibility | A11Y-1, A11Y-4, A11Y-6, A11Y-9, A11Y-16, A11Y-17, A11Y-19, A11Y-20 |
| axe in every state, light and dark | Accessibility | A11Y-2, A11Y-5, A11Y-10 |
| Contrast of text, bars, icons, borders and focus, measured from the rendered colours in four themes. Text too, because axe skips it on layered backgrounds | Accessibility | A11Y-8, A11Y-10, A11Y-11, USE-2, THEME-2 |
| Translucent theme: nothing shines through. Dialog colour and font of the theme | Accessibility | THEME-3 to THEME-5 |
| Accessibility tree as a fixed snapshot | Accessibility | A11Y-18, A11Y-19 |
| 320 px, 320 × 256 px, 200 % text, text spacing | Accessibility | A11Y-13 to A11Y-15 |
| Forced colours, reduced motion | Accessibility | A11Y-3, A11Y-21 |
| Messages, tooltips, layout jumps, reset | Accessibility | USE-3 to USE-6, USE-8, USE-9 |
| Every colour comes from the theme. Every finished requirement has a test with its ID in the title | Unit | USE-1, THEME-1, all |
| axe, keyboard and the visual editor in a real Home Assistant | End-to-end | A11Y-1, A11Y-2, A11Y-20, A11Y-22 |
| Working through typical tasks in a browser, and looking at screenshots of the changed states | By hand, by the author of the change | USE-*, A11Y-12, A11Y-13, A11Y-21 |

**When it is required**

- Every change to the interface: all automatic checks, plus the last row for the states it touches. The pull request names the states and what was found.
- A new view, panel or dialog: add its states to the automatic checks in the same pull request.
- Before a release with changes to the interface: update the date and the results in [accessibility.md](accessibility.md).

**What the checks must not depend on:** the check by hand is done by whoever makes the change, a person or an AI agent, in a normal browser. No step needs a second person, a real phone or a real screen reader. What can only be checked that way is listed as "not verifiable" in accessibility.md. It is never assumed to work.

**Files:** `a11y/states.ts` brings the demo page into every state. A new state goes there, and the checks with axe, for contrast and for text that is cut off or overlaps include it. The checks of focus and accessibility tree name their states. `a11y/trees/` holds the accessibility trees. After an intended change, run `npm run test:a11y -- --update-snapshots` and read the difference like code.

**No simulated screen reader:** Guidepup's virtual screen reader was considered (maintained, MIT licence). It interprets the page with its own rules, and its support for shadow DOM is only days old. The checks read the accessibility tree of the browser instead, which real screen readers use too, and record what live regions announce.

A rule is never switched off and no exception is added to make a check pass. What cannot be fixed becomes a known gap with its reason.

## End-to-end setup

Docker Compose starts one Home Assistant with a test configuration. A small stand-in for FRITZ! Mesh (`e2e/config/custom_components/fritzmesh/`) creates the topology sensor, devices and entities from an invented home, with the same names, identifiers and attributes as version 1.3.8. No FRITZ!Box is needed, and none is ever contacted.

Journeys:

1. A user, also a read-only one, sees the tree (SRC-1, SRC-2, TREE-1).
2. A row shows connection, rate and signal (ROW-1, ROW-2).
3. The sensor becomes unavailable: the last tree stays, with a message (SRC-5).
4. A repeater goes offline: the panel names it (INS-1, INS-2).
5. Search and filters narrow the tree (FIND-1, FIND-3).
6. Details open more-info and the device page (DET-1).
7. The card can be added and configured in the visual editor.
8. The interface is set to German (I18N-1).

They run in a phone-sized window, together with axe and keyboard checks.

```bash
npm run build
docker compose -f e2e/compose.yaml up -d
npm run test:e2e
docker compose -f e2e/compose.yaml down -v
```

Start with a fresh instance each time, because the setup creates the users. `HA_VERSION` selects the Home Assistant version, `E2E_PORT` the port. Tests wait for visible conditions, never for fixed times.

## README screenshots

`npm run build:demo && node scripts/screenshots.mjs` writes the pictures to `docs/images/`, light and dark, from the demo with its invented devices. Set `CHROMIUM_PATH` to use an installed Chromium.

## Installation

The manual installation of the README was followed on 2026-12-30 with the file of release 0.1.0: a fresh Home Assistant 2026.12.4, FRITZ! Mesh 1.3.8 with invented raw mesh data (its debug option reads them from a file), the resource and the card added in the interface.

Not checked: the installation from the Marketplace, because it needs a GitHub login. A real FRITZ! mesh is no part of the automatic checks. The card has been running with one since 2026-12-30.

## Fixtures

- `test/fixtures/home.json`: an invented home in the format of the topology sensor. The demo and the end-to-end tests use it too
- 200 devices: generated in the test
- Small meshes, and damaged or looping answers, are written in the tests themselves

Fixtures use invented names, IP addresses from the ranges for documentation and locally administered MAC addresses. Never commit data of a real network.

## CI

| Trigger | Jobs |
|---|---|
| Pull request and push to `main` | Type check, lint, unit, property and component tests, build, bundle size, build of the demo, accessibility checks, end-to-end on the minimum and the current stable Home Assistant |
| Pull request, except from forks | Marketplace check (`hacs/action`) |
| Release | Unit tests, build, bundle size, then the Marketplace check on the new release |
| Weekly | Marketplace check |

Coverage must be at least 95 % of branches in the pure code: `src/model`, `src/sources`, `src/i18n`, `src/ha`, `src/config.ts` and the functions in `src/shared` that do not draw. There is no overall coverage target, because it rewards the wrong tests.
