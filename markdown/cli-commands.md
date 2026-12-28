---
title: CLI Commands
route: /Documentation/CLI
navLabel: CLI Commands
section: Getting Started
group: ''
order: 30
description: The commands you use every day: init, dev, build, start, doctor, lint, typecheck, components, docs and SEO.
component: CommandsDocumentation
tags: [cli, tooling, getting-started]
---

# CLI Commands

## Overview
The Slice.js CLI (`slice`) helps you initialize projects, manage components, run the dev server,
and maintain your toolchain. For project workflows, prefer `package.json` scripts (`pnpm run ...`
or `npm run ...`) so execution is pinned to your local dependency tree.

## Installation
```bash title="Local (recommended)"
npm install slicejs-cli --save-dev
```

```bash title="Global (optional launcher install)"
npm install -g slicejs-cli
```

When the `slice` launcher command is available (commonly after a global install
that places `slice` in your PATH), it delegates to the nearest
project-local `node_modules/slicejs-cli` from your current directory (including
subdirectories). This keeps command execution aligned with the version pinned
in each project.

If the launcher command is unavailable, use:

```bash
npx slicejs-cli <command>
```

You can bypass delegation for a specific invocation:

```bash
SLICE_NO_LOCAL_DELEGATION=1 slice version
```

## Output and logs
The CLI uses one symbol per severity and one line per outcome:

| Symbol | Meaning |
| --- | --- |
| `✔` | Success. The step completed. |
| `!` | Warning. The command continued. |
| `✖` | Error. The command stopped or the step failed. |
| `•` | Information or a detail. |
| `→` | Next action. |

- Stack traces are hidden by default. Set `SLICE_DEBUG=1` to print them.
- Repeated diagnostics are grouped and use the same `!` line: dynamic `slice.build()` calls that
  cannot be bundled appear once with the file list, and stripped or unresolved import warnings are
  deduplicated.
- `slice dev` and `slice start` print the server banner once. The framework does not repeat
  "server running" and does not log every bundle request.
- Security rules are always enforced. Their warnings — including
  "framework file accessed without a valid referer" — are only printed with `SLICE_DEBUG=1`,
  at most once per minute per category.

### Agentic & non-interactive mode
The CLI is designed to work cleanly for both humans and automated coding agents:

- **Actionable diagnostics by default** — validation and check commands emit `[rule.code]`, exact
  `file:line` locations, concrete `→ Fix:` hints, and numbered `How to proceed` next steps.
- **Machine-readable `--json`** — supported across `init`, `doctor`, `build` (including `--analyze`,
  `build clean`, and `build info`), `export` (write, `--check`, and `--dry-run`), `types generate`,
  `docs check`, `docs generate`, `docs list`/`search`/`get`, `diagram`, `lint`, `typecheck`, `setup lint`, `seo check`,
  `seo sitemap`, `seo images`, `translator check`, `translator init`, `component create`, `component delete`,
  `list`, `get`, `browse`, `sync`, `version`, and `skill add`/`update`/`status`. All warnings and
  update notices write to `stderr` (and update banners are automatically suppressed on `--json`,
  `--stdout`, non-TTY streams, `CI`, or `SLICE_AGENT=1`) so `stdout` stays valid JSON.
- **Non-TTY fail-fast** — when `stdin`/`stdout` is not a TTY (or `CI`/`SLICE_AGENT=1` is set),
  interactive commands (`init`, `component create`, `component delete`, `get`, `skill`) exit `1`
  immediately with `[cli.non-interactive]` and the exact flags needed instead of hanging on prompts.
- **Offline version check** — `slice version --json --offline` prints local versions without
  querying npm.

## Command Summary
| Command | Alias | Purpose |
| --- | --- | --- |
| `slice init` | - | Initialize project structure, install Visual components and seed `AGENTS.md` + generated docs. |
| `slice dev` | - | Start development server and regenerate project documentation. |
| `slice build` | - | Build production output (bundles + dist) and check generated docs for scaffolded projects. |
| `slice build clean` | - | Remove generated bundles. |
| `slice build info` | - | Show bundle configuration summary. |
| `slice export` | - | Package the production build for a static host (experimental). |
| `slice start` | - | Start production server. |
| `slice component create` | `slice comp new` | Create a local component. |
| `slice component list` | `slice comp ls` | List local components. |
| `slice component delete` | `slice comp remove` | Delete a local component. |
| `slice get` | `slice registry get` | Install components from registry. |
| `slice browse` | `slice registry list` | List official registry components. |
| `slice sync` | `slice registry sync` | Check (`--check`), diff (`--diff [name]`), or safely update (`-y` preserves local edits, `--force` overwrites) official components using `slice-components.lock.json`. |
| `slice docs` | - | Search and retrieve framework or Slice.js Components Markdown. |
| `slice docs generate [all\|agents\|types\|events\|components]` | - | Generate project docs (`all` = `agents` + `types` + `events`; `components` is opt-in on demand). |
| `slice docs check [all\|agents\|types\|events\|components]` | - | Check generated project docs for drift (`all` checks `agents` + `types` + `events`). |
| `slice diagram` | - | Generate or export interactive component & event architecture diagrams on demand (HTML, SVG, Draw.io, Excalidraw, D2, Mermaid, ASCII, JSON). |
| `slice list` | - | Shortcut for `slice component list`. |
| `slice version` | `slice v` | Show CLI version. |
| `slice doctor` | `slice diagnose` | Run project diagnostics. |
| `slice lint` | - | Run the project's ESLint (refreshes generated declarations first). |
| `slice typecheck` | - | Type-check with the project's TypeScript (jsconfig.json). |
| `slice setup lint` | - | Add ESLint + the shared config (and optionally TypeScript) to a project. |
| `slice types generate` | - | Alias of `slice docs generate types`; generate TypeScript typings for `slice.build`. |
| `slice help` | `slice --help` | Show CLI help. |

## `slice build` options
| Flag | Purpose |
| --- | --- |
| `--strict-external` | Fail the build if a `node_modules` dependency cannot be resolved. See [External Dependencies](/Documentation/External-Dependencies). |
| `--no-validate` | Skip the component prop validation described below. |
| `--no-minify` | Disable minification (on by default). |
| `--no-obfuscate` | Disable obfuscation (on by default). |
| `--sourcemap` | Emit a `.map` next to each minified bundle (off by default so source isn't shipped unless asked). |
| `--hash-filenames` / `--no-hash-filenames` | Add a content hash to bundle filenames (`slice-bundle.home.a1b2c3d4.js`) for `Cache-Control: immutable` CDN caching (**on by default**). Pass `--no-hash-filenames` for stable unhashed names. |
| `--compress` | Precompress `dist/` assets to `.gz` and max-quality `.br` (brotli). Off by default (brotli max is slow — use it for release builds). |
| `--include-devtools` | Opt back into bundling the dev-only Structural DevTools panels into `slice-bundle.framework.js` (excluded from production by default). |
| `--json` | Emit a unified machine-readable JSON build report (`{ ok, command, summary, findings, nextSteps, data }`). Cannot be combined with `--preview` or `--serve`. |
| `--preview` | Start a preview server after building. |

### Native ESM bundler, source maps, hashed filenames & precompression
- **Native ESM code splitting:** `slice build` compiles all route, critical, shared, and framework (`slice-bundle.framework.<8-hex>.js`) entries with `esbuild` (`format: 'esm'`, `splitting: true`, `keepNames: true`), emitting browser-native ES modules (`slice-bundle.<key>.<8-hex>.js`) and automatic shared chunks (`slice-chunk.<name>.<hash>.js`) with symbol-level tree-shaking and zero `new Function` / inline-script glue (strict CSP `script-src 'self'` compatible).
- **`--sourcemap`** maps each minified bundle back to its readable pre-minified form, so production stack traces are debuggable. Off by default (source isn't shipped unless you opt in).
- **`--hash-filenames`** (enabled by default; opt out with `--no-hash-filenames`) names bundles by content hash (`slice-bundle.<key>.<8-hex>.js`, alongside `slice-chunk.<name>.<hash>.js`) so `slice start` and static hosts (`vercel`, `nginx`) can serve them with `Cache-Control: public, max-age=31536000, immutable` while keeping `bundle.config.json` `no-store`. The runtime loads every bundle by the filename recorded in `bundle.config.json`, so hashing works automatically with no extra configuration.
- **`--compress`** writes a `.gz` and a brotli `.br` beside every text asset in `dist/` (including `slice-bundle.*` and `slice-chunk.*`). `slice start` serves the precompressed variant per the client's `Accept-Encoding` (brotli preferred), instead of compressing on every request.
- **`--include-devtools`** opts back into bundling the dev-only Structural DevTools panels (`Debugger`, `EventManagerDebugger`, `ContextManagerDebugger`, `TranslatorDebugger`, `LeakInspector`, `LogViewer`) into `slice-bundle.framework.js`. They are excluded from production builds by default because `Slice.js` only mounts them in development mode.

### Reproducible builds
Set `SOURCE_DATE_EPOCH` (integer seconds since the Unix epoch) so the timestamps embedded in the bundle metadata/config are deterministic and a clean rebuild is byte-identical:

```bash title="Reproducible build"
SOURCE_DATE_EPOCH=$(git log -1 --format=%ct) slice build
```

Unset, the current time is used.

### Validation on build
Before bundling, `slice build` runs one validation pass over the project and **blocks** on anything that would ship a broken bundle:

- `sliceConfig` combinations that build but misbehave (for example `context.enabled` with `events.enabled` off: ContextManager reactivity runs through EventManager, which is not bundled).
- Component files that cannot be bundled: a syntax error, no `default export` while registered as a component, or an unresolved relative import.
- A component registered in `components.js` whose file does not exist, or that points at a category with no `paths.components` entry, or whose category folder is missing. The runtime resolves `<Category>/<Name>/<Name>.js`, so none of those can load.
- Duplicate component names across configured categories (`component.duplicate-name`): when the same component folder name exists in two or more categories under `paths.components` (for example `Visual/Button` and `ChartsVisual/Button`), `slice doctor`, `slice build`, and `slice component list` fail instead of silently letting the later category overwrite the earlier one in `components.js`. Rename custom/library components with a domain prefix (e.g. `ChartButton`), or remove the duplicate to reuse the host app component.
- A reserved build directive (`id`, `sliceId`, `singleton`) declared in `static props`. The runtime strips it before setters run, so it is a silent no-op: pass it to `slice.build(name, { id })` instead.
- `api/index.js` with a syntax error. The server entry is not part of the bundle, but the deploy fails on it all the same.
- `src/routes.js` with a syntax error or an unresolved relative import. That file is served as-is and loaded by the browser (it is not bundled), so a broken import stops the router from loading even though the bundle builds.
- Static props with an unknown `type` (single string or union array such as `['string', 'object']`), a `schema` on a non-`object` prop, an `items` on a non-`array` prop, or `allowedValues` that don't match the declared `type`. Top-level `const` bindings, `Object.freeze(...)`, spreads, `Object.keys`/`Object.values`, pure array transforms, and relative `export const`/`export default` imports are resolved statically; only genuinely dynamic expressions or mutable `let`/`var` bindings emit `[prop.computed-metadata]`.

Advisories are printed but do not block: a `type: "any"`, a `required` prop without a default, a `slice.build()` of a name that is not registered, a component folder without its `<Name>.js`, a route whose `component` is not in `components.js` (it throws only when that route is visited), a route written as `:id` instead of `${id}` (Slice only compiles `${…}` patterns, so a `:param` route is treated as a literal and never matches), an app-owned dynamic leaf route view missing `update()` (`route.missing-update`), or clearing a container with `.innerHTML = ""` inside a component that builds Slice children without calling `destroyByContainer()` (`component.unsafe-innerhtml-clear`).

`slice doctor` reports the exact same classification in its **Configuration** and **Components & Routes** rows, because both commands run the same pass and the same helper decides what is blocking. Skip the component checks with `--no-validate` (not recommended); the `sliceConfig` and `routes.js` rules always run. See [Static Props](/Documentation/Static-Props) for the prop schema.

Doctor does not compile and does not boot the app: it cannot prove that esbuild resolves the whole graph, that `dist/` is complete, or that the server starts. Use it as a fast first gate, then `slice build`, then run the app.

### Exit codes
`slice build` exits 1 on a blocked build. `slice doctor` exits 1 when any row is a failure (it exits 0 when there are only warnings), so it can be used as a pre-deploy check: `slice doctor && slice build`.

## Recommended package scripts

Use these scripts inside initialized projects:

```bash
pnpm run dev
pnpm run build
pnpm run start
pnpm run browse
pnpm run get -- Button
pnpm run sync
pnpm run component:create -- UserCard --category AppComponents
pnpm run component:list
pnpm run component:delete -- UserCard --category AppComponents --yes
pnpm run slice:types
```

Equivalent npm forms are the same with `npm run ...`.

If you prefer direct execution through local devDependencies, use `pnpm exec`:

```bash
pnpm exec slice dev
pnpm exec slice get Button
```

If the CLI is installed globally, you can run `slice ...` directly from PATH.

## docs

`slice docs` provides a read-only documentation interface for both documentation catalogs:

- `framework` — framework, CLI, lifecycle, routing, and architecture documentation from `slicejs_docs`.
- `components` — Visual and Service APIs and examples from Slice.js Components.

```bash title="Search either catalog"
slice docs search "service lifecycle" --source framework
slice docs search "modal confirmation" --source components
slice docs search "pagination" --source all
```

```bash title="Retrieve authored Markdown"
slice docs get getting-started/services --source framework --stdout
slice docs get Button --source components --stdout
```

Use `--json` for scripts and agents:

```bash
slice --no-version-check docs search "table pagination" --source components --json
slice --no-version-check docs get Button --source components --json
```

`slice docs get` reads documentation only. It does not install component source files; use
`slice get <Name>` when the component itself should be added to the project.

## docs generate / docs check

The local half of `slice docs` maintains the project's own documentation. It does not touch the
remote catalogs.

```bash
slice docs generate            # all: agents + types + events
slice docs generate agents     # components.js + AGENTS.md generated blocks
slice docs generate types      # .d.ts + slice-events.generated.js
slice docs generate events     # docs/events/* (--preset supported)
slice docs generate components # opt-in: docs/components/* (--preset supported)

slice docs check               # read-only drift check for all (agents + types + events)
slice docs check agents|types|events|components
```

`slice docs generate` writes:

- `src/Components/components.js` and the category inventories inside each
  `src/Components/<Category>/AGENTS.md`;
- the root category table and `CLAUDE.md` when missing;
- `src/slice-build.generated.d.ts`, the runtime shim and `src/slice-events.generated.js`;
- `docs/events/index.md`, one page per namespace, `diagram.mmd` and an offline interactive
  `diagram.html` with a zero-dependency Sugiyama orthogonal layout, presets, and multi-format export.

Component diagrams (`docs/components/*`) are intentionally **on-demand / opt-in**: they are **not**
generated by `slice docs generate` (`all`) and are **not** drift-checked by `slice docs check` or
`slice build`. Run `slice diagram` (or explicitly `slice docs generate components`) whenever you want
to inspect or export the component hierarchy.

`slice docs check` compares the generated files with the current project and exits non-zero when
they drift. Use it in CI; use `slice docs generate` to fix.

`slice dev` regenerates before starting the watch server. `slice build` runs `slice docs check` for
projects that already have the scaffold (`AGENTS.md` + `docs/events/index.md`). `slice doctor` has a
**Documentation** row for missing guides, placeholders and drift.

See [Documentation & AGENTS.md](/Documentation/Documentation-System) for the full workflow, the
module-first layout and the generated-vs-authored rules.

## diagram

Generates or exports **on-demand** architecture diagrams of your project's **component hierarchy**
or **event flow** directly from static AST analysis — with **zero external dependencies** and no CDN.
Both component and event diagrams share the same Sugiyama layered orthogonal layout engine, official
Slice.js visual themes, and multi-format exporters.

Component diagrams are exploratory tools meant to be invoked when needed (onboarding, design reviews,
audits, or exporting to Draw.io/Excalidraw/SVG) — they are not enforced as a stale-doc gate during
`slice docs check` or `slice build`.

```bash title="Explore a route or component interactively"
slice diagram --view /dashboard --open
slice diagram --component AppShell --depth 2 --open
slice diagram --view / --format ascii
```

```bash title="Export to Draw.io, Excalidraw, SVG, D2, Mermaid, or JSON"
slice diagram --view /dashboard -o dashboard.drawio
slice diagram --view /dashboard --preset sketch-board -o dashboard.excalidraw
slice diagram --view /dashboard --preset blueprint-cad -o dashboard.svg
slice diagram --view /dashboard --preset monochrome-print -o dashboard-print.svg
slice diagram --events -o events.drawio
slice diagram --events --namespace auth --preset slice-minimal -o auth-events.svg
slice diagram --view /dashboard --json
```

### Options

| Flag | Default | Notes |
| --- | --- | --- |
| `--view <route>` | all routes | Scope hierarchy to a specific route path or route component (e.g. `/dashboard`). Isolates both nested `children` and flat `MultiRoute` shells without pulling sibling views. |
| `--component <name>` | — | Scope to a component's upstream/downstream neighborhood. |
| `--events` | `false` | Render or export the project event flow graph instead of the component hierarchy. |
| `--namespace <ns>` | all | Filter the event graph to a single namespace (used with `--events`). |
| `--depth <n>` | unlimited | Maximum traversal depth (non-negative integer). |
| `--direction <dir>` | `both` | Neighborhood direction for `--component`: `both`, `downstream`, or `upstream`. |
| `--layout <orientation>` | `TD` (`LR` for `--events`) | Layout orientation: `TD` (top-down) or `LR` (left-right). |
| `--preset <name>` | `slice-engineering` | Visual/export theme preset (see table below). Alias: `--style <engineering\|minimal\|drawio\|sketch\|blueprint\|monochrome>`. |
| `--format <fmt>` | `ascii` (or `html` with `--open`) | Output format: `ascii`, `mmd`, `html`, `svg`, `drawio`, `excalidraw`, `d2`, or `json`. Auto-inferred from `-o` extension (`.drawio`, `.excalidraw`, `.svg`, `.d2`, `.mmd`, `.html`, `.json`, `.txt`). |
| `-o, --out <path>` | stdout (or `docs/components/diagram.html` with `--open`) | Write output to a file path. |
| `--open` | `false` | Generate the interactive HTML explorer and open it in the default browser. |
| `--hide-services` | `false` | Exclude `Service` singletons from component diagrams. |
| `--hide-visual` | `false` | Exclude `Visual` UI primitives from component diagrams. |
| `--no-lazy` | `false` | Exclude lazy `MultiRoute` sub-views. |
| `--include-tests` | `false` | Include internal test-harness routes and components (e.g. `/__test`, `TestHarness`), which are excluded by default. |
| `--exclude <items>` | — | Comma-separated route paths or component names to hide from the diagram and all exports (e.g. `/404,NotFound`). |
| `--group-by <mode>` | `shell` | Group nodes visually: `shell` (MultiRoute lazy views), `category` (C4-style domain/category containers), or `none`. |
| `--heatmap` | `false` | Color component cards by source weight (`<5 KB`, `5–15 KB`, `15–40 KB`, `>=40 KB`) with KB badges and legend for bundle audits. |
| `--json` | `false` | Print machine-readable JSON graph (nodes, edges, routes, cycles, orphans, dynamic calls). |

### Visual & export presets

Every preset works in both the interactive HTML explorer (live switcher + Dark/Light toggle) and
static CLI exports (`svg`, `drawio`, `excalidraw`, `mmd`, `d2`). Exports are strictly **WYSIWYG**:
they always include the exact active scope, category toggles, hidden nodes/routes, collapsed
subtrees, preset, and Light/Dark theme currently visible on screen, with an aspect-ratio-aware
layout (2D connected-component packing + dense-layer sub-row folding) so large apps stay readable:

| Preset | Aliases | Intended use |
| --- | --- | --- |
| `slice-engineering` | `engineering`, `detailed`, `default` | Deep Ocean & Petrol Slice.js aesthetic with category accents, routes, props/event badges, and full architectural metadata (supports Dark & Light). |
| `slice-minimal` | `minimal`, `clean`, `compact` | High whitespace, crisp Porcelain Mist cards, hidden secondary metadata — ideal for slides and docs (supports Light & Dark). |
| `drawio-classic` | `drawio`, `diagrams`, `classic`, `architecture` | Clean Draw.io / diagrams.net paper grid with soft-shadow flat cards and classic semantic pastel fills. |
| `sketch-board` | `sketch`, `excalidraw`, `whiteboard` | Warm Excalidraw-inspired whiteboard style with deterministic hand-drawn double-pass SVG strokes (`sketch=1` in Draw.io, `roughness: 1` in Excalidraw) for workshops and RFCs. |
| `blueprint-cad` | `blueprint`, `cad`, `technical` | Dark architectural blueprint grid with corner registration marks, crisp cyan linework, and sharp corners. |
| `monochrome-print` | `print`, `monochrome`, `bw`, `paper` | Pure black-and-white high-contrast diagram with zero shadows — ready for PDFs, specs, and print. |

The self-contained HTML explorer (`--open` or `--format html`) fits cleanly on a single toolbar row
with a compact **Filters** popover (layer toggles, `Tests` toggle when internal harnesses exist,
`Group by` `Lazy views` / `Category (C4)` / `Off`, max depth, and **Weight heatmap (KB)**), `/`
search, **double-click drill-down with breadcrumb trail** (`All / /dashboard / CompareView`),
per-node/route hiding (**Hide from diagram** in the inspector or `Shift+Click`, with a **Hidden (N)**
restore drawer), subtree collapse/expand, lineage highlighting, a slide-over inspector (`static props`,
events, routes, callers, dynamic calls), a health/drift drawer, and one-click WYSIWYG export:
**Copy PNG to clipboard**, **Download PNG (2×)**, **SVG** (with filter header & legend), **Draw.io
(`.drawio`)**, **Excalidraw (`.excalidraw`)**, **Mermaid (`.mmd`)**, **D2 (`.d2`)**, and **JSON**.

### pnpm build-approval note
With pnpm v10+, lifecycle scripts are gated by `allowBuilds` in `pnpm-workspace.yaml`.
`slice init --pm pnpm` automatically configures:

```yaml
allowBuilds:
  slicejs-cli: true
```

For existing projects that do not have that setting yet, use:

```bash
pnpm approve-builds slicejs-cli
```

Use direct CLI commands (`slice ...` or `npx slicejs-cli ...`) mainly for bootstrapping (`init`) or
when scripts are not yet configured.

## init
Creates a new project folder and initializes it with the framework structure and the starter
components from the official registry. Everything — `package.json`, `node_modules`, lockfile,
`src/`, `api/` — is created **inside** the new folder.

```bash title="Initialize a project"
npx slicejs-cli init
```

```bash title="Non-interactive"
npx slicejs-cli init my-app -y --pm pnpm
```

### Options
| Flag | Type | Default | Notes |
| --- | --- | --- | --- |
| `[name]` | `string` | `my-slice-app` | Project name (positional). |
| `-y, --yes` | `boolean` | `false` | Skip interactive prompts. |
| `--pm <pm>` | `pnpm \| npm` | auto-detected | Package manager to use. When omitted, init detects it (user agent → available binaries) and only asks when ambiguous. |

What it does:
- Creates the project folder and a `package.json` inside it (before any install, so
  dependencies always anchor to the project folder).
- Pins the chosen package manager in the `packageManager` field; later commands
  (`slice doctor`) detects it from there or from the lockfile.
- Installs `slicejs-web-framework` (dependency) and `slicejs-cli` (devDependency)
  with the chosen package manager. Versions are not hard-pinned, so pnpm
  release-age policies (`minimumReleaseAge`) resolve cleanly.
- Creates `api/` and `src/` structure from the framework base.
- Installs the starter Visual and Service components from the registry.
- Configures package scripts (dev, build, start, get, browse, sync, etc.).

## dev
Starts the development server and serves from `/src`.

```bash title="Start dev server"
npm run dev
```

### Options
| Flag | Type | Default | Notes |
| --- | --- | --- | --- |
| `-p, --port` | `number` | `3000` | Defaults to 3000 unless `-p` is passed. Falls back to port+1 if the requested port is busy. |
| `--no-hmr` | `boolean` | `false` | Disable hot module reload (HMR is enabled by default). |

### Behavior
- Ensures `src/` and `api/` exist (otherwise suggests `slice init`).
- Falls back to port+1 if the requested port is busy.
- Uses `api/index.js` with `--development`.

### Import support scope
- Supported: relative imports, bare npm packages (`import 'pkg'`), and absolute imports whose file exists under `src/public/`.
- `slice dev` and `slice build` keep the same rule for preserved absolute (`public/`) imports.
- See [External Dependencies](/Documentation/External-Dependencies) for npm packages.

## start
Starts the production server and serves from `/dist`.

```bash title="Start production server"
npm run start
```

If `dist/` or `dist/bundles/bundle.config.json` is missing, `slice start` runs `slice build`
automatically. `src/` and `api/` are still required: the server entrypoint is `api/index.js`.

### Options
| Flag | Type | Default | Notes |
| --- | --- | --- | --- |
| `-p, --port` | `number` | `3000` | Priority: `--port` → `sliceConfig.server.port` → `3000`. Falls back to port+1 if the requested port is busy. |

Production serves static assets from `src/public/` (copied into `dist/`) at the root URL - e.g. `/Themes`, `/Styles`, `/images`.

Production does **not** expose `/Components`, the `/dist` tree, source maps, `.d.ts`, `.env`,
`package.json` or `node_modules`. Only `/dist/bundles/` remains as a legacy mirror for older assets;
component source and declarations are not public.

A real `404` requires SEO. Without SEO the fallback returns the shell with `200` (soft 404). See
[Deployment](/Documentation/Deployment) for the full hosting matrix and
[Server Entrypoint](/Documentation/Architecture/Server-Entrypoint) for the fallback rules.

## build
Builds production output by analyzing dependencies, generating bundles, and writing files to `/dist`.
The default output is a compact, phase-by-phase summary: files optimized, build size, bundle counts
and the request reduction. Per-file sizes and the per-route bundle list are opt-in with `--verbose`.

It also writes `dist/slice-env.json` (the shared public env payload) and
`dist/slice-env.generated.js` (the ESM shim the runtime imports). There is no env endpoint in
production; `slice dev` keeps the live `/slice-env.json` provider.

Production builds include **Structural framework components** in bundles to avoid runtime fetches.
These entries are stored as `Framework/Structural/<ComponentName>` in bundle config.

```bash title="Build production output"
npm run build
```

### Options
| Flag | Type | Default | Notes |
| --- | --- | --- | --- |
| `-a, --analyze` | `boolean` | `false` | Analyze only, do not generate bundles. |
| `-v, --verbose` | `boolean` | `false` | Show per-file optimization, per-route bundles and analysis metrics. |
| `--no-minify` | `boolean` | `false` | Disable minification (enabled by default). Debug only. |
| `--no-obfuscate` | `boolean` | `false` | Disable obfuscation (enabled by default). |
| `--preview` | `boolean` | `false` | Start preview server after build. |
| `--serve` | `boolean` | `false` | Start preview server without building. |
| `--skip-clean` | `boolean` | `false` | Skip cleaning dist before build. |
| `--sourcemap` | `boolean` | `false` | Emit `.map` files next to minified bundles. `slice export` filters them out; never publish them. |
| `--hash-filenames` / `--no-hash-filenames` | `boolean` | `true` | Add a content hash to bundle filenames for immutable CDN caching (enabled by default). |
| `--compress` | `boolean` | `false` | Precompress dist assets to `.gz` and `.br`. `slice export` does not publish the precompressed siblings. |
| `--allow-unoptimized` | `boolean` | `false` | Succeed even if some files could not be minified; they ship as-is. |
| `--no-validate` | `boolean` | `false` | Skip component prop validation before building. |
| `--strict-external` / `--no-strict-external` | `boolean` | strict | Fail (default) or continue when a `node_modules` dependency cannot be resolved. |

### Subcommands
| Command | Purpose |
| --- | --- |
| `slice build clean` | Remove generated bundle files and config. |
| `slice build info` | Show bundle configuration summary. |

### Import support scope
- Supported: relative imports, bare npm packages (`import 'pkg'`), and absolute imports whose file exists under `src/public/`.
- `slice dev` and `slice build` keep the same rule for preserved absolute (`public/`) imports.
- See [External Dependencies](/Documentation/External-Dependencies) for npm packages.

## export (experimental)
Packages `dist/` for a static host — Cloudflare Pages, Netlify, Vercel, nginx, GitHub Pages or S3 —
with no Express and no long-running Node process. See [Deployment](/Documentation/Deployment) for
the full guide.

```bash title="Static export"
npm exec slice export --from-dist --host cloudflare
npm exec slice export --host vercel
```

It flattens `dist/public` to the root, copies `slice-env.json` + `slice-env.generated.js`,
prerenders every literal SEO route (and `sitemap.paths` patterns), writes a real `404.html`, and
generates the host rules. `Components/` is pruned by default so component source is not fetchable
(Express production also 404s it); use `--keep-components` only for debugging. `slice build` +
`slice start` remains the Express mode; both share the same `dist/`.

| Flag | Default | Notes |
| --- | --- | --- |
| `-o, --out <dir>` | `dist-static` | Output directory. Validated before writing: `.`, `src`, `dist`, `api`, ancestors, paths outside the project and existing folders that are not a previous export are rejected. |
| `--from-dist` | `false` | Reuse `dist/` instead of running a build. |
| `--host <name>` | `cloudflare` | `cloudflare`, `netlify`, `vercel`, `nginx`, `github`, `s3`, `none`. |
| `--seo <file>` | auto | Manifest override (`seo.json` / `public/seo.json`). |
| `--origin <url>` | manifest | Canonical origin override. |
| `--images <file>` | auto | Social card manifest (`public/og/manifest.json`). |
| `--no-prerender` | `false` | Shell + SPA fallback only. |
| `--spa` | `false` | Serve unknown routes with `index.html`. Without SEO the fallback is already on. |
| `--keep-components` | `false` | Keep `Components/` in the export. Component source becomes fetchable; for debugging only. |
| `--check` | `false` | Validate an existing export; write nothing. |
| `--dry-run` | `false` | Report what would be written. |
| `--sourcemap` | `false` | Delegated to build, but maps are filtered from the export. |
| `--hash-filenames` / `--no-hash-filenames` | `true` | Delegated to build (enabled by default). |
| `--compress` | `false` | Delegated to build. `.br`/`.gz` siblings are copied; the host must be configured to serve them (`brotli_static`/`gzip_static`, etc.). |
| `--no-minify` | `false` | Delegated to build; debug only. |
| `--no-obfuscate` | `false` | Delegated to build. |

The export is an allowlist: it publishes `App/`, `bundles/`, `Slice/`, `locales/`, `events/`,
`public/*` flattened to the root, and eight root files (`routes.js`, `sliceConfig.json`,
`slice-env.json`, `slice-env.generated.js`, `robots.txt`, `sitemap.xml`, `manifest.json`,
`service-worker.js`, plus `slice-events.generated.js` when `events.ui.enabled`). It skips `utils/`,
`AppConfig.js`, generated `.d.ts`, `.map*`, `.env*`, `package.json`, lockfiles, `node_modules` and
`.git`.

With SEO, the default is a **real 404** (`404.html`) and no catch-all. Known routes and
`sitemap.paths` patterns are prerendered; add `sitemap.paths` for dynamic routes that must exist as
files, or pass `--spa` to let the client router own unknown paths.

Cloudflare/Netlify, Vercel and nginx get server-side locale redirects. GitHub Pages, S3 and
`--host none` cannot express them, so the export writes portable HTML redirect pages
(`meta refresh` + `rel=canonical` + `noindex`).

`--spa` is host-specific: Netlify writes `/* /index.html 200`, Vercel a `/(.*)` rewrite, nginx
`try_files ... /index.html`, and Cloudflare omits `404.html` so Pages auto-SPA. GitHub/S3/none write
the shell as `404.html` and keep a `404` status. Vercel redirects use `statusCode` (301/302);
`permanent` would produce 308/307.

The export is **root-only**: serve it at a domain or subdomain root. Subpath hosting
(`https://user.github.io/repo/`) is not supported, because the public route must stay the same as the
app route.

A static export has **no `/api/*`**: it is files only. If the app needs backend routes, deploy with
`slice build` + `slice start` (Express) on a Node host, or point the static frontend at a separate API
origin. Do not route `/api` through the SPA fallback.

`dist-static/` is a separate folder on purpose: `dist/` is the Express layout (`App/` at `/App`,
`public/` at `/`, explicit root files), while a static host needs `public/*` at `/`, a root
`index.html`, `404.html` and host rules. Keeping them separate preserves `slice start` and makes the
upload boundary explicit.

`--check` validates the runtime files, the allowlist, source maps and declarations, `.env*`,
`package.json`, `node_modules`, `sourceMappingURL=`, host-rule coherence, and literal route coverage
when there is no SPA fallback. It does **not** enumerate `${param}` routes or verify every referenced
asset; it warns when a bundle calls `fetch("/api/...")` because a static host cannot serve Express
routes. Run it in CI before uploading.

## component create
Creates a new local component and registers it in `components.js`. Runs interactively, or
non-interactively when you pass the name and category on the command line.

```bash title="Interactive (prompts for name + category)"
npm run component:create
```

```bash title="Non-interactive (pass name + --category)"
npm run component:create -- UserCard --category AppComponents
npm run component:create -- AuthService -c Service
```

```bash title="Through the npm script (note the -- separator)"
npm run component:create -- UserCard --category Visual
```

| Argument / option | Notes |
| --- | --- |
| `[name]` | Component name (positional). If omitted, you are prompted. |
| `-c, --category <category>` | A category from `paths.components` in `sliceConfig.json` (e.g. `Visual`, `Service`, `AppComponents`). If omitted, you are prompted. |

Only the missing pieces are prompted, so `npm run component:create -- UserCard` asks just for the
category. Passing both runs with no prompts — useful for scripts and AI agents.

Rules:
- Name must start with a letter and be alphanumeric.
- Visual components get `.js`, `.html`, `.css`; Service components get `.js` only.
- An invalid `--category` fails with a message listing the valid categories.

## component list
Lists local components by scanning category paths from `sliceConfig.json` and rewrites
`src/Components/components.js`. The default output is a compact category summary; it does not print
a huge table.

```bash title="List components"
npm run component:list
```

| Option | Purpose |
| --- | --- |
| `-a, --all` | List every component, grouped by category |
| `-c, --category <name>` | Only one category |
| `--json` | Machine-readable `{ total, categories }` output |

```bash title="Focused output"
npm run component:list -- --all
npm run component:list -- --category Visual
npm run component:list -- --json
```

## component delete
Deletes a local component and updates `components.js`. Interactive by default; pass the name,
`--category`, and `--yes` to delete non-interactively.

```bash title="Interactive (select + confirm)"
npm run component:delete
```

```bash title="Non-interactive"
npm run component:delete -- UserCard --category AppComponents --yes
```

| Argument / option | Notes |
| --- | --- |
| `[name]` | Component to delete. If omitted, you pick from a list. |
| `-c, --category <category>` | Category to look in. If omitted, you are prompted. |
| `-y, --yes` | Skip the confirmation prompt (required for a fully non-interactive run). |

## get / registry get
Downloads components from the official registry (Visual or Service) into your project.

```bash title="Get components"
npm run get -- Button Card Input
```

### Options
| Flag | Type | Default | Notes |
| --- | --- | --- | --- |
| `-f, --force` | `boolean` | `false` | Overwrite existing components. |
| `-s, --service` | `boolean` | `false` | Install as Service instead of Visual. |

Notes:
- If no names are provided, the CLI opens an interactive selector.
- Registry is fetched from the Slice docs repo.

## browse / registry list
Lists available registry components.

```bash title="Browse registry"
npm run browse
```

## sync / registry sync
Updates local Visual components to latest registry versions. Service components are detected but
not updated automatically.

```bash title="Sync components"
npm run sync
```

### Options
| Flag | Type | Default | Notes |
| --- | --- | --- | --- |
| `-f, --force` | `boolean` | `false` | Skip confirmation and force update. |

## doctor
Runs project diagnostics (structure, config, SEO, dependencies, components and routes, the server
entry, external imports, port availability) and exits 1 when any row is a failure, so it works as a
gate. Rows marked as warnings are advisory and exit 0.

Three rows cover what only a static check can see before a deploy:

- **Configuration** validates `sliceConfig.json` against the framework's published
  `sliceConfig.schema.json` (a string `port` is a pipe for `listen()`, a string `"false"` is truthy),
  and applies the same combination rules as the build.
- **Dependencies** warns when the declared `slicejs-web-framework` range rejects the installed
  version, or when the installed CLI requires a different one — the `^3.5.0`-with-4.x case that
  shipped a broken install.
- **Server entry** parses `api/index.js`; the build never executes it, so a syntax error there used to
  reach production as a 500.

The **Configuration** and **Components & Routes** rows use the same rules as `slice build`: if the
build would be blocked, doctor fails too, with the same message.

Below the summary table, `slice doctor` (and `slice build` / `slice docs check`) prints **agentic
actionable findings by default**: every blocking error and advisory warning includes its stable
`[rule.code]`, exact `file:line` location, a concrete `→ Fix:` instruction, and a numbered **How to
proceed** plan.

`slice doctor` also ships a **consultable rule catalog**, **deterministic auto-fixes**, and
**multi-format output** (including Token-Oriented Object Notation `toon` for coding agents and
`sarif` 2.1.0 for GitHub Code Scanning):

| Flag / Subcommand | Purpose |
| --- | --- |
| `--format <text\|json\|toon\|sarif\|md>` | Choose output format (`text` by default; `toon` minimizes LLM token usage on tabular findings; `sarif` integrates with GitHub Code Scanning; `md` renders PR-ready Markdown). |
| `--json` | Backward-compatible alias for `--format json`. |
| `--fix` | Apply deterministic artifact repairs (`docs.drift`, `seo.sitemap-stale`, `types.missing`, `components.js` rescan) and surgical AST fixes (`route.colon-param`, `component.unsafe-innerhtml-clear`, `route.history-bypass`), then re-verify. |
| `--dry-run` | Preview planned fixes without writing to disk (use with `--fix`). |
| `--only <code1,code2>` | Restrict `--fix` to specific rule codes. |
| `--strict` | Exit with code `1` when advisory warnings are present (useful as a strict CI gate). |
| `slice doctor rules` | List every diagnostic rule (`--category`, `--severity`, `--fixable`, `--format text\|json\|toon\|md`). |
| `slice doctor explain <code>` | Show why a rule matters, before/after examples, and exact remediation (`--format text\|json\|toon\|md`). |

```bash title="Run diagnostics, inspect rules, and apply deterministic fixes"
npm run slice:doctor
slice doctor --format toon
slice doctor --format sarif > doctor.sarif
slice doctor --strict
slice doctor --fix --dry-run
slice doctor --fix --only route.colon-param,component.unsafe-innerhtml-clear
slice doctor rules --fixable --format toon
slice doctor explain component.unsafe-innerhtml-clear
```

See [Diagnostics: `slice doctor` vs `slice-js-developer` skill](/Documentation/Documentation-System) for the full responsibility split between `slice doctor`, the coding-agent skill, `slice lint`, and project tests.

## lint
Runs the project's ESLint with the config it declares. The CLI does not bundle ESLint: install it in
the project (`npm i -D eslint`). `slice lint` is a thin wrapper so scripts and CI do not need to know the binary name.

```bash title="Lint"
npm exec slice lint
npm exec slice lint --fix
npm exec slice lint src/Components
npm exec slice lint --no-types        # skip the declaration refresh
```

Before ESLint runs, `slice lint` regenerates the generated declarations (and `jsconfig.json`) when the
project uses them, so the editor and `slice typecheck` never read a stale `.d.ts`. `--no-types` skips
that phase. The command propagates ESLint's exit status.

The shared flat config ships with the CLI, so a project's config is one import:

```js title="eslint.config.js"
import slice from 'slicejs-cli/eslint-config.js';

export default [
  ...slice,
  // App-specific globals go last, by design.
  { languageOptions: { globals: { ToastProvider: 'writable' } } },
];
```

It provides the browser environment plus the `slice`/`Slice` globals **only for `src/`**, Node globals for
`api/`, `scripts/` and `*.config.js`, `js.configs.recommended`, a set of rules that warn rather
than block, ignores for generated and vendored output (`dist/`, `components.js`, `*.generated.js`,
`.agents/`, `.claude/`), and a Node/browser override for `*.spec.js` and `tests/`. Tooling that runs in Node
imports `nodeConfig` instead:

```js title="eslint.config.js (tooling)"
import { nodeConfig } from 'slicejs-cli/eslint-config.js';
export default nodeConfig;
```

A folder that deliberately mixes both worlds (a build script driving a headless browser, docs templates
that are browser components) opts into the other globals with the exported presets:

```js title="eslint.config.js (mixed folder)"
import slice, { nodeGlobals, sliceGlobals } from 'slicejs-cli/eslint-config.js';

export default [
  ...slice,
  { files: ['scripts/og/**'], languageOptions: { globals: { ...nodeGlobals, ...sliceGlobals } } },
];
```

Lint is for style and environment mistakes. Framework invariants — a component that cannot load, a
broken route, a reserved prop, a prop the build rejects — are `slice build` / `slice doctor` rules and
are not duplicated here, so the two can never drift.

### Setting it up in an existing project
`slice setup lint` installs `eslint` and `slicejs-cli` as devDependencies when they are missing,
writes `eslint.config.js` if the project has none, and adds `lint` / `lint:fix` scripts. It never
overwrites a config or a script you already have, and `--dry-run` prints the plan without touching
anything. `--with-types` also installs `typescript`, adds a `typecheck` script, generates the
declarations and writes `jsconfig.json`.

```bash
npm exec slice setup lint
npm exec slice setup lint --dry-run
npm exec slice setup lint --with-types
```

`slice init` does not install ESLint: the linter is a choice, and choosing it later is one command.

## typecheck
Runs the project's own TypeScript over the JS components with `tsc --noEmit`, using the `jsconfig.json`
that `slice types generate` maintains (`allowJs` + `checkJs`). It refreshes the generated declarations
first (unless `--no-types`), then compares the code against them.

```bash title="Type check"
npm exec slice typecheck
npm exec slice typecheck --no-types
npm exec slice typecheck -p tsconfig.json
```

The scope is the generated declarations plus the components and app entry that use them
(`src/Components/**/*.js`, `src/App/**/*.js`, `src/routes.js` and `src/**/*.d.ts`, minus the
public/vendored folders) — not every file in the project. That keeps `tsc` fast; broad `src/**/*.js`
or `api/**/*.js` includes are dropped from `jsconfig.json` when it is maintained. Registered events
are typed, so `slice.events.emit`/`subscribe` reject a payload that does not match the catalog.
The exit code is `tsc`'s.

The two commands split the job: `slice lint` is the fast check editors run on save; `slice typecheck`
is the compiler step for CI. Run it before `slice build`.

## seo

### seo sitemap
Writes `src/public/sitemap.xml` from `seo.json`, and `robots.txt` when the manifest has a `robotsTxt`
block. Only indexable routes are listed; a `${param}` route cannot be enumerated and never appears.

```bash title="Generate the sitemap"
npm exec slice seo sitemap
```

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `--dry-run` | `boolean` | `false` | Reports what would change, writes nothing. |
| `--yes` | `boolean` | `false` | Overwrites an existing file without asking. |

An existing file that would change asks first (default answer: no). A non-interactive run (CI) fails
with a message naming `--yes` instead of waiting for input, and a file whose content is unchanged is
never rewritten.

### seo images
Renders the 1200×630 card each indexable route advertises, from the real page. It boots the app's
`api/index.js` in development on a free port unless you pass `--base-url`.

```bash title="Generate the cards"
npm exec slice seo images
npm exec slice seo images --only=/pricing
npm exec slice seo images --check
```

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `--only <routes>` | `string` | every indexable route | Comma-separated paths. |
| `--base-url <url>` | `string` | boots the app | Use a running server instead. |
| `--selector <css>` | `string` | the viewport | The element to capture (a component demo, a card…). |
| `--out <dir>` | `string` | `src/public/og` | Where the images and the manifest go. |
| `--check` | `boolean` | `false` | Validate dimensions and weight, no browser. |
| `--dry-run` | `boolean` | `false` | Capture and compose, write nothing. |
| `--runner <file>` | `string` | — | Module exporting `prepare(page, route)` / `capture`, for pages behind auth. |
| `--storage-state <file>` | `string` | — | Playwright storage state for a logged-in capture. |

It needs Playwright in the project (`npm i -D playwright && npx playwright install chromium`). The
command writes `<outDir>/manifest.json`, which you pass as `seo.images` so the server merges the cards;
`seo.json` itself is never edited (it is generated). Defaults for the card — `theme`, `selector`,
`template`, `outDir`, `budgetKB` — live in the `images` block of `seo.json`.

### seo check
Validates `seo.json`, cross-checks it against `routes.js`, and compares the committed sitemap with
what the manifest would produce. Exits non-zero on any problem, so it belongs in CI.

```bash title="Validate before deploying"
npm exec slice seo check
```

See [SEO and Share Cards](/Documentation/Architecture/SEO) for the manifest fields and the origin
rules.

## translator

### translator init
Adds the `translator` block to `src/sliceConfig.json` and creates `src/locales/<locale>.json`. It
never overwrites an existing dictionary or an existing value, so it is safe to re-run.

```bash title="Start a translated app"
npm exec slice translator init --locales es,en --default es
```

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `--locales <list>` | `string` | `en` | Comma-separated locales; the default locale is added. |
| `--default <locale>` | `string` | the first locale | Locale an unprefixed URL means. |
| `--path <path>` | `string` | `/locales` | Where `<path>/<locale>.json` is served from. |
| `--dry-run` | `boolean` | `false` | Reports what would change, writes nothing. |

### translator check
Scans `src/Components/**` (`.html` and `.js`), `src/App/index.html`, `src/App/index.js` and
`src/routes.js`, reusing the framework's `data-t` rules (text, `key.ariaLabel`-style attributes,
`data-t-*` params) plus `slice.t()`, `slice.t.ref()`, `slice.t.list()`, `slice.t.ref.list()`,
`slice.translator.ref()` and `tr()`/`translate()`/`$t()` calls. Fails when a key is missing in a
locale, when a list key is not an array, when a plural has no `other`, and reports parameter drift and
raw `href="/…"` links when `localePrefix` is on.

It also checks `slice.t.content('name')` calls: the document must exist in
`src/locales/content/name.json`, and every `copy` in it must have a branch for each locale, the same
shape across branches, and no empty strings.

`data-t` written from JS (`el.innerHTML = '<p data-t="home.x"></p>'`) and keys built dynamically
(``slice.t(`orders.${state}`)``) are not scanned; declare those keys in a template or with a literal
call so the check can see them.

```bash title="Gate a translated app"
npm exec slice translator check
npm exec slice translator check --unused
```

`slice doctor` has a **Translator** row that runs the same scan. See
[Translating an app](/Documentation/Translator).

## version
Shows CLI version info and checks for updates.

```bash title="Version"
npm run slice:version
```

## help
Shows CLI help output.

```bash title="Help"
npm run slice:help
```

## types generate
Alias of `slice docs generate types`. Generates a TypeScript declaration file from your components'
`static props`, so editors can autocomplete and type-check `slice.build('Name', { ... })` calls.

```bash title="Generate typings"
npm run slice:types
```

```bash title="Custom output path"
npm run slice:types -- --output types/slice-build.d.ts
```

| Option | Default | Notes |
| --- | --- | --- |
| `-o, --output <path>` | `src/slice-build.generated.d.ts` | Where to write the generated `.d.ts`. |

Re-run it whenever you add or change component props. The output is generated — don't edit it by
hand, and re-generate (or wire it into your build) to keep autocomplete in sync.

It also writes the event manifest (`src/slice-events.generated.js`), creates `jsconfig.json` when the
project has none, and keeps that config pointed at the generated declarations. `slice lint` and
`slice typecheck` run this refresh for you before they work. Use `slice docs generate` when you also
want the human event catalog and AGENTS inventories.

## Best Practices
Prefer package scripts (`pnpm run ...` / `npm run ...`) for project commands, and `npx slicejs-cli <command>` for bootstrapping and recovery (for example before scripts exist). Run `npm run dev` in one terminal and use another for component commands.

## Gotchas
:::warning
`npm run sync` only updates Visual components. Use `npm run get -- <Service> --service --force` for Service updates.
:::

:::warning
`npm run component:list` rewrites `src/Components/components.js` based on detected folders.
:::
