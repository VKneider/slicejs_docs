---
title: Slice Routing
route: /Documentation/Routing
navLabel: Routing
section: State & Routing
group: ''
order: 10
description: Router setup, navigation, and guards.
component: RoutingDocumentation
tags: [routing, router, guards]
---

# Slice Routing

## Overview
Slice Router handles client-side navigation, route parameters, nested routes, and route containers.
It auto-starts shortly after initialization, but you should call `start()` manually when you use
guards to ensure your guard logic runs before the first navigation.

Routing is driven by a `routes.js` file and a runtime router available at `slice.router`.

Path matching is **case-insensitive**: `/About` resolves to a route declared as `/about`. This
applies to both static and `${param}` routes, and to `MultiRoute` containers. Captured parameter
values keep their original case (for example `${id}` in `/User/AB12` is `AB12`).

## Router API
| Method | Signature | Returns | Notes |
| --- | --- | --- | --- |
| `start` | `() => Promise<void>` | `Promise<void>` | Starts routing immediately. Recommended when registering guards. |
| `navigate` | `(path, options?)` | `Promise<void>` | Deterministic microtask-coalesced navigation (cancels superseded in-flight renders). Pass `{ replace: true }` to replace history and `{ locale }` to switch language. |
| `whenIdle` | `() => Promise<void>` | `Promise<void>` | Resolves once the active navigation and any pending coalesced navigation finish. |
| `getChildRoutes` | `(parentPath) => Array<Route>` | `Array<Route>` | Returns normalized child routes declared under `parentPath` in `routes.js` (including index routes with `path: ''`). Used by `MultiRoute({ parentPath })`. |
| `href` | `(path, { locale? }?) => string` | `string` | The URL to render in an `<a>`. With `translator.localePrefix` it carries the locale (`/pricing` → `/en/pricing`); without it, the path is returned unchanged. |
| `path` | getter | `string` | The app path the router is showing, without locale or query. Use it instead of `window.location.pathname`. |
| `beforeEach` | `(guard, { component? }?)` | `() => boolean` | Registers a composable pre-navigation guard; returns an unsubscribe function and auto-cleans when `component` is destroyed. |
| `beforeLeave` | `(guard, { component? }?)` | `() => boolean` | Runs before leaving the current route (including browser Back/Forward); ideal for unsaved-changes prompts. |
| `afterEach` | `(guard, { component? }?)` | `() => boolean` | Runs after navigation finishes; returns an unsubscribe function. |

`slice.path` and `slice.href(path)` are the shortcuts at the `slice` level: components use those
instead of `window.location.pathname` and of a per-component helper.

## Route Configuration
```javascript title="routes.js"
const routes = [
  {
    path: '/',
    component: 'AppShell',
    errorComponent: 'RouteErrorView',
    children: [
      { path: '', component: 'HomeSection' },
      { path: '/about', component: 'AboutSection' },
      { path: '/user/${id}', component: 'UserProfile', metadata: { private: true } }
    ]
  },
  { path: '/404', component: 'NotFound' }
];

export default routes;
```

### Route Definition Fields
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `path` | `string` | yes | Supports dynamic params using `${param}` and index child routes with `path: ''`. |
| `component` | `string` | yes | Component name from `components.js`. |
| `children` | `Array<Route>` | no | Nested routes inherit parent path and feed `MultiRoute({ parentPath })` automatically. |
| `errorComponent` | `string` | no | Fallback Visual component rendered if this route fails to build or initialize (receives `{ error, route, retry }`). |
| `metadata` | `object` | no | Arbitrary data for guards and UI. `title`/`titleKey` and `description`/`descriptionKey` are read by the router (see below). |

### Route metadata and the document title
`metadata` is free-form. The router reads these fields on every navigation, including the first one:

| Field | Effect |
| --- | --- |
| `title` | `document.title`, literal |
| `titleKey` | a dictionary key; with the translator on it wins over `title` |
| `titlePrefix` / `titleSuffix` | per-route text before/after the title (separator is part of the string); defaults to `router.titlePrefix` / `router.titleSuffix`, `false` disables them |
| `description` / `descriptionKey` | the `meta[name="description"]` content, same rules |

The product name belongs in the config, not in every route:

```json title="src/sliceConfig.json"
"router": {
  "titleSuffix": " · Acme"
}
```

A route with `metadata: { titleKey: 'pricing.title' }` renders `Precios · Acme` in Spanish and
`Pricing · Acme` in English. `titlePrefix` is the mirror (`"Acme · "`), and both compose as
`prefix + title + suffix`; only one, both or neither are valid. The separator is part of the string.

`titleKey` wins over `title` when the translator is enabled. With it disabled the key is shown as the
title and the router logs one warning per key, so an untranslated page is visible instead of silently
wrong. The server reads the same `router.titlePrefix/titleSuffix` when it prerenders, so the tab title
does not change after hydration.

It only writes what the route declares: a route without a title keeps whatever the server sent, so a
prerendered page is never downgraded. `canonical` and `robots` are never written from the client —
crawlers do not run JavaScript. A `router:change` listener still wins, because the metadata is applied
before the event. Opt out with `router.updateTitles: false` in `sliceConfig.json`.

See [SEO and Share Cards](/Documentation/Architecture/SEO) for the server half of the same metadata.

## Route Info Object
Guards and route events receive `to` and `from` objects created by the router.

| Field | Type | Notes |
| --- | --- | --- |
| `path` | `string` | The app path, without a locale prefix: `/pricing`. |
| `component` | `string` | Component for the route (parent if nested). |
| `params` | `object` | Dynamic params from `${param}` patterns. |
| `query` | `object` | Parsed query string values. |
| `metadata` | `object` | Route metadata from config. |
| `locale` | `string \| null` | The locale of this navigation, when `translator.localePrefix` is on. |
| `url` | `string` | What the address bar shows (`/en/pricing` with a locale prefix). |

See [Translating an app](/Documentation/Translator) for locale-in-URL routing.

## Basic Navigation
```javascript title="Navigate programmatically"
await slice.router.navigate('/about');

// Replace the current history entry instead of pushing a new one:
await slice.router.navigate('/login', { replace: true });
```

## Route Containers
Slice provides two route container components:

- `slice-route` for a single path
- `slice-multi-route` for a list of routes

They cache components and call `update()` when a cached component is reused.

On cached revisit, both `Router.handleRoute()` and `MultiRoute` keep the current view on screen while `await update()` runs, swap atomically with `replaceChildren()` (avoiding blank frames and redundant mutations when the same view stays active), and deliver fresh route `params` consistently via `props.params` as well as `slice.setComponentProps()` for Pattern A components declaring `params` in `static props`.

:::warning
`routes.js` is the **single source of truth** for the Router. Containers do **not** register their
paths with the Router — they only choose which component to show for the current URL. So every path
a `Route`/`MultiRoute` can show must also exist in `routes.js` (in the App Shell pattern it maps to
the shell). Otherwise a direct load, refresh, or deep-link to that URL resolves before the container
mounts and falls through to `/404`.
:::

```javascript title="Route container"
const route = await slice.build('Route', {
  path: '/settings',
  component: 'SettingsPage'
});

someContainer.appendChild(route);
```

```javascript title="MultiRoute reading children directly from routes.js (recommended)"
// Resolves children of '/' from src/routes.js via slice.router.getChildRoutes('/')
// No duplicated route table, and `slice build` bundles each child route lazily.
const multi = await slice.build('MultiRoute', {
  parentPath: '/'
});

someContainer.appendChild(multi);
```

```javascript title="MultiRoute with an explicit routes array"
const multi = await slice.build('MultiRoute', {
  routes: [
    { path: '/account', component: 'AccountPage' },
    { path: '/billing', component: 'BillingPage' }
  ]
});

someContainer.appendChild(multi);
```

## Guards, Scroll Restoration & View Transitions
Guards are **composable** (multiple `beforeEach`, `beforeLeave`, and `afterEach` handlers run in registration order), accept return values (`false`, `'/login'`, `{ path: '/login', replace: true }`) or `next()`, return an unsubscribe function, and support `{ component: this }` for automatic cleanup on destroy. See [Router Guards](/Documentation/Routing/Guards) for the full guide.

```javascript title="Composable beforeEach, beforeLeave, and afterEach"
const stopAuth = slice.router.beforeEach(async (to) => {
  if (to.metadata?.private && !isAuthenticated()) {
    return { path: '/login', replace: true };
  }
});

// Auto-cleaned when the editor component is destroyed:
slice.router.beforeLeave(() => {
  if (this.hasUnsavedChanges) return false;
}, { component: this });

await slice.router.start();
```

Configure `router.scrollBehavior` (`'auto'` by default — restores scroll position on Back/Forward and resets to top on forward navigation; `'none'` disables it) and opt-in `router.viewTransitions: true` in `sliceConfig.json`.

## Route Change Events
The router emits two lifecycle events per navigation:

- **`router:beforeChange`** — emitted right before the new route renders, so an App Shell can sync layout classes or widths before the view swaps without a 1-frame jump.
- **`router:change`** — emitted once per navigation **after** the new route has been rendered and `afterEach` guards have run.

How you listen depends on whether EventManager is enabled — it's one or the other, **never both**:

- **`events.enabled: true`** → they go through EventManager (`slice.events`).
- **`events.enabled: false`** → they dispatch a `CustomEvent` of the same name on `window` instead.

Either way the payload is `{ to, from }`, where each is a route object shaped
`{ path, component, params, query, metadata }`:

```javascript title="Events enabled — EventManager"
slice.events.subscribe('router:beforeChange', ({ to }) => {
  shell.classList.toggle('is-wide', Boolean(to.metadata?.wide));
});

slice.events.subscribe('router:change', ({ to, from }) => {
  console.log('Route changed:', from?.path, '->', to.path);
});
```

```javascript title="Events disabled — window CustomEvent"
window.addEventListener('router:change', (e) => {
  const { to, from } = e.detail; // same { to, from } payload, under event.detail
  console.log('Route changed:', from?.path, '->', to.path);
});
```

When events are enabled, both `router:beforeChange` and `router:change` are **auto-declared** in the
[Event Registry](/Documentation/Structural/EventRegistry), so you can subscribe without
`register()`-ing them first.

Prefer the event's `to` payload over reading `slice.router.activeRoute` inside the handler.
`activeRoute` does reflect the new route by the time `router:change` fires, but the payload is the
guaranteed source and keeps your listener decoupled from router internals. If you only need the
current URL, `window.location.pathname` is always trustworthy the instant the event fires.

## Best Practices
Call `start()` after registering guards to avoid missing the first navigation.

Use metadata flags to keep guard logic declarative and centralized.

## Gotchas
:::warning
`navigate()` is async. Await it when you depend on the next route being ready.
:::

:::compare left="Slice Router" right="Express-style"
The Router matches `/orders/${id}`: the `${param}` syntax, passed to `matchPath`.
---
A `:param` is not matched, so the route never resolves and the deep link falls through to `/404`.
:::
