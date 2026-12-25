---
title: ContextManager
route: /Documentation/Structural/ContextManager
navLabel: ContextManager
section: State & Routing
group: ''
order: 50
description: Shared state with watchers, selectors, and persistence.
component: ContextManagerDocumentation
tags: [context, state, persistence]
---

# ContextManager

## Overview
ContextManager provides shared state across components with watchers and optional persistence.
It uses EventManager internally to notify watchers and supports selectors for efficient updates.

Enable it in `sliceConfig.json` to use `slice.context`.

## Enable ContextManager
```json title="sliceConfig.json"
{
  "context": { "enabled": true }
}
```

## Context UI (Optional)
You can enable the ContextManager debug panel with a keyboard shortcut.

```json title="sliceConfig.json"
{
  "context": {
    "enabled": true,
    "ui": {
      "enabled": true,
      "shortcut": "alt+shift+c"
    }
  }
}
```

The panel updates **in real time** — whenever any context changes via `setState()` or `patch()`,
the list refreshes immediately. It also detects newly created contexts (via `create()`) and
subscribes to them automatically. The refresh button is available for manual updates, but the
panel is designed to stay in sync without it.

## Core API
| Method | Signature | Returns | Notes |
| --- | --- | --- | --- |
| `create` | `(name, initialState = {}, options = {})` | `boolean` | Options include `persist`, `storage`, `storageKey`, `merge`, `version`, `migrate`, `pick`, `omit`, `syncTabs`. |
| `getState` | `(name)` | `any \| null` | Returns current state or `null` if missing. |
| `setState` | `(name, updater)` | `void` | **Replaces** the whole state. Pass the full next state, or `(prev) => newState`. |
| `patch` | `(name, partial)` | `void` | First-level **merge** — keeps the other fields (the "update one field" case). |
| `reset` | `(name)` | `boolean` | Restores the context to a fresh clone of its `initialState` and notifies watchers. |
| `batch` | `(fn)` | `T` | Coalesces multiple `setState`/`patch`/`reset` calls inside `fn()` so watchers fire at most once per context (supports nesting). |
| `watch` | `(name, component, callback, selector?)` | `string \| null` | Auto-cleanup via component `sliceId`. Selectors evaluate once per state change against `lastSelectedValue`. |
| `has` | `(name)` | `boolean` | Check if a context exists. |
| `destroy` | `(name)` | `boolean` | Removes a context, persisted storage, watchers, and any `syncTabs` listener. |
| `list` | `()` | `string[]` | Returns all context names. |
| `use` | `(name)` | `handle` | Handle bound to one context: `get/set/patch/reset/watch/bind/has/destroy` without repeating the name. |

## Context Options
| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Saves state to browser storage (`localStorage` or `sessionStorage`). |
| `storage` | `'local' \| 'session'` | `'local'` | Choose `localStorage` (persistent) or `sessionStorage` (tab-scoped). |
| `storageKey` | `string` | `slice_context_<name>` | Override persistence key. |
| `merge` | `boolean` | `false` (auto `true` with `pick`/`omit`) | When `true`, shallow-merges persisted plain objects onto `initialState` so new schema fields keep their defaults after deploys. Defaults to `false` to preserve verbatim replacement for persisted records. |
| `version` | `number` | `undefined` | Schema version stored alongside persisted state. When stored version differs and `migrate` is omitted, falls back cleanly to `initialState`. |
| `migrate` | `(persisted, fromVersion) => next` | `undefined` | Upgrades older persisted payloads to the current schema on hydration. |
| `pick` | `string[]` | `undefined` | Persist only the listed top-level keys. |
| `omit` | `string[]` | `undefined` | Exclude the listed top-level keys from persistence (e.g. `isLoading`, temporary errors). |
| `syncTabs` | `boolean` | `false` | Subscribes to `window` `storage` events (for `storage: 'local'`) to keep state synchronized across open tabs; cleaned up on `destroy()`. |

## Create and Read
```javascript title="Create a context"
slice.context.create('auth', {
  isLoggedIn: false,
  user: null
});

const authState = slice.context.getState('auth');
console.log(authState.isLoggedIn);
```

## Watchers
Watchers are bound to components for auto-cleanup. Pass the component as the second argument.

```javascript title="Watch with selector"
export default class AccountMenu extends HTMLElement {
  constructor(props) {
    super();
    slice.attachTemplate(this);
    slice.controller.setComponentProps(this, props);
  }

  async init() {
    slice.context.watch(
      'auth',
      this,
      (isLoggedIn) => {
        this.classList.toggle('signed-in', isLoggedIn);
      },
      (state) => state.isLoggedIn
    );
  }
}
```

## Selectors and Derived Data
Selectors run on every update and should be fast and side-effect free. ContextManager performs
a shallow comparison of the selected value to decide when to notify.

```javascript title="Derived value selector"
slice.context.watch(
  'cart',
  this,
  (count) => {
    this.$badge.textContent = count;
  },
  (state) => state.items.length
);
```

## Persistence
Persist a context to `localStorage` (default) or `sessionStorage`, with automatic default-field merging (`merge: true`), schema migrations (`version` + `migrate`), key filtering (`pick` / `omit`), and optional cross-tab sync (`syncTabs: true`).

```javascript title="Persistent context with migration, omit & cross-tab sync"
slice.context.create(
  'preferences',
  { theme: 'light', locale: 'en', sidebarOpen: true, isSaving: false },
  {
    persist: true,
    storageKey: 'app:preferences',
    version: 2,
    migrate: (old, fromVersion) => (fromVersion < 2 ? { ...old, sidebarOpen: true } : old),
    omit: ['isSaving'],
    syncTabs: true,
  }
);
```

## Batching & Reset
Use `batch()` when updating multiple fields or contexts together so watchers fire at most once per context, and `reset()` to restore the original `initialState`.

```javascript title="Batch updates and reset"
slice.context.batch(() => {
  slice.context.patch('wizard', { step: 2 });
  slice.context.patch('wizard', { step: 3, dirty: true });
}); // watchers run once with { step: 3, dirty: true }

slice.context.reset('wizard'); // restores initialState
```

## Functional Updates
`setState` **replaces** the whole state. Use the functional form when the next state depends on the previous one.

```javascript title="Functional update"
slice.context.setState('cart', (prev) => ({
  ...prev,
  items: [...prev.items, newItem],
  total: prev.total + newItem.price
}));
```

## Patch (partial merge)
Because `setState` replaces, a partial object **drops the other fields**. Use `patch` to merge one or more fields and keep the rest — the common "update one field" case.

```javascript title="patch vs setState"
slice.context.setState('cart', { discount: 0.1 }); // Avoid: replaces -> items/total are gone
slice.context.patch('cart', { discount: 0.1 });    // Recommended: merges -> keeps the rest
```

**Rule:** if the context has more than one field, update it with `patch` (or a functional `setState`); a bare object replaces the whole state and drops the other fields.

## Context Handles (`use`)
`slice.context.use(name)` returns a handle bound to a single context, so you stop repeating the name. It exposes `get`, `set`, `patch`, `watch`, `bind`, `has`, and `destroy`.

```javascript title="A bound handle"
const settings = slice.context.use('settings');
settings.get();                          // current state
settings.patch({ selectedModel: 'pro' }); // merge
settings.watch(this, (s) => { this.$model.textContent = s.selectedModel; });
```

`bind` is `watch` **plus an immediate call** with the current value — the "run now and on every change" pattern in one line (no separate initial run):

```javascript title="bind = watch + initial run"
async init() {
  slice.context.use('cart').bind(
    this,
    (count) => { this.$badge.textContent = count; },
    (state) => state.items.length
  );
}
```

## Service Singleton Example
```javascript title="Context access via singleton service"
const contextService = await slice.build('ImposterGameContextService', {
  sliceId: 'imposter-context-service'
});

export default class GameScreen extends HTMLElement {
  async init() {
    this.contextService = slice.getComponent('imposter-context-service');
    const config = this.contextService.getGameConfig();
    this.contextService.updateGameConfig({ step: 'reveal' });
  }
}
```

## Guidelines

| Practice | Why |
| --- | --- |
| Keep contexts small and focused by domain | A context is a shared contract; a giant one becomes an untyped global. |
| Use selectors for watchers | The selector decides when the callback runs; without one, every `setState` notifies. |
| Store serializable state only | Persistence and debugging assume plain data; class instances and functions break both. |
| Use a Service for shared read/write logic | Components keep their rendering; the Service owns the domain rules. |

:::details title="Limits and gotchas"
- `watch()` requires a component with a `sliceId`; without one it returns `null`.
- Persist only small, serializable state. `localStorage` is synchronous and shared across tabs.
- `setState` replaces; `patch` merges one level. Nesting a partial object inside `setState` still
  replaces the rest.
:::

:::related
- [Context vs Events](/Documentation/Structural/Context-vs-Events) - State vs signal.
- [Events](/Documentation/Structural/EventManager) - The pub/sub layer underneath.
- [Refreshing Component Data](/Documentation/Architecture/Refreshing-Component-Data) - When a watcher should refresh.
- [Service Patterns](/Documentation/Architecture/Service-Patterns) - Where shared domain logic lives.
:::
