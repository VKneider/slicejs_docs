---
title: EventManager
route: /Documentation/Structural/EventManager
navLabel: Events
section: State & Routing
group: ''
order: 30
description: Lightweight pub/sub for component and app signals — not a state store.
component: EventManagerDocumentation
tags: [events, pubsub, lifecycle, cleanup, signals]
---

# EventManager

## Overview
EventManager provides a lightweight pub/sub system for Slice.js. It supports global subscriptions,
component-bound subscriptions with auto-cleanup, and one-time listeners. It is designed for
cross-cutting signals and decoupled communication between components and services.

## Events vs Context
Use an event when something **happened**; use Context when you need to know the **current state**.

:::compare left="EventManager" right="ContextManager" leftTone="info" rightTone="accent"
App-level signals (`app:ready`, `user:login`, `notification:show`), decoupled UI reactions, and one-time bootstrap actions. Emit and forget; there is no retained state.
---
Shared state that several components read and react to (`cart`, `session`, `filters`). `watch` / `setState` keep the value; components refresh when it changes.
:::

Pair them when both are true: keep the state in Context, and emit an event for a cross-domain side
effect that is not a state change.

## Enable
```json
{
  "events": { "enabled": true }
}
```

## Events UI (optional)
```json title="sliceConfig.json"
{
  "events": {
    "enabled": true,
    "ui": {
      "enabled": true,
      "shortcut": "alt+shift+e"
    }
  }
}
```

## Concepts
- Event names are strings, typically namespaced (`domain:action`).
- Subscriptions can be global or component-bound.
- Component-bound subscriptions are auto-removed when the component is destroyed.

Declare events with the [Event Registry](/Documentation/Structural/EventRegistry) to get dev-time
validation, typed `emit`/`subscribe`, and a documented graph of who emits and who listens.

## Framework-emitted events
Slice emits a few events itself; subscribe to them like any other:

| Event | Fired by | Payload |
| --- | --- | --- |
| `router:beforeChange` | Router — before rendering the next route | `{ to, from }` route objects — see [Routing](/Documentation/Routing) |
| `router:change` | Router — once per navigation, after the new route renders | `{ to, from }` route objects — see [Routing](/Documentation/Routing) |
| `theme:change` | ThemeManager — whenever a theme is applied | `{ theme, previous }` — see [Themes](/Documentation/Themes) |
| `context:<name>` | ContextManager — on every `setState`/`patch`/`reset` for that context | the context's new state — see [ContextManager](/Documentation/Structural/ContextManager) |

All of these are **auto-declared** in the [Event Registry](/Documentation/Structural/EventRegistry) — you
don't `register()` them, and subscribing works out of the box.

:::details title="What happens when events are disabled?"
With `events.enabled: false`, `slice.events` is a no-op:

- `router:change` instead dispatches a `CustomEvent` on `window`
  (`window.addEventListener('router:change', e => e.detail)`) — see
  [Routing → Route Change Events](/Documentation/Routing).
- the `context:<name>` signals are not emitted at all, so
  [`slice.context.watch()`/`bind()`](/Documentation/Structural/ContextManager) stop reacting to
  `setState` — context reactivity depends on EventManager being enabled.
:::

## API Reference
| Method | Signature | Notes |
| --- | --- | --- |
| `subscribe` | `(eventName, callback, options?)` | Auto-cleanup if `options.component` set |
| `subscribeOnce` | `(eventName, callback, options?)` | Auto-unsubscribe after first emit |
| `unsubscribe` | `(eventName, subscriptionId)` | Returns boolean |
| `emit` | `(eventName, ...args)` | Emits all arguments to all subscribers; validates payload shape in dev when declared in `register()` |
| `waitFor` | `(eventName, options?)` | Returns a `Promise` resolving on the next matching emit (`{ timeout?, filter?, component? }`) |
| `bind` | `(component)` | Returns component-bound API (`subscribe`, `subscribeOnce`, `unsubscribe`, `waitFor`, `emit`, `register`) |
| `register` | `(catalog)` or `(namespace, catalog)` | Declare events — see [Event Registry](/Documentation/Structural/EventRegistry) |
| `hasSubscribers` | `(eventName)` | Diagnostics only |
| `subscriberCount` | `(eventName)` | Diagnostics only |
| `clear` | `()` | Clears all subscriptions |
| `startRecording` | `()` | Activate emit history + counters (called by debugger on open) |
| `stopRecording` | `()` | Deactivate emit recording (called by debugger on close) |

Exceptions thrown inside event listeners are isolated (so remaining subscribers still run), logged via `slice.logger.error()`, and forwarded to `slice.onError()` with `phase: 'event'`.

## Usage Patterns

```javascript title="Component-bound subscription in init() (recommended)"
export default class Navbar extends HTMLElement {
  constructor(props) {
    super();
    slice.attachTemplate(this);
    slice.controller.setComponentProps(this, props);
  }

  async init() {
    this.events = slice.events.bind(this);
    this.events.subscribe("user:logout", () => this.resetUI());
  }

  resetUI() {
    // ...
  }
}
```

```javascript title="Component-bound without bind() in init()"
export default class Navbar extends HTMLElement {
  async init() {
    slice.events.subscribe(
      "user:logout",
      () => this.resetUI(),
      { component: this }
    );
  }
}
```

```javascript title="One-time initialization in init()"
export default class AppShell extends HTMLElement {
  async init() {
    slice.events.subscribeOnce("app:ready", () => {
      console.log("App ready");
    });
  }
}
```

```javascript title="Service emits, UI listens"
export default class NotificationService {
  notify(message, type = "info") {
    slice.events.emit("notification:show", { message, type });
  }
}

export default class Toasts extends HTMLElement {
  constructor(props) {
    super();
    slice.attachTemplate(this);
    slice.controller.setComponentProps(this, props);
  }

  async init() {
    this.events = slice.events.bind(this);
    this.events.subscribe("notification:show", ({ message, type }) => {
      this.showToast(message, type);
    });
  }
}
```

## Implementation Recipe
:::steps
1. Choose a namespaced event name (e.g., `cart:updated`).
2. Emit the event where the change happens.
3. Subscribe in the UI or other consumers using `bind()`.
4. Use `subscribeOnce` for bootstrapping or single-run tasks.
:::

## Guidelines

| Do | Why |
| --- | --- |
| Namespace names (`cart:updated`, not `update`) | The namespace groups the catalog, the debugger and the generated types. |
| Prefer `bind()` for components | The subscription is removed when the component is destroyed. |
| Keep payloads small and serializable | Events are signals, not a data channel. |
| Use the Event Registry for declared events | Dev validation, typed payloads and the static graph. |
| Use Context for state that must persist | EventManager does not retain state; late subscribers miss what happened before. |

## Gotchas

:::warning
Clearing a container does **not** remove its subscriptions. Use `slice.events.bind(this)`,
`{ component: this }`, or an explicit `unsubscribe`.
:::

## Diagnostics
```javascript title="Check if anyone is listening"
if (slice.events.hasSubscribers("cart:updated")) {
  slice.events.emit("cart:updated", { items: 3 });
}
```

## Generated documentation
`slice docs generate events` writes a committed event catalog under `docs/events/`: a summary
index, one page per namespace, a Mermaid diagram (`diagram.mmd`) and an offline interactive HTML
explorer (`diagram.html`) powered by Slice's zero-dependency Sugiyama orthogonal layout engine with
visual presets and one-click export (Draw.io, Excalidraw, SVG, PNG, D2, Mermaid, JSON). You can
also export event flows on demand with `slice diagram --events` (optionally scoped by
`--namespace`). It uses the same static graph as the debugger Registry tab and excludes
specs/tests/generated files. Run `slice docs check events` in CI. Event names must be
`namespace:action`. See [Documentation & AGENTS.md](/Documentation/Documentation-System) and
[`slice diagram`](/Documentation/CLI#diagram).

## Debugger panel
The panel has three tabs:

- **Subscribers** — every event with its subscriber count, an **emit counter**, the
  **emitters** that fired it this session, and expandable subscriber details (component name,
  `sliceId`, and a `once` badge for one-time listeners).
- **Registry** — the declared catalog grouped by namespace, with payload shapes and the static
  emitter/listener graph. See [Event Registry](/Documentation/Structural/EventRegistry).
- **History** — reverse-chronological feed of every `emit()` call with its origin and relative
  timestamps ("2s ago", "1m ago"). Use it to trace "who emitted what and when".

Recording is **zero-overhead in production**: the emit log, counters and emitter attribution are
only active while the panel is open (`startRecording`/`stopRecording`).

## FAQ
:::details title="Do I need to unsubscribe manually?"
Only if the subscription is not component-bound. `slice.events.bind(this)` and
`{ component: this }` auto-clean; a global `subscribe()` needs an `unsubscribe()`.
:::

:::related
- [Event Registry](/Documentation/Structural/EventRegistry) - Declare events, typed payloads and the static graph.
- [ContextManager](/Documentation/Structural/ContextManager) - Shared state that persists.
- [Context vs Events](/Documentation/Structural/Context-vs-Events) - The decision in one page.
- [Routing](/Documentation/Routing) - `router:change` and route metadata.
:::
