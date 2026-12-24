---
title: Project Anatomy
route: /Documentation/Project-Anatomy
navLabel: Project Anatomy
section: Getting Started
group: ''
order: 40
description: What slice init creates and which files you actually edit.
component: ProjectAnatomy
tags: [getting-started, project, structure]
---

# Project Anatomy

## Overview
After `slice init` you get a working **App Shell + MultiRoute** starter: a persistent navbar
wrapping a content area that swaps sections by URL. This page explains every file the starter
creates, which ones you edit first, and which ones to leave alone.

If you have not initialized a project yet, see Installation, then come back here.

## The generated tree
```text title="Fresh project after slice init"
my-app/
├── AGENTS.md                    # Agent guide: read order, commands, category table
├── CLAUDE.md                    # One line: @AGENTS.md (Claude compatibility)
├── api/                         # Express dev/prod server + security middleware (don't edit)
├── src/
│   ├── App/
│   │   ├── index.html           # SPA entry: <head> theme-boot.js + #app mount + /App/index.js
│   │   ├── theme-boot.js        # Synchronous anti-FOUC theme loader (strict-CSP compliant)
│   │   ├── index.js             # Boots Slice; optional router guards live here
│   │   └── style.css            # App-level base styles
│   ├── Components/
│   │   ├── AppComponents/       # YOUR app-specific components
│   │   │   ├── AGENTS.md        #   category guide + generated inventory
│   │   │   ├── AppShell/        #   persistent shell: navbar + MultiRoute content area
│   │   │   ├── HomeSection/     #   the "/" section
│   │   │   └── AboutSection/    #   the "/about" section
│   │   ├── Visual/              # Registry UI components installed for the starter
│   │   │   └── AGENTS.md        #   registry rules + generated inventory
│   │   ├── Service/             # Built-in services (FetchManager, storage helpers)
│   │   │   └── AGENTS.md
│   │   └── components.js        # Registry of local components (auto-generated)
│   ├── public/                  # Served from the site root, copied to dist/ as-is
│   │   ├── Themes/              #   Slice.css, Light.css, Dark.css (CSS variables)
│   │   ├── Styles/              #   Shared stylesheets
│   │   ├── images/              #   favicon and other static images
│   │   ├── manifest.json        #   PWA manifest
│   │   ├── robots.txt           #   Crawler rules
│   │   └── sitemap.xml          #   Sitemap
│   ├── routes.js                # Route table (path -> component)
│   └── sliceConfig.json         # Framework configuration
├── docs/
│   └── events/                  # Generated event catalog, Mermaid + standalone HTML
│       ├── index.md
│       ├── <namespace>.md
│       ├── diagram.mmd
│       └── diagram.html
├── node_modules/                # Dependencies (framework + local CLI) — inside the project
├── .gitignore                   # Ignores node_modules/, dist/, dist-static/ and local .env files
├── package.json                 # Scripts, packageManager field, dependencies
└── pnpm-lock.yaml               # Lockfile of your package manager (or package-lock.json)
```

`AGENTS.md` and the category guides are part of the scaffold, not optional generated noise. They
tell agents which category a component belongs to and where its docs live. `CLAUDE.md` only imports
`AGENTS.md`. `src/markdown/` is not created in an app: that folder belongs to the Slice.js Components
and Slice.js Docs sites.

`slice init` creates the `my-app/` folder itself — you don't `mkdir` or `npm init`
beforehand. The `package.json` pins your package manager in the `packageManager`
field, lists `slicejs-web-framework` as a dependency and `slicejs-cli` as a
devDependency, and ships the scripts (`dev`, `start`, `get`, `browse`,
`component:create`...).

:::tip
The starter installs only the Visual components it uses. Add more on demand with
`npm run get -- <Name>` (run `npm run browse` to see the catalog).
:::

## File-by-file
| File | What it is | Do you edit it? |
| --- | --- | --- |
| `src/routes.js` | Maps each URL path to a component name. Start here. | Yes — first |
| `src/Components/AppComponents/AppShell/` | The shell: builds the navbar and the `MultiRoute` content area in `init()`. | Yes |
| `src/Components/AppComponents/HomeSection/` | The `/` page. Edit this to change the landing content. | Yes |
| `src/Components/AppComponents/AboutSection/` | The `/about` page. | Yes |
| `src/App/index.js` | Boots Slice. Add router guards here, then start the router. | Sometimes |
| `src/App/index.html` | SPA shell: loads `/App/theme-boot.js` in `<head>`, defines `#app`, and boots `/App/index.js`. | Rarely |
| `src/App/theme-boot.js` | Synchronous external `<head>` script that pre-applies the saved theme before first paint (zero FOUC, zero inline scripts for strict CSP). | Rarely |
| `src/sliceConfig.json` | Managers (events, context, theme, logger, debugger/dock), paths, router, server port. | Yes |
| `src/Components/components.js` | Name → category map used to load components. | No — auto-generated |
| `src/Components/Visual/*` | Installed registry components (copy-and-own source, tracked by `slice-components.lock.json` via `slice get` / `slice sync`). | Optional (you own them) |
| `src/Components/Service/*` | Built-in services you can use or extend. | Optional |
| `src/public/*` | Public files served from the site root (`/Themes/...`, `/images/...`) and copied to `dist/` by the build. | Yes |
| `src/public/Themes/*` | Theme files defining CSS variables. | Optional |
| `.gitignore` | Keeps `node_modules/`, the `dist/` build output, the `dist-static/` export and local `.env` files out of git. | Rarely |
| `api/` | The server. Zero-config; serves `/src` in dev and the built files under `/dist` in production (`public/` at the root, `/App`, bundles and the runtime). | No |

## How a page reaches the screen
1. `index.html` loads `/App/index.js`, which imports Slice and exposes the global `slice`.
2. The router reads `src/routes.js` and matches the current URL.
3. For `/` and `/about` the match is `AppShell`. The shell builds a persistent `Navbar` and a
   `MultiRoute` whose own routes pick `HomeSection` or `AboutSection` for the content area.
4. Navigating between `/` and `/about` keeps the shell mounted and only swaps the section.

## What is safe to delete
- `HomeSection` and `AboutSection` are examples — rename or replace them with your own sections.
- Keep `AppShell`, `routes.js`, `sliceConfig.json`, `components.js`, and `api/`.

## Next
Continue with **Your First Page** to add and edit a section, then **The Development Loop**.
