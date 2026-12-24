---
title: Quick API Reference
route: /Documentation/API-Reference
navLabel: API Reference
section: Reference
group: ''
order: 10
description: Every public slice.* method at a glance — build, props, cleanup, router, context, events, logger, env.
component: ApiReferenceDocumentation
tags: [api, reference]
---

# Quick API Reference

The public `slice.*` surface in one page. Each section links to its full guide. Method names use
`arg?` for optional arguments and `→` for the return.

## Components & props
| Method | Signature | Purpose |
| --- | --- | --- |
| `slice.build` | `build(name, props?, options?) → Promise<instance>` | Build and register a component; resolves to `null` on error unless `options.fallback` or `options.throwOnError: true` is passed. `props.singleton: true` get-or-creates a Service. |
| `slice.onError` | `onError((info) => …) → () => void` | Subscribe to structured build/update/event failures (`{ error, phase, componentName, sliceId, route }`). Returns an unsubscribe function. |
| `slice.whenReady` | `whenReady() → Promise<Slice>` | Resolves once both the Slice runtime and initial route have mounted (also exposed as `window.__SLICE_APP_READY__` and `slice.isAppReady`). |
| `slice.inspect` | `inspect(options?) → SliceInspectSnapshot` | Read-only, JSON-serializable runtime snapshot (`ready`, `route`, `theme`, `locale`, `components` incl. `orphans`, redacted `contexts`, `recentErrors`, optional `tree`/`recentLogs`/`recentEvents`). |
| `slice.getComponent` | `getComponent(sliceId) → instance` | Get a registered instance by `sliceId` (`undefined` if none). |
| `slice.setComponentProps` | `setComponentProps(component, props) → void` | Apply props. Auto-detects **build** (applies defaults + validates) vs **refresh** (patch in place, no defaults). |
| `slice.isComponentAlive` | `isComponentAlive(component) → boolean` | `true` while it's the live registered instance; `false` once destroyed or replaced. |
| `slice.attachTemplate` | `attachTemplate(component) → void` | Inject the component's `.html`. The DOM is only queryable after this. |

See [Component Anatomy](/Documentation/Component-Anatomy) and
[The build method](/Documentation/The-build-method).

**Reserved props** (stripped before your setters run): `id` (HTML id), `sliceId` (registry id,
auto-generated if omitted), `singleton` (Service-only get-or-create).

## Cleanup
| Method | Signature | Purpose |
| --- | --- | --- |
| `slice.controller.destroyComponent` | `destroyComponent(target) → number` | Destroy one or many and their children; `target` is a `sliceId`, an element, or an array. Returns the count. |
| `slice.controller.destroyByContainer` | `destroyByContainer(container) → number` | Destroy every Slice component nested in a DOM node. |
| `slice.controller.destroyByPattern` | `destroyByPattern(pattern) → number` | Destroy components whose `sliceId` matches a string/RegExp. |

Destroying runs `beforeDestroy()` and cleans the registry — see [Common Gotchas](/Documentation/Common-Gotchas).

## Router
| Method | Signature | Purpose |
| --- | --- | --- |
| `slice.router.navigate` | `navigate(path, options?) → Promise<void>` | Navigate; `options.replace: true` uses history replace. |
| `slice.router.start` | `start() → Promise<void>` | Start the router and load the first route (auto-starts otherwise). |
| `slice.router.whenIdle` | `whenIdle() → Promise<void>` | Resolves once all in-flight navigations and microtask renders settle. |
| `slice.router.beforeEach` | `beforeEach((to, from, next) => …, options?) → () => void` | Composable guard before each navigation; supports `next(...)` or returning `false`/`'/path'`/`{ path, replace }`. Pass `{ component }` for auto-cleanup. |
| `slice.router.beforeLeave` | `beforeLeave((to, from, next) => …, options?) → () => void` | Composable guard before leaving the current route (e.g., unsaved forms). Cancels `navigate()` and `popstate`. |
| `slice.router.afterEach` | `afterEach((to, from) => …, options?) → () => void` | Composable observer after navigation (cannot block). |
| `slice.router.getChildRoutes` | `getChildRoutes(parentPath) → Route[]` | Read normalized child routes from `routes.js` for App Shell / `MultiRoute`. |

Route params use `${param}` (not `:param`); each captures **one** segment and arrives as a string.
See [Routing](/Documentation/Routing) and [Route Guards](/Documentation/Routing/Guards).

Components read the current page from the shortcuts, never from `window.location`:

| Shortcut | Equivalent | Purpose |
| --- | --- | --- |
| `slice.path` | `slice.router.path` | The app path, without locale or query. |
| `slice.href(path)` | `slice.router.href(path)` | The URL for an `<a>`, with the locale when `routing` is on. |

## Translator
| Method | Signature | Purpose |
| --- | --- | --- |
| `slice.t` | `t(key, params?) → string` | Translate a key (shortcut of `slice.translator.t`). |
| `slice.translator.setLocale` | `setLocale(locale) → Promise<string>` | Load and switch; updates `<html lang\|dir>`, `data-t`, marker props and route metadata. |
| `slice.translator.ref` | `key(key, params?) → TranslationRef` | Pass a key as a prop; the framework resolves it and re-assigns it on a locale change. |
| `slice.translator.watch` | `watch(component, cb) → () => void` | Run `cb(locale, previous)` on every change, for text outside the DOM. |
| `slice.translator.add` | `add(locale, messages, { defaults }) → void` | Merge messages at runtime; `defaults` never overrides the app's dictionaries. |
| `slice.translator.setShowKeys` | `setShowKeys(enabled) → boolean` | Debugger: `t()` returns keys instead of texts and the document re-renders. |
| `slice.translator.format.*` | `number / currency / percent / date / time / relative / list` | Locale-aware `Intl` formatting. |

See [Translating an app](/Documentation/Translator).

## Context (shared state)
| Method | Signature | Purpose |
| --- | --- | --- |
| `slice.context.create` | `create(name, initialState?, options?) → boolean` | Create a context; supports `persist`, `storage` (`'local' \| 'session'`), `merge`, `version`/`migrate`, `pick`/`omit`, `syncTabs`. |
| `slice.context.getState` | `getState(name) → state` | Read the whole state. |
| `slice.context.setState` | `setState(name, updater) → void` | Replace state, or pass `(prev) => next`. |
| `slice.context.patch` | `patch(name, partial) → void` | Shallow-merge a partial (keeps the rest). |
| `slice.context.reset` | `reset(name) → boolean` | Restore `initialState` and notify watchers. |
| `slice.context.batch` | `batch(fn) → T` | Coalesce multiple updates so watchers fire once per context. |
| `slice.context.watch` | `watch(name, component, cb, selector?) → id` | React to changes; auto-cleaned on destroy. `selector` narrows what re-runs the callback. |
| `slice.context.use` | `use(name) → { get, set, patch, reset, watch, bind, has, destroy }` | Bound API for one context. `.bind()` watches **and** fires once with the current value. |

See [ContextManager](/Documentation/Structural/ContextManager) and
[Context vs Events](/Documentation/Structural/Context-vs-Events).

## Events (pub/sub)
| Method | Signature | Purpose |
| --- | --- | --- |
| `slice.events.subscribe` | `subscribe(event, cb, options?) → id` | Run `cb` on every emit. Pass `options.component` for auto-cleanup. |
| `slice.events.subscribeOnce` | `subscribeOnce(event, cb, options?) → id` | Fire once, then auto-unsubscribe. |
| `slice.events.unsubscribe` | `unsubscribe(event, id) → boolean` | Remove a subscription by id. |
| `slice.events.emit` | `emit(event, ...args) → void` | Fire an event to all subscribers. |
| `slice.events.waitFor` | `waitFor(event, options?) → Promise<any>` | Await the next matching emit (`{ timeout?, filter?, component? }`). |
| `slice.events.bind` | `bind(component) → { subscribe, subscribeOnce, unsubscribe, waitFor, emit, register }` | Component-bound API; subscriptions auto-clean on destroy. |

See [EventManager](/Documentation/Structural/EventManager).

## Logger
| Method | Signature | Purpose |
| --- | --- | --- |
| `slice.logger.error` | `error(sliceId, message, errorOrMeta?, meta?) → Log \| null` | Log an error with optional `Error` and/or structured `meta`. |
| `slice.logger.warn` | `warn(sliceId, message, errorOrMeta?, meta?) → Log \| null` | Log a warning with optional `Error` and/or `meta`. |
| `slice.logger.info` | `info(sliceId, message, errorOrMeta?, meta?) → Log \| null` | Log info with optional `meta`. |
| `slice.logger.debug` | `debug(sliceId, message, errorOrMeta?, meta?) → Log \| null` | Log debug detail with optional `meta`. |
| `slice.logger.scope` | `scope(componentOrId) → ScopedLogger` | Component-bound logger (`error`/`warn`/`info`/`debug`/`time`/`timeEnd`). Alias: `child()`. |
| `slice.logger.time` | `time(sliceId, label) → (meta?) => number \| null` | Start a named timer; returns `end(meta?)` (or call `timeEnd(sliceId, label, meta?)`). |
| `slice.logger.addTransport` | `addTransport(fn \| { name?, minLevel?, write }) → () => boolean` | Register a custom log sink (remove via returned function or `removeTransport(name)`). |
| `slice.logger.exportLogs` | `exportLogs(options?) → string` | Export redacted `'json'` or `'text'` logs filtered by level/component/category/limit. |

The old `logError` / `logWarning` / `logInfo` names still work but are **deprecated** — prefer
`error` / `warn` / `info`. See [Logger](/Documentation/Structural/Logger).

## Testing helpers (`slicejs-web-framework/testing`, `/testing/env`, `/testing/playwright`)
| Entrypoint / Helper | Signature | Purpose |
| --- | --- | --- |
| `waitForSliceApp` | `waitForSliceApp(page, options?) → Promise<void>` | Await `window.__SLICE_APP_READY__` and `slice.router.whenIdle()` in Playwright E2E tests. |
| `waitForRoute` | `waitForRoute(page, expectedPath, options?) → Promise<void>` | Await deterministic route match (string or RegExp) + router idle. |
| `assertNoMemoryLeaks` | `assertNoMemoryLeaks(page, options?) → Promise<void>` | Fail the test if `slice.inspect().components.orphans` is non-empty. |
| `assertNoRuntimeErrors` | `assertNoRuntimeErrors(page, options?) → Promise<void>` | Fail the test if `slice.inspect().recentErrors` or `appReadyError` is non-empty. |
| `mountInHarness` | `mountInHarness(componentName, props?, options?) → Promise<Harness>` | Boot singleton Providers and mount an isolated component inside a browser page. |
| `createSliceTestEnv` (`/testing/env`) | `createSliceTestEnv(options?) → Promise<SliceTestEnv>` | Fast Node multi-component integration environment (`dom: 'auto' \| 'happy-dom' \| 'jsdom' \| 'lite'`, disk-backed `/Components/**` + `customComponents`, `render`, `click`, `input`, `fireEvent`, `setRoute`, `setLocale`, `assertNoOrphans`, `assertNoErrors`, `cleanup`). |
| `createSlicePlaywrightTest` (`/testing/playwright`) | `createSlicePlaywrightTest(baseTest, options?) → PlaywrightTest` | Extend Playwright `test` with a worker-scoped harness server + `mount()` fixture and automatic leak/error teardown assertions. |
| `mountComponent` (`/testing/playwright`) | `mountComponent(page, baseURL, name, props?, options?) → Promise<MountedComponent>` | Mount an isolated Visual component + singleton `providers` + `contexts`/`theme`/`locale` in real Chromium with `setProps`, `update`, `inspect`, and `destroy`. |
| `startSliceHarnessServer` (`/testing/playwright`) | `startSliceHarnessServer(options) → Promise<HarnessServer>` | Boot a lightweight ephemeral Slice dev server serving an isolated component harness page (`/@slice-test-harness`). |

## Environment & theme
| Method | Signature | Purpose |
| --- | --- | --- |
| `slice.getEnv` | `getEnv(name, fallback?) → string` | Read one `SLICE_PUBLIC_*` variable. |
| `slice.env.bool` | `env.bool(name, fallback?) → boolean` | Parse `1/true/yes/on` as `true`. |
| `slice.env.int` | `env.int(name, fallback?) → number` | Parse an integer (fallback on `NaN`). |
| `slice.env.list` | `env.list(name, fallback?) → string[]` | Split a CSV, trimmed. |
| `slice.env.has` | `env.has(name) → boolean` | Whether the variable is set. |
| `slice.setTheme` | `setTheme(name) → Promise<void>` | Apply a theme. |
| `slice.theme` | `theme → string` | Current theme name. |
| `slice.isProduction` | `isProduction() → boolean` | Runtime mode (reliable after `init()`). |

See [Environment Variables](/Documentation/Configuration/environment-variables) and
[Themes](/Documentation/Themes).
