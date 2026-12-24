---
title: Testing (Testing Trophy)
route: /Documentation/Testing
navLabel: Testing
section: Tooling
group: ''
order: 35
description: Test Slice.js apps across Unit, fast Node Integration (createSliceTestEnv), real-browser Playwright component fixtures, and E2E journeys.
component: TestingDocumentation
status: new
tags: [testing, integration, playwright, e2e, unit, leaks]
---

# Testing Slice.js Apps (Testing Trophy)

Slice.js ships a first-class **Testing Trophy** story built around three public entrypoints —
`slicejs-web-framework/testing`, `slicejs-web-framework/testing/env`, and
`slicejs-web-framework/testing/playwright` — prioritizing **Integration** and **E2E** confidence
alongside fast **Unit** tests and static gates (`slice doctor && slice lint && slice typecheck`).

## Which layer to choose

| Layer | Runner / API | Typical speed | What to test | What NOT to test |
| --- | --- | --- | --- | --- |
| **0. Static gate** | `slice doctor && slice lint && slice typecheck` | ~1 s | Config schema, missing components, `static props`, route syntax, CSS scope, unsafe `innerHTML` clears | Runtime behavior, layout |
| **1. Unit** | `node:test` / Vitest | ~1 ms | Pure `src/lib/*` helpers, validators, mappers, DOM-free `Service/` logic | DOM rendering, CSS, component wiring |
| **2. Integration — Fast Node** | `slicejs-web-framework/testing/env` (`createSliceTestEnv`) | ~10–50 ms | Multi-component compositions (`Visual` + `Service` + `ContextManager` + `EventManager` + `Translator`), `static props`, Error Boundaries, `beforeDestroy` leak checks, mocked API `fetch()` | CSS layout, `getBoundingClientRect()`, `ResizeObserver`, focus traps, visual snapshots |
| **2. Integration — Real Browser** | `slicejs-web-framework/testing/playwright` (`createSlicePlaywrightTest`, `mountComponent`) | ~0.5–1.5 s | Layout-sensitive widgets, modals, keyboard/a11y navigation, theme tokens, tooltips, drag-and-drop | Full multi-page journeys |
| **3. E2E** | Playwright + `slicejs-web-framework/testing` | ~1–5 s | Critical end-to-end user journeys, routing/guards, persistence across reload, production `slice build` and `slice export` | Exhaustive prop permutation matrices |

## 1. Unit tests (`node:test` / Vitest)

Keep pure business rules, mappers, and DOM-free `Service/` methods as plain ESM modules so they
import directly in Node with zero harness:

```javascript title="tests/unit/cartTotals.test.js"
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTotals } from '../../src/lib/cartTotals.js';

test('calculateTotals applies discounts without rounding drift', () => {
  const result = calculateTotals([{ priceCents: 1999, qty: 2 }], { discountPct: 10 });
  assert.equal(result.totalCents, 3598);
});
```

## 2. Fast Node integration (`slicejs-web-framework/testing/env`)

`createSliceTestEnv()` boots real Slice managers (`Controller`, `EventManager`, `ContextManager`,
`Translator`, `StylesManager`, `Logger`) inside an isolated DOM window with automatic disk-backed
loading of `/Components/**`, `/sliceConfig.json`, and `/locales/**` — no Express server and no
browser startup.

The `dom` option defaults to `'auto'`, trying `happy-dom` → `jsdom` → Slice's built-in
zero-dependency `'lite'` DOM shim (you can also pass `'happy-dom'`, `'jsdom'`, `'lite'`, or a
custom `window`).

```javascript title="tests/integration/users-view.test.js"
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createSliceTestEnv } from 'slicejs-web-framework/testing/env';

test('UsersView + UserStore sync via Context, Events, and Translator', async () => {
  const env = await createSliceTestEnv({
    projectRoot: path.resolve('.'),
    contexts: { session: { user: 'Ada', role: 'admin' } },
    locale: 'es',
    fetch: async (url) => {
      if (String(url).startsWith('/api/users')) {
        return { ok: true, status: 200, async json() { return [{ id: 1, name: 'Ada' }]; } };
      }
      return { ok: false, status: 404, async text() { return 'Not found'; } };
    }
  });

  try {
    const mounted = await env.render('UsersView', { initialFilter: '' }, {
      providers: ['UserStore']
    });

    env.input(mounted.component.querySelector('input[type="search"]'), 'Ada');
    env.click(mounted.component.querySelector('button[type="submit"]'));
    assert.match(mounted.component.textContent, /Ada/);

    await env.setLocale('en');
    await env.setRoute('/users/1', { id: '1' });

    mounted.destroy();
    env.assertNoOrphans();
    env.assertNoErrors();
  } finally {
    await env.cleanup();
  }
});
```

:::note
For zero-disk component tests, pass `customComponents: { MyWidget: { Class, html, css, category: 'Visual' } }` and `locales: { en: {...} }` directly to `createSliceTestEnv()`.
:::

## 3. Real-browser component integration (`slicejs-web-framework/testing/playwright`)

`createSlicePlaywrightTest(baseTest, options)` extends Playwright's `test` (zero hard dependency on
`@playwright/test`) with a worker-scoped ephemeral harness server (`/@slice-test-harness`) and an
isolated `mount()` fixture in real Chromium. Teardown automatically runs `assertNoMemoryLeaks` and
`assertNoRuntimeErrors` unless opted out.

```javascript title="tests/integration/sliceFixture.mjs"
import path from 'node:path';
import { test as base, expect } from '@playwright/test';
import { createSlicePlaywrightTest } from 'slicejs-web-framework/testing/playwright';

export const test = createSlicePlaywrightTest(base, {
  projectRoot: path.resolve('.'),
  assertNoLeaks: true,
  assertNoErrors: true
});
export { expect };
```

```javascript title="tests/integration/profile-card.spec.mjs"
import { test, expect } from './sliceFixture.mjs';

test('ProfileCard updates on setProps, honors Dark theme, and cleans up cleanly', async ({ mount, page }) => {
  const mounted = await mount('ProfileCard', { userId: 'u-1' }, {
    providers: ['ProfileStore'],
    contexts: { session: { role: 'admin' } },
    theme: 'Dark',
    locale: 'es'
  });

  await expect(page.getByRole('heading', { name: /Ada/i })).toBeVisible();
  await mounted.setProps({ badge: 'Pro' });
  await expect(page.getByText('Pro')).toBeVisible();

  const snap = await mounted.inspect();
  expect(snap.theme).toBe('Dark');
  expect(snap.locale).toBe('es');

  await mounted.destroy();
});
```

Lower-level helpers `startSliceHarnessServer()` and `mountComponent()` are also exported for custom
Playwright setups.

## 4. Full-app E2E (`slicejs-web-framework/testing` + Playwright)

Slice exposes an official readiness contract (`window.__SLICE_APP_READY__`, `slice.whenReady()`,
`slice.router.whenIdle()`, and `slice.inspect()`) so Playwright E2E tests never need `waitForTimeout`
sleeps:

```javascript title="tests/e2e/projects-journey.spec.mjs"
import { test, expect } from '@playwright/test';
import {
  waitForSliceApp,
  waitForRoute,
  assertNoMemoryLeaks,
  assertNoRuntimeErrors
} from 'slicejs-web-framework/testing';

test('navigates cleanly, persists state across reload, and leaves zero leaks', async ({ page }) => {
  await page.goto('/');
  await waitForSliceApp(page);

  await page.getByRole('link', { name: 'Projects' }).click();
  await waitForRoute(page, '/projects');
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();

  await assertNoMemoryLeaks(page);
  await assertNoRuntimeErrors(page);
});
```

## Anti-flake & quality checklist

:::compare left="Do" right="Don't"
Await `waitForSliceApp(page)`, `waitForRoute(page, path)`, and web-first locators (`getByRole`, `getByLabel`, `data-testid`). Mock only external APIs (`page.route` / `env.fetch`).
---
Use `page.waitForTimeout(...)` sleeps, brittle class-chain selectors, fake DOM for CSS layout assertions, or mocks of internal Slice managers.
:::

:::tip
Run new Playwright specs with `--repeat-each=5` to catch timing flakes early, and always keep at least one E2E smoke check running against `slice build` + `slice start` (or `slice export`).
:::

:::related
- [API Reference](/Documentation/API-Reference) - Full signatures for all testing entrypoints.
- [The Development Loop](/Documentation/Development-Workflow) - Where tests fit between `slice doctor` and `slice build`.
- [DevTools & DevDock](/Documentation/DevTools) - Live `slice.inspect()` diagnostics during debugging.
- [Leak Inspector](/Documentation/LeakInspector) - Understanding detached component orphans.
:::
