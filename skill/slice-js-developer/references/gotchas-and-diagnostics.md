# Gotchas, Best Practices & Diagnostics

The opinionated layer: the rules that prevent the common bugs, plus how to inspect a running app. Read this for code review and debugging. This is distilled mistake-prevention — for the full guides behind it query the MCP (`logger`, `getting-started/devtools`, `getting-started/leak-inspector` — see SKILL.md doc_id map).

_Verified against v4.x (the `VERSION` `targets` range). On a framework **major** bump, re-verify version-specific details against the MCP or source before trusting them._

---

## The rules

### 1. One responsibility per component
If a `Card` also fetches its own data, split into `Card` (presentation) + `CardLoader` (data). Mixed concerns are hard to test, reuse, debug.

### 2. Respect the construction order — not "no DOM in the constructor"
The real rule is **ordering relative to `slice.attachTemplate(this)`**, not constructor-vs-init. After `attachTemplate` (first line of the constructor), `querySelector` works **in the constructor** — the official Button/Input/Link components do exactly that. Two valid patterns (see `core-model.md`):
- **Pattern A (default):** capture refs + bind listeners in the constructor after `attachTemplate`, call `setComponentProps` last → setters touch the DOM with no `?.()` guards.
- **Pattern B:** refs in `init()`; then guard setter render helpers with `?.()` because setters fire (via `setComponentProps`) before `init()`.

```javascript
// ✅ Pattern A — refs in constructor (after attachTemplate, before setComponentProps)
constructor(props) {
  super();
  slice.attachTemplate(this);
  this.$root = this.querySelector('.card');
  this.$root.addEventListener('click', this.handleClick);
  slice.controller.setComponentProps(this, props);
}
```

The only true mistake is querying **before** `attachTemplate` (→ `null`).

### 3. Side effects belong in setters
Defaults from `static props` fire setters; later prop changes (programmatic or via the Debugger) fire them again. Put render logic in the setter so **assignment is all the rest of the code does** — no scattered `render()` calls.

```javascript
set value(v) { this._value = v; this.renderValue?.(); }   // ?. only needed in Pattern B
```

### 4. Always `await slice.build()`
It's async; without `await` you get a Promise (not a node) and a race (init not finished). Build many children with `Promise.all(items.map(i => slice.build('Item', i)))`.

### 5. Bind events with `slice.events.bind(this)`
Auto-unsubscribes on destroy — eliminates the top leak source. Raw `subscribe` needs manual `unsubscribe` in `beforeDestroy()`.

### 6. Context for state, Events for signals
"What is?" → `slice.context`. "What just happened?" → `slice.events`. Don't fake state with events; don't use context for one-off signals. (Details in `state-and-routing.md`.)

### 7. `destroyByContainer` before `innerHTML = ''` — the #1 bug
`innerHTML = ''` removes DOM nodes but does **not** call `beforeDestroy()`; listeners stay bound, subscriptions keep firing, memory leaks. Always destroy first, then clear. Do this on every list re-render.

### 8. CSS variables, never hardcoded colors
Theme switching only works if components reference `var(--token)`. Hardcoded hex looks fine in the default theme, breaks in others.

### 9. Namespace event names `domain:action`
`cart:updated`, `auth:expired`, `toast:show` — not `change`/`update`/`notify`. Avoids collisions with your own and framework events; greppable; shows cleanly in the events panel.

### 10. `slice.logger` instead of `console.log`
Respects config level filters, stays quiet in production, supports structured `meta`, component scoping (`scope(this)`), timers (`time`/`timeEnd`), pluggable transports (`addTransport`), and redacted exports (`exportLogs`). `console.log` always prints.

```javascript
const log = slice.logger.scope(this);
log.info('User loaded', { userId: user.id });
log.error('Failed to load user', err, { attempt: 2 });
```

### 11. `slice.build()` already calls `init()` — don't call it twice
`slice.build` runs the constructor **and awaits `init()`**. If a service exposes `init()` and you also call it after building, it runs twice — and a second build with the same `sliceId` (e.g. an IndexedDbManager built inside it) throws "already registered", returns `null`, and the next call crashes (`null.method`). Build, then use — don't re-init. Make `init()` idempotent as a backstop: `if (this._ready) return this;`.

```javascript
const store = await slice.build('ConversationStore', { sliceId: 'ConversationStore' }); // init() ran
// ❌ store.init();   // runs it again
```

### 12. `slice.build(<computed name>)` isn't bundled — use a literal or a resolvable constant
The bundler links a component into its route/critical bundle by statically reading the name passed to `slice.build`. A **string literal**, a template with no expressions, or an **identifier/config member that resolves to one** (imported const, `const NAME = 'Card'`, `viewMap[key]` where the map is a literal object) are all resolved and bundled. A **truly dynamic** name (`slice.build(props.name)`, a function param) can't be resolved — `slice build` prints a `⚠️ Dynamic slice.build(...)` warning and the component still works but loads **individually at runtime** (no bundle optimization). Prefer a literal or a resolvable constant so it bundles.

### 13. `setState` REPLACES state — merge with `patch` or the function form
`slice.context.setState(name, obj)` overwrites the whole state with `obj`; a partial object silently drops the other fields. Update one field with `slice.context.patch(name, { discount })` (recent versions) or the function form `setState('cart', (p) => ({ ...p, discount }))`. (Full detail in `state-and-routing.md`.)

### More guidelines
- Stable `sliceId` only for components you'll retrieve later; auto-generate for one-off list items.
- Recover a singleton with **`slice.getComponent(sliceId)`** (shortcut for `slice.controller.getComponent`); `sliceId === component name` is the common convention.
- `beforeDestroy()` is synchronous — not awaited; fire-and-forget any unavoidable async.
- Implement `update()` for any cached (MultiRoute) route component, or it shows stale data.
- **No Shadow DOM** — never `attachShadow()`; templates are light-DOM children. Scope with BEM-ish names (`block__element--modifier`).
- **Don't `import` the framework** — `slice` is a global (`window.slice`). Just use `slice.build`, `slice.events`, etc.
- Keep `static props` to public inputs; internal state goes on `this`.
- Don't guess version-specific behavior — read `core-model.md` / WebFetch the doc.

---

## Layout & platform traps

These bite once and are non-obvious — verified building real apps.

- **Custom elements are `display: inline` by default.** A layout wrapper you build (a `MultiRoute`, a route view host) won't propagate height until you give it `display: block; height: 100%`. Symptom: content grows the page instead of scrolling inside its pane.
- **Constrain CSS grid/flex so an inner pane scrolls.** Grid rows default to `auto` (content-sized) and grid/flex items to `min-height: auto` (can't shrink). For an inner scroll area: `grid-template-rows: minmax(0, 1fr)` on the grid (or `flex: 1` on the item) **plus** `min-height: 0` on the item, and `overflow-y: auto` on the scroller. Without this the whole app grows.
- **Don't wrap an interactive component in `<label>`.** A `<label>` forwards clicks to the control inside it, so a custom component (e.g. a `Select`) gets the click **twice** — it opens then instantly closes. Use a `<div>`/`<span>` for the caption container.
- **`navigator.clipboard` needs a secure context** (https or localhost). Over plain http (e.g. a dev server reached by IP) it's `undefined` and `writeText` throws synchronously. Fall back to a hidden `<textarea>` + `document.execCommand('copy')`.
- **Per-theme CSS.** Recent versions set `data-slice-theme="<name>"` on `<html>` when a theme applies, so you can write `[data-slice-theme="Dark"] .logo { … }` — no JS theme detection. (Older versions exposed no marker; there, prefer `fill="currentColor"` + `color: var(--token)` or a per-theme CSS variable like `--logo-filter`.) Either way, plain colors should use `var(--token)`, which already swaps.
- **Off-DOM `MultiRoute.update()` (`this.isConnected === false`).** Current `Router` and `MultiRoute` keep the previous view mounted during `await update()` and swap atomically with `replaceChildren()` (so same-component param changes stay connected). However, when switching between *different* cached views — or on older versions — `update()` still runs while the incoming cached view is detached (`this.isConnected === false`). Check `child.parentElement === container` instead of `.isConnected`.
- **Destroy-before-build flickering.** Calling `destroyByContainer` + `replaceChildren()` *before* `await slice.build(...)` paints a blank frame and causes layout/footer jumps while async builds resolve. Always build off-DOM first (in parallel with `Promise.all`), then swap atomically with `swapChildren(container, nodes)` or reconcile keyed lists via `Service/DomService`.
- **Router bypasses.** Raw `<a href="/orders">` triggers a full browser reload (wiping in-memory state); `window.history.replaceState` leaves `slice.router.activeRoute`, document titles, and `router:change` out of sync. Use `Visual/Link` or `slice.router.navigate(path, { replace: true })`. Subscribe to `router:beforeChange` (not only `router:change`) when an App Shell needs to toggle layout classes before the next view paints.
- **`Loading` overlay flash on fast routes.** Current starter `sliceConfig.json` and app-level `slice.loading` default to `delayMs: 150, minVisibleMs: 300` (while imperative `slice.build('Loading')` keeps `0`/`0`). On older versions, configure `"loading": { "enabled": true, "delayMs": 150, "minVisibleMs": 300 }` explicitly in `sliceConfig.json` so fast local routes never flash.
- **Double tooltips & disabled buttons with `ToolTipProvider`.** Avoid combining native `title="..."` and `data-tooltip="..."` on the same element (current `ToolTipProvider` strips native `title` at runtime, preserving `aria-label` on icon-only controls and warning once; older versions show both tooltips). Also, native `<button disabled>` suppresses pointer/focus events so tooltips never open — use `aria-disabled="true"` (blocking clicks in JS) or attach `data-tooltip` to a wrapper element when disabled controls must explain why.
- **Redundant singleton wrapper.** In `async` callers, call `await slice.build('MyService', { singleton: true, sliceId })` directly — `slice.build` already returns the existing singleton. Avoid `slice.getComponent(id) ?? await slice.build(...)`.
- **`DragDropService` singleton cleanup & `onDrop` teardown.** Call `dnd.detach(node)` for every registered node in `beforeDestroy()` (and before rebuilding boards/lists). Inside `onDrop`, schedule destructive DOM rebuilds via `queueMicrotask(...)` so `DragDropService._endDrag()` finishes clearing `this._activeDrag` before tearing down the board.
- **Static event graph scanner & `events.bind(this)`.** Current `slice docs generate events` / `slice types generate` tracks both direct `slice.events.*` calls and `slice.events.bind(this)` (chained, local `const`, and `this.*` fields). On older CLI versions that only scanned direct `.events.subscribe(...)` calls, prefer `slice.events.subscribe(name, cb, { component: this })` when static graph coverage is needed.

---

## Anti-patterns checklist (for code review)

- [ ] DOM query **before** `attachTemplate` in the constructor → move after it
- [ ] Pattern B setter render helper without `?.()` → add it (or switch to Pattern A)
- [ ] Missing `await` before `slice.build` → add it
- [ ] `innerHTML = ''` without prior `destroyByContainer` → add destruction
- [ ] Hardcoded hex colors in component CSS → `var(--*)`
- [ ] Event name without namespace → `domain:` prefix
- [ ] `console.log` for traces → `slice.logger`
- [ ] Manual subscribe + unsubscribe → `slice.events.bind(this)`
- [ ] `static props` holding internal state → move to `this`
- [ ] Cached route component without `update()` → implement it
- [ ] Component not in `components.js` → run `slice component list` (or edit manually)
- [ ] Missing `slice.attachTemplate(this)` → renders empty
- [ ] Bare import (`import x from 'pkg'`) → works; just `pnpm add <pkg>` first (resolved from node_modules)
- [ ] `themeManager.enabled` without `defaultTheme` → set the default
- [ ] `context.enabled: true` with `events.enabled: false` → `slice build` hard-fails (context reactivity runs through EventManager); enable events
- [ ] Vendored file imported by absolute path but not under `src/public/` → move it there
- [ ] Calling `init()` after `slice.build` → already ran; remove (make `init()` idempotent)
- [ ] `setState` with a **partial** object → use `(prev) => ({ ...prev, … })` to merge
- [ ] Interactive component wrapped in `<label>` → use a `<div>` (double-click bug)
- [ ] Inner pane grows the page instead of scrolling → constrain grid/flex (`minmax(0,1fr)` + `min-height:0`) and give custom-element wrappers `display:block; height:100%`
- [ ] Behavior/API changed but component `README.md` or category `AGENTS.md` still says the old thing → update them
- [ ] Event contract changed but `docs/events/` is stale → run `slice docs generate events`
- [ ] `components.js` or an AGENTS inventory was hand-edited → run `slice docs generate agents`
- [ ] Generated docs look wrong after a build → run `slice docs check`, then `slice docs generate`
- [ ] `*.view.js` / DOM-building sibling `.js` file inside a component folder → convert to a real Slice Visual component via `slice component create`
- [ ] `innerHTML = \`...\${userInput}\`` without `HtmlService.sanitize` → use `textContent` for plain text or `HtmlService` for rich HTML
- [ ] `.isConnected` check inside `MultiRoute` `update()` → use `child.parentElement === container`
- [ ] Raw `<dialog>`, `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>`, or `window.confirm/prompt` in app views → run `scripts/audit-native-elements.mjs` and prefer official registry components
- [ ] `title="..."` alongside `data-tooltip="..."` → remove `title`, keep `data-tooltip` + `aria-label`
- [ ] `DragDropService` nodes not detached in `beforeDestroy()` or synchronous destructive rebuild inside `onDrop` → call `dnd.detach(node)` and defer rebuilds with `queueMicrotask`
- [ ] All app surfaces (public, auth, workspace, admin) stuffed into one giant `AppShell` → split into per-surface shells in `routes.js` sharing a `Providers` singleton Service
- [ ] Silent app-side hack working around a bug or missing generic prop in `Visual/` or `Service/` → tell the user they own those files, offer a direct local fix (tagged `// slice-local:`) vs wrapper, and optionally draft an upstream PR via `scripts/contribute.mjs draft`

### Documentation drift

The static event graph and the AGENTS inventories are generated. If event docs show spec/test files,
the CLI is older than the filter: update it and run `slice docs generate events`. The graph excludes
`*.spec.js`, `*.test.js`, `*.generated.js`, `src/public/` and `src/bundles/`; anything else that
appears as an emitter is application code.

`slice docs check` is the read-only gate. `slice dev` regenerates; `slice build` checks projects
that have the scaffold. Never hand-edit `components.js`, `docs/events/*` or `*.generated.d.ts`.

---

## Logger (`slice.logger`) & Runtime Introspection (`slice.inspect()`)

In-memory buffer routed to the console and custom transports by level filters. No-op when `logger.enabled: false`.

| Method | Notes |
| --- | --- |
| `info` / `warn` / `error` / `debug` `(id, msg, errorOrMeta?, meta?)` | Structured `meta` + optional `Error`; `logInfo`/`logWarning`/`logError` remain as deprecated aliases |
| `scope(this)` / `child(id)` | Returns a bound logger (`info`/`warn`/`error`/`debug`/`time`/`timeEnd`) |
| `time(id, label)` / `timeEnd(id, label, meta?)` | Measures elapsed ms and logs `durationMs` at `debug` level (`time()` returns an `end(meta?)` closure) |
| `addTransport(fn \| { name?, minLevel?, write })` / `removeTransport(name)` | Pluggable log sinks (e.g. Sentry/telemetry/test sinks) with failure isolation |
| `exportLogs({ format?, level?, component?, category?, limit? })` | Exports redacted `'json'` or `'text'` logs (redacts `token`, `password`, `secret`, `apiKey`, `authorization`, `cookie`, etc.) |
| `getLogs()` / `clearLogs()` / `getLogsByLogType` / `getLogsByComponent` / `getLogsByComponentCategory` | Buffer queries (every entry records `route` and classifies framework managers under `Structural`) |
| `slice.inspect(options?)` | Read-only, JSON-serializable runtime snapshot (`ready`, `route`, `theme`, `locale`, `components` incl. `orphans`, redacted `contexts`, `recentErrors`, optional `includeTree`/`includeLogs`/`includeEvents`) |

The buffer is always built even when console output is filtered (capped at 1,000 entries in memory, oldest dropped first), so `getLogs()`, `exportLogs()`, and `slice.inspect()` work for post-mortems and agentic debugging. `showLogs.console` accepts both `warning` and `warn`, `LogViewer` renders expandable `meta` JSON and a **Copy JSON** button, and `clearLogs()` updates live `LogViewer` subscribers.

---

## Debugger & debug panels

All runtime panels (Component Inspector, Events, Context, Leak Inspector, Translator, LogViewer, and the unified **DevDock** `<slice-dev-dock>`) are **automatically skipped in production builds** (`slice.isProduction()`), support focus-to-front stacking above app overlays, follow Light/Dark/custom themes via `color-mix`, and use `event.code` shortcuts so `Alt+Shift+*` works across macOS and non-Latin keyboard layouts.

**Unified DevDock** (`alt+shift+d`, config `debugger.dock: { enabled, shortcut, position }`): auto-mounted in dev whenever any panel is enabled (set `debugger.dock.enabled: false` to opt out). Displays a compact pill with active route + live error/orphan counts, one-click toggles for every enabled panel, and a **Copy Inspect JSON** button exporting redacted `slice.inspect()`. In dev mode, the server also exposes a localhost-only `GET /@slice-inspect` SSE bridge (consumed by `slice_inspect_runtime` in `slicejs-mcp`; returns `404` in production).

**Component inspector** (`debugger: { enabled: true, click: "right" }`): click a component to open a draggable, minimizable panel.
- **Props tab** — all `static props` with current values, **editable** (edit → setter fires → UI updates live). String/number/boolean inline; array/object/function open a full-viewport modal editor (syntax-validated without executing user code on keystroke). Fastest way to test "does my setter update the UI?".
- **Info tab** — `sliceId`, class, category, connected status, child count.

**Events panel** — `alt+shift+e` (config `events.ui`). Opening via shortcut or API starts recording automatically; shows live subscriptions (event → components), emit counts, registry graph, and recent emits. Closing stops recording. Use for "listener not firing" / "firing twice".

**Context panel** — `alt+shift+c` (config `context.ui`). Registered contexts + live JSON state previews; reacts in real time to `setState`, `patch`, `create`, and `destroy` (`context:__destroyed`). Use for "watcher not firing" / "persisted state lost on refresh".

**Leak Inspector** — `alt+shift+k` (config `debugger.leakInspector`, dev-only, 3.4.4+). Lists components registered but **detached** from the DOM (the `innerHTML=''`-without-`destroyComponent` leak), with retain chain + a per-row destroy probe, and a `growing ▲` trend when `activeComponents` accumulates across navigations. Cached `Route`/`MultiRoute` views are excluded; mark your own off-DOM caches via `slice.controller.registerLeakExclusion(fn)` or `component.__sliceCached = true`. Programmatic: `slice.controller.findOrphans()`.

---

## Diagnostic checklist

| Symptom | First thing to try |
| --- | --- |
| Component doesn't render | Console for `logError`; is it in `components.js`? path/category correct? `attachTemplate` called? |
| Prop not applied | Right-click → Props tab. Value present? Then the bug is in your setter |
| Setter fires, UI doesn't update | Is `this.$x` defined when the setter runs? (Pattern B → add `?.()` + render in init) |
| Memory keeps climbing | Leak Inspector (`alt+shift+k`) / `slice.controller.findOrphans()` — orphans? `growing ▲` trend? Missing `destroyByContainer`? |
| Listener not firing / fires twice | Events panel (`alt+shift+e`) — subscribed? Re-subscribed in `update()` without `bind`? |
| State lost on refresh | Context panel (`alt+shift+c`) — `persist: true`? Check localStorage |
| `slice.build` returns null | Not in `components.js`; wrong path; Structural; class throws on import (check `slice.logger`); name not a string |
| Console spammed in prod | Tighten `logger.showLogs.console` |
| Anything structural off | `slice doctor` |

Common lifecycle bugs map: `Cannot read 'querySelector' of null` → query ran before `attachTemplate`. `X is not a function` on default → Pattern B setter missing `?.()`. Stale data after back-navigation → no `update()`. Subscription fires twice after revisit → re-subscribed in `update()` instead of `init()`/`bind`.

---

## Testing & official app-ready contract (Testing Trophy)

For complete copy-pasteable snippets, layer decision matrix, and the anti-flake checklist, read **`references/testing.md`**. Slice follows the **Testing Trophy** — prioritizing **Integration** and **E2E** tests alongside lightweight **Unit** tests and static checks (`slice doctor && slice lint && slice typecheck`):

1. **Unit tests (`node:test` / Vitest, ~1 ms):** keep domain logic, mappers, validators, and DOM-free `Service/` classes as plain ESM and import them directly.
2. **Integration tests — Mode A: Fast Node Fake-DOM (`slicejs-web-framework/testing/env`):**
   - `const env = await createSliceTestEnv({ projectRoot, contexts?, locales?, locale?, route?, dom?: 'auto' | 'happy-dom' | 'jsdom' | 'lite', customComponents?, fetch? })`
   - Boots real `Controller`, `EventManager`, `ContextManager`, `Translator`, `StylesManager`, and `Logger` with disk-backed loading of `/Components/**`, `/sliceConfig.json`, and `/locales/**` (zero Express server, zero browser startup).
   - `dom: 'auto'` tries `happy-dom` -> `jsdom` -> built-in zero-dependency `'lite'` DOM shim.
   - Helpers: `env.render(name, props, { providers, contexts })`, `env.click(el)`, `env.input(el, val)`, `env.fireEvent(el, type, init)`, `env.setRoute(path)`, `env.setLocale(locale)`, `env.inspect()`, `env.assertNoOrphans()`, `env.assertNoErrors()`, `await env.cleanup()`.
   - **Fake-DOM limits:** never rely on fake DOM for CSS layout, `getBoundingClientRect()`, `ResizeObserver`, real focus trapping, or visual regression — use Mode B or E2E for those.
3. **Integration tests — Mode B: Real-Browser Component Harness (`slicejs-web-framework/testing/playwright`):**
   - `const test = createSlicePlaywrightTest(baseTest, { projectRoot, assertNoLeaks: true, assertNoErrors: true })`
   - Gives every Playwright test an isolated `mount(componentName, props, { providers, contexts, theme, locale })` fixture running against a worker-scoped harness server (`/@slice-test-harness`) in real Chromium, with `setProps()`, `update()`, `inspect()`, `destroy()`, and automatic teardown leak + error assertions.
   - Lower-level building blocks `startSliceHarnessServer()` and `mountComponent()` are also exported when composing custom suites.
4. **E2E tests (`slicejs-web-framework/testing` + Playwright):**
   - **App-ready lifecycle:** `window.__SLICE_APP_READY__` (Promise), `slice.isAppReady` (boolean), `slice.appReadyError`, `slice.whenReady()`, and `slice.router.whenIdle()` settle only after initial route rendering and `init()` complete.
   - `waitForSliceApp(page, { timeout, allowError })` — awaits `window.__SLICE_APP_READY__` + `slice.router.whenIdle()` and surfaces `appReadyError` automatically (never use `waitForTimeout` sleeps).
   - `waitForRoute(page, expectedPath, { timeout })` — awaits a deterministic route match (string or RegExp) + `slice.router.whenIdle()`.
   - `assertNoMemoryLeaks(page, { allowOrphans })` — fails if `slice.inspect().components.orphans` is non-empty.
   - `assertNoRuntimeErrors(page, { allowReadyError })` — fails if `slice.inspect().recentErrors` or `appReadyError` is non-empty.
   - `mountInHarness(componentName, props, { container, providers })` — in-page helper for mounting an isolated component inside an existing browser page.
- **Early `<head>` anti-FOUC theme boot:** default `src/App/index.html` pre-loads the persisted theme synchronously in `<head>` (sanitized with `/^[A-Za-z0-9_-]+$/`) and `ThemeManager` cleans up the boot `<link>` after hydration so there is no light/dark flash on reload.
- Adding a test runner or optional DOM peer (`@playwright/test`, `happy-dom`, `vitest`) is a **dependency change** → needs the user's confirmation and the package-manager workflow (`pnpm add -D ...`), never a manual `package.json` edit.
