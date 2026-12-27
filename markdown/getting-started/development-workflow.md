---
title: The Development Loop
route: /Documentation/Development-Workflow
navLabel: The Development Loop
section: Getting Started
group: ''
order: 60
description: The day-to-day loop: start the dev server, edit, create components, run the fast checks, document, build and serve.
component: DevelopmentWorkflow
tags: [getting-started, cli, workflow, dev, build, doctor]
---

# The Development Loop

Day-to-day Slice work is a short loop: start the dev server, change a component, see it reload, and
run the fast checks before you build. The same loop applies to a new project and to one that has
been running for months.

## The loop at a glance

| Step | Command | What happens |
| --- | --- | --- |
| Start the loop | `slice dev` | Serves `/src` with HMR and regenerates project docs before watching. |
| Create or edit | `slice component create <Name> --category <Category>` | Writes `.js` / `.html` / `.css` and updates `components.js`. |
| Reuse a component | `slice get <Name>` | Installs a registry component into the project. |
| Check | `slice doctor && slice lint && slice typecheck` | Fast gates before a build. |
| Document | `slice docs generate` / `slice docs check` | AGENTS inventory, declarations and the event catalog. |
| Ship | `slice build` then `slice start` | Bundles `/dist`; `start` serves it. |

:::steps
1. Start the dev server with `slice dev`.
2. Create or edit the component and let the dev server reload it.
3. Assign a prop, call a method, or use `update()` — do not rebuild for a prop change.
4. Run `slice doctor`, `slice lint` and `slice typecheck`.
5. Run `slice build`, then `slice start` to verify the production output.
:::

## 1. Start: `slice dev`

```bash
slice dev
```

`slice dev` serves the app from `src/` with full-project live reload and CSS hot-swap (pass `--no-hmr` to disable):
- **Component, global, theme, and App CSS** hot-swap in place via SSE (`/@slice-hmr`) without reloading the page or losing UI state.
- **`.js`, `.html`, `routes.js`, `locales/*.json`, and `sliceConfig.json`** trigger an automatic browser reload (and adding/removing component files automatically resyncs `src/Components/components.js`).
- **`api/**/*`** restarts the Node server and automatically reconnects/reloads the browser once back up.
- **In-browser Error Overlay** displays dev syntax, dependency, and component build errors in an isolated Shadow-DOM overlay (dismissible with `Esc`, auto-clears on next save). All `/@slice-hmr*` endpoints are strictly disabled (404) in production mode.

Before watching, `slice dev` regenerates the project documentation (AGENTS inventory, declarations and `docs/events/`).

- **Port:** `server.port` in `sliceConfig.json`, or `slice dev -p 4000`. The default is `3000`;
  if it is taken, the CLI falls back to the next free port.
- **Debug panels:** `alt+shift+e` (events) and `alt+shift+c` (context) when
  `events.ui.enabled` / `context.ui.enabled` are on.
- **Inspect props:** right-click a component when `debugger.enabled` is on.

If you use `package.json` scripts, `pnpm run dev` / `npm run dev` are the same command pinned to the
project's local CLI.

## 2. Create or reuse a component

```bash
# Non-interactive: writes the three files and registers the component
slice component create UserCard --category AppComponents

# Interactive: prompts for whatever you omit
slice component create
```

Components must be listed in `src/Components/components.js` to be loadable. `component create` and
`component list` update it for you:

```bash
slice component list        # resync components.js with the folders on disk
```

To reuse something from the official registry:

```bash
slice browse                         # list official components
slice get Card Input Select          # Visual components
slice get FetchManager --service     # a Service
```

:::warning
A component that is on disk but missing from `components.js` makes `slice.build()` return `null`.
Run `slice component list` (or `slice doctor`) before debugging the component itself.
:::

The full flag list is in [CLI Commands](/Documentation/CLI).

## 3. Check before you build

```bash
slice doctor && slice lint && slice typecheck
```

- **`slice doctor`** is the fast static check: config, component files, routes, prop definitions,
  imports, SEO, events, tooling, and common lifecycle/CSS/XSS mistakes. It exits 0 with warnings
  and 1 on failures (pass `--strict` to fail on warnings too). Use `slice doctor --fix --dry-run` /
  `slice doctor --fix` for deterministic repairs, `slice doctor rules` / `explain <code>` to inspect
  any rule, and `--format toon|json|sarif|md` for coding agents or CI.
- **`slice lint`** runs ESLint with the shared Slice config.
- **`slice typecheck`** runs the project's own TypeScript against the generated declarations.

Doctor does not compile or bundle. It can prove the project is structurally sound; it cannot prove
that esbuild resolves the whole graph. That is what `slice build` is for.

:::details title="Typecheck needs TypeScript in the project"
`slice typecheck` uses the TypeScript installed by the project. If it is missing, add the optional
tooling once with `slice setup lint --with-types`.
:::

## 4. Test your app (Testing Trophy)

Slice prioritizes **Integration** and **E2E** tests alongside fast **Unit** tests:

- **Unit (`node:test` / Vitest):** test pure `src/lib/` utilities and DOM-free `Service/` classes directly via ESM imports.
- **Fast Node Integration (`slicejs-web-framework/testing/env`):** use `createSliceTestEnv({ projectRoot })` to mount Visual components, singleton Services, `ContextManager`, `EventManager`, and `Translator` together from disk without starting a browser (`dom: 'auto'` uses `happy-dom` → `jsdom` → built-in zero-dependency `'lite'` shim), asserting zero leaks (`assertNoOrphans()`) and zero runtime errors (`assertNoErrors()`).
- **Real-Browser Component Integration (`slicejs-web-framework/testing/playwright`):** use `createSlicePlaywrightTest(baseTest, { projectRoot })` for an isolated `mount()` fixture in Chromium with automatic leak and runtime-error teardown checks.
- **Full-App E2E (`slicejs-web-framework/testing` + Playwright):** drive critical user journeys (including production `slice build` / `slice start`) with `waitForSliceApp(page)`, `waitForRoute(page, path)`, `assertNoMemoryLeaks(page)`, and `assertNoRuntimeErrors(page)` — never `waitForTimeout` sleeps.

See the full [Testing (Testing Trophy)](/Documentation/Testing) guide and [API Reference](/Documentation/API-Reference) for complete examples and helper signatures.

## 5. Documentation is part of the loop

```bash
slice docs generate          # AGENTS inventory + declarations + docs/events/
slice docs generate types    # declarations + src/slice-events.generated.js
slice docs generate events   # docs/events/* (Markdown, Mermaid, HTML)
slice docs check             # CI drift gate
```

`slice dev` regenerates before it starts watching, and `slice build` runs the drift check for a
scaffolded project. Update the Markdown and the component `README.md` when behavior changes; see
[Documentation & AGENTS.md](/Documentation/Documentation-System). When you want to explore a route's
component hierarchy or export architecture/event diagrams on demand (HTML, SVG, Draw.io, Excalidraw,
D2, Mermaid), run `slice diagram --view / --open` — see [`slice diagram`](/Documentation/CLI#diagram).

## 6. Build and serve

```bash
slice build     # bundles + dist/
slice start     # serves dist/
```

`slice build` analyzes what the routes use, bundles and minifies into `dist/`, copies `src/public/`
to `dist/public/`, checks the generated docs, and never writes into `src/`. `slice start` serves
`dist/`; if the build is missing, it runs `slice build` first.

:::compare left="Dev server" right="Production build"
Serves `src/`, hot-reloads edits, keeps debug panels and dev-only runtime features.
---
Writes and serves `dist/`, bundles and minifies, runs the docs check, and turns off dev-only panels.
:::

For a static host, `slice export` packages the build for `dist-static/` (experimental); see
[CLI Commands](/Documentation/CLI).

## Where your code lives

| You want to… | Put it in |
| --- | --- |
| Add an app screen or section | `src/Components/AppComponents/<Name>/` |
| Reuse a UI element across screens | a Visual component (`slice get <Name>` or create one) |
| Hold logic/data with no UI (API client, storage) | `src/Components/Service/<Name>/` |
| Change navigation | `src/routes.js` (and the shell's `MultiRoute`) |
| Toggle managers, theme, port | `src/sliceConfig.json` |

## Next steps

:::related
- [CLI Commands](/Documentation/CLI) - Every command, flag and exit code.
- [Project Anatomy](/Documentation/Project-Anatomy) - What `slice init` creates.
- [Your First Page](/Documentation/First-Page) - The first route and component.
- [Documentation & AGENTS.md](/Documentation/Documentation-System) - What `docs generate` writes.
:::
