---
title: DevTools
route: /Documentation/DevTools
navLabel: DevTools
section: Tooling
group: ''
order: 40
description: The component inspector and the events and context panels, and how live editing works.
component: DevToolsDocumentation
tags: [devtools, debugger, events, context, diagnostics]
---

# DevTools

## Overview
Slice ships a unified **DevDock** (`<slice-dev-dock>`) and six runtime panels for inspecting a live app — a **component inspector**, **events**, **context**, **translator**, **leak inspector**, and **log viewer**. They are built with Slice's own primitives (custom elements, the lifecycle, and setters), and are strictly dev-only (never mounted in production).

## Unified DevDock (`<slice-dev-dock>`)
In development mode, whenever any DevTools panel is enabled, Slice automatically mounts a compact floating **DevDock** pill in the corner (`bottom-right` by default) showing the active route plus live error and leak counts. Click the pill — or press **`Alt+Shift+D`** — to toggle any enabled panel with one click or copy a redacted `slice.inspect()` JSON snapshot straight to the clipboard.

```json title="sliceConfig.json (optional customization)"
"debugger": {
  "dock": {
    "enabled": true,
    "shortcut": "alt+shift+d",
    "position": "bottom-right"
  }
}
```

Set `"dock": { "enabled": false }` to opt out of the floating pill while keeping keyboard shortcuts active.

## Live Runtime Inspection Bridge (`/@slice-inspect`)
In development mode (`slice dev`), the dev server exposes a **localhost-only** `GET /@slice-inspect` endpoint over the active `/@slice-hmr` SSE connection. Calling it (directly or via the `slice_inspect_runtime` tool in `slicejs-mcp`) requests a redacted `slice.inspect()` snapshot from the connected browser tab (`route`, `theme`, `locale`, active components, `orphans`, redacted `contexts`, `recentErrors`, and optional `includeTree=1`, `includeLogs=1`, `includeEvents=1`). In production builds, `/@slice-inspect` returns HTTP `404`.

## The component inspector
Enable it in `sliceConfig.json`, then click a component (right-click by default) to open the panel:

```json title="sliceConfig.json"
"debugger": { "enabled": true, "click": "right" }
```

- **Props tab** — every `static props` entry with its current value. Values are **editable**: change
  one and the UI updates instantly.
- **Info tab** — `sliceId`, class name, category, and connection status.

### How live editing works
The inspector reads the component's `static props`, and when you edit a field it simply assigns the
new value back to the component:

```javascript
component[propName] = newValue;
```

Because Slice applies every prop through its **setter** (see Static Props), that single assignment
fires the setter — which updates the DOM. There is no special data-binding layer: editing in the
inspector is the exact same code path as a prop changing anywhere else in your app. This is why a
component with well-written setters is instantly inspectable and tweakable.

## Events and context panels
Enable them (and their keyboard shortcuts) in `sliceConfig.json`:

```json title="sliceConfig.json"
"events":  { "enabled": true, "ui": { "enabled": true, "shortcut": "alt+shift+e" } },
"context": { "enabled": true, "ui": { "enabled": true, "shortcut": "alt+shift+c" } }
```

## Translator panel
With `slice.translator` enabled, the same pattern opens a panel for translations:

```json title="sliceConfig.json"
"translator": { "enabled": true, "defaultLocale": "es", "ui": { "enabled": true, "shortcut": "alt+shift+t" } }
```

It shows the active locale, a switcher, the **keys on this page that are missing** in the active
locale (and those answered by the fallback), and a **keys** switch that calls
`slice.translator.setShowKeys(true)` — every mark on the page shows its key instead of its text. Use
it to find hardcoded strings and keys that never made it to a dictionary.

- **Events** (`alt+shift+e`) — three tabs: **Subscribers** (every event with live subscriber details,
  an emit counter ⚡, and the emitters that fired it), **Registry** (the declared catalog grouped by
  namespace with payload shapes and the static emit/listen graph — see
  [Event Registry](/Documentation/Structural/EventRegistry)), and **History** (reverse-chronological
  feed of all `emit()` calls with their origin and relative timestamps). Use it for "my listener isn't
  firing", "it fires twice", or "who emitted what and when".
- **Context** (`alt+shift+c`) — every context, its key count, and a live JSON preview of its state.
  Updates **in real time** on every `setState`, `patch`, `create`, and `destroy` (`context:__destroyed`)
  and auto-discovers newly created contexts.
  Use it for "my watcher isn't firing" or "persisted state didn't survive a refresh".

:::tip
All six runtime dev panels (Component Inspector, Events, Context, Leak Inspector, Translator, and LogViewer) are automatically skipped in production builds (`slice.isProduction()`), support focus-to-front stacking above app overlays, match Light/Dark/custom themes via `color-mix`, and use `event.code` shortcuts so `Alt+Shift+*` works reliably across macOS and non-Latin keyboard layouts. Still keep `ui.enabled: false` in production configs to avoid unnecessary config intent drift.
:::

## Leak Inspector
A fourth dev-only panel surfaces components left **registered but detached from the DOM** — the
silent leak from clearing `slice.build`'d children without `destroyComponent`. Enable it under
`debugger` and open it with its shortcut:

```json title="sliceConfig.json"
"debugger": { "leakInspector": { "enabled": true, "shortcut": "alt+shift+k" } }
```

It lists each orphan with its retain chain and a per-row destroy probe, and flags a `growing ▲`
trend when `activeComponents` accumulates across navigations. Cached `Route`/`MultiRoute` views are
excluded. Full details in [Leak Inspector](/Documentation/LeakInspector).

## Built with Slice — try it yourself
The inspector's "edit a prop, see it update" trick is small enough to build yourself. The
`MiniInspector` component (in the visual library) does exactly that in ~80 lines:

```javascript title="Live-edit a component's props"
const card = await slice.build('Card', { sliceId: 'demo-card', title: 'Hello' });
container.appendChild(card);

const inspector = await slice.build('MiniInspector', { target: card, title: 'Card props' });
container.appendChild(inspector);
// Edit a field in the inspector -> the card updates instantly via its setter.
```

`MiniInspector` reads `target.constructor.props`, builds an input per prop, and writes
`target[prop] = value` on change. Read its source to see the pattern, then read the built-in
DevTools (`Slice/Components/Structural/Debugger`, `.../EventManager/EventManagerDebugger`,
`.../ContextManager/ContextManagerDebugger`) to see the full version.

## Gotchas
:::warning
A prop only updates the UI if its **setter** does the DOM work. If editing a value in the inspector
changes nothing, the bug is in that prop's setter, not the inspector.
:::
