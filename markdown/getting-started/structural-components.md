---
title: Structural
route: /Documentation/Structural
navLabel: Structural
section: Components
group: Component Model
order: 60
description: Structural components that power Slice.js.
component: StructuralDocumentation
tags: [structural, controller, router, styles]
---

# Structural Components

## Overview
Structural components power the framework runtime. They are created by Slice.js and exposed
under `slice.*`. You do not build them directly.

## Key Components
- `slice.controller` for component lifecycle, error rollback, leak detection, and lookup
- `slice.router` for deterministic navigation, composable guards, and route containers
- `slice.logger` for structured logging, timers, transports, and redacted exports
- `slice.translator` for translations, locale, and formatting (optional)
- `slice.stylesManager` for global styles and themes (`ThemeManager`)
- `slice.events` for pub/sub (optional)
- `slice.context` for shared reactive state (optional)
- `slice.inspect()` & unified **DevDock** (`Alt+Shift+D`, dev-only) for live runtime diagnostics

## Which one?
| Need | Use | One-liner |
| --- | --- | --- |
| Build / look up / destroy components | `slice.controller` | Lifecycle, `findOrphans()`, and component registry. |
| Navigate, guards, route params | `slice.router` | `navigate()`, `whenIdle()`, `beforeEach`/`beforeLeave`, `getChildRoutes()`. |
| Structured logs & telemetry | `slice.logger` | `scope(this)`, `time`/`timeEnd`, `addTransport`, `exportLogs`. |
| Runtime introspection & diagnostics | `slice.inspect()` | JSON snapshot of route, components, orphans, redacted contexts, and errors. |
| App readiness & error hooks | `slice.whenReady()` / `slice.onError` | Official boot-ready contract and global error boundary hook. |
| Translate text and format dates/numbers | `slice.translator` | `slice.t()`, `data-t`, `t.ref()` props. |
| Shared state many components read | `slice.context` | Holds state; `patch`, `batch`, `reset`, watchers + selectors. |
| Announce "something happened" | `slice.events` | Fire-and-forget pub/sub (`bind`, `waitFor`, `register`). |
| Themes and styles | `slice.stylesManager` | `slice.setTheme(name)`, `theme:change`, `watchSystemTheme()`. |

For state vs signals see [Context vs Events](/Documentation/Structural/Context-vs-Events); for full
signatures, the [API Reference](/Documentation/API-Reference).

## Controller API
| Method | Signature | Returns | Notes |
| --- | --- | --- | --- |
| `getComponent` | `(sliceId)` | instance or undefined | Lookup by sliceId. |
| `destroyByContainer` | `(container)` | `number` | Destroys Slice components inside container. |
| `destroyByPattern` | `(pattern)` | `number` | Destroys components whose sliceId matches pattern. |

```javascript title="Destroy components safely"
const container = this.querySelector('.items');
slice.controller.destroyByContainer(container);
container.innerHTML = '';
```

## Router API
| Method | Signature | Notes |
| --- | --- | --- |
| `path` | `string` (getter) | The app path, without locale or query: `/pricing`. |
| `href` | `(path, { locale }?) → string` | The URL for an `<a>`, with the locale when `localePrefix` is on. |
| `navigate` | `(path, options?)` | Deterministic navigation. `{ replace: true }` replaces history; `{ locale: 'en' }` switches language. |
| `whenIdle` | `() → Promise<void>` | Awaits any in-flight or coalesced navigation. |
| `getChildRoutes` | `(parentPath) → Route[]` | Returns child routes declared in `routes.js` under `parentPath`. |
| `beforeEach` | `(guard, { component? }?) → unsub` | Register a composable pre-navigation guard. |
| `beforeLeave` | `(guard, { component? }?) → unsub` | Register a composable leave guard (e.g. unsaved changes). |
| `afterEach` | `(guard, { component? }?) → unsub` | Run logic after navigation. |
| `start` | `()` | Start routing immediately. |

## Styles and Themes
`slice.setTheme(themeName)` applies a theme through the StylesManager.

```javascript title="Switch themes"
await slice.setTheme('Dark');
```

## EventManager & ContextManager (Optional)
- **`slice.events`** — pub/sub (`subscribe` / `emit` / `bind`). Full guide:
  [EventManager](/Documentation/Structural/EventManager).
- **`slice.context`** — shared state (`create` / `setState` / `watch`, with selectors and optional
  persistence). Full guide: [ContextManager](/Documentation/Structural/ContextManager).

When to use which: [Context vs Events](/Documentation/Structural/Context-vs-Events). All signatures:
[API Reference](/Documentation/API-Reference).

The Events debug panel (`alt+shift+e`) shows live subscribers + an emit history; the Context panel
shows live state. See [DevTools](/Documentation/DevTools).

## Best Practices
:::tip
Use `destroyByContainer` before recreating dynamic lists to avoid leaks.
:::

:::tip
Register guards before calling `slice.router.start()`.
:::
