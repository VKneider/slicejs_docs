# Config, Theming, CLI & External Libraries

The setup/tooling layer — the **distilled essentials** for common tasks. For **exhaustive flag/field enumerations** don't rely on this or on memory: query the MCP (`cli-commands`, `slice-config`, `themes`, `external-dependencies` — see SKILL.md doc_id map) or the offline fallbacks (`slice --help`, `sliceConfig.schema.json`, `slice browse`), which reflect the installed version.

_Verified against v4.x (the `VERSION` `targets` range). On a framework **major** bump, re-verify version-specific details against the MCP or source before trusting them._

---

## `sliceConfig.json`

Fetched at startup; initializes structural components, registers paths, toggles features. A recommended **dev** config:

```jsonc
{
  "debugger": { "enabled": true, "click": "right" },           // "right" | "left"
  "stylesManager": { "requestedStyles": ["sliceStyles"] },     // files in /Styles, no .css ext
  "themeManager": {
    "enabled": true, "defaultTheme": "Slice",                  // defaultTheme REQUIRED when enabled
    "saveThemeLocally": true, "useBrowserTheme": false
  },
  "logger": { "enabled": true,
    "showLogs": { "console": { "error": true, "warning": true, "info": true } } },
  "events":  { "enabled": true, "ui": { "enabled": true, "shortcut": "alt+shift+e" } },
  "context": { "enabled": true, "ui": { "enabled": true, "shortcut": "alt+shift+c" } },
  "paths": {
    "components": {
      "AppComponents": { "path": "/Components/AppComponents", "type": "Visual" },
      "Visual":        { "path": "/Components/Visual",        "type": "Visual" },
      "Service":       { "path": "/Components/Service",        "type": "Service" }
    },
    "themes": "/Themes", "styles": "/Styles", "routesFile": "/routes.js"
  },
  "router":  { "defaultRoute": "/" },
  "loading": { "enabled": true },                              // builds the Loading component on init
  "server":  { "port": 3000, "host": "localhost" }
}
```

Field notes:
- **`debugger`** — runtime component inspector; `click` chooses right/left mouse to open.
- **`events`/`context`** — `enabled` turns on `slice.events`/`slice.context` (no-op when false); `ui.enabled` + `ui.shortcut` add the live debug panels.
- **`paths.components`** — category → `{ path, type }`. `type: "Visual"` loads `.html`/`.css`; `"Service"` loads only `.js`. A wrong `path`/`type` makes `slice.build` return `null` with a misleading "not found".
- **`logger.showLogs.console.<level>`** — which levels reach the console. The buffer is always built (`slice.logger.getLogs()` works regardless).
- **Static assets** — put static files under `src/public/`; everything there is served at the root URL and copied into the build. `Themes`, `Styles` and `images` live under `src/public/` (URLs `/Themes`, `/Styles`, `/images` unchanged).

**Production overrides** — keep app managers on, turn off dev panels + verbose logs:

```jsonc
{
  "debugger": { "enabled": false },
  "events":   { "enabled": true, "ui": { "enabled": false } },
  "context":  { "enabled": true, "ui": { "enabled": false } },
  "logger":   { "enabled": true, "showLogs": { "console": { "error": true, "warning": false, "info": false } } }
}
```

Common config bugs: missing `defaultTheme` when `themeManager.enabled` → unstyled app; a vendored file imported by an absolute path but not placed under `src/public/` → works in dev, breaks in prod; `paths.routesFile` mismatch → router won't start.

**`context.enabled` requires `events.enabled` (build-breaking).** ContextManager reactivity (`setState` → `watch`/`bind`) is delivered through EventManager, so `context: { enabled: true }` with `events: { enabled: false }` would ship a bundle where every context watcher is silently dead. `slice build` **hard-fails** on this combination (with a clear message) instead of producing the broken bundle. Keep `events.enabled: true` whenever `context.enabled: true`.

### Public env vars

Only vars prefixed `SLICE_PUBLIC_` reach the browser (loaded from `.env`). Read with `slice.getEnv('SLICE_PUBLIC_API_URL', fallback)` (or `slice.getPublicEnv()`). Everything without the prefix stays server-side. `slice build` writes `dist/slice-env.json` plus `dist/slice-env.generated.js`; the runtime imports the ESM shim, so production has no env endpoint. `slice dev` keeps the live `/slice-env.json` provider. Full detail: query the MCP for `getting-started/environment-variables`.

**Typed accessors (recent versions):** `slice.env` parses common shapes so you stop re-writing string splits / boolean checks — `slice.env.bool('SLICE_PUBLIC_AUTH_ENABLED')`, `slice.env.list('SLICE_PUBLIC_MODELS')` (csv → array), `slice.env.int('X', 5000)`, `slice.env.get('X', fb)`, `slice.env.has('X')`, `slice.env.all()`. Missing/empty values return the fallback.

---

## Theming & Design Tokens

ThemeManager swaps CSS custom properties at runtime by loading a `.css` file from `src/public/Themes/`. `slice init` ships `Slice.css`, `Light.css`, and `Dark.css` implementing Slice's **three-tier Token Design System** on `:root`:

1. **Tier 1 — System tokens:** the **15 required color tokens** (`--primary-color`, `--primary-background-color`, `--primary-color-contrast`, `--primary-color-shade`, `--secondary-color`, `--secondary-background-color`, `--secondary-color-contrast`, `--tertiary-background-color`, `--font-primary-color`, `--font-secondary-color`, `--success-color`, `--warning-color`, `--danger-color`, `--medium-color`, `--disabled-color`) + recommended color companions (`--primary-color-rgb` raw triplet `R, G, B`, `--info-color`, `--*-contrast`, `--*-color-readable`) + semantic `--slice-*` structural tokens:
   - **Surfaces & borders:** `--slice-surface`, `--slice-surface-raised`, `--slice-surface-subtle`, `--slice-scrim`, `--slice-border-width`, `--slice-border-color`, `--slice-border-color-strong`, `--slice-border-color-subtle`, `--slice-border-raised`.
   - **Radii & elevation:** `--slice-radius-xs|sm|md|lg|xl|full` (`4 / 6 / 8 / 12 / 16 / 9999px`, `md` falls back to `--border-radius-slice`), `--slice-shadow-xs|sm|md|lg`.
   - **Responsive control rhythm:** `--slice-density` (`1`, global on `:root`, or per subtree via `[data-slice-density="compact"|"comfortable"]` / `[data-slice-density]` with custom `--slice-density`), `--slice-control-height-sm|md|lg` (`32 / 40 / 48px` on fine pointers; `40 / 44 / 52px` under `@media (pointer: coarse)`), `--slice-control-px-*`, `--slice-control-gap-*`, `--slice-control-font-*`, `--slice-field-font-min` (`1rem` on coarse pointers to prevent iOS Safari auto-zoom), `--slice-touch-target` (`44px` coarse), `--slice-gutter`, `--slice-surface-pad-sm|md|lg`.
   - **Typography, focus, motion & z-index:** `--slice-font-sans`, `--slice-font-display`, `--slice-font-mono`, `--slice-text-xs|sm|md|lg|heading`, `--slice-font-weight-medium|semibold|bold` (max `700`), `--slice-focus-ring-color|width|offset`, `--slice-focus-shadow`, `--slice-disabled-opacity`, `--slice-duration-fast|base|slow` (collapse to `0.01ms` under `prefers-reduced-motion: reduce`), `--slice-ease-standard`, `--slice-z-sticky|fixed|dropdown|modal|tooltip|toast`.
2. **Tier 2 — Family tokens:** role defaults for form fields (`--slice-field-bg|border-width|border-color|border-hover|border-focus|radius|shadow|focus-shadow`), action controls (`--slice-action-border-width|border-color|radius|shadow|shadow-hover|shadow-active|hover-transform|active-transform|ripple-display`), and surfaces/overlays (`--slice-overlay-bg|border-width|border-color|radius|shadow`). Override these in a theme file to reskin entire control families (e.g., hard ink borders + offset shadows + `--slice-action-ripple-display: none` + `--slice-focus-shadow: none`) without forking Visual components.
3. **Tier 3 — Component hooks:** host-scoped `--slice-<component>-*` vars reading Tier 2 → Tier 1 → literal fallback so standalone `slice get` installs never depend on a global stylesheet.

Switch at runtime (async — fetches the file; `var(--*)` repaints automatically):

```javascript
await slice.setTheme('Dark');
console.log(slice.theme);   // → 'Dark' | null  (getter)
```

Applying a theme also sets `data-slice-theme="<name>"` on `<html>`, so CSS can vary per theme without JS: `[data-slice-theme="Dark"] .logo { filter: none; }`. Prefer `var(--token)` for colors, surfaces, borders, radii, shadows, and density; use `data-slice-theme` only for things a variable cannot express.

**Anti-FOUC & strict CSP boot:** The starter `src/App/index.html` loads an external synchronous `/App/theme-boot.js` before `/App/style.css` (zero inline scripts) that reads/sanitizes `localStorage.getItem('sliceTheme')` and preloads `/Themes/<theme>.css` with `[data-slice-theme-boot]`, which `ThemeManager` cleans up after hydration. Because both `/App/theme-boot.js` and production Native ESM bundles avoid inline scripts and `new Function`, Slice.js apps run cleanly under strict `Content-Security-Policy: script-src 'self'`.

A **custom theme**: create `src/public/Themes/MyBrand.css` defining `:root` (not `body`) with the 15 required colors plus any Tier 1 / Tier 2 `--slice-*` overrides; set `defaultTheme: 'MyBrand'`. **Never hardcode hex, shadows, or arbitrary `z-index`** in component CSS — consume tokens with literal fallbacks (`var(--slice-radius-lg, 12px)`). `useBrowserTheme: true` reads `prefers-color-scheme` on first visit; a saved choice (`saveThemeLocally`) overrides it after.

---

## External libraries — npm packages (bare imports)

Slice resolves npm packages from `node_modules` with esbuild — the **same resolver in dev and in production** — so a bare import just works, like in a React/Vite project. **No configuration.**

```javascript
import dayjs from 'dayjs';          // default (CommonJS interop)
import { marked } from 'marked';    // named (ESM)
import gsap from 'gsap';            // then gsap.to(el, {...})
```

- Install the package first (`pnpm add dayjs`) — the same rule as any Node project.
- CommonJS, ESM and UMD packages, `exports` maps, scoped packages, subpaths, transitive deps, and dynamic `import('pkg')` all work. A package's CSS is bundled and injected; WASM/images/fonts are inlined.
- **Dev**: no app bundling — the dev server rewrites bare specifiers to `/@slice-modules/<pkg>` and pre-bundles each package on demand (cached under `node_modules/.slice-deps`, keyed by installed version and pruned on upgrade). **Build**: esbuild compiles routes and external packages as native ES modules (`format: 'esm'`, `splitting: true`), tree-shaking unused exports and splitting shared code into automatic `slice-chunk.<name>.<hash>.js` chunks loaded only by routes that import them.
- The package must be **browser-compatible**. One that needs Node built-ins (`fs`, `os`, `Buffer`, streams, …) fails the build with a clear resolution error — there is no Node polyfill layer (only `process.env.NODE_ENV`/`global` plus a minimal runtime `process`/`global` shim). `slice doctor` lists bare imports missing from `node_modules`; `slice build --strict-external` fails the build on any unresolved package.
- A **relative helper module** a component imports can itself import and **re-export**, including `export * from './x'` and `export { y } from './x'` / `export { z } from 'pkg'` — the bundler inlines the helper graph and wires the re-exports. (Absolute/URL re-exports are not supported.)
- **JSON**: `import cfg from './data.json'` works — the default import is the whole document and named imports (`import { version } from './pkg.json'`) map to top-level keys.
- Dispose libs that hold resources in `beforeDestroy()` (`this.chart?.destroy()`).

> Per the user's global rules, adding a dependency needs explicit confirmation and the package-manager workflow (`pnpm add <pkg>`) — ask before installing.

## Static / vendored files — the `public/` folder

For files you don't install via npm (a pre-built script, a polyfill, an image, a font), put them under **`src/public/`**. Everything there is served at the root URL and copied verbatim into the build — no config. So `src/public/libs/widget.min.js` is importable as `/libs/widget.min.js`:

```javascript
import '/libs/widget.min.js';   // absolute path; file must exist under src/public/
```

Absolute imports are kept only when the file exists under `src/public/`; otherwise the CLI warns and strips them. For external CSS you vendor, drop it under `src/public/Styles/` and register it via `stylesManager.requestedStyles` (filename without `.css`).

## Build validation

`slice build` runs **one validation pass** before bundling, and `slice doctor` reports the same pass
(same validator, same classifier, so they cannot disagree):

- **Blocks** `sliceConfig` combinations that build but misbehave (`context.enabled` with
  `events.enabled: false` — ContextManager reactivity needs EventManager), component files that cannot
  be bundled (syntax error, no default export while registered, unresolved relative import), a
  component registered in `components.js` whose file is missing or whose category has no
  `paths.components` entry (or no folder), a syntax error in `api/index.js` (the deploy entrypoint is
  never executed by the build),
  `src/routes.js` with a syntax error or an unresolved relative import (it is served as-is, so the
  router breaks at load), and prop definition errors (unknown `type`, `schema` on a non-`object` prop,
  `items` on a non-`array` prop, `allowedValues` that don't match the `type`).
- **Warns only:** `type: "any"`, a `required` prop without a default, a `slice.build('X')` of an
  unregistered name, a component folder without `<Name>.js`, a route whose `component` is not
  registered (it throws only when that route is visited), a route written `:id` instead of `${id}`
  (never matches), an app-owned dynamic leaf route view missing `update()` (`route.missing-update`),
  clearing a container with `.innerHTML = ""` inside a component that builds Slice children without
  `destroyByContainer()` (`component.unsafe-innerhtml-clear`), a declared framework range that rejects
  the installed version, prop metadata written as a genuinely dynamic expression or mutable `let`/`var`
  (`type: getType()`, `allowedValues: getSizes()`, `static props = getProps()`): `types generate`
  degrades to `any` and warns with `[prop.computed-metadata]` (whereas top-level `const` bindings,
  `Object.freeze`, spreads, `Object.keys`/`Object.values`, pure array transforms `concat`/`map`/`flatMap`,
  union `type` arrays like `['string', 'object']`, and relative `export const`/`export default` imports
  are resolved statically); an
  `async beforeDestroy` (the framework does not await it), a `destroy()`/`dispose()`/`teardown()` the
  controller never calls, and a `window`/`document` listener with no `removeEventListener` in the same
  file.
- **Agentic diagnostics & machine-readable mode by default:** validation, build, scaffolding, and registry commands (`slice init`, `slice doctor`, `slice build`, `slice build --analyze`, `slice build clean/info`, `slice types generate`, `slice docs check/generate/list/search/get`, `slice diagram`, `slice lint`, `slice typecheck`, `slice setup lint`, `slice seo check/sitemap/images`, `slice translator check/init`, `slice export`, `slice component create/delete/list`, `slice get/browse/sync`, `slice skill add/update/status`, `slice version --offline`) emit actionable findings with `[rule.code]`, exact `file:line` locations, concrete `→ Fix:` hints, numbered `How to proceed` next steps, and unified `--json` envelopes (`{ ok, command, summary, findings, nextSteps, data }`). All CLI warnings route to `stderr` so `stdout` stays valid JSON. In non-TTY / `CI` / `SLICE_AGENT=1` sessions, interactive commands fail fast with `[cli.non-interactive]` + exact flags instead of hanging, spinners are disabled, and update banners are suppressed on machine-output commands.
- **Doctor only & enhanced diagnostic surface:** component CSS selectors not scoped under the component tag (`component.css-unscoped`), `css.hidden-overridden-by-display`, `route.native-internal-link` (when `src/routes.js` exists), `registry.orphan-folder`, `events.undeclared-event`, `server.express5-sendfile-abs`, `skill.version-drift`, `types.missing`, and AST lifecycle/security advisories (`component.query-before-attach`, `component.set-props-not-last`, `component.unawaited-build`, `component.update-in-init`, `component.detached-update-isconnected`, `component.unsafe-innerhtml-xss`, `route.history-bypass`). Inspect the full live catalog via `slice doctor rules --format toon` and `slice doctor explain <code>`. Apply deterministic artifact + AST fixes safely via `slice doctor --fix --dry-run` / `slice doctor --fix [--only <code1,code2>]`. Multi-format output supports `--format text|json|toon|sarif|md` (`--json` stays an alias), and `--strict` exits 1 when advisory warnings are present.

`slice doctor` exits 1 when any row fails (0 with only warnings unless `--strict` is passed), so `slice doctor && slice build` is a
usable pre-deploy gate. `slice build --no-validate` skips the component pass; the `sliceConfig` and
`routes.js` rules always run. Neither command executes `api/index.js` or proves framework behavior —
that needs a boot of a real app.

## Linting

`slice lint` runs the project's ESLint. The shared flat config ships with the CLI. For an existing
project, `slice setup lint` installs the tools, writes the config (only if missing) and adds the
scripts; it never overwrites what you already have. `--with-types` also installs TypeScript, adds the
`typecheck` script, and generates the first declarations plus `jsconfig.json`, so both commands work
immediately.

```js
// eslint.config.js (app)
import slice from 'slicejs-cli/eslint-config.js';
export default [...slice, { languageOptions: { globals: { ToastProvider: 'writable' } } }];
```

```js
// eslint.config.js (tooling that runs in Node)
import { nodeConfig } from 'slicejs-cli/eslint-config.js';
export default nodeConfig;
```

It brings the browser environment plus `slice`/`Slice` globals **only for `src/`**, Node globals for
`api/`, `scripts/` and config files, `js.configs.recommended`, a set of advisory rules, ignores for
generated and vendored output, and a Node/browser override for specs. The browser globals are scoped,
not additive: `document` in `api/` is a real `no-undef`. A folder that mixes both (a build script that
drives a headless browser, docs templates that are browser components) opts in explicitly:

```js
import slice, { nodeGlobals, sliceGlobals } from 'slicejs-cli/eslint-config.js';
export default [
  ...slice,
  { files: ['scripts/og/**'], languageOptions: { globals: { ...nodeGlobals, ...sliceGlobals } } },
];
```

`slice lint` also refreshes `src/slice-build.generated.d.ts` (and the event manifest) before running
ESLint when the project has a `slice:types` script or that file, so the editor never reads stale
declarations; `--no-types` skips it. ESLint itself does not type-check (no tsconfig): that is the
separate `slice typecheck` step below.

`slice typecheck` is that compiler step: it refreshes the declarations first (the registry changes with
every `slice get`; a stale map makes installed components look unregistered), then runs the project's
`tsc --noEmit` with `jsconfig.json` (`-p` overrides, `--no-types` skips the refresh). It needs
`typescript` in the project; `slice setup lint --with-types` installs it, adds the `slice:types` and
`typecheck` scripts, and generates the first declarations + jsconfig. Keep it separate from lint: type
checking is much slower.

The generated jsconfig includes `src/Components/**/*.js`, `src/App/**/*.js`, `src/routes.js` and the
declarations, and the generator writes a small `slice-runtime.generated.d.ts` so the app entry's
`import Slice from '/Slice/Slice.js'` resolves without tsc following the framework source. Registered
events are typed: after `slice.events.register({ 'toast:show': { payload: { message: 'string' } } })`,
`emit`/`subscribe` reject a wrong payload, while unregistered names stay `unknown`. Lint never does
this comparison; it only refreshes the declarations.

Rules that decide whether a project ships are **not** in lint: they are `slice build`/`slice doctor` and live in exactly one place.

## Bundles are build output

`slice build` compiles all planned routes, critical, shared, and framework (`slice-bundle.framework.<8-hex>.js`) entries with **native ESM `esbuild`** (`format: 'esm'`, `splitting: true`, `keepNames: true`) and writes `slice-bundle.<key>.<8-hex>.js`, split chunks `slice-chunk.<name>.<hash>.js`, and `bundle.config.json` to `dist/bundles` — never into `src/`. Nothing in a project's source tree should reference or commit them; `dist/` is ignored by the `.gitignore` `slice init` writes. `slice build clean` removes all generated files (`slice-bundle.*`, `slice-chunk.*`, `bundle.config.*`, and `.br`/`.gz` siblings) and `slice build info` summarizes the current config.

- **Default immutable caching:** `--hash-filenames` is **on by default** (`--no-hash-filenames` opts out). Both `slice start` and static export presets (`vercel`, `nginx`) serve content-hashed `slice-bundle.*` and `slice-chunk.*` with `Cache-Control: public, max-age=31536000, immutable`, while keeping `bundle.config.json` and unhashed bundles `no-store`.
- **Strict CSP & dev-only stripping:** zero `new Function` and zero inline `<script>` tags (`script-src 'self'` compatible via `/App/theme-boot.js` and native ESM bundles); dev-only Structural DevTools panels are excluded from production `slice-bundle.framework.js` unless `--include-devtools` is passed.
- **Dev server live reload & CSS hot-swap:** `slice dev` streams SSE events over `/@slice-hmr` — component, global, theme, and App CSS hot-swap in place without losing state, `.js`/`.html`/`routes.js` edits reload the browser (and auto-sync `components.js`), `api/` edits restart the server, and build/runtime errors render in a dismissible Shadow-DOM Error Overlay. All `/@slice-hmr*` endpoints return 404 in production.

## Reproducible builds

Set the `SOURCE_DATE_EPOCH` env var (integer seconds since the Unix epoch — the reproducible-builds convention) so the timestamps embedded in the bundle metadata/config are deterministic and a clean rebuild is byte-identical: `SOURCE_DATE_EPOCH=$(git log -1 --format=%ct) slice build`. Unset, the current time is used.

## Precompression

`slice build --compress` writes a `.gz` and a max-quality `.br` (brotli) next to every text asset in `dist/` (js/css/html/json/svg/…). The production server (`slice start`) serves the precompressed variant when the client's `Accept-Encoding` allows it (brotli preferred), with `Content-Encoding` + `Vary: Accept-Encoding`, instead of compressing on every request. Big JS bundles shrink dramatically over the wire (a 900 KB bundle → ~100 KB brotli). It's opt-in because max-quality brotli is slow — enable it for release builds. Runtime bundle loading is idle-preloaded (only the `critical` bundle blocks first paint), so transfer size is the main cost this addresses.

---

## CLI (`slicejs-cli`)

Node ≥ 20. Use `npx slicejs-cli <cmd>` or the `npm run` scripts `slice init` sets up. `slice --help` is the source of truth for flags.

| Command (alias) | Purpose |
| --- | --- |
| `slice init` | Scaffold project: installs framework, creates `api/` + `src/`, installs registry Visual components, sets up scripts, seeds `AGENTS.md` + `CLAUDE.md` + category guides + generated docs |
| `slice dev` (`start`) | Dev server + HMR (`-p <port>`, `--no-hmr`); regenerates project documentation before watching |
| `slice build` | Production bundle → `dist/`; checks generated docs for scaffolded projects; many flags (analyze, `--sourcemap`, `--hash-filenames`, `--compress`, `--strict-external`, `--no-validate`, …) — see `slice --help`; subcmds `clean`, `info` |
| `slice export` | **Experimental.** Package `dist/` for a static host (Cloudflare/Netlify/Vercel/nginx/GitHub/S3) into `dist-static/`: flatten public, prerender literal SEO routes + `sitemap.paths`, real 404, locale redirects, host rules; allowlist copy (no `utils/`, `AppConfig.js`, maps, `.env`), safe `--out`, `--from-dist`, `--spa`, `--no-prerender`, `--check`. No `/api/*`: use `slice start` (Express) for backend routes. |
| `slice docs generate [all\|agents\|types\|events\|components]` | Generate project docs (`all` = `agents` + `types` + `events`: `components.js`, AGENTS inventories, declarations/event manifest, `docs/events/*` with Sugiyama interactive HTML + `--preset`); `components` is opt-in on demand |
| `slice docs check [all\|agents\|types\|events\|components]` | Read-only drift check for generated project docs (`all` checks `agents` + `types` + `events`); exits 1 when stale |
| `slice diagram` | On-demand zero-dependency component hierarchy (`--view`, `--component`, `--exclude`, `--include-tests`) & event (`--events`, `--namespace`) diagrams; 6 presets (`slice-engineering`, `slice-minimal`, `drawio-classic`, `sketch-board`, `blueprint-cad`, `monochrome-print`); WYSIWYG aspect-ratio-aware exports (`html`/`svg`/`png`/`drawio`/`excalidraw`/`d2`/`mmd`/`ascii`/`json`); not part of `docs check` |
| `slice start` | Production server from `dist/`; auto-builds when `dist/` is missing; port `--port` → config → 3000 |
| `slice component create [name]` (`comp new`) | Scaffold a component + register in `components.js`. **Non-interactive:** `--category <Cat>` (`-c`); omit args to be prompted. Service → only `.js` |
| `slice component list` (`comp ls`) | Rescan folders and rewrite `components.js`. Compact category summary by default; `--all`, `--category <name>`, `--json` |
| `slice component delete [name]` (`comp remove`) | Remove a component + update `components.js`. **Non-interactive:** `--category <Cat> --yes` (`-c`/`-y`) |
| `slice get <Names…>` | Install registry components (`-s` as Service, `-f` force) and record baseline hashes in `slice-components.lock.json` |
| `slice browse` | List registry components (Visual/Service) |
| `slice sync` | Inspect or update official components via `slice-components.lock.json`: `--check` (status + recent upstream changes), `--diff [name]` (file diff preview), `-y` (safe update preserving local/`// slice-local:` edits), `--force` (overwrite), `--include-service`, `--json` |
| `slice skill add` | Install the Slice.js Claude Code skill into `.claude/skills/` (also `update` / `status`) |
| `slice doctor` (`diagnose`) | Project diagnostics (structure, config + schema, SEO, deps + version skew, components/routes, documentation/AGENTS, server entry, missing npm imports, port) |
| `slice lint` | Runs the project's ESLint; refreshes `src/slice-build.generated.d.ts` first when the project uses types (`--no-types` opts out); the shared config is `slicejs-cli/eslint-config.js` |
| `slice typecheck` | Refreshes the declarations, then runs the project's `tsc --noEmit` over `jsconfig.json` (needs `typescript`; `--no-types` skips the refresh); `slice setup lint --with-types` installs it |
| `slice setup lint` | Adds ESLint + the shared config + `lint` scripts to an existing project (`--dry-run`). With `--with-types` it also installs TypeScript, adds `typecheck`, and generates the declarations + `jsconfig.json` |
| `slice seo sitemap` / `seo check` | Write / validate the committed `public/sitemap.xml` from `seo.json` |
| `slice seo images` (`og`) | Render each route's 1200×630 social card into `public/og/` + its `manifest.json` (needs Playwright) |
| `slice version` / `slice update` | Versions / update CLI+framework |
| `slice types generate` | Alias of `slice docs generate types`: `.d.ts` from `static props` for `slice.build` autocomplete (`-o <path>`) |

Project layout after `slice init`: `api/index.js` (Express server) · `src/Components/{Visual,Service,AppComponents,components.js,<Category>/AGENTS.md}` · `src/public/{Themes,Styles,images}` (static assets, served at the root URL) · `src/routes.js` · `src/sliceConfig.json` · `src/App/index.html` · `AGENTS.md` · `CLAUDE.md` · `docs/events/`.

`slice export --host github|s3|none` writes portable HTML redirect pages for locale redirects (those hosts have no server rules). With SEO the default is a real 404; `--spa` restores the client-router fallback. The export is root-only: serve it at a domain/subdomain root; subpath hosting is not supported. `dist-static/` is separate from the Express `dist/` on purpose. The export is an allowlist (no `utils/`, `AppConfig.js`, `.map*`, `.d.ts`, `.env*`, lockfiles; `slice-events.generated.js` only when `events.ui.enabled`); `--out` rejects `.`, `src`, `dist`, `api`, ancestors, paths outside the project and existing folders that are not a previous export. `Components/` is pruned by default (source not fetchable); `--keep-components` is debug-only. `--check` validates runtime files, the allowlist, maps/declarations/env/package files, `sourceMappingURL=`, host-rule coherence and literal route coverage when there is no SPA fallback, but not dynamic `${param}` routes, every asset reference or app secrets. `slice start` likewise never serves `/Components`, the `/dist` tree, `.map`, `.d.ts`, `.env`, `package.json` or `node_modules`. A static export has no `/api/*`: if the app needs backend routes, deploy with `slice start` (Express) or a separate API origin. Host rules are verified locally: Cloudflare `--spa` omits `404.html` (auto-SPA; never a `_redirects` catch-all), Vercel redirects use `statusCode`, GitHub/S3/`none` write the shell as `404.html` with status 404, and every preset carries the three security headers. Full guide: query the MCP for `getting-started/deployment`.

Typical loop: `slice init` → `slice dev` (regenerates docs) → `slice component create` (or `slice browse` + `slice get <Name>`) → edit + component `README.md` → `slice docs generate` when a generated artifact changed → `slice doctor` when stuck → `slice build` + `slice start` for prod.

Output is one symbol per severity: `✔` success, `!` warning, `✖` error, `•` info, `→` next action. Stack traces are hidden by default; `SLICE_DEBUG=1` prints them. Repeated diagnostics are grouped and use the `!` line (for example, dynamic `slice.build()` calls that cannot be bundled; stripped or unresolved import warnings are deduplicated). The dev server prints one banner and no per-bundle lines. Security rules are always enforced, but their warnings (including "framework file accessed without a valid referer") only print with `SLICE_DEBUG=1`, at most once per minute per category. `slice build` is a compact phase-by-phase summary; `--verbose` adds per-file sizes and the per-route bundle list.

`sliceConfig.paths.components.<Category>.description` is optional short metadata and a seed for a new category guide. The category `AGENTS.md` is the formal documentation.
