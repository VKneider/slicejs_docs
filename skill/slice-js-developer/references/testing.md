# Testing Slice.js Apps (Testing Trophy)

Slice.js follows the **Testing Trophy**: prioritize **Integration** and **E2E** confidence over brittle, over-mocked unit tests, backed by fast static checks (`slice doctor && slice lint && slice typecheck`).

_Verified against v4.x (the `VERSION` `targets` range). On a framework **major** bump, re-verify version-specific details against the MCP or source before trusting them._

---

## Which layer to choose

| Layer | Runner / API | Typical speed | What to test here | What NOT to test here |
| --- | --- | --- | --- | --- |
| **0. Static gate** | `slice doctor && slice lint && slice typecheck` | ~1 s | Config schema, missing components, `static props`, route syntax, CSS scope, unsafe `innerHTML` clears, TS/JSDoc contracts | Runtime behavior, visual layout |
| **1. Unit** | `node:test` / Vitest | ~1 ms | Pure `src/lib/*` functions, validators, mappers, DOM-free `Service/` methods | DOM rendering, CSS, multi-component wiring |
| **2. Integration — Mode A (Fast Node)** | `slicejs-web-framework/testing/env` (`createSliceTestEnv`) | ~10–50 ms | Multi-component compositions (`Visual` + `Service` + `ContextManager` + `EventManager` + `Translator`), `static props` defaults/setters, Error Boundaries, `beforeDestroy` leak cleanup, mocked API `fetch()` | CSS layout, `getBoundingClientRect()`, `ResizeObserver`, focus traps, visual regression |
| **2. Integration — Mode B (Real Browser)** | `slicejs-web-framework/testing/playwright` (`createSlicePlaywrightTest`, `mountComponent`) | ~0.5–1.5 s | Layout-sensitive widgets, modals/dialogs, keyboard/a11y navigation, theme CSS tokens, tooltips, `SplitPane`/`DockLayout`, drag-and-drop | Full multi-page checkout/auth journeys |
| **3. E2E** | Playwright + `slicejs-web-framework/testing` (`waitForSliceApp`, `waitForRoute`, `assertNoMemoryLeaks`, `assertNoRuntimeErrors`) | ~1–5 s | Critical end-to-end user journeys, routing/guards, persistence across reload, production `slice build` bundles, `slice export` static deploys | Exhaustive prop permutation matrices |

---

## Layer 1 — Unit tests (`node:test` / Vitest)

Keep domain rules, mappers, and DOM-free `Service/` logic as plain ESM so they import directly in Node with zero framework harness:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTotals } from '../src/lib/cartTotals.js';

test('calculateTotals applies percentage discounts without rounding drift', () => {
  const result = calculateTotals([{ priceCents: 1999, qty: 2 }], { discountPct: 10 });
  assert.equal(result.totalCents, 3598);
});
```

---

## Layer 2A — Fast Node integration (`slicejs-web-framework/testing/env`)

`createSliceTestEnv()` boots real Slice managers (`Controller`, `EventManager`, `ContextManager`, `Translator`, `StylesManager`, `Logger`) in an isolated DOM window with automatic disk-backed resolution of `/Components/**`, `/sliceConfig.json`, and `/locales/**` — zero Express server and zero browser startup.

**DOM backend selection (`dom` option):**
- `'auto'` (default): tries `happy-dom` → `jsdom` → built-in zero-dependency `'lite'` DOM shim.
- `'happy-dom'` / `'jsdom'`: requires the matching optional peer (`pnpm add -D happy-dom` or `jsdom`); throws actionable install guidance if absent.
- `'lite'`: forces the built-in zero-dependency shim.
- `window`: pass your own pre-created DOM window.

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createSliceTestEnv } from 'slicejs-web-framework/testing/env';

test('FilterBar + UserList + UserStore sync via Context, Events, and Translator', async () => {
  const env = await createSliceTestEnv({
    projectRoot: path.resolve('.'),
    contexts: { session: { user: 'Ada', role: 'admin' } },
    locale: 'es',
    // Mock only external network boundaries; keep internal Slice components real
    fetch: async (url) => {
      if (String(url).startsWith('/api/users')) {
        return { ok: true, status: 200, async json() { return [{ id: 1, name: 'Ada' }]; } };
      }
      return { ok: false, status: 404, async text() { return 'Not found'; } };
    },
  });

  try {
    const mounted = await env.render('UsersView', { initialFilter: '' }, {
      providers: ['UserStore'],
    });

    const input = mounted.component.querySelector('input[type="search"]');
    env.input(input, 'Ada');
    env.click(mounted.component.querySelector('button[type="submit"]'));

    assert.match(mounted.component.textContent, /Ada/);

    // Verify reactive locale switch and navigation signal
    await env.setLocale('en');
    await env.setRoute('/users/1', { id: '1' });

    // Teardown + strict leak & runtime error gates
    mounted.destroy();
    env.assertNoOrphans();
    env.assertNoErrors();
  } finally {
    await env.cleanup();
  }
});
```

**Zero-disk prototyping / unit-level component tests:** pass `customComponents: { MyWidget: { Class, html, css, category: 'Visual' } }` and `locales: { en: {...}, es: {...} }` when you do not need a project folder on disk.

**Fake-DOM limits (strict):** never use `createSliceTestEnv` to assert CSS layout, `getBoundingClientRect()`, `ResizeObserver`, real keyboard focus trapping, animations, or visual snapshots — move those to Layer 2B or E2E.

---

## Layer 2B — Real-browser component integration (`slicejs-web-framework/testing/playwright`)

`createSlicePlaywrightTest(baseTest, options)` wraps Playwright's `test` with a worker-scoped ephemeral harness server (`/@slice-test-harness`) and an isolated `mount()` fixture running in real Chromium. By default, teardown automatically runs `assertNoMemoryLeaks` and `assertNoRuntimeErrors`.

```javascript
// tests/integration/sliceFixture.mjs
import path from 'node:path';
import { test as base, expect } from '@playwright/test';
import { createSlicePlaywrightTest } from 'slicejs-web-framework/testing/playwright';

export const test = createSlicePlaywrightTest(base, {
  projectRoot: path.resolve('.'),
  assertNoLeaks: true,   // default: true
  assertNoErrors: true,  // default: true
});
export { expect };
```

```javascript
// tests/integration/profile-card.spec.mjs
import { test, expect } from './sliceFixture.mjs';

test('ProfileCard updates live on setProps, honors Dark theme, and cleans up with zero leaks', async ({ mount, page }) => {
  const mounted = await mount('ProfileCard', { userId: 'u-1' }, {
    providers: ['ProfileStore'],
    contexts: { session: { role: 'admin' } },
    theme: 'Dark',
    locale: 'es',
  });

  await expect(page.getByRole('heading', { name: /Ada/i })).toBeVisible();

  await mounted.setProps({ badge: 'Pro' });
  await expect(page.getByText('Pro')).toBeVisible();

  const snap = await mounted.inspect();
  expect(snap.theme).toBe('Dark');
  expect(snap.locale).toBe('es');

  // Calling destroy() (or letting fixture teardown run) asserts zero orphans & zero runtime errors
  await mounted.destroy();
});
```

Lower-level helpers `startSliceHarnessServer(options)` and `mountComponent(page, baseURL, name, props, options)` are also exported from `slicejs-web-framework/testing/playwright` for custom Playwright setups.

---

## Layer 3 — Full-app E2E (`slicejs-web-framework/testing` + Playwright)

Slice's official readiness contract (`window.__SLICE_APP_READY__`, `slice.isAppReady`, `slice.appReadyError`, `slice.whenReady()`, `slice.router.whenIdle()`, `slice.inspect()`) eliminates arbitrary sleeps:

```javascript
import { test, expect } from '@playwright/test';
import {
  waitForSliceApp,
  waitForRoute,
  assertNoMemoryLeaks,
  assertNoRuntimeErrors,
} from 'slicejs-web-framework/testing';

test('critical user journey: navigate, persist state across reload, zero leaks', async ({ page }) => {
  await page.goto('/');
  await waitForSliceApp(page);

  await page.getByRole('link', { name: 'Projects' }).click();
  await waitForRoute(page, '/projects');

  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();

  await assertNoMemoryLeaks(page);
  await assertNoRuntimeErrors(page);
});
```

### E2E & test integrity rules (mandatory)

- **Zero sleep hacks:** never use `page.waitForTimeout(...)` or retry loops to hide flakes — await `waitForSliceApp(page)`, `waitForRoute(page, path)`, and Playwright web-first assertions (`expect(locator).toBeVisible()`).
- **Accessible locators first:** prefer `getByRole`, `getByLabel`, `getByPlaceholder`, `getByText`, or `data-testid` over fragile CSS/class paths.
- **Mock at the network boundary only:** use `page.route()` (Playwright) or `env.fetch` (`createSliceTestEnv`) for external APIs; never mock internal Slice managers or component internals.
- **Stability gate for new E2E specs:** run `playwright test <spec> --repeat-each=5` before calling a new E2E spec done.
- **Verify production artifacts too:** run at least one smoke journey against `slice build` + `slice start` (and `slice export` if statically deployed), not only `slice dev`.
- **Playwright browser cache:** reuse the machine's shared Playwright browser cache (`PLAYWRIGHT_BROWSERS_PATH` or OS default); never set `PLAYWRIGHT_BROWSERS_PATH=0` or run bare `playwright install` (which downloads all 3 engines).
- **Dependency rule:** adding `@playwright/test`, `happy-dom`, `jsdom`, or `vitest` requires user confirmation and the package manager CLI (`pnpm add -D ...`), never a hand-edited `package.json`.
- **Never weaken assertions or silently `skip`/`fixme`** a failing test to make CI green — trace and fix the root cause.
