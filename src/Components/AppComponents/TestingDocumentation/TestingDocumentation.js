export default class TestingDocumentation extends HTMLElement {
  constructor(props) {
    super();
    slice.attachTemplate(this);
    slice.controller.setComponentProps(this, props);
    this.debuggerProps = [];
    this._contentClick = null;
  }

  async init() {
    this.markdownPath = "getting-started/testing.md";
    this.markdownContent = "---\ntitle: Testing (Testing Trophy)\nroute: /Documentation/Testing\nnavLabel: Testing\nsection: Tooling\ngroup: ''\norder: 35\ndescription: Test Slice.js apps across Unit, fast Node Integration (createSliceTestEnv), real-browser Playwright component fixtures, and E2E journeys.\ncomponent: TestingDocumentation\nstatus: new\ntags: [testing, integration, playwright, e2e, unit, leaks]\n---\n\n# Testing Slice.js Apps (Testing Trophy)\n\nSlice.js ships a first-class **Testing Trophy** story built around three public entrypoints —\n`slicejs-web-framework/testing`, `slicejs-web-framework/testing/env`, and\n`slicejs-web-framework/testing/playwright` — prioritizing **Integration** and **E2E** confidence\nalongside fast **Unit** tests and static gates (`slice doctor && slice lint && slice typecheck`).\n\n## Which layer to choose\n\n| Layer | Runner / API | Typical speed | What to test | What NOT to test |\n| --- | --- | --- | --- | --- |\n| **0. Static gate** | `slice doctor && slice lint && slice typecheck` | ~1 s | Config schema, missing components, `static props`, route syntax, CSS scope, unsafe `innerHTML` clears | Runtime behavior, layout |\n| **1. Unit** | `node:test` / Vitest | ~1 ms | Pure `src/lib/*` helpers, validators, mappers, DOM-free `Service/` logic | DOM rendering, CSS, component wiring |\n| **2. Integration — Fast Node** | `slicejs-web-framework/testing/env` (`createSliceTestEnv`) | ~10–50 ms | Multi-component compositions (`Visual` + `Service` + `ContextManager` + `EventManager` + `Translator`), `static props`, Error Boundaries, `beforeDestroy` leak checks, mocked API `fetch()` | CSS layout, `getBoundingClientRect()`, `ResizeObserver`, focus traps, visual snapshots |\n| **2. Integration — Real Browser** | `slicejs-web-framework/testing/playwright` (`createSlicePlaywrightTest`, `mountComponent`) | ~0.5–1.5 s | Layout-sensitive widgets, modals, keyboard/a11y navigation, theme tokens, tooltips, drag-and-drop | Full multi-page journeys |\n| **3. E2E** | Playwright + `slicejs-web-framework/testing` | ~1–5 s | Critical end-to-end user journeys, routing/guards, persistence across reload, production `slice build` and `slice export` | Exhaustive prop permutation matrices |\n\n## 1. Unit tests (`node:test` / Vitest)\n\nKeep pure business rules, mappers, and DOM-free `Service/` methods as plain ESM modules so they\nimport directly in Node with zero harness:\n\n```javascript title=\"tests/unit/cartTotals.test.js\"\nimport test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { calculateTotals } from '../../src/lib/cartTotals.js';\n\ntest('calculateTotals applies discounts without rounding drift', () => {\n  const result = calculateTotals([{ priceCents: 1999, qty: 2 }], { discountPct: 10 });\n  assert.equal(result.totalCents, 3598);\n});\n```\n\n## 2. Fast Node integration (`slicejs-web-framework/testing/env`)\n\n`createSliceTestEnv()` boots real Slice managers (`Controller`, `EventManager`, `ContextManager`,\n`Translator`, `StylesManager`, `Logger`) inside an isolated DOM window with automatic disk-backed\nloading of `/Components/**`, `/sliceConfig.json`, and `/locales/**` — no Express server and no\nbrowser startup.\n\nThe `dom` option defaults to `'auto'`, trying `happy-dom` → `jsdom` → Slice's built-in\nzero-dependency `'lite'` DOM shim (you can also pass `'happy-dom'`, `'jsdom'`, `'lite'`, or a\ncustom `window`).\n\n```javascript title=\"tests/integration/users-view.test.js\"\nimport test from 'node:test';\nimport assert from 'node:assert/strict';\nimport path from 'node:path';\nimport { createSliceTestEnv } from 'slicejs-web-framework/testing/env';\n\ntest('UsersView + UserStore sync via Context, Events, and Translator', async () => {\n  const env = await createSliceTestEnv({\n    projectRoot: path.resolve('.'),\n    contexts: { session: { user: 'Ada', role: 'admin' } },\n    locale: 'es',\n    fetch: async (url) => {\n      if (String(url).startsWith('/api/users')) {\n        return { ok: true, status: 200, async json() { return [{ id: 1, name: 'Ada' }]; } };\n      }\n      return { ok: false, status: 404, async text() { return 'Not found'; } };\n    }\n  });\n\n  try {\n    const mounted = await env.render('UsersView', { initialFilter: '' }, {\n      providers: ['UserStore']\n    });\n\n    env.input(mounted.component.querySelector('input[type=\"search\"]'), 'Ada');\n    env.click(mounted.component.querySelector('button[type=\"submit\"]'));\n    assert.match(mounted.component.textContent, /Ada/);\n\n    await env.setLocale('en');\n    await env.setRoute('/users/1', { id: '1' });\n\n    mounted.destroy();\n    env.assertNoOrphans();\n    env.assertNoErrors();\n  } finally {\n    await env.cleanup();\n  }\n});\n```\n\n:::note\nFor zero-disk component tests, pass `customComponents: { MyWidget: { Class, html, css, category: 'Visual' } }` and `locales: { en: {...} }` directly to `createSliceTestEnv()`.\n:::\n\n## 3. Real-browser component integration (`slicejs-web-framework/testing/playwright`)\n\n`createSlicePlaywrightTest(baseTest, options)` extends Playwright's `test` (zero hard dependency on\n`@playwright/test`) with a worker-scoped ephemeral harness server (`/@slice-test-harness`) and an\nisolated `mount()` fixture in real Chromium. Teardown automatically runs `assertNoMemoryLeaks` and\n`assertNoRuntimeErrors` unless opted out.\n\n```javascript title=\"tests/integration/sliceFixture.mjs\"\nimport path from 'node:path';\nimport { test as base, expect } from '@playwright/test';\nimport { createSlicePlaywrightTest } from 'slicejs-web-framework/testing/playwright';\n\nexport const test = createSlicePlaywrightTest(base, {\n  projectRoot: path.resolve('.'),\n  assertNoLeaks: true,\n  assertNoErrors: true\n});\nexport { expect };\n```\n\n```javascript title=\"tests/integration/profile-card.spec.mjs\"\nimport { test, expect } from './sliceFixture.mjs';\n\ntest('ProfileCard updates on setProps, honors Dark theme, and cleans up cleanly', async ({ mount, page }) => {\n  const mounted = await mount('ProfileCard', { userId: 'u-1' }, {\n    providers: ['ProfileStore'],\n    contexts: { session: { role: 'admin' } },\n    theme: 'Dark',\n    locale: 'es'\n  });\n\n  await expect(page.getByRole('heading', { name: /Ada/i })).toBeVisible();\n  await mounted.setProps({ badge: 'Pro' });\n  await expect(page.getByText('Pro')).toBeVisible();\n\n  const snap = await mounted.inspect();\n  expect(snap.theme).toBe('Dark');\n  expect(snap.locale).toBe('es');\n\n  await mounted.destroy();\n});\n```\n\nLower-level helpers `startSliceHarnessServer()` and `mountComponent()` are also exported for custom\nPlaywright setups.\n\n## 4. Full-app E2E (`slicejs-web-framework/testing` + Playwright)\n\nSlice exposes an official readiness contract (`window.__SLICE_APP_READY__`, `slice.whenReady()`,\n`slice.router.whenIdle()`, and `slice.inspect()`) so Playwright E2E tests never need `waitForTimeout`\nsleeps:\n\n```javascript title=\"tests/e2e/projects-journey.spec.mjs\"\nimport { test, expect } from '@playwright/test';\nimport {\n  waitForSliceApp,\n  waitForRoute,\n  assertNoMemoryLeaks,\n  assertNoRuntimeErrors\n} from 'slicejs-web-framework/testing';\n\ntest('navigates cleanly, persists state across reload, and leaves zero leaks', async ({ page }) => {\n  await page.goto('/');\n  await waitForSliceApp(page);\n\n  await page.getByRole('link', { name: 'Projects' }).click();\n  await waitForRoute(page, '/projects');\n  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();\n\n  await assertNoMemoryLeaks(page);\n  await assertNoRuntimeErrors(page);\n});\n```\n\n## Anti-flake & quality checklist\n\n:::compare left=\"Do\" right=\"Don't\"\nAwait `waitForSliceApp(page)`, `waitForRoute(page, path)`, and web-first locators (`getByRole`, `getByLabel`, `data-testid`). Mock only external APIs (`page.route` / `env.fetch`).\n---\nUse `page.waitForTimeout(...)` sleeps, brittle class-chain selectors, fake DOM for CSS layout assertions, or mocks of internal Slice managers.\n:::\n\n:::tip\nRun new Playwright specs with `--repeat-each=5` to catch timing flakes early, and always keep at least one E2E smoke check running against `slice build` + `slice start` (or `slice export`).\n:::\n\n:::related\n- [API Reference](/Documentation/API-Reference) - Full signatures for all testing entrypoints.\n- [The Development Loop](/Documentation/Development-Workflow) - Where tests fit between `slice doctor` and `slice build`.\n- [DevTools & DevDock](/Documentation/DevTools) - Live `slice.inspect()` diagnostics during debugging.\n- [Leak Inspector](/Documentation/LeakInspector) - Understanding detached component orphans.\n:::\n";
    this.setupRouterLinks();
    if (true) {
      await this.setupCopyButton();
    }
      {
         const container = this.querySelector('[data-block-id="doc-block-1"]');
         if (container) {
            const breadcrumbs = await slice.build('Breadcrumbs', {
               items: [{"text":"Docs","path":"/Documentation"},{"text":"Tooling"}]
            });
            if (breadcrumbs) {
               container.appendChild(breadcrumbs);
            }
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-2"]');
         if (container) {
            const presets = {
               new: { label: 'New', tone: 'accent' },
               updated: { label: 'Updated', tone: 'info' },
               deprecated: { label: 'Deprecated', tone: 'warning' },
               beta: { label: 'Beta', tone: 'info' },
               experimental: { label: 'Experimental', tone: 'neutral' }
            };
            const key = String("new").toLowerCase();
            const preset = presets[key] || { label: "new", tone: 'neutral' };
            const badge = await slice.build('Badge', {
               label: preset.label,
               tone: preset.tone,
               variant: 'soft',
               size: 'sm',
               shape: 'rounded'
            });
            if (badge) container.appendChild(badge);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-3"]');
         if (container) {
            const table = await slice.build('Table', {
               headers: ["Layer","Runner / API","Typical speed","What to test","What NOT to test"],
               rows: [[{"html":"<strong>0. Static gate</strong>"},{"html":"<code>slice doctor &amp;&amp; slice lint &amp;&amp; slice typecheck</code>"},{"html":"~1 s"},{"html":"Config schema, missing components, <code>static props</code>, route syntax, CSS scope, unsafe <code>innerHTML</code> clears"},{"html":"Runtime behavior, layout"}],[{"html":"<strong>1. Unit</strong>"},{"html":"<code>node:test</code> / Vitest"},{"html":"~1 ms"},{"html":"Pure <code>src/lib/*</code> helpers, validators, mappers, DOM-free <code>Service/</code> logic"},{"html":"DOM rendering, CSS, component wiring"}],[{"html":"<strong>2. Integration — Fast Node</strong>"},{"html":"<code>slicejs-web-framework/testing/env</code> (<code>createSliceTestEnv</code>)"},{"html":"~10–50 ms"},{"html":"Multi-component compositions (<code>Visual</code> + <code>Service</code> + <code>ContextManager</code> + <code>EventManager</code> + <code>Translator</code>), <code>static props</code>, Error Boundaries, <code>beforeDestroy</code> leak checks, mocked API <code>fetch()</code>"},{"html":"CSS layout, <code>getBoundingClientRect()</code>, <code>ResizeObserver</code>, focus traps, visual snapshots"}],[{"html":"<strong>2. Integration — Real Browser</strong>"},{"html":"<code>slicejs-web-framework/testing/playwright</code> (<code>createSlicePlaywrightTest</code>, <code>mountComponent</code>)"},{"html":"~0.5–1.5 s"},{"html":"Layout-sensitive widgets, modals, keyboard/a11y navigation, theme tokens, tooltips, drag-and-drop"},{"html":"Full multi-page journeys"}],[{"html":"<strong>3. E2E</strong>"},{"html":"Playwright + <code>slicejs-web-framework/testing</code>"},{"html":"~1–5 s"},{"html":"Critical end-to-end user journeys, routing/guards, persistence across reload, production <code>slice build</code> and <code>slice export</code>"},{"html":"Exhaustive prop permutation matrices"}]]
            });
            if (table) {
               container.appendChild(table);
            }
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-4"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { calculateTotals } from '../../src/lib/cartTotals.js';\n\ntest('calculateTotals applies discounts without rounding drift', () => {\n  const result = calculateTotals([{ priceCents: 1999, qty: 2 }], { discountPct: 10 });\n  assert.equal(result.totalCents, 3598);\n});",
               language: "javascript"
            });
            if ("tests/unit/cartTotals.test.js") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "tests/unit/cartTotals.test.js";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-5"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport path from 'node:path';\nimport { createSliceTestEnv } from 'slicejs-web-framework/testing/env';\n\ntest('UsersView + UserStore sync via Context, Events, and Translator', async () => {\n  const env = await createSliceTestEnv({\n    projectRoot: path.resolve('.'),\n    contexts: { session: { user: 'Ada', role: 'admin' } },\n    locale: 'es',\n    fetch: async (url) => {\n      if (String(url).startsWith('/api/users')) {\n        return { ok: true, status: 200, async json() { return [{ id: 1, name: 'Ada' }]; } };\n      }\n      return { ok: false, status: 404, async text() { return 'Not found'; } };\n    }\n  });\n\n  try {\n    const mounted = await env.render('UsersView', { initialFilter: '' }, {\n      providers: ['UserStore']\n    });\n\n    env.input(mounted.component.querySelector('input[type=\"search\"]'), 'Ada');\n    env.click(mounted.component.querySelector('button[type=\"submit\"]'));\n    assert.match(mounted.component.textContent, /Ada/);\n\n    await env.setLocale('en');\n    await env.setRoute('/users/1', { id: '1' });\n\n    mounted.destroy();\n    env.assertNoOrphans();\n    env.assertNoErrors();\n  } finally {\n    await env.cleanup();\n  }\n});",
               language: "javascript"
            });
            if ("tests/integration/users-view.test.js") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "tests/integration/users-view.test.js";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-6"]');
         if (container) {
            const body = document.createElement('div');
            body.className = 'doc-callout-body';
            body.innerHTML = "<p>For zero-disk component tests, pass <code>customComponents: { MyWidget: { Class, html, css, category: 'Visual' } }</code> and <code>locales: { en: {...} }</code> directly to <code>createSliceTestEnv()</code>.</p>";
            const callout = await slice.build('Callout', {
               tone: "neutral",
               variant: "ghost",
               title: "Note",
               content: Array.from(body.childNodes)
            });
            container.appendChild(callout || body);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-7"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "import path from 'node:path';\nimport { test as base, expect } from '@playwright/test';\nimport { createSlicePlaywrightTest } from 'slicejs-web-framework/testing/playwright';\n\nexport const test = createSlicePlaywrightTest(base, {\n  projectRoot: path.resolve('.'),\n  assertNoLeaks: true,\n  assertNoErrors: true\n});\nexport { expect };",
               language: "javascript"
            });
            if ("tests/integration/sliceFixture.mjs") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "tests/integration/sliceFixture.mjs";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-8"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "import { test, expect } from './sliceFixture.mjs';\n\ntest('ProfileCard updates on setProps, honors Dark theme, and cleans up cleanly', async ({ mount, page }) => {\n  const mounted = await mount('ProfileCard', { userId: 'u-1' }, {\n    providers: ['ProfileStore'],\n    contexts: { session: { role: 'admin' } },\n    theme: 'Dark',\n    locale: 'es'\n  });\n\n  await expect(page.getByRole('heading', { name: /Ada/i })).toBeVisible();\n  await mounted.setProps({ badge: 'Pro' });\n  await expect(page.getByText('Pro')).toBeVisible();\n\n  const snap = await mounted.inspect();\n  expect(snap.theme).toBe('Dark');\n  expect(snap.locale).toBe('es');\n\n  await mounted.destroy();\n});",
               language: "javascript"
            });
            if ("tests/integration/profile-card.spec.mjs") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "tests/integration/profile-card.spec.mjs";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-9"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "import { test, expect } from '@playwright/test';\nimport {\n  waitForSliceApp,\n  waitForRoute,\n  assertNoMemoryLeaks,\n  assertNoRuntimeErrors\n} from 'slicejs-web-framework/testing';\n\ntest('navigates cleanly, persists state across reload, and leaves zero leaks', async ({ page }) => {\n  await page.goto('/');\n  await waitForSliceApp(page);\n\n  await page.getByRole('link', { name: 'Projects' }).click();\n  await waitForRoute(page, '/projects');\n  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();\n\n  await assertNoMemoryLeaks(page);\n  await assertNoRuntimeErrors(page);\n});",
               language: "javascript"
            });
            if ("tests/e2e/projects-journey.spec.mjs") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "tests/e2e/projects-journey.spec.mjs";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-10"]');
         if (container) {
            const grid = await slice.build('Grid', { columns: 2, rows: 1, gap: '14px' });
            const buildSide = async (side) => {
               const body = document.createElement('div');
               body.className = 'doc-callout-body';
               body.innerHTML = side.html;
               const callout = await slice.build('Callout', {
                  tone: side.tone,
                  title: side.title,
                  content: Array.from(body.childNodes)
               });
               return callout || body;
            };
            const left = await buildSide({"title":"Do","tone":"success","html":"<p>Await <code>waitForSliceApp(page)</code>, <code>waitForRoute(page, path)</code>, and web-first locators (<code>getByRole</code>, <code>getByLabel</code>, <code>data-testid</code>). Mock only external APIs (<code>page.route</code> / <code>env.fetch</code>).</p>"});
            const right = await buildSide({"title":"Don't","tone":"danger","html":"<p>Use <code>page.waitForTimeout(...)</code> sleeps, brittle class-chain selectors, fake DOM for CSS layout assertions, or mocks of internal Slice managers.</p>"});
            if (grid) {
               await grid.setItem(left);
               await grid.setItem(right);
               container.appendChild(grid);
            } else {
               container.appendChild(left);
               container.appendChild(right);
            }
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-11"]');
         if (container) {
            const body = document.createElement('div');
            body.className = 'doc-callout-body';
            body.innerHTML = "<p>Run new Playwright specs with <code>--repeat-each=5</code> to catch timing flakes early, and always keep at least one E2E smoke check running against <code>slice build</code> + <code>slice start</code> (or <code>slice export</code>).</p>";
            const callout = await slice.build('Callout', {
               tone: "success",
               variant: "soft",
               title: "Tip",
               content: Array.from(body.childNodes)
            });
            container.appendChild(callout || body);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-12"]');
         if (container) {
            const items = [{"title":"API Reference","path":"/Documentation/API-Reference","text":"Full signatures for all testing entrypoints."},{"title":"The Development Loop","path":"/Documentation/Development-Workflow","text":"Where tests fit between slice doctor and slice build."},{"title":"DevTools & DevDock","path":"/Documentation/DevTools","text":"Live slice.inspect() diagnostics during debugging."},{"title":"Leak Inspector","path":"/Documentation/LeakInspector","text":"Understanding detached component orphans."}];
            const grid = await slice.build('Grid', {
               columns: items.length === 4 ? 2 : Math.min(3, Math.max(1, items.length)),
               rows: 1,
               gap: '14px'
            });
            for (const item of items) {
               const card = await slice.build('Card', {
                  title: item.title,
                  text: item.text || '',
                  // The small mark beside the title, not the banner: a page
                  // of four related links should not be four big arrows.
                  headerIcon: 'arrow-right',
                  interactive: true,
                  onClick: () => {
                     if (/^https?:/i.test(item.path)) {
                        window.open(item.path, '_blank', 'noopener,noreferrer');
                     } else {
                        slice.router.navigate(item.path);
                     }
                  }
               });
               if (card && grid) await grid.setItem(card);
            }
            if (grid) container.appendChild(grid);
         }
      }
  }

  async update() {
    // Refresh dynamic content here if needed
  }

  beforeDestroy() {
    if (this._contentClick) {
      this.removeEventListener('click', this._contentClick);
      this._contentClick = null;
    }
  }

  // Internal markdown links are plain anchors with data-route. One delegated
  // handler keeps them inside the SPA, including "/page#section" links, without
  // building a component for every link on the page.
  setupRouterLinks() {
    this._contentClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest?.('a[data-route]');
      if (!anchor) return;

      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('#')) {
        event.preventDefault();
        this.scrollToHash(href.slice(1));
        return;
      }
      if (!href.startsWith('/') || href.startsWith('//')) return;

      event.preventDefault();
      const hashIndex = href.indexOf('#');
      const path = hashIndex === -1 ? href : href.slice(0, hashIndex);
      const hash = hashIndex === -1 ? '' : href.slice(hashIndex + 1);
      Promise.resolve(slice.router.navigate(path)).then(() => {
        if (hash) requestAnimationFrame(() => this.scrollToHash(hash));
      });
    };
    this.addEventListener('click', this._contentClick);
  }

  scrollToHash(hash) {
    let id = hash;
    try {
      id = decodeURIComponent(hash);
    } catch {
      id = hash;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async setupCopyButton() {
    const container = this.querySelector('[data-copy-md]');
    if (!container) return;

    const copyMenu = await slice.build('CopyMarkdownMenu', {
      markdownPath: this.markdownPath,
      markdownContent: this.markdownContent,
      label: '❐'
    });

    container.appendChild(copyMenu);
  }

  async copyMarkdown() {}
}

customElements.define('slice-testingdocumentation', TestingDocumentation);
