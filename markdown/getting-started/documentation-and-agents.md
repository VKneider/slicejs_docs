---
title: Documentation & AGENTS.md
route: /Documentation/Documentation-System
navLabel: Documentation & AGENTS
section: Tooling
group: ''
order: 30
description: How Slice projects document components, categories, events and decisions, and how coding agents read that documentation.
component: DocumentationAndAgentsDocumentation
tags: [documentation, agents, agents-md, claude, events, cli, categories]
---

# Documentation & AGENTS.md

Slice projects ship documentation as part of the project, not as a follow-up. The goal is simple:
an agent or a new teammate should know what a category is for, which component owns a behavior, which
events cross a boundary, and what changed — without guessing.

## What `slice init` creates

A fresh project gets the documentation scaffold next to the code:

```text title="Project documentation layout"
my-app/
├── AGENTS.md                         # root guide: commands, categories, read order
├── CLAUDE.md                         # one line: @AGENTS.md (Claude compatibility)
├── src/
│   └── Components/
│       ├── Visual/
│       │   └── AGENTS.md             # registry category guide + inventory
│       ├── Service/
│       │   └── AGENTS.md
│       └── AppComponents/
│           ├── AGENTS.md
│           └── Dashboard/
│               ├── Dashboard.js/html/css
│               └── README.md         # app-owned component docs
└── docs/
    └── events/
        ├── index.md
        ├── <namespace>.md
        ├── diagram.mmd
        └── diagram.html
```

`src/markdown/` is **not** part of an app project. That folder belongs to the Slice.js Components
and Slice.js Docs sites, which generate pages from Markdown. Apps document the module next to the
module.

## Read order for agents

Every coding agent should read, in this order:

1. `AGENTS.md` at the project root.
2. The nearest `src/Components/<Category>/AGENTS.md`.
3. The component's `README.md` when changing its API, behavior or events.
4. `docs/events/` when changing an event contract.
5. The relevant design/decision note, if the project keeps one.

`AGENTS.md` is an open Markdown format used by Codex, OpenCode, Cursor, Gemini CLI, Aider, Jules,
Factory, Devin, VS Code/Copilot, Windsurf, Amp and others. Claude Code reads it directly on current
versions; `CLAUDE.md` imports it for older versions. A direct user instruction wins over all of
them.

## Root `AGENTS.md`

The root file is a router. It answers:

- what this project is;
- which commands to run;
- which categories exist and where their guides live;
- where component docs, event docs and changelogs live;
- what “done” includes.

Its category table is generated between markers:

```md
<!-- slice:generated:categories:start -->
| Category | Type | Path | Components | Guide |
| --- | --- | --- | --- | --- |
| Visual | Visual | `src/Components/Visual` | 14 | [AGENTS.md](src/Components/Visual/AGENTS.md) |
| Domain | Service | `src/Components/Domain` | 5 | [AGENTS.md](src/Components/Domain/AGENTS.md) |
<!-- slice:generated:categories:end -->
```

Write freely around the markers. `slice docs generate agents` rewrites only the marked block.

## Category `AGENTS.md`

Every category in `sliceConfig.paths.components` has a guide. It explains the category, not just the
files.

### Visual and Service

These are the registry categories. `slice get` installs components there. Their guide states the
rule:

- a registry component is not edited by hand;
- its authoritative docs are `slice docs` / MCP;
- a local component added to the same category is app-owned and documents its own `README.md`.

### App categories

Custom categories such as `Domain`, `Core`, `Providers` or `AppComponents` are app-owned. Their guide
should cover:

- what belongs here and what does not;
- the local conventions and invariants;
- the component inventory;
- which events cross the boundary;
- gotchas learned during implementation.

The generated inventory is only the table:

```md
<!-- slice:generated:components:start -->
| Component | Type | Files | Docs |
| --- | --- | --- | --- |
| CartService | Service | 1 | [README](./CartService/README.md) |
| PricingService | Service | 1 | [README](./PricingService/README.md) |
<!-- slice:generated:components:end -->
```

A good guide is documentation, not boilerplate. “Components go here” is not enough.

## Component `README.md`

An app-owned component documents itself next to its code:

- purpose and when not to use it;
- public props/API;
- events emitted or listened to, with namespaces;
- a minimal usage example;
- lifecycle or singleton constraints;
- gotchas;
- a link to the category changelog if the project uses one.

Registry components do not get a local copy of their docs. That would go stale; link to
`slice docs get <component>` instead.

## Generated documentation

`slice docs generate` writes the generated half:

```bash
slice docs generate            # agents + types + events
slice docs generate agents     # components.js + AGENTS generated blocks
slice docs generate types      # .d.ts + event manifest
slice docs generate events     # docs/events/*
```

`slice docs check` is the read-only counterpart. It exits non-zero when a generated file is stale:

```bash
slice docs check
slice docs check agents
slice docs check types
slice docs check events
```

`slice types generate` remains an alias of `slice docs generate types`.

| Command | What it does |
| --- | --- |
| `slice init` | Seeds `AGENTS.md`, `CLAUDE.md`, category guides, types and event docs |
| `slice dev` | Regenerates the documentation before starting the watch server |
| `slice build` | Checks documentation drift for projects that already have the scaffold |
| `slice doctor` | Reports missing guides, placeholders and generated-doc drift |
| `slice component create/delete` | Keeps `components.js` and the category inventory in sync |
| `slice get` / `slice sync` | Updates the installed category inventory |

Never hand-edit `components.js`, `docs/events/*`, `src/slice-events.generated.js` or
`*.generated.d.ts`.

## Event documentation

The event catalog is generated from `slice.events.register(...)` and the static `emit` /
`subscribe` call sites:

```text
docs/events/
├── index.md          # summary by namespace + drift
├── cart.md           # one page per namespace
├── router.md
├── diagram.mmd       # Mermaid source
└── diagram.html      # self-contained HTML + inline SVG
```

Rules:

- Event names are `namespace:action`.
- Each namespace page lists payload, emitters, listeners, category and `file:line`.
- `index.md` lists declared-but-unused events, used-but-undeclared events, names without a
  namespace, and dynamic sites.
- The scanner excludes `*.spec.js`, `*.test.js`, `*.generated.js`, `src/public/` and
  `src/bundles/`.
- `diagram.html` opens offline with zero CDN dependencies: it pre-renders a Sugiyama orthogonal
  layout and hydrates an interactive explorer with namespace filtering, `LR`/`TD` orientation,
  visual presets (`slice-engineering`, `slice-minimal`, `blueprint-cad`, `sketch-board`,
  `monochrome-print`), lineage highlighting, a `file:line` inspector, and one-click export to
  Draw.io, Excalidraw, SVG, PNG, D2, Mermaid, and JSON.

Example namespace page:

```md
# cart events

## `cart:add`

Payload: `{ sku: string, qty: number }`

| Role | Component | Category | Source |
| --- | --- | --- | --- |
| emitter | CartService | Domain | `src/Components/Domain/CartService/CartService.js:42` |
| listener | CartBadge | Visual | `src/Components/Visual/CartBadge/CartBadge.js:18` |
```

## On-demand architecture diagrams (`slice diagram`)

In addition to the maintained project docs (`AGENTS.md`, types, and `docs/events/`), the CLI can
generate **interactive component hierarchy and event diagrams on demand** from static AST analysis
— with zero external dependencies:

```bash
slice diagram --view /dashboard --open                           # interactive HTML explorer
slice diagram --view /dashboard --format ascii                   # quick terminal tree
slice diagram --view /dashboard -o dashboard.drawio              # Draw.io export
slice diagram --view /dashboard --preset sketch-board -o map.excalidraw
slice diagram --view /dashboard --preset blueprint-cad -o map.svg
slice diagram --events --namespace cart -o cart-events.drawio
```

Component diagrams are **strictly opt-in**:

- They are **not** generated by `slice docs generate` (`all`) and are **not** enforced by
  `slice docs check` or `slice build`.
- Invoke `slice diagram` whenever you want to inspect a route or component subtree, review coupling
  (cycles, orphans, dynamic `slice.build()` sites), or export a diagram for an RFC or slide deck.
- If a team wants static snapshots under `docs/components/`, you can still run
  `slice docs generate components` (and optionally `slice docs check components`) explicitly.

See [`slice diagram` in CLI Commands](/Documentation/CLI#diagram) for all flags (`--include-tests`,
`--exclude`, `--hide-visual`, `--hide-services`), export formats, WYSIWYG filtering, and the six
visual presets (`slice-engineering`, `slice-minimal`, `drawio-classic`, `sketch-board`,
`blueprint-cad`, `monochrome-print`).

## Changelog is optional

The scaffold does not force a changelog. If the project uses one:

- `CHANGELOG.md` root for release-level changes;
- `src/Components/<Category>/CHANGELOG.md` for category-level changes;
- per-component changelogs only for components with their own release history.

A feature does not create a folder. It adds an entry to the changelog that already exists. If the
project has no changelog, do not invent one unless the user asks.

## What to update for each change

| Change | Update |
| --- | --- |
| Feature | Component README, category guide if the category changed, changelog if used |
| Bug | Regression test, component README/gotcha, changelog if user-facing |
| New component | Component README, category inventory, tests |
| Removed component | Category inventory, references, changelog if used |
| Public props/API | Component README and examples |
| Event contract | `slice.events.register`, `slice docs generate`, namespace page, tests |
| Config/CLI | Root `AGENTS.md`, framework/CLI docs, changelog |
| Architecture | Design/ADR doc, category guide, changelog |

If none apply, say “No docs impact” and why. A test-only change or an internal refactor with no
public behavior is a valid reason.

## Library docs are different

`slicejs-components` and `slicejs_docs` are documentation sites. Their Markdown source lives in
`src/markdown/` or `markdown/` and their parsers generate the pages. That pipeline does not apply to
apps.

When working in those repositories:

- edit the Markdown source, never the generated pages;
- run the repo's docs generator;
- regenerate the component agent manifest and OG/SEO artifacts when the page is public;
- update the framework docs and the shared skill when guidance changes.

## Diagnostics: `slice doctor` vs `slice-js-developer` skill

Slice projects separate **framework invariants** from **opinionated app conventions** across four distinct layers so rules do not duplicate or fight each other:

| Layer | Responsibility | Examples | Who runs it |
| --- | --- | --- | --- |
| **`slice doctor`** (`slicejs-cli`) | Universal Slice invariants (near-zero false positives via Babel AST/CSS), project/deploy hygiene, consultable catalog (`rules`/`explain`), multi-format output (`toon`, `json`, `sarif`, `md`), and deterministic `--fix` repairs. | `component.query-before-attach`, `component.set-props-not-last`, `component.unawaited-build`, `component.unsafe-innerhtml-clear`, `component.unsafe-innerhtml-xss`, `component.detached-update-isconnected`, `route.colon-param`, `route.history-bypass`, `css.hidden-overridden-by-display`, `docs.drift`, `server.express5-sendfile-abs` | Humans, CI (`--strict` / `--format sarif`), and coding agents (`--format toon`) — works even without the skill installed |
| **`slice-js-developer` skill** (`SKILL.md`, `references/`, `scripts/`) | Mental model, component selection, opinionated app modularization audits, UI component adoption guidance, scaffolds, and upstream contribution workflows. | `audit-architecture.mjs` (`*.view.js`, pure `src/lib/`, >450L/>800L thresholds), `audit-native-elements.mjs` (`<button>` vs `Visual/Button`, `<table>` vs `Visual/Table`), `codemod.mjs` scaffolds, `contribute.mjs` (`// slice-local:` audits + PR drafts) | Coding agents during design, implementation, and refactoring |
| **`slice lint` / `slice typecheck`** | Generic JavaScript syntax/style hygiene (ESLint) and static TypeScript checking (`tsc --noEmit`) against generated declarations. | Unused variables, undefined globals, `slice.build()` prop & event payload type mismatches | Editor, pre-commit, CI |
| **Project-owned tests** | Domain- and product-specific invariants that belong only to one app. | Required tour registrations, domain store contracts, product E2E journeys | Project test suite (`node --test`, Playwright) |

**Graduation rule:** if an experimental check in the skill proves universal across all Slice apps with near-zero false positives, it graduates into `slice doctor` (implemented with Babel AST) and is retired from the skill scripts with an explicit redirect message so agents and humans always have one authoritative source.

## Why this helps agents

- The root guide is small and points to the nearest category.
- The category guide explains the boundary and links the component docs.
- The component README explains the contract and gotchas.
- The event catalog is generated from the actual call sites, so it cannot silently drift.
- `slice docs check` catches stale generated docs before a build or PR.

The result is documentation that is local, discoverable and current — not a second README nobody
reads.
