# Markdown Documentation Index

All framework documentation pages live under `markdown/` (`getting-started/`, `project-architecture/`, and top-level guides). See [`AGENTS.md`](../AGENTS.md) and [`parser/MARKDOWN-CONTRACT.md`](../parser/MARKDOWN-CONTRACT.md) for the authoritative contract.

## Authoring Checklist

When adding a new documentation page:

1. Create the Markdown file under `markdown/` with required front matter (`title`, `route`, `navLabel`, `section`, `group`, `order`, `description` ≤ 160 chars, `component`, `tags`). Keep callouts (`:::tip`, `:::warning`, `:::note`) to at most 3 per page.
2. Add the child route to `src/routes.js` and update the page count in `parser/tests/routes.test.js` (respecting the IA budget: 7 sections, ≤ 12 pages/section, ≤ 60 total).
3. Run the generator and registries:
   - `pnpm docs:generate` (generates page components, `docsIndex.js`, `documentationRoutes.js`, `seo.json`, `sitemap.xml`)
   - `npx slice docs generate` (registers the new component in `src/Components/components.js`, `AGENTS.md` inventories, and types)
   - `pnpm docs:llm` (rebuilds `llm.txt`)
4. Generate and verify OG cards: `pnpm og:generate && pnpm og:check`.
5. Run `pnpm test` and `pnpm build` before committing.

## Hand-authored pages (`generate: false`)

Most pages are generated directly from `markdown/`. Only a small set stays hand-authored (marked `generate: false` in front matter) and must be updated alongside their `.md` source:

- `Documentation` (`markdown/documentation-overview.md`)
- `ThemesDocumentation` (`markdown/themes.md`)
- `VisualDocumentation` (`markdown/getting-started/visual-components.md`)
- `WhatIsSlice` (`markdown/what-is-slice.md`)
