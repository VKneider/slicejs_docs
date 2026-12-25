---
title: Services
route: /Documentation/Service
navLabel: Services
section: Components
group: Component Model
order: 50
description: Service components for shared logic and data.
component: ServiceDocumentation
tags: [services, fetch, state]
---

# Services

## Overview
Services centralize logic and data access. They can cache results, encapsulate API calls,
and integrate with EventManager or ContextManager.

Services are created with `slice.build()` like other components, but they do not render UI.

## Built-in Services
| Service | Purpose | Notes |
| --- | --- | --- |
| `FetchManager` | HTTP requests with loading, timeout, and optional caching | Uses `Loading` component automatically. |
| `IndexedDbManager` | IndexedDB CRUD helpers | Creates store with `keyPath: 'id'`. |
| `StorageService` | Namespaced `localStorage`/`sessionStorage` wrapper with TTL and `watch()` | Replaces the removed `LocalStorageManager`. |
| `Link` | SPA navigation anchor | Calls `slice.router.navigate`. |

## Using a Service
```javascript title="Access via slice shortcut"
const dataService = await slice.build('FetchManager', {
  baseUrl: 'https://api.myapp.com/v1',
  sliceId: 'data-service'
});

export default class ProductList extends HTMLElement {
  async init() {
    this.dataService = slice.getComponent('data-service');
    await this.loadProducts();
  }
}
```

## Service Singleton Pattern (sliceId)
Use a stable `sliceId` to create a shared service instance and retrieve it from any component.

```javascript title="Singleton service setup"
const audioService = await slice.build('AudioService', {
  sliceId: 'imposter-audio-service'
});

export default class GameScreen extends HTMLElement {
  async init() {
    this.audioService = slice.getComponent('imposter-audio-service');
  }
}
```

:::tip
Use `sliceId` when you need a single instance across routes or screens.
:::

:::warning
Do not store service instances or functions in `slice.context`. Persist only serializable state.
:::

## Where services live and how to share them
Most services are **app-lifetime singletons**. Where to build them, how to share one instance, the
`singleton: true` get-or-create shortcut, Provider Services for global UI, and the cleanup contract
all live in one canonical place:

Next: **[Service Patterns](/Documentation/Architecture/Service-Patterns)**

In short: build app-wide singletons **once** (a composition-root Service) and recover them with
`slice.getComponent(name)`; reach for `slice.build('X', { singleton: true })` (Service only) when a
service can be built from more than one entry point.

## FetchManager API
| Method | Signature | Returns | Notes |
| --- | --- | --- | --- |
| `request` | `(method, data, endpoint, onSuccess, onError, refetchOnError=false, requestOptions={})` | `Promise<any>` | Returns JSON response. Caches last response if enabled. |
| `enableCache` | `()` | `void` | Enables in-memory cache. |
| `disableCache` | `()` | `void` | Disables cache. |
| `setDefaultHeaders` | `(headers)` | `void` | Merges default headers into requests. |

## IndexedDbManager API
| Method | Signature | Returns | Notes |
| --- | --- | --- | --- |
| `openDatabase` | `()` | `Promise<IDBDatabase>` | Opens or creates database. |
| `closeDatabase` | `()` | `void` | Closes the connection. |
| `addItem` | `(item)` | `Promise<number>` | Returns new key. |
| `updateItem` | `(item)` | `Promise<number>` | Returns key. |
| `getItem` | `(id)` | `Promise<any>` | Gets item by id. |
| `deleteItem` | `(id)` | `Promise<void>` | Deletes item by id. |
| `getAllItems` | `()` | `Promise<any[]>` | Returns all items. |
| `clearItems` | `()` | `Promise<void>` | Clears store. |

## StorageService API
| Method | Signature | Returns | Notes |
| --- | --- | --- | --- |
| `get` | `(key, fallback = null)` | parsed value or `fallback` | Reads JSON value (returns `fallback` if missing or expired). |
| `set` | `(key, value, { ttl } = {})` | `boolean` | Stores JSON value with optional TTL in milliseconds. |
| `remove` | `(key)` | `boolean` | Removes one key from the configured namespace. |
| `clear` | `()` | `boolean` | Clears only keys inside this service's namespace. |
| `watch` | `(key, callback)` | `() => void` | Observes same-tab and cross-tab changes; returns unsubscribe function. |

## Link API
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `path` | `string` | `'#'` | Route path to navigate. |
| `classes` | `string` | `''` | CSS classes for the anchor. |
| `text` | `string` | `''` | Anchor text. |

```javascript title="Link usage"
const link = await slice.build('Link', {
  path: '/account',
  classes: 'nav-link',
  text: 'Account'
});

nav.appendChild(link);
```

## Best Practices
Use `sliceId` when you need global access to a service instance.

Pair services with EventManager for notifications or ContextManager for shared state.

## Gotchas
