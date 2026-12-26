# Visual & Service Component Catalog

Official registry components available from `slicejs-components` (`slice browse` / `slice get <Name>`). **Check here before building from scratch** — use `await slice.build('Name', props)` if a registry component fits.

**Choosing between them?** Read [`component-selection.md`](component-selection.md) first. It maps user jobs to component groups, gives the "when this vs that" tables (Alert vs Callout vs Toast, Table vs DataList, Modal vs Lightbox, Select vs RadioGroup…), and lists composition recipes for gaps. This page is the **names + intent index** only; `slice browse`, the Components MCP (`slice_components_get_doc`), and the component source under `src/Components/Visual/<Name>/` or `Service/<Name>/` are the authoritative API. Prop lists drift between versions — **don't trust memory for them**.

_Verified against v4.x (the `VERSION` `targets` range) and `slicejs-components`. Run `node <skill-dir>/scripts/audit-native-elements.mjs` to detect native HTML controls in a project that should use these components._

## Visual Components (`slice get <Name>`)

| Component | Intent |
| --- | --- |
| **Alert** | In-place feedback banner/live region for action results or errors |
| **AnimatedBackground** | Decorative animated background canvas/layer |
| **Avatar / AvatarGroup** | Person or group initials, image, and presence badge |
| **Badge** | Short status indicator or count attached to an object |
| **BottomNav** | Mobile primary tab bar (≤5 destinations) |
| **Breadcrumbs** | Hierarchical navigation trail for depth ≥2 |
| **Button** | Action button with variants (`filled`, `outlined`, `ghost`, `soft`, `danger`), native `loading` spinner state, and optional icon |
| **Callout** | Static note, tip, warning, or aside inside page content |
| **Card** | Content surface for one object (title, body, actions, optional icon) |
| **Checkbox** | Boolean form checkbox or multi-select option |
| **Chip** | Removable filter pill, tag, or selected token |
| **CodeVisualizer** | Syntax-highlighted read-only code/JSON blocks |
| **ColorPicker** | Color token or palette picker |
| **ConfirmActionModal** | Promise-based yes/no confirmation dialog for irreversible actions |
| **DataList** | Working list of records with search, filters, views, bulk actions, CRUD |
| **DatePicker** | Date or date-range input with calendar, min/max, and presets |
| **DescriptionList** | Key/value properties of a single record |
| **Details** | Expandable disclosure summary/details |
| **DockLayout** | Multi-panel dockable/collapsible workspace layout |
| **DropDown** | Menu of actions, links, or overflow options (supports Icon names or live custom-element `Node` icons like `Avatar`) |
| **ElementCarrousel** | Cycle through a small set of cards, quotes, or media |
| **EmptyState** | First-use, filtered no-results, or cleared collection placeholder with CTA |
| **ErrorState** | Recoverable fetch/view failure state with `tone`, `surface`, `code` pill, reentrancy-guarded `onRetry` (`Button.loading`), and secondary escape action |
| **FeatureList** | Multi-column list of features, benefits, or checklist items |
| **FileUpload** | Drag-and-drop / file picker with validation, size limits, and progress |
| **Form** | Multi-field form orchestration with validation and submission |
| **Grid** | Responsive grid container |
| **Heatmap** | Activity over time or 2D intensity matrix |
| **Icon** | Official SVG icon renderer |
| **Image** | Responsive `<picture>`/`<img>` wrapper with aspect-ratio presets (zero CLS), AVIF/WebP `sources`, CDN `loader` + `widths` `srcset`, skeleton/blur placeholder, `fallbackSrc` + retry, and 1-prop `zoomable` + `galleryGroup` Lightbox |
| **ImageCompare** | Interactive before/after image comparison slider |
| **ImageCropper** | Interactive image cropping control (aspect ratio, zoom, export) |
| **Input** | Single-line text, email, password, number, or search field with label & validation |
| **JsonViewer** | Collapsible inspector for API payloads and JSON configs |
| **Layout** | Top-level page shell layout (header, sidebar, main, aside, footer) |
| **Lightbox** | Full-screen media viewer with zoom, pan, captions, and thumbnails |
| **Link** | SPA router-aware anchor (`slice.router.navigate` / `slice.href`) |
| **Loading** | Spinner/overlay busy indicator (`delayMs`, `minVisibleMs`) |
| **Marquee** | Continuous horizontal ticker (respects `prefers-reduced-motion`) |
| **MegaMenu** | Multi-column navigation dropdown for complex top bars |
| **MiniInspector** | Compact property inspector panel for a selected node/item |
| **Modal** | Focused dialog, form overlay, drawer, or bottom sheet |
| **MultiRoute** | Swappable route outlet under a persistent shell (caches instances → implement `update()`) |
| **Navbar** | Persistent top navigation bar with brand, links, actions, and mobile menu |
| **NotFound** | Default 404 route view |
| **OverflowList** | Horizontal item strip that moves excess items into an overflow menu |
| **Pagination** | Page navigation for tables and paginated collections |
| **ProgressBar** | Determinate/indeterminate progress bar |
| **Quote** | Styled testimonial or pull quote |
| **RadioGroup** | Single choice from a small visible set (radio, card, or segmented buttons) |
| **Rating** | Interactive or read-only star/score rating |
| **Route** | Single conditional route slot |
| **ScrollStory** | Scroll-driven narrative layout syncing prose with sticky media |
| **SectionHeader** | Standardized section/page header (eyebrow, heading, description, actions) |
| **Select** | Single/multi dropdown selector with search, grouping, creatable tags, virtual list |
| **SideMenu** | Persistent sidebar navigation tree/sections |
| **Slider** | Continuous range selector |
| **SplitPane** | Two resizable panes with draggable/keyboard splitter |
| **Stepper** | Stateful multi-step wizard with current/done/blocked states |
| **Switch** | Immediate on/off binary toggle |
| **Table** | Columnar data table with sorting, filtering, selection, virtual rows, inline editing |
| **Tabs** | Sub-view switcher for a single page/object (`underline` + `urlParam` recommended) |
| **Textarea** | Multi-line text input |
| **ThemeSelector / ThemeSwitcher** | Runtime Slice theme switcher (multi-theme dropdown or 2-state toggle) |
| **Timeline** | Chronological history, changelog, or activity stream |
| **Toast** | Individual transient notification (usually driven via `ToastProvider`) |
| **ToolTip** | Rich or `toggletip` tooltip for a specific element (for bulk triggers use `ToolTipProvider`) |
| **TourOverlay** | Spotlight and step popover for guided tours (driven by `TourService`) |
| **TransferList** | Dual-pane available ↔ selected list transfer control |
| **TreeView / TreeItem** | Hierarchical expandable tree (folders, categories, nested nav) |

## Registry Services (`slice get <Name> --service`)

| Service | Intent |
| --- | --- |
| **DataGridEngine** | Headless sorting, filtering, and paging engine for custom grids |
| **DomService** | Keyed list reconciler (`dom.reconcile`) — reuses surviving Slice instances in place, prunes removed ones, minimal LIS moves |
| **DragDropService** | Accessible drag-and-drop sorting and drop zones |
| **FetchManager** | HTTP client wrapper with retries, timeouts, auth headers, JSON/Blob/FormData |
| **FileDownloadService** | Safe Blob/CSV/JSON download helper (replaces manual `URL.createObjectURL` boilerplate) |
| **HtmlService** | Rich HTML sanitizer (`sanitize`, `sanitizeRichText`) for safe `innerHTML` boundaries |
| **IndexedDbManager** | IndexedDB helper (open, CRUD, cursors) for large local datasets |
| **InfiniteScrollService** | Intersection-based infinite scroll with sentinels, retry, and prefill |
| **QueryService** | Server-state cache (React Query / SWR style: `query`, `watch`, `mutate`, `invalidate`, stale-while-revalidate) |
| **RealtimeService** | WebSocket / SSE channel wrapper with automatic reconnect |
| **ShortcutService** | Scoped keyboard shortcut manager with conflict handling |
| **SkeletonService** | Shape-preserving loading skeleton overlay |
| **StorageService** | Namespaced `localStorage`/`sessionStorage` wrapper with JSON serialization, TTL, and cross-tab `watch()` (replaces removed `LocalStorageManager`) |
| **ToastProvider** | Singleton app-wide toast notification stack |
| **ToolTipProvider** | Singleton delegated tooltip layer (`scope(document.body)` + `data-tooltip` + `aria-label`) |
| **TourService** | Guided onboarding tour orchestrator over `TourOverlay` |
| **UnsavedChangesGuard** | Dirty-form / route-leave protection for editors and composers |

**Registry vs build-your-own:** use the registry component if its props cover your need (style adjusts via CSS variables/theme). Build your own when the interaction model differs fundamentally, you need tight markup control (dense editable matrices, bespoke canvas/animation), or behavior the component doesn't expose.

Discover/install: `slice browse` (full current catalog) · `slice get <Name>` (install Visual) · `slice get <Name> --service` (install Service).
