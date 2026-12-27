---
name: slice-js-developer
description: Build, debug, and modify applications using the Slice.js component framework (slicejs-web-framework v4.x). Use this skill whenever the user mentions Slice.js, slicejs, slice components, slice.build, slice.events, slice.context, slice.router, sliceConfig.json, or asks to write code inside a Slice.js project — even if they don't name the framework. Also trigger on custom elements with extends HTMLElement plus init/update/beforeDestroy, slice.attachTemplate, the three-file Visual pattern (.js + .html + .css), the slice CLI (init, dev, build, component create, get), the src/public/ folder for static assets, npm packages via bare imports, or App Shell + MultiRoute / Single-View SPA architectures. Slice has very specific conventions (DOM is only available after slice.attachTemplate, props go through setters, slice.build is async, route params use ${param} not :param, npm packages are imported by bare specifier from node_modules, components must be registered in components.js) that don't match React/Vue/Svelte intuitions — this skill prevents the common mistakes.
---

# Slice.js Developer

Slice.js is a component-based frontend framework built on native Web Components. It runs without a build step in development, uses ES modules directly in the browser, and has an explicit three-method lifecycle. This skill targets `slicejs-web-framework@^4.2.x` + `slicejs-cli@^4.x` — recent additions include **Native ESM esbuild bundling** (strict CSP, `slice-chunk.*` splitting), **Error Boundaries** (`slice.onError`, `fallback`, `errorComponent`), **deterministic composable Router guards** (`beforeLeave`, `whenIdle`), **Logger v2 + `slice.inspect()` + DevDock + live MCP runtime inspection (`slice_inspect_runtime`)**, **official testing helpers** (`slicejs-web-framework/testing`), **in-place reactive refresh**, and **npm packages via bare imports**. Skill version + changelog live in the `VERSION` file next to this SKILL.md.

## How to use this skill

Read this SKILL.md fully — it carries the **complete mental model** and decision rules, so most tasks need nothing else. The layers behind it:

- **`references/` — the distilled offline layer.** Source-verified notes that carry the *mistake-preventing* detail (traps, decision rules, canonical snippets). **Not a mirror of the docs** — deliberately thin. Enough to work common tasks with no network.
- **`slicejs-mcp` — the live, authoritative docs.** It exposes both the Slice.js framework catalog and the Slice.js Components catalog when configured. **Your primary tool for depth** when it's configured — especially anything version-specific (full prop lists, every CLI flag, config fields, complete guides, and component examples). Don't reproduce it here; query it.
- **`references/documentation.md` — how to document the project itself.** Read it before finishing any task: AGENTS.md, category guides, component READMEs, changelog, event docs and `slice docs generate/check`.
- **`references/architecture-modularization.md` — app-scale architecture, 4-layer modularization & componentization standard.** Read it when designing folder structure, splitting large pages (`*Page` → `*Panel`/`*Modal`), choosing between `AppServices/`, pure `src/lib/`, and role-named sibling files (`*.store.js`, `*.mapper.js`, `*.exporter.js`), applying the 4-state view contract, or enforcing `textContent` vs `HtmlService`.
- **`scripts/` — runnable zero-dependency audits, codemods & contribution tools.** Detect native HTML elements & raw browser APIs that should use Slice registry components (`scripts/audit-native-elements.mjs`), enforce modularization/lifecycle/XSS guardrails (`scripts/audit-architecture.mjs`), run safe idempotent codemods (`scripts/codemod.mjs`), and audit local `Visual/`/`Service/` overrides or generate upstream Issue/PR/handoff drafts (`scripts/contribute.mjs`).
- **`references/contributing.md` — owning `Visual/`/`Service/` components & contributing back.** Read when hitting a bug or generic gap in an installed registry component, framework runtime, or CLI, or when turning local fixes/components into upstream contributions (`slicejs-components`, `slice.js`, `slicejs-cli`, `slice.js_docs`).

Rule of thumb: reach for a **reference** at the *decision / trap* level; query the **MCP** at the *exhaustive / authoritative* level. Never answer a version-specific detail from memory — confirm it via the MCP (or the offline fallbacks). Use the framework catalog for framework behavior and the Components catalog for Visual/Service APIs and examples. See "Developing with the MCP" below.

Common tasks: create a Visual/Service component · add routes/guards/pages · choose the right component for a surface; wire inter-component communication (Events vs Context) · configure themes/persistence/debug panels · diagnose a non-rendering/leaking/stale component · set up a new project · integrate an external library · document a feature, category, component or event contract · turn a generic component or framework bug into a contribution.

---

## Critical mental model — read before writing any code

Slice looks like Web Components but has rules that violate React/Vue/standard-WC muscle memory. These are **verified against the framework source**. If only three things stick:

1. **The DOM/template is not available until you call `slice.attachTemplate(this)`.** It is the first statement of the constructor (after `super()`). *After* that call, `querySelector` and listener binding work **inside the constructor** — the official Button/Input/Link components do exactly this. *Before* it, the element has no children. So the rule is **ordering relative to `attachTemplate`**, not "constructor vs init". `slice.build()` does **not** attach the template for you — the constructor must.

2. **Props go through setters, not direct assignment.** `slice.controller.setComponentProps(this, props)` does `this[prop] = value` for each prop (and for `static props` defaults), which **fires your setter**. So **side effects (rendering) belong in setters.** Call `setComponentProps` **last** in the constructor.

3. **`slice.build()` is async — always `await` it.** It loads template + class + CSS, runs the constructor, awaits `init()`, registers the instance, and returns it (or `null` on failure). No `await` → you get a Promise instead of a node, plus a race because `init()` hasn't run.

### The canonical constructor + lifecycle

```javascript
export default class UserCard extends HTMLElement {
  static props = { name: { type: 'string', default: '' }, onSelect: { type: 'function', default: null } };

  constructor(props) {
    super();
    slice.attachTemplate(this);                          // 1. template now attached
    this.$name = this.querySelector('.user-card__name'); // 2. refs work here (Pattern A)
    this.$root = this.querySelector('.user-card');
    this.$root.addEventListener('click', () => this._onSelect?.());
    slice.controller.setComponentProps(this, props);     // 3. LAST → setters fire with refs ready
  }

  async init()         { /* async only: fetch, await slice.build(child), subscribe in init */ }
  async update()       { /* OPTIONAL in-place refresh; framework-wrapped (serialized + liveness). Only for async/custom refresh */ }
  beforeDestroy()      { /* sync cleanup of things that OUTLIVE the subtree: timers, globals, libs */ }

  set name(v)     { this._name = v || ''; this.$name.textContent = this._name; }
  set onSelect(f) { this._onSelect = typeof f === 'function' ? f : null; }
}
customElements.define('slice-user-card', UserCard);
```

Two construction patterns exist (both valid, detailed in `references/core-model.md`):
- **Pattern A (default, above):** refs in the constructor → setters touch the DOM with no guards.
- **Pattern B:** minimal constructor, refs in `init()` → setters need `?.()` guards because they fire before `init()`.

Lifecycle at a glance: constructor (sync) → `await init()` (once) → live (setters fire on prop changes) → `await update()` (in-place refresh — called by the Router, a parent, the component itself, or a `context.watch` callback) → `beforeDestroy()` (sync). **Most components don't need `update()`** — assigning a prop runs its setter, which refreshes the DOM in place; define `update()` only for refresh that needs **async/custom** logic. The framework **wraps `update()`** (serializes + coalesces rapid calls, and skips the commit if the component was destroyed mid-refresh), so write it plainly — no tokens/queues/guards. Subscriptions made via `slice.events.bind(this)` and `slice.context.watch(name, this, …)` and child components built inside this one are **auto-cleaned** — don't clean them in `beforeDestroy()`.

---

## Decision rules (inline — no reference needed)

- **Visual vs Service vs AppComponent:** user sees it → **Visual** (`.js`+`.html`+`.css`). Pure logic, no DOM → **Service** (`.js`). App-specific UI (AppShell, sections) → **AppComponent** (a Visual under `AppComponents/`). Never create **Structural** (Router/Event/Context/Logger/Debugger).
- **Plain text vs Rich HTML (XSS rule):** always render plain text via `el.textContent = value` — never interpolate untrusted/API plain text into `innerHTML`. Only use `innerHTML` for rich HTML that has been sanitized through `HtmlService` (`sanitize` / `sanitizeRichText`).
- **Modularization & colocation (3 strict rules — full guide in `references/architecture-modularization.md`):**
  1. **Anything that builds UI (DOM, `document.createElement`, `innerHTML`, CSS, or `slice.build` of visual widgets)** → **real Slice Visual component** (`.js` + `.html` + `.css`) in its domain category (`<Domain>Components/` or `AppComponents/`), scaffolded with **`npx slice component create <Name> -c <Category>`** (auto-registers in `components.js`). **Never** put DOM/HTML-building code in sibling `.js` files (`*.view.js`, `*.modal.view.js`, `*.scenes.js`, etc.).
  2. **Shared logic that holds state, calls `slice.build`, uses `slice.events`/`slice.context`, or manages network/browser resources (≥ 2 views)** → **Slice `Service` in `AppServices/`** (`singleton: true`, reused directly via `await slice.build('<Service>', { singleton: true, sliceId })`). Stateful stores should publish into **`slice.context` (`ContextManager`)** so views can reactively `watch()` state changes.
  3. **Pure stateless JS logic (zero DOM, zero `slice.*`, directly testable in Node):**
     - Reused across ≥ 2 views → **`src/lib/`** (keep minimal).
     - Specific to a single view → **role-named sibling file** inside that component's folder (`*.mapper.js`, `*.store.js`, `*.selector.js`, `*.exporter.js`, `*.validator.js`, `*.timer.js`) — avoid generic `helpers/`/`utils/` folders.
- **4-state views & zero-flicker swaps:** every route view, `*Panel`, and data-fetching `*Modal` handles Loading, Error (distinct from Empty, with Retry), differentiated Empty (first-use vs filtered no-results vs cleared), and Success. Use `Service/DomService` (`dom.reconcile`) for keyed lists and atomic build-then-swap (`swapChildren`) for full swaps — never clear a container before `await slice.build()`. When switching between *different* cached routes (or on older `MultiRoute`), `update()` still runs off-DOM before the atomic swap, so prefer `child.parentElement === container` over `.isConnected`.
- **Events vs Context:** "Did something happen?" → `slice.events.emit('domain:action', …)`. "What is the current state?" → `slice.context`. Prefer Context for state and add an Event when cross-domain side effects must react. Optionally declare events with `slice.events.register(...)` (opt-in registry, 3.4.4+) for typed `emit`/`subscribe`, dev validation, and pub/sub tracing — details in `references/state-and-routing.md`.
- **App Shell + MultiRoute vs Single-View SPA:** URL changes as the user navigates (deep links, back button) → **App Shell + MultiRoute**. User stays on `/` and the screen changes by interaction (game, wizard, kiosk) → **Single-View SPA**.
- **Route vs MultiRoute:** one conditional slot → `Route`. Swappable content area under a persistent shell → `MultiRoute` (caches instances → implement `update()`).
- **How to refresh after data changes (in place):** assign a prop — the setter mutates the DOM (the default, no rebuild) → for several props at once, `slice.setComponentProps(comp, props)` (auto-detects refresh: no defaults re-applied, omitted props kept, diff-guards honored) → `update()` only when the refresh needs async/custom logic. For **lists**, reuse by stable `sliceId` (build new / update existing / `destroyComponent` the gone) — never destroy+rebuild survivors. **Total replacement** (no shared ids) → **build-then-swap** (build off-DOM → `replaceChildren` → `destroyComponent` old). Never invent a `render()` method — setters/`update()` are the Slice standard.
- **Where singletons + bootstrap live:** keep `App/index.js` (almost) empty — only router **guards** go there. Put services + state setup in a **composition-root** initializer Service (e.g. `Providers`) built once from `AppShell.init()`; it creates contexts and builds the singletons in order. App-domain services go in their own data-driven category (`AppServices`), recovered via `slice.getComponent(sliceId)`. (Details in `core-model.md` → "App-scale composition".)
- **Reuse before building:** check `references/visual-catalog.md` / `slice browse` — Button, Card, Grid, Image, Navbar, Modal, Select, etc. likely already exist. **Before choosing between them, read `references/component-selection.md`**: it maps the user's job to a group, gives the "when this vs that" tables (Alert vs Callout vs Toast, Table vs DataList, Image vs native `<picture>`/`<img>` vs Avatar vs Icon, Modal vs Lightbox, Select vs RadioGroup…), and lists the composition recipes for jobs that still have no component. The guide is selection; the component docs/MCP are props and examples.
- **Copy-and-own for `Visual/` & `Service/` (no silent workarounds):** `slice get` copies registry components into `src/Components/Visual/` and `src/Components/Service/` **so the developer owns their source** (unlike `node_modules/slicejs-web-framework` and `node_modules/slicejs-cli`, which stay read-only). When you hit a bug, CSS issue, or missing generic prop in an installed `Visual/` or `Service/` component, **do not silently invent an app-side workaround** — flag it to the user and offer: **(1) patch/extend `src/Components/Visual/<Name>/` (or `Service/<Name>/`) directly** and mark the change with `// slice-local: <reason>` (noting that `slice sync -f` overwrites `Visual/`), **(2) wrap/work around it in `AppComponents/`** if they want `Visual/` kept pristine for syncs, and **(3) optionally draft an upstream PR/handoff** via `scripts/contribute.mjs draft` so the improvement benefits all Slice apps. See `references/contributing.md`.
- **Translated app:** text in a template is *marked* (`data-t`), never written from JS; text passed as a prop is `slice.t.ref('key')`; text read at the moment of use is `slice.t()`. A dictionary list is `t.list(key)` (or `t.ref.list(key)` for a prop). Content records (experience, courses, projects) use a `copy: { en, es }` document read with `await t.content(name)`; `t.localized(value)` is the primitive. Do not add a `localeChanged()` hook — the framework refreshes marks, marker props and route metadata itself; content sections re-render from `watch()`/their own setter. Locale in the URL is opt-in (`translator.localePrefix`); read `slice.path` and build anchors with `slice.href()` (the router shortcuts), never `window.location.pathname`. `slice translator check` is the key gate (it also validates `t.list` keys and `content` copies); native SEO prerenders per locale when routing is on.
- **Documentation is part of done:** read the root and nearest category `AGENTS.md` before coding; after changing behavior, update the component `README.md`, the category guide, the event docs and the changelog if the project uses one. Run `slice docs generate` / `slice docs check`. There is no line limit; the requirement is that docs are read and stay current. Full rulebook: `references/documentation.md`.

---

## Developing with the MCP (`slicejs-mcp`)

The MCP provides live access to two documentation catalogs. It is the **authoritative source for depth**: when a reference is too thin, or the fact is version-specific (a full prop list, every CLI flag, a config field, a complete guide, or a component example), **query the MCP instead of guessing or reproducing docs here.**

**Framework catalog tools:**
- `slice_framework_list_docs()` — lists framework and CLI documentation.
- `slice_framework_search_docs(query, max_results?, snippets_per_doc?)` — searches framework docs by API symbol, concept, or error string.
- `slice_framework_get_doc(doc_id | [doc_ids], include_metadata?)` — retrieves authored framework Markdown with provenance.

**Slice.js Components catalog tools:**
- `slice_components_list_docs()` — lists Visual and Service component documentation.
- `slice_components_search_docs(query, max_results?, snippets_per_doc?)` — searches component docs and examples.
- `slice_components_get_doc(doc_id | [doc_ids], include_metadata?)` — retrieves authored component Markdown with version and revision metadata.

**Live runtime inspection tool (dev mode):**
- `slice_inspect_runtime({ port?, host?, includeTree?, includeLogs?, includeEvents?, logLimit?, timeoutMs? })` — connects over localhost to a running `slice dev` server (`GET http://127.0.0.1:<port>/@slice-inspect` via the active `/@slice-hmr` SSE tab) and returns a live, automatically redacted `slice.inspect()` snapshot (current route/params/query, active theme & locale, mounted component counts & optional hierarchy tree, memory-leak `orphans`, redacted contexts, `recentErrors`, and optional `recentLogs`/`recentEvents`). Strictly localhost-only and returns `404` in production builds.

**Compatibility tools:**
- `list_docs()`, `search_docs()`, and `get_doc_content()` remain available for the framework catalog.
- `get_llm_full_context()` returns the framework corpus and is expensive. **Ask the user before calling it.**

**The development loop:** select the catalog → `*_search_docs("<symbol / concept / error text>")` → pick the top `doc_id` → `*_get_doc(doc_id)` → apply. Results are cached in-session, so repeated reads are cheap.

### Orientation protocol — first thing on a Slice task (when the MCP is available)

Don't jump straight to a blind `search_docs`. Orient first, so recommendations fit *this* project:

1. **Read the project's instructions** — `AGENTS.md` at the root and the nearest `src/Components/<Category>/AGENTS.md`. Read the component `README.md` and `docs/events/` before changing those contracts. See `references/documentation.md`.
2. **List the relevant catalog** — use `slice_framework_list_docs()` for framework questions and `slice_components_list_docs()` for Visual/Service questions. This prevents guessing doc ids.
3. **Read the project** to know what's relevant and what to recommend — the installed source is ground truth:
   - `sliceConfig.json` → which managers are on (`events`/`context`/`themeManager`/`debugger`/`logger`), the `defaultTheme`, the component **categories** (`paths.components`), the server/port. This tells you what's enabled before you suggest using it.
   - `src/Components/components.js` → which components already exist (reuse before building).
   - `src/routes.js` → the app's routing shape (App Shell + MultiRoute vs Single-View).
   - `package.json` / `node_modules/slicejs-web-framework` → the framework version (so version-specific advice matches).
4. **Offer the full docs for big/unfamiliar work.** If the task is large or the user is new to Slice, *ask*: "Want me to pull the full Slice.js docs into context (`get_llm_full_context`, ~2500 lines) for this, or stay targeted?" Only call it on a yes. For focused tasks, skip it and use the search→read loop.
5. **Then** use the targeted search → get loop for each specific question.

Tailor advice to what you found: don't suggest `slice.context.watch` if `context.enabled` is false — flag that it must be enabled first (and that `context` needs `events`); recommend the existing theme/components rather than inventing new ones.

**New / empty project?** If `slice init` hasn't run yet there is nothing to read at step 2 — this is the one case where a single `get_llm_full_context()` (still ask first) earns its cost. Then `slice init` to scaffold, and continue from the actual project files.

**When to use which layer:**
- **Reference** (`references/*.md`) → the decision, the trap, the canonical snippet. Fastest, offline, mistake-focused.
- **MCP** → the exhaustive/authoritative version, and **anything version-specific** (prop lists, flags, config fields, and component examples drift between versions — never trust memory). Choose the framework or Components catalog explicitly.
- **CLI docs fallback** → `slice docs search ... --source framework|components` and `slice docs get ... --source framework|components` when MCP is unavailable.
- **Live project / offline fallbacks** → the ground truth for *this* project: `slice --help`, `sliceConfig.schema.json`, `slice browse`, and reading a component's source under `src/Components/Visual/<Name>/`. The installed source outranks any doc for the project in front of you.

**Graceful degradation (MCP not configured):** use the CLI docs commands first: `slice docs search "<query>" --source framework|components` and `slice docs get <id> --source framework|components --stdout`. If the CLI is unavailable, WebFetch the corresponding raw Markdown URL. Then use the local reference and offline fallbacks. For *this project's* specifics the live source always wins.

### Where each topic lives (references + doc_id map)

`doc_id` = the markdown path relative to `markdown/` without `.md` (works as both the MCP `doc_id` and the WebFetch URL path). Every id below is served by the MCP.

| Task area | Distilled reference (offline) | doc_id (MCP / WebFetch, for depth) |
| --- | --- | --- |
| New project: what `slice init` scaffolds (App Shell + MultiRoute starter), project structure, your first page, the dev loop | `references/config-theming-cli.md` + architecture in `references/state-and-routing.md` | `getting-started/project-anatomy`, `getting-started/first-page`, `getting-started/development-workflow` |
| Component anatomy, `slice.build`, lifecycle, setters, `static props`, destruction | `references/core-model.md` | `api-reference`, `getting-started/component-anatomy`, `getting-started/build-method`, `getting-started/lifecycle-overview`, `getting-started/init-method`, `getting-started/update-method`, `getting-started/before-destroy`, `getting-started/static-props`, `getting-started/visual-components`, `getting-started/services` |
| Events, Context, routing, guards, Route/MultiRoute, architecture patterns | `references/state-and-routing.md` | `event-manager`, `event-registry`, `context-manager`, `getting-started/routing`, `getting-started/routing-guards`, `project-architecture/*` |
| Translation, locales, `data-t`, `t.ref()` props, locale in the URL | `references/translator.md` | `translator`, `slice-config`, `getting-started/routing` |
| `sliceConfig.json`, theming, CLI, external libs, env vars | `references/config-theming-cli.md` | `slice-config`, `themes`, `cli-commands`, `external-dependencies`, `getting-started/environment-variables` |
| Best practices, anti-patterns, Logger, Debugger, debug panels, leak inspector, troubleshooting | `references/gotchas-and-diagnostics.md` | `logger`, `getting-started/devtools`, `getting-started/leak-inspector` |
| Testing Trophy (Unit, Node Fake-DOM integration `createSliceTestEnv`, Real-Browser Playwright `mount()`, E2E, anti-flake rules) | `references/testing.md` | `getting-started/testing`, `api-reference`, `getting-started/development-workflow` |
| Which official Visual/Service components exist | `references/visual-catalog.md` | `slice_components_search_docs` / `slice_components_get_doc` |
| Which component fits a job; when one vs another; what to compose for a gap | `references/component-selection.md` | `slice_components_search_docs` / `slice_components_get_doc` |
| App-scale architecture, 4-layer modularization, splitting monolithic pages, 4-state views, `swapChildren`, `UiFeedbackService` | `references/architecture-modularization.md` | `project-architecture/*` |
| Automated audits (native HTML → registry, architecture/leaks/XSS, registry overrides) & safe codemods | `scripts/audit-native-elements.mjs`, `scripts/audit-architecture.mjs`, `scripts/codemod.mjs`, `scripts/contribute.mjs` | — (run locally with `node`) |
| Project documentation, AGENTS.md, category guides, component READMEs, event docs, on-demand architecture diagrams (`slice diagram`), changelog | `references/documentation.md` | `getting-started/documentation-and-agents`, `cli-commands` (`slice docs generate/check`, `slice diagram`) |
| Owning/modifying `Visual/`/`Service/` components & contributing fixes/features (`slicejs-components`, `slice.js`, `slicejs-cli`, `slice.js_docs`) | `references/contributing.md`, `scripts/contribute.mjs` | — (repo-first: read the repo's CONTRIBUTING.md and issue/PR templates) |
| Server entrypoint, middleware order, SPA fallback, 404s | — | `project-architecture/server-entrypoint` |
| SEO manifest, per-route head, sitemap, client titles | — | `project-architecture/seo`, `slice-config` (`router.updateTitles`) |
| The MCP itself (tools, usage) | — | `slicejs-mcp` |

When a reference contradicts your prior knowledge of "how component frameworks work", **trust the reference** — it's verified against the source. When the user says "but framework X does it like this", clarify Slice has its own conventions.

---

## Server and SEO — what the framework owns

`api/index.js` is the app's server, and the framework does not listen on its own: it returns the app
so you can add middleware before the terminal fallback.

```javascript title="api/index.js — the shape"
import { createSliceServer } from 'slicejs-web-framework/api/framework/server.js';

const { app, start } = createSliceServer({ seo: { manifest: './seo.json' } });

app.use('/api/hooks', hooks);   // ordinary Express middleware
await start();                  // mounts the terminal fallback, then listens
```

Rules that bite:

- **Middleware added after `start()` never runs.** `start()` mounts the only catch-all, so it must be
  the last line. If you have no `start()` (serverless, supertest), mount `sliceFallback()` and then
  `sliceErrorHandler()` yourself.
- **Never copy the framework server into the app.** A copy stops receiving fixes; a 700-line fork in
  `slicejs-components` had to be migrated back for exactly that reason.
- **`api/framework/seo.js` is the whole SEO surface.** It reads a `seo.json` manifest, resolves the
  origin once (`SLICE_ORIGIN` → option → manifest → `http://localhost:<port>` in development → hard
  error in production), prerenders each route, and answers `200` / `404` / `noindex`. Without it every
  path answers the shell with `200` (a soft 404).
- **The sitemap is a committed file.** `slice seo sitemap` writes it from the manifest and never
  overwrites silently; `slice seo check` fails CI when it drifts.
- **Social cards are generated, not authored.** `slice seo images` captures each indexable route and
  writes `public/og/manifest.json`, which the server consumes via `seo.images`. It never edits
  `seo.json` (that file is generated by the app pipeline). Playwright must be in the project.
- **`slice doctor` has an SEO row** (`checkSeoConfiguration`): not configured is a warning because
  SEO is opt-in, malformed input fails, and the verdicts come from the same validator as
  `slice seo check`, so the two cannot disagree.
- **Build and doctor share one validation pass.** `slice doctor`'s Configuration and Components &
  Routes rows classify with the same helper as `slice build`, and doctor exits 1 when a row fails —
  so `slice doctor && slice lint && slice typecheck && slice build` is a real gate. See the table
  below for what each one actually proves.
- **Router titles come from the `metadata` field on `routes.js`**, on by default. It writes only what
  the route declares, never `canonical`/`robots` (crawlers do not run JavaScript), a `router:change`
  listener still wins, and a disagreement between `routes.js` and `seo.json` is a `slice doctor` /
  `slice seo check` warning.
- **Crawlers still do not see the body.** The head, the status code and the sitemap are server-side;
  the article itself is client-rendered.

---

## Doctor vs build — what each one proves

Never use `slice doctor` as a substitute for `slice build`. Doctor is a fast static check (≈1 s);
build compiles, bundles and emits `dist/`.

| Check | `slice doctor` | `slice build` |
|---|---|---|
| `sliceConfig` rules (`context.enabled` needs `events.enabled`) | blocks | blocks |
| `sliceConfig` against the published JSON Schema (types, required) | blocks | — |
| Component file: syntax error, missing `default export`, unresolved relative import, registered name with no file | blocks | blocks |
| Component registered under a category with no `paths.components` entry, or in a missing category folder | blocks | blocks |
| Component prop definitions (`type`, `schema`, `items`, `allowedValues`), including `id`/`sliceId`/`singleton` declared as a prop | blocks | blocks |
| `api/index.js` syntax | blocks | blocks |
| `src/routes.js`: syntax error, unresolved relative import | blocks | blocks |
| Declared `slicejs-web-framework` range rejects the installed version (or the CLI requires another) | warns | — |
| Route `component` not in `components.js` | warns | warns |
| Route written `:id` instead of `${id}` (never matches) | warns | warns |
| Component CSS selectors not scoped under the component tag (CSS is global; `/* slice:unscoped */` opts out) | warns | — |
| `destroy()`/`dispose()`/`teardown()` never called, global listener without `removeEventListener`, `async beforeDestroy`, unsafe `innerHTML = ''` clear without `destroyByContainer` (`component.unsafe-innerhtml-clear`), dynamic leaf route view missing `update()` (`route.missing-update`) | warns | warns |
| Agentic actionable findings (`[code]`, `file:line`, `→ Fix:`, `How to proceed`), `--format text\|json\|toon\|sarif\|md` (`--json` alias), `--strict`, deterministic `--fix` (`--dry-run`, `--only`), and consultable `slice doctor rules` / `explain <code>` | default + flags/subcommands | default |
| `type: "any"`, `required` without default, `slice.build()` of an unregistered name, folder without `<Name>.js` | warns | warns |
| Prop metadata written as a genuinely dynamic expression or mutable `let`/`var` (`type: getType()`, `allowedValues: getSizes()`, `static props = getProps()`): `types generate` falls back to `any` (`prop.computed-metadata`). Top-level `const`, `Object.freeze`, spreads, `Object.keys`/`Object.values`, pure array transforms, union `type` arrays (`['string', 'object']`), and relative `export const`/`export default` imports ARE resolved statically. | warns | warns |
| Installed npm packages, structure, port, lockfiles, SEO, package manager | reports | — |
| **esbuild resolves the whole graph; bundles are valid; `dist/` is complete** | — | **only build** |
| **`api/index.js` runs correctly** | — | — (neither; see below) |
| **Framework behavior (router, lifecycle, server, SEO)** | — | — (neither) |

Rules that follow from it:

- `routes.js` is **served as-is**, not bundled (the router imports it in the browser). An unresolved
  import there breaks navigation even though the bundle builds — that is why it is checked statically
  by both commands.
- `api/index.js` is not a build artifact and neither command executes it. If the server is the suspect,
  boot the app: `slice dev`, or the workspace `pnpm verify:conclave` / `node scripts/verify-app.mjs`.
- "Nothing is broken at framework level" cannot be proven statically. That claim needs a boot of a
  real app, which is what the framework CI job (Conclave build + boot) does.
- Correct order in CI: `slice doctor && slice lint && slice typecheck && slice build`, then a runtime
  smoke test. Lint is the fast environment check, typecheck is the compiler step (components against
  the generated declarations), and build blocks anything that would ship a broken bundle.

---

## Workflows

**Orient first (MCP available):** before any workflow below, run the **Orientation protocol** above — list the relevant catalog and read `sliceConfig.json` / `components.js` / `routes.js` / the framework version — so every choice fits the actual project (enabled managers, existing components, routing style).

**Component creation:** (1) decide category; (2) check `references/component-selection.md` for the job and `references/visual-catalog.md` for the names - reuse if it exists; (3) read `references/core-model.md` (+ `state-and-routing.md` if it needs events/routing/context, `config-theming-cli.md` if it needs an external lib); (4) scaffold the files non-interactively — `slice component create <Name> --category <Visual|Service|AppComponents>` (this also registers it in `components.js`); fill the logic using `assets/` as the content reference (don't write boilerplate from memory); (5) if you created files by hand instead, register them with `slice component list` (or edit `components.js` within one conversation); (6) write the component `README.md` (purpose, API, events, gotchas) and update the category `AGENTS.md` inventory; (7) walk the lifecycle/construction-order checklist in `core-model.md`.

**Documentation pass (every task):** before finishing, read `references/documentation.md` and apply its tables. Update the nearest category `AGENTS.md` for a new pattern/gotcha, the component `README.md` for an API/behavior change, `docs/events/` for an event contract, the changelog if the project uses one, and the root `AGENTS.md` if commands/categories changed. Run `slice docs generate` when a generated artifact changed; run `slice docs check` before claiming the task is done. If nothing applies, say “No docs impact” and why.

**Project setup:** `slice init` scaffolds an **App Shell + MultiRoute** starter (an `AppShell` with a persistent navbar + a `MultiRoute` content area, plus `HomeSection`/`AboutSection`), installing only a lean set of Visual components — add more with `slice get <Name>`. Read `references/config-theming-cli.md` (CLI, config) and the architecture section of `references/state-and-routing.md`; the docs `getting-started/project-anatomy`, `getting-started/first-page`, and `getting-started/development-workflow` walk the post-init path file by file. Use `assets/sliceConfig.json` and `assets/routes.js` as starting templates. For a new large project you may WebFetch `.../master/llm.txt` (or `get_llm_full_context`) once for broad context.

**Debugging:** start with live runtime inspection when `slice dev` is running — call `slice_inspect_runtime({ port, includeTree: true, includeLogs: true })` via MCP (or click **Copy Inspect JSON** in the unified **DevDock** pill `Alt+Shift+D`, or run `slice.inspect()` in the browser console) to see active route, orphans, redacted contexts, and recent errors immediately. Cross-check against the checklist in `references/gotchas-and-diagnostics.md` (most bugs are there — query before `attachTemplate`, missing `await`, `innerHTML=''` without `destroyByContainer`, missing `update()`); toggle any debug panel from DevDock (`alt+shift+l` logs, `alt+shift+e` events, `alt+shift+c` context, `alt+shift+k` leaks, `alt+shift+t` translator). If the root cause is inside `src/Components/Visual/` or `Service/`, tell the user clearly — they own those files and can fix the component directly (marking `// slice-local:`) instead of adding an app-side hack, and optionally upstream the fix. If the root cause is in `slicejs-web-framework` or `slicejs-cli`, offer to prepare a minimal repro/issue draft via `scripts/contribute.mjs draft`.

**Testing (Testing Trophy):** read `references/testing.md` for canonical snippets and the anti-flake checklist. Slice prioritizes **Integration** and **E2E** confidence over brittle over-mocked unit tests, backed by `slicejs-web-framework/testing` (`waitForSliceApp`, `waitForRoute`, `assertNoMemoryLeaks`, `assertNoRuntimeErrors`, `mountInHarness`), `slicejs-web-framework/testing/env` (`createSliceTestEnv` — fast ~10 ms Node multi-component integration tests with pluggable `dom: 'auto' | 'happy-dom' | 'jsdom' | 'lite'`, real Slice managers, disk-backed `/Components/**`, and `assertNoOrphans`/`assertNoErrors`), and `slicejs-web-framework/testing/playwright` (`createSlicePlaywrightTest`, `mountComponent`, `startSliceHarnessServer` — real-Chromium component integration fixture with automatic teardown leak & runtime-error checks). Keep pure logic in `Service/`/`src/lib/` for fast `node:test`/Vitest unit tests; use `createSliceTestEnv` for multi-component state/event/i18n integration; use `testing/playwright` for layout/focus/CSS/a11y integration and full Playwright E2E journeys (never `waitForTimeout` sleeps).

---

## Owning registry components & contributing back

Slice registry components (`src/Components/Visual/` and `src/Components/Service/`) are **copy-and-own** source files in the user's repo — **not** untouchable dependencies. Surface the option proactively at two natural moments (always respecting user consent — never fork, open an issue/PR, or push without an explicit "yes"):

1. **When you hit a bug or missing generic capability in `Visual/` or `Service/`:** stop before writing an app-side workaround. Tell the user what is wrong in the component and offer:
   - **Edit the component locally** (`src/Components/Visual/<Name>/` or `Service/<Name>/`), tag the change with `// slice-local: <reason>`, and note it in `src/Components/Visual/AGENTS.md` (because `slice sync -f` overwrites `Visual/`).
   - **Wrap/work around it in `AppComponents/`** if they prefer keeping `Visual/` synced verbatim.
2. **After finishing a generic fix, reusable component, or confirmed framework/CLI bug:** offer **once**, in one concrete sentence, to generate a ready-to-paste upstream draft (`node <skill-dir>/scripts/contribute.mjs draft ...`) or prepare the PR/issue. If the user declines, drop it for the rest of the session.

| Signal | Repository | Smallest useful next step |
| --- | --- | --- |
| Bug fix, backward-compatible prop, or new generic Visual/Service component | `slicejs-components` | Check `WANTED_COMPONENTS.md`, run `contribute.mjs draft --target components --component <Name>`, then PR with `.spec.js` and `src/markdown/` page |
| Framework runtime, router, lifecycle, server, or SEO bug/feature | `slice.js` | Minimal repro + `contribute.mjs draft --target framework` |
| CLI command, bundler, `doctor`, `types generate`, or registry bug/feature | `slicejs-cli` | Exact command + `--json` output + `contribute.mjs draft --target cli` |
| Missing/outdated guide or skill improvement | `slice.js_docs` | Affected `markdown/` or `skill/` path + `contribute.mjs draft --target docs` |

**Repo-first rule:** before opening a PR or issue, read the target repository's own `CONTRIBUTING.md`, `.github/ISSUE_TEMPLATE/*`, `.github/PULL_REQUEST_TEMPLATE.md` and `AGENTS.md`. Those files are authoritative; this skill only routes. Security reports never go through a public issue — follow `SECURITY.md` or use a private channel. Full workflow & copy examples: `references/contributing.md`.

Examples (use the user's language):

> `Visual/DropDown` está en tu propio proyecto y ese comportamiento viene de ahí. ¿Prefieres que lo corrijamos directamente en `src/Components/Visual/DropDown/` (marcado con `// slice-local:`) o prefieres un wrapper en `AppComponents/` para mantener `Visual/` intacto con `slice sync`?

> Este fix en `Visual/Button` es genérico y retrocompatible. Si quieres, genero el borrador de PR/handoff para `slicejs-components` con `scripts/contribute.mjs draft`. ¿Lo preparo?

> This looks like a `slice.js` runtime bug rather than an app bug. I can generate a sanitized issue draft with `scripts/contribute.mjs draft --target framework` and a minimal repro. Want me to?

---

## Responsibilities: `slice doctor` vs this skill vs project tests

Keep checks in their owning layer (never duplicate `slice doctor` rules in skill scripts):

| Layer | Owns | When to run |
| --- | --- | --- |
| **`slice doctor`** (`slicejs-cli`) | Universal Slice invariants (AST lifecycle, XSS, CSS `[hidden]`/scoping, routing, events, Express 5, tooling drift), consultable `rules`/`explain`, multi-format output (`--format toon\|json\|sarif\|md`), and deterministic `--fix` (artifacts + surgical AST rewrites). | Always — CI, humans, and coding agents (`slice doctor --format toon`, `slice doctor --fix --dry-run`). |
| **`slice-js-developer` skill (`scripts/`)** | Mental model, component selection, opinionated app modularization (`audit-architecture.mjs`), UI registry adoption (`audit-native-elements.mjs`), opinionated codemods/scaffolds (`codemod.mjs`), and copy-and-own / upstream drafts (`contribute.mjs`). | During architecture reviews, UI polish, refactoring, and upstream contributions. |
| **`slice lint` / `slice typecheck`** | Generic JS lint (ESLint) and prop/event type checks (`tsc --noEmit`). | Before build / in CI. |
| **Project tests** | Product-specific contracts (custom registries, tour coverage, domain E2E flows). | Project test runner. |

**Graduation rule:** universal, near-zero-false-positive checks graduate from skill scripts into `slice doctor` (AST-backed) and are retired from `scripts/` with explicit redirect messages.

## Automated Audits & Codemods (`scripts/`)

Zero-dependency Node ESM tools shipped alongside this skill (works in any Slice.js project, auto-detects `src/sliceConfig.json` or `frontend/src/sliceConfig.json`, skips `Visual/`/`Service/`/`shared/` registry folders):

```bash
# 1. Detect native HTML controls (<dialog>, <button>, <select>, <input>, <textarea>, <table>)
#    and raw browser APIs (window.confirm/prompt/alert, URL.createObjectURL)
#    that should use Slice registry components — reports [installed] vs [run: slice get <Name>]:
node <skill-dir>/scripts/audit-native-elements.mjs --path . --format text

# 2. Audit app-level modularization (*.view.js, impure sibling files, impure src/lib/, monolithic >450L/>800L),
#    redundant singleton wrappers, and duplicate title+data-tooltip — strictly complementary to `slice doctor`
#    (which natively owns AST lifecycle/XSS/routing/CSS invariants, `slice doctor rules --format toon`,
#    `slice doctor explain <code>`, and deterministic `slice doctor --fix`):
node <skill-dir>/scripts/audit-architecture.mjs --path . --format text

# 3. Preview and apply opinionated codemods & scaffolds (dry-run by default; add --write to apply).
#    Deterministic AST fixes (route-params, swap-children, router-navigate) live natively in `slice doctor --fix`:
node <skill-dir>/scripts/codemod.mjs --list
node <skill-dir>/scripts/codemod.mjs --all --path .                    # dry-run preview
node <skill-dir>/scripts/codemod.mjs --only singleton-build,tooltip-dedupe --path . --write
node <skill-dir>/scripts/codemod.mjs --only scaffold-swap-helper,scaffold-arch-test --path . --write

# 4. Audit local Visual/ & Service/ overrides (sync overwrite risks + upstream PR readiness)
#    and generate sanitized Issue/PR/handoff drafts for slicejs-components, slice.js, slicejs-cli, or slice.js_docs:
node <skill-dir>/scripts/contribute.mjs audit --path .                 # offline (slice-local markers + git history)
node <skill-dir>/scripts/contribute.mjs audit --path . --remote        # also diffs against upstream slicejs-components
node <skill-dir>/scripts/contribute.mjs draft --target components --component Button --path .
node <skill-dir>/scripts/contribute.mjs draft --target framework --title "Router edge case" --out handoff.md
```

Escape hatches for intentional exceptions (such as dense editable cells inside gradebooks or rubric matrices): add `<!-- slice-audit:ignore -->` (or `<!-- slice-audit:ignore native-table -->`) in HTML, or `// slice-audit:ignore [rule]` / `/* slice-audit:ignore-file */` in JS/CSS. All audit scripts support `--format text|json|markdown` and `--fail-on` for CI gates.

---

## Templates in `assets/`

Scaffolds with `SLICE_TEMPLATE:` placeholders — copy and adapt, don't hand-write boilerplate.
- `assets/visual-component/Component.{js,html,css}` — Visual component (Pattern A by default)
- `assets/service-component/Service.js` — Service component
- `assets/routes.js` — multi-route config with guards
- `assets/sliceConfig.json` — recommended dev config with all managers enabled

---

## Out of scope

Framework internals (bundler/hydration/Slice source organization — use it as documented, don't hack it); React/Vue/Svelte interop; SSR (Slice runs in the browser; `api/` is just an Express dev/prod server). If asked, note the official docs don't support that path and offer the closest supported workflow.

## Accuracy note

The references and the mental model above are extracted from the Slice.js source and docs. The framework's own components are the ground truth for conventions. If you're ever unsure about a version-specific detail (a prop list, a CLI flag, a config field), confirm via the MCP (or its WebFetch fallback) or the offline fallbacks rather than guessing — see "Developing with the MCP".
