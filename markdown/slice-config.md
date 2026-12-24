---
title: sliceConfig.json
route: /Documentation/Configuration/sliceConfig
navLabel: sliceConfig.json
section: Configuration
group: ''
order: 10
description: How Slice.js loads and uses sliceConfig.json.
component: SliceConfigDocumentation
tags: [config, setup]
---

# sliceConfig.json

## Overview
`sliceConfig.json` configures Slice.js at startup. It is fetched from `/sliceConfig.json` and
used to initialize the main `slice` instance and structural components.

The configuration controls debugging, logging, themes, global styles, routing, and optional
structural services like EventManager and ContextManager.

## How Slice.js Loads Config
Slice.js fetches the file in `Slice/ Slice.js` and creates the global `slice` instance:

```javascript title="Slice.js initialization (simplified)"
const response = await fetch('/sliceConfig.json');
const sliceConfig = await response.json();
window.slice = new Slice(sliceConfig);
```

## IntelliSense (JSON Schema)
You can enable editor IntelliSense by adding a `$schema` reference and using the official schema.

```json title="sliceConfig.json"
{
  "$schema": "/sliceConfig.schema.json"
}
```

Place `sliceConfig.schema.json` at the project root so it is served by your dev server.

Once loaded, Slice.js initializes structural components based on config:

- Logger and Debugger (if enabled)
- EventManager and ContextManager (if enabled)
- Loading component (if enabled)
- StylesManager + ThemeManager
- Router (routes loaded from `paths.routesFile`)

## Root Schema
| Key | Type | Required | Notes |
| --- | --- | --- | --- |
| `debugger` | `object` | no | Controls the Component Inspector, unified DevDock, and Leak Inspector (dev-only). |
| `stylesManager` | `object` | no | Global style sheet loading. |
| `themeManager` | `object` | no | Theme selection, early `<head>` anti-FOUC boot, and persistence. |
| `logger` | `object` | no | Structured logger, console filters, ring buffer, and LogViewer panel. |
| `paths` | `object` | yes | Component paths, themes, styles, routes file. |
| `translator` | `object` | no | Internationalization, locales, and URL prefix routing. |
| `router` | `object` | no | Router defaults, title affixes, scroll restoration, view transitions, and error fallback. |
| `loading` | `object` | no | Loading overlay delay/duration and optional first-load splash. |
| `events` | `object` | no | EventManager toggle and Events debug panel. |
| `context` | `object` | no | ContextManager toggle and Context debug panel. |
| `production` | `object` | no | Production toggles (if supported). |
| `server` | `object` | no | Server port/host for dev server. |
| _(static assets)_ | — | — | Put them under `src/public/` — served at the root URL. No config key; see below. |

## debugger
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | Enables the right-click Component Inspector UI (dev-only). |
| `click` | `string` | `right` | Mouse button to open the Component Inspector. |
| `dock` | `object` | auto | Unified **DevDock** pill (`{ enabled, shortcut: "alt+shift+d", position: "bottom-right" }`). Auto-mounts in dev whenever any debug panel is enabled; set `dock.enabled: false` to opt out. |
| `leakInspector` | `object` | none | Leak Inspector panel (`{ enabled: true, shortcut: "alt+shift+k" }`). |

All runtime debug panels and DevDock are strictly skipped in production builds (`slice.isProduction()`).

## stylesManager
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `requestedStyles` | `string[]` | `[]` | Styles loaded from `paths.styles`. |

## themeManager
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | Enables themes and `data-slice-theme` on `<html>`. |
| `defaultTheme` | `string` | none | Theme to load if none saved (e.g. `"Slice"`, `"Light"`, `"Dark"`). |
| `saveThemeLocally` | `boolean` | `false` | Persists theme name in `localStorage` (read early by `src/App/theme-boot.js` to prevent FOUC). |
| `useBrowserTheme` | `boolean` | `false` | Follows browser `prefers-color-scheme` (live updates via `watchSystemTheme()`). |

## logger
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | Master log toggle (1,000-entry in-memory ring buffer). |
| `showLogs` | `object` | none | Per-level console filters (`showLogs.console` accepts `error`, `warning`/`warn`, `info`, `debug`). |
| `ui` | `object` | none | LogViewer panel (`{ enabled: true, shortcut: "alt+shift+l" }`). |

## paths
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `components` | `object` | yes | Category -> path/type map. |
| `themes` | `string` | yes | Base path for theme CSS. |
| `styles` | `string` | yes | Base path for shared styles. |
| `routesFile` | `string` | yes | Module that exports routes array. |

### paths.components
This is how Slice.js knows **where your components live and how to load them**. Each key is a
**component category**, and its value tells the framework two things:

| Field | Type | Notes |
| --- | --- | --- |
| `path` | `string` | Folder (relative to `src/`) where that category's components live. |
| `type` | `Visual` or `Service` | How to load a component in this category. |
| `description` | `string` | Optional short purpose. Used as a seed when the category `AGENTS.md` is created; the guide itself is the formal documentation. |

The `type` controls loading:
- **`Visual`** — the component has a UI, so Slice loads three files per component:
  `<Name>.js` + `<Name>.html` (template) + `<Name>.css` (styles).
- **`Service`** — logic only, no UI, so Slice loads just `<Name>.js`.

A default project ships three categories:

```json title="paths.components"
"components": {
  "AppComponents": { "path": "/Components/AppComponents", "type": "Visual" },
  "Visual":        { "path": "/Components/Visual",        "type": "Visual" },
  "Service":       { "path": "/Components/Service",        "type": "Service" }
}
```

- **`Visual`** holds reusable UI components (often the official registry components).
- **`AppComponents`** is also a `Visual` category, reserved for your app-specific screens and
  sections (for example `AppShell`, `HomeSection`). Same three-file pattern as `Visual`.
- **`Service`** holds plain logic classes (API clients, storage helpers).

When you call `slice.build('Name')`, Slice looks up the component's category in `components.js`,
finds the matching `paths.components` entry, and loads the files from `<path>/<Name>/` using the
rules for that `type`. You can add your own categories here (each needs a `path` and a `type`).

`slice init` and `slice docs generate agents` create a `src/Components/<Category>/AGENTS.md` for
every category. `Visual` and `Service` are registry categories: `slice get` installs there, and
their guides point to the remote component docs. App categories document their own components in a
co-located `README.md`. See [Documentation & AGENTS.md](/Documentation/Documentation-System).

You normally do not edit folders by hand — `slice component create` scaffolds a component in the
right category and updates `components.js` for you. See Component Anatomy.

:::warning
If a category's `path` or `type` is wrong, `slice.build()` returns `null` with a misleading
"component not found" error. A `Service` folder marked `Visual` will fail trying to fetch a
missing `.html`.
:::

## translator
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | Creates dictionaries, `data-t` and `t.ref()` support at `slice.translator`. Off: `slice.t()` returns the key. |
| `defaultLocale` | `string` | — | Required when enabled. The locale an unprefixed URL means. |
| `fallbackLocale` | `string \| null` | `null` | Consulted when the active locale has no key. |
| `locales` | `string[]` | `[defaultLocale]` | Locales the app has; `setLocale()` refuses others. |
| `path` | `string` | `/locales` | Where `<path>/<locale>.json` is served from (copied into `dist/` by the build). |
| `saveLocally` | `boolean` | `false` | Remember the choice in `localStorage`. |
| `useBrowserLocale` | `boolean` | `false` | First visit: use the browser's language when supported. |
| `localePrefix` | `false \| "always" \| "except-default"` | `false` | Put the locale in the URL (`/es/pricing`; `except-default` leaves the default locale unprefixed). |
| `ui` | `object` | none | `{ "enabled": true, "shortcut": "alt+shift+t" }` opens the translator panel. |

Full guide: [Translating an app](/Documentation/Translator).

## router
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `defaultRoute` | `string` | `/` | Default route path. |
| `updateTitles` | `boolean` | `true` | The router writes `document.title` and the description from each route's `metadata` on navigation. `false` leaves them alone. |
| `titlePrefix` | `string` | `''` | Text before every route title. The separator is part of the string (`"Acme · "`). |
| `titleSuffix` | `string` | `''` | Text after every route title. The separator is part of the string (`" · Acme"`). |
| `scrollBehavior` | `'auto' \| 'none'` | `'auto'` | Restores scroll positions on back/forward and scrolls to top on forward navigation (`'none'` disables it). |
| `viewTransitions` | `boolean` | `false` | Wraps route swaps in `document.startViewTransition()` when supported by the browser. |
| `errorComponent` | `string` | none | Default fallback Visual component built when a route fails to load or initialize (receives `{ error, route, retry }`). |

## loading
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | Builds `Loading` component on init (`slice.loading`). |
| `delayMs` | `number` | `150` | Starter config and app-level `slice.loading` delay before showing the overlay, preventing flashes on fast local route changes. Set `0` to show immediately. |
| `minVisibleMs` | `number` | `300` | Once shown, minimum duration the overlay stays visible so it does not blink on and off. |
| `variant` | `string` | `'slice'` | Indicator style: `'slice'`, `'spinner'`, `'dots'`, or `'bar'`. |
| `welcome` | `boolean \| object` | `false` | Optional first-load splash configuration (`title`, `kicker`, `subtitle`, `logo`, `minVisibleMs`, `component`, `props`). |

## events
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | Enables EventManager at `slice.events`. |
| `ui` | `object` | none | UI panel configuration. |

### events.ui
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | Enables the Events debug panel. |
| `shortcut` | `string` | none | Keyboard shortcut to toggle the panel (e.g. `alt+shift+e`). |

## context
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | Enables ContextManager at `slice.context`. |
| `ui` | `object` | none | UI panel configuration. |

### context.ui
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | Enables the Contexts debug panel. |
| `shortcut` | `string` | none | Keyboard shortcut to toggle the panel (e.g. `alt+shift+c`). |

## production
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | If supported, disables dev-only features. |

## Static assets — the `public/` folder
Put static assets under **`src/public/`**; everything there is served at the root URL and copied into the build — no configuration needed. `Themes`, `Styles` and `images` live under `public/`, and their URLs (`/Themes`, `/Styles`, `/images`) match their paths.

Import resolution:
- **Relative imports** (`./`, `../`) and **bare npm packages** (`import 'pkg'`) are supported — see [External Dependencies](/Documentation/External-Dependencies).
- **Absolute imports** (`/libs/x.js`) are preserved when the file exists under `src/public/`, in both development and production.

Structural framework components are bundled automatically during `slice build` based on which
features are enabled in `sliceConfig.json` (e.g. `logger.enabled`, `events.enabled`).

## server
| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `port` | `number` | `3001` | Dev server port fallback. |
| `host` | `string` | `localhost` | Dev server host. |

## Public Browser Environment (`SLICE_PUBLIC_*`)
Slice.js can expose selected environment variables to the browser runtime.

Only variables that start with `SLICE_PUBLIC_` are included in the browser payload.
Any variable without this prefix stays server-only and is not exposed through the runtime env endpoint.

:::warning
All values exposed with `SLICE_PUBLIC_*` are public and readable by any user in the browser.
Never place secrets, tokens, private keys, or credentials in these variables.
:::

### Naming Contract
| Pattern | Exposed in Browser | Example |
| --- | --- | --- |
| `SLICE_PUBLIC_*` | yes | `SLICE_PUBLIC_API_URL=https://api.example.com` |
| Any other key | no | `DB_PASSWORD=...` |

### Build-time Artifact (`slice-env.generated.js`)
`slice build` writes browser-safe runtime environment data into `dist/`:

- `slice-env.json` — the shared payload (`{ mode, env }`).
- `slice-env.generated.js` — an ESM shim that exports the same object.

The runtime imports `/slice-env.generated.js` at boot; production has no env endpoint. `slice dev`
keeps the live `/slice-env.json` provider so `.env` edits do not require a build.

Payload shape:

```json title="dist/slice-env.json"
{
  "mode": "production",
  "env": {
    "SLICE_PUBLIC_API_URL": "https://api.example.com"
  }
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `mode` | `"development"` or `"production"` | Current runtime mode. |
| `env` | `object` | Key/value map of browser-exposed `SLICE_PUBLIC_*` variables. |

In production the payload is frozen at build time. `slice export` copies both files to the static
root; `slice start` serves them as static assets.

### Runtime API Access
After Slice.js initializes, use these runtime helpers:

| API | Returns | Example |
| --- | --- | --- |
| `slice.getEnv(key, fallback)` | Value for a single `SLICE_PUBLIC_*` key, or `fallback` when missing. | `slice.getEnv('SLICE_PUBLIC_API_URL', '')` |
| `slice.getPublicEnv()` | Full public env object currently loaded in runtime. | `slice.getPublicEnv()` |

```javascript title="Runtime usage"
const apiUrl = slice.getEnv('SLICE_PUBLIC_API_URL', 'http://localhost:3000');
const publicEnv = slice.getPublicEnv();
```

## Example
```json title="sliceConfig.json"
{
  "debugger": { "enabled": true, "click": "right" },
  "stylesManager": { "requestedStyles": ["sliceStyles", "DocumentationBase"] },
  "themeManager": {
    "enabled": true,
    "defaultTheme": "Slice",
    "saveThemeLocally": true,
    "useBrowserTheme": false
  },
  "logger": {
    "enabled": true,
    "showLogs": {
      "console": { "error": true, "warning": true, "info": true }
    },
    "ui": { "enabled": true, "shortcut": "alt+shift+l" }
  },
  "paths": {
    "components": {
      "AppComponents": { "path": "/Components/AppComponents", "type": "Visual" },
      "Visual": { "path": "/Components/Visual", "type": "Visual" },
      "Service": { "path": "/Components/Service", "type": "Service" }
    },
    "themes": "/Themes",
    "styles": "/Styles",
    "routesFile": "/routes.js"
  },
  "router": { "defaultRoute": "/" },
  "loading": { "enabled": true },
  "events": { "enabled": true, "ui": { "enabled": true, "shortcut": "alt+shift+e" } },
  "context": { "enabled": true, "ui": { "enabled": true, "shortcut": "alt+shift+c" } }
}
```

## Best Practices
Keep `paths` accurate or component loading will fail.

Load shared styles through `stylesManager.requestedStyles`.

## Gotchas
:::warning
If `themeManager.enabled` is true and `defaultTheme` is missing, theme loading will fail.
:::

`events` and `context` are optional. If disabled, Slice.js provides no-op stubs.
