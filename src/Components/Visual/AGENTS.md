# Visual

## Registry rule

`Visual` is where `slice get` installs registry Visual components. A downloaded component is not
edited by hand: its authoritative docs are `slice docs` / MCP. A local component added to this
category is app-owned and documents itself in its own `README.md`.


## Components

<!-- slice:generated:components:start -->
| Component | Type | Files | Docs |
| --- | --- | --- | --- |
| AgentSetup | Visual | 3 | `slice docs get components:agent-setup` |
| Alert | Visual | 3 | `slice docs get components:alert` |
| AnimatedBackground | Visual | 4 | [README](./AnimatedBackground/README.md) |
| Avatar | Visual | 3 | `slice docs get components:avatar` |
| Badge | Visual | 3 | `slice docs get components:badge` |
| Breadcrumbs | Visual | 3 | `slice docs get components:breadcrumbs` |
| Button | Visual | 3 | `slice docs get components:button` |
| Callout | Visual | 3 | `slice docs get components:callout` |
| Card | Visual | 3 | `slice docs get components:card` |
| Checkbox | Visual | 3 | `slice docs get components:checkbox` |
| CodeVisualizer | Visual | 3 | `slice docs get components:code-visualizer` |
| Details | Visual | 3 | `slice docs get components:details` |
| DropDown | Visual | 3 | `slice docs get components:drop-down` |
| ElementCarrousel | Visual | 3 | `slice docs get components:element-carrousel` |
| FeatureList | Visual | 3 | `slice docs get components:feature-list` |
| Grid | Visual | 3 | `slice docs get components:grid` |
| Icon | Visual | 12 | `slice docs get components:icon` |
| Input | Visual | 3 | `slice docs get components:input` |
| Layout | Visual | 3 | `slice docs get components:layout` |
| Link | Visual | 3 | `slice docs get components:link` |
| Loading | Visual | 3 | `slice docs get components:loading` |
| Marquee | Visual | 4 | [README](./Marquee/README.md) |
| MiniInspector | Visual | 3 | `slice docs get components:mini-inspector` |
| Modal | Visual | 3 | `slice docs get components:modal` |
| MultiRoute | Visual | 1 | `slice docs get components:multi-route` |
| Navbar | Visual | 3 | `slice docs get components:navbar` |
| NotFound | Visual | 3 | `slice docs get components:not-found` |
| Pagination | Visual | 3 | `slice docs get components:pagination` |
| Quote | Visual | 3 | `slice docs get components:quote` |
| Route | Visual | 1 | `slice docs get components:route` |
| ScrollStory | Visual | 4 | [README](./ScrollStory/README.md) |
| SectionHeader | Visual | 3 | `slice docs get components:section-header` |
| Select | Visual | 3 | `slice docs get components:select` |
| SplitPane | Visual | 3 | `slice docs get components:split-pane` |
| Switch | Visual | 3 | `slice docs get components:switch` |
| Table | Visual | 3 | `slice docs get components:table` |
| Tabs | Visual | 3 | `slice docs get components:tabs` |
| ThemeSelector | Visual | 3 | `slice docs get components:theme-selector` |
| Timeline | Visual | 3 | `slice docs get components:timeline` |
| TreeItem | Visual | 3 | `slice docs get components:tree-item` |
| TreeView | Visual | 3 | `slice docs get components:tree-view` |
<!-- slice:generated:components:end -->

## Local rules

- Keep this guide current when adding, removing or changing a component in this category.
- Prefer the component `README.md` for API details; link it from the table above.
- Document non-obvious decisions and gotchas here.

## Events

- Emitted and listened events are documented in `docs/events/`.
- Event names use `namespace:action`.

## Changelog

- Optional: `CHANGELOG.md` next to this file.
