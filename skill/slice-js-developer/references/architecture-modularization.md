# App-Scale Architecture, Modularization & Componentization Standard

Production-tested architecture and modularization standard for **Slice.js v4.x** applications (App Shell + MultiRoute or Single-View SPA). Use this when structuring folders, splitting growing pages (`*Page` → `*Panel` / `*Modal`), placing shared logic vs pure helpers, preventing DOM/memory leaks, or standardizing view states.

_Verified against v4.x (the `VERSION` `targets` range). For framework primitives see `core-model.md` and `state-and-routing.md`; for choosing registry components see `component-selection.md`._

---

## 1. Guiding principles

1. **Use Slice's native model before inventing parallel layers:** any reusable logic that touches `slice.build`, `slice.events`, `slice.context`, shared state, or network/browser resources belongs in a **`Service` under `AppServices/`** (`singleton: true`).
2. **Keep `src/lib/` minimal and 100% pure:** stateless functions only, with **zero** `slice.*` or DOM lifecycle dependencies, reused by ≥ 2 views and directly unit-testable in Node (`node --test`).
3. **Colocation without junk drawers:** pure logic specific to a single view lives as **role-named sibling files** inside that component's own folder (`orders.store.js`, `orders.mapper.js`, `orders.exporter.js`) — **never** create generic `helpers/`/`utils/` folders or sibling `*.view.js` / `*.modal.view.js` files that construct DOM or call `slice.build` outside the Slice lifecycle.
4. **Domain categories + official CLI:** organize app surfaces into domain categories in `sliceConfig.json` (`AppComponents`, `AppServices`, `<Domain>Components`) and scaffold every new component with **`npx slice component create <Name> -c <Category>`** so `.js` + `.html` + `.css` are generated and `components.js` stays registered.
5. **Explicit DOM security:**
   - **Plain text → always `el.textContent = value`** (never interpolate untrusted or API strings into `innerHTML`).
   - **Rich HTML → always sanitize via `HtmlService`** (`sanitize` / `sanitizeRichText`) before assigning `innerHTML`.

---

## 2. Canonical `src/` layout

```text
src/
  App/
    index.js                  # Router guards and minimal boot only
  Components/
    Visual/                   # Official registry (`slice get`) — copy-and-own; mark local fixes with `// slice-local:` (watch `slice sync -f`)
    Service/                  # Official registry (`slice get`) — copy-and-own; mark local fixes with `// slice-local:`
    AppServices/              # Singleton domain & imperative UI services (no DOM)
      AGENTS.md
      Providers/              # Composition root built once from AppShell.init()
      ApiClient/
      UiFeedbackService/      # Page alerts, error states, toasts, confirm, busy overlays
      WorkspaceStoreService/  # Shared domain state mirrored into slice.context
      RealtimeService/        # SSE / WebSocket / BroadcastChannel
    AppComponents/            # Shell, navigation, layouts, app-wide visual primitives
      AGENTS.md
      AppShell/
      ErrorState/
      KpiStrip/
    <Domain>Components/       # Domain categories (e.g. BillingComponents, OrdersComponents)
      AGENTS.md               # Local invariants, rules, generated component inventory
      OrdersPage/
        OrdersPage.js         # Route orchestration (target <= 450 lines)
        OrdersPage.html
        OrdersPage.css
        README.md             # Public contract (props, events, gotchas)
        orders.store.js       # View-only local state/persistence
        orders.mapper.js      # Pure DTO/payload transforms (unit-testable in Node)
        orders.exporter.js    # Pure CSV/JSON/Markdown report builders
      OrderDetailPanel/       # Interactive section or tab extracted from OrdersPage
      RefundModal/            # Domain dialog owning its own Visual/Modal lifecycle
  lib/                        # ONLY stateless pure functions shared by >= 2 views
    swapChildren.js
    formatCurrency.js
    dateMath.js
```

---

## 3. Decision tree: where does this code belong?

Ask these four questions in order before creating a file:

| Question | Destination | Examples |
| --- | --- | --- |
| **1. Does it build UI (DOM, `document.createElement`, `innerHTML`, CSS, or `slice.build` of visual widgets)?** | **Real Slice Visual component** (`.js` + `.html` + `.css`) in `<Domain>Components/` or `AppComponents/`, via `slice component create`. | `OrderDetailPanel`, `RefundModal`, `KpiStrip`, `FilterBar` |
| **2. Is it reusable logic that uses `slice.build`, `slice.events`, `slice.context`, network, storage, or shared state (≥ 2 views)?** | **Slice `Service` in `AppServices/`** (`singleton: true`). | `ApiClient`, `UiFeedbackService`, `WorkspaceStoreService`, `AuthService` |
| **3. Is it a pure, stateless function with zero `slice.*` dependencies, reused by ≥ 2 views?** | **`src/lib/`** (small, action-named module). | `formatCurrency.js`, `dateRange.js`, `swapChildren.js` |
| **4. Is it pure logic needed by only ONE view?** | **Role-named sibling file** inside that component's folder. | `OrdersPage/orders.mapper.js`, `orders.store.js`, `orders.validator.js`, `orders.exporter.js`, `orders.selector.js`, `orders.timer.js` |

**Promotion rule:** when a sibling file (`orders.mapper.js`) becomes needed in a second view:
- Still pure and stateless → move to `src/lib/`.
- Needs state, network, or `slice.*` → convert into a `Service` in `AppServices/`.

---

## 4. Componentization thresholds & anti-fragmentation

### Objective signals to split a view
Split a `*Page` into Visual subcomponents (`*Panel`, `*Modal`) and/or pure sibling modules when any of these appear:

1. **Size & cognitive load:**
   - **> 450 lines** in `<Name>Page.js` → review what can be extracted before adding new features.
   - **> 800 lines** in `<Name>Page.js` → extract at least one `*Panel` or pure sibling module before growing it further.
2. **Independent tabs or modes:** each tab with its own state/interactions should be its own `<Name>Panel` Visual component.
3. **Mixed responsibilities:** `*Page` orchestrates high-level state and composes panels — do not mix serialization, exports, calculations, and manual DOM assembly for 4 screens in one class.
4. **Rule of 2:** never copy `showAlert`, confirmation flows, or busy overlays into a second page — centralize them in an `AppService`.
5. **Interactive dialogs:** every non-trivial dialog belongs in its own `<Name>Modal` component mounted inside a `$host` container (never `document.body.appendChild` for ad-hoc modals, and never raw `<dialog>` outside `Visual/Modal`), using monotonic `sliceId`s and `destroyByContainer(this.$host)` on close and in `beforeDestroy()`.

### When NOT to componentize
- **Do not** create a Slice component for a static 10–20 line markup fragment with no state or events of its own.
- **Dense editable matrices:** in high-density grids with dozens/hundreds of editable cells (gradebooks, spreadsheets, rubric scoring matrices), lightweight native inputs with event delegation are appropriate so you don't instantiate hundreds of custom elements per row. Mark intentional exceptions with `<!-- slice-audit:ignore -->` or `/* slice-audit:ignore */`.
- **Reuse the official registry first:** check `Visual/` and `Service/` (`slice browse` / `references/component-selection.md`) before building controls (`Button`, `Input`, `Select`, `Textarea`, `Switch`, `RadioGroup`, `DatePicker`, `FileUpload`, `Modal`, `ConfirmActionModal`, `Table`, `DataList`, `Tabs`, `SectionHeader`, `Breadcrumbs`, `EmptyState`, `Alert`, `Callout`, `Badge`, `Chip`, `Card`, `Pagination`, `ProgressBar`, `HtmlService`, `DomService`, `FileDownloadService`, `ToolTipProvider`, `ToastProvider`, `UnsavedChangesGuard`).

---

## 5. Dependency direction between categories

```text
Visual / Service (official registry)
        ▲
        │
   AppServices (domain singletons, no DOM)
        ▲
        │
  AppComponents (shell, layouts, app-wide primitives)
        ▲
        │
<Domain>Components (BillingComponents, OrdersComponents, ...)
```

- Domain categories do **not** reach into internal files of another domain category; communicate across domains via **`slice.events`** (`domain:action`) or **`slice.context`**.
- Every category maintains a local `AGENTS.md` (regenerated with `slice docs generate`).

---

## 6. Naming conventions

| Pattern | Location | Role |
| --- | --- | --- |
| `<Name>Page` | `<Category>/<Name>Page/` | Route entry view (orchestration & composition). |
| `<Name>Panel` | `<Category>/<Name>Panel/` | Interactive section or tab inside a `*Page`. |
| `<Name>Modal` | `<Category>/<Name>Modal/` | Imperative dialog with its own open/close/cleanup lifecycle. |
| `<Name>Card` / `*Strip` / `*Box` | `AppComponents/` or `<Domain>Components/` | Reusable visual unit. |
| `<Name>Service` | `AppServices/<Name>Service/` | Singleton Slice Service (shared state, API, imperative UI). |
| `<topic>.store.js` | Sibling inside `*Page/` | Local state/persistence for that view only. |
| `<topic>.mapper.js` | Sibling inside `*Page/` | Pure DTO/payload transforms (testable with `node --test`). |
| `<topic>.exporter.js` | Sibling inside `*Page/` | Pure file/report generation (CSV, Markdown, JSON). |
| `<topic>.validator.js` | Sibling inside `*Page/` | Pure form/business rule validation. |
| `<topic>.selector.js` | Sibling inside `*Page/` | Pure filtering, sorting, or derived projections. |

---

## 7. Production patterns for Slice.js apps

### 7.1 Atomic build-then-swap (`swapChildren`) — zero flicker, zero leaks
Destroying a container *before* `await slice.build(...)` paints an empty frame and causes layout/footer jumps. Always build off-DOM (in parallel with `Promise.all` where possible), swap atomically, and destroy the detached old subtree:

```javascript
// src/lib/swapChildren.js
export function swapChildren(container, nodes = []) {
  if (!container) return;
  const oldWrap = document.createElement('div');
  while (container.firstChild) oldWrap.appendChild(container.firstChild);
  const next = Array.isArray(nodes) ? nodes.filter(Boolean) : [nodes].filter(Boolean);
  container.replaceChildren(...next);
  slice.controller.destroyByContainer(oldWrap);
}
```

- Callers build new nodes with non-colliding `sliceId`s **before** calling `swapChildren`.
- For dynamic/filterable lists of persistent entities, prefer the official `Service/DomService` (`dom.reconcile(container, items, { keyOf, component, props, equals })`) so surviving items refresh in place without rebuilding.

### 7.2 Direct singleton service calls
In `async` callers, call `await slice.build('MyService', { singleton: true, sliceId: 'my-service' })` directly — `slice.build` returns the existing singleton instance without rebuilding. Do **not** wrap it in a redundant `slice.getComponent(id) ?? await slice.build(...)` ternary. Reserve `slice.getComponent(id)` for synchronous read-only access after bootstrap.

### 7.3 Store Service backed by `slice.context`
Centralize shared domain data (auth/session, workspace selection, active entities) in an `AppServices/*StoreService` that mirrors every mutation into `slice.context` (`create` / `patch`) and exposes a `watch(component, selector, cb)` helper forwarding to `slice.context.watch(...)` (auto-unsubscribes when the component is destroyed).

### 7.4 `UiFeedbackService.forPage({ alert, body })`
Instead of duplicating `showAlert`, `showLoading`, `confirmAction`, and `this.renderSeq` counters across every page, mount one `AppServices/UiFeedbackService` singleton with:
- `nextId(prefix)` — centralized monotonic `sliceId` generator for ephemeral alerts, modals, and loaders.
- `forPage({ alert, body })` — lightweight page-bound facade exposing `.alert()`, `.clearAlert()`, `.errorState()`, `.errorIn(el, ...)`, `.loading()`, `.clearLoading()`, `.withBusy(label, task)`, `.toast()`, `.confirm()`, `.prompt()`, `.nextId()`.
- `withBusy(container, label, task)` — uses a `WeakSet` reentrancy guard to prevent double-submits, mounts official `Visual/Loading` over the container, and stops + destroys it cleanly in `finally`.
- **Non-flickering initial loading:** `showLoading(container)` only mounts an inline loading indicator when `container.childElementCount === 0`; on subsequent refreshes (`update()` / filter changes), keep existing content visible until `swapChildren` replaces it atomically, and always `clearLoading()` in `catch` blocks.

### 7.5 4-State View Contract
Every route view, embedded `*Panel`, and data-fetching `*Modal` should handle all four states explicitly:
1. **Loading:** immediate feedback before network `await` (never a blank frame on first load).
2. **Error:** clearly distinct from an empty collection, preserving any cached content when possible, with a concrete primary retry action and (if present) a non-circular secondary escape route. Never show a first-use `EmptyState` on a network error.
3. **Empty (differentiated by cause):**
   - *First use* → `Visual/EmptyState` + 1 primary CTA matching the toolbar action; hide empty filter bars.
   - *No results (filters/search active)* → echo the active filter and offer **"Clear filters"**.
   - *Cleared / completed* → neutral or completion copy (never "create your first X").
4. **Success:** official Slice components, `font-variant-numeric: tabular-nums` on counts/metrics, zero `undefined`/`NaN`, and busy-state protection on mutations.

### 7.6 App-wide tooltips with `ToolTipProvider`
Mount `Service/ToolTipProvider` once in `AppServices/Providers` scoped to `document.body`:
- Mark icon buttons declaratively with `data-tooltip="Action + object"` + `aria-label="..."` (and optional `data-tooltip-shortcut`).
- Avoid combining `title="..."` with `data-tooltip="..."` (current `ToolTipProvider` strips native `title` and migrates icon-only triggers to `aria-label` with a warning; keeping templates clean prevents double tooltips on any version).
- Avoid instantiating one `Visual/ToolTip` per button; reserve `Visual/ToolTip` for rich DOM content or `mode: 'toggletip'`.
- For disabled controls that must explain *why* they are blocked on hover/focus, use `aria-disabled="true"` (blocking clicks in JS) or wrap the button in a tooltipped container — native `<button disabled>` suppresses pointer and focus events.

### 7.7 Cached `MultiRoute.update()` rule
Current `MultiRoute` keeps the previous view mounted during `await update()`, swaps atomically via `replaceChildren()`, and refreshes `params`/`metadata` on Pattern A `static props` via `slice.setComponentProps()`. Same-component param changes stay connected; however, when switching between *different* cached views (or on older versions), `update()` still runs while the incoming view is detached (`this.isConnected === false`). Never branch on `el.isConnected` inside `update()` — when reusing persistent child containers (toolbars, pagination, grids, modal hosts), check `child.parentElement === container` instead, destroy previous sub-trees via `destroyByContainer` / `swapChildren`, and use monotonic `sliceId`s so re-entry never collides or returns `null`.

### 7.8 Multi-shell + `MultiRoute` route-level bundling isolation
In multi-surface apps (public landing, auth, main workspace, admin, kiosk/projector, portals), do **not** route the entire application through a single giant `AppShell`. Declare distinct top-level shells/entrypoints by surface in `src/routes.js` (`LandingPage`, `LoginPage`, `AppShell`, `AdminShell`, `PortalShell`, etc.), each mounting only its own `MultiRoute` sub-routes. Because `slice build` bundles per top-level route graph, isolating shells prevents public/auth/lightweight routes from pulling heavy workspace dependencies into their bundles.

### 7.9 `Providers` composition-root Service (`AppServices/Providers`)
Build shared singletons once through a single composition-root Service (`await slice.build('Providers', { singleton: true, sliceId: 'app-providers' })`) invoked by every top-level shell's `init()`:
- Boots `ApiClient`, `UiFeedbackService`, `ConfirmActionModal` (attached to `document.body`), `ToolTipProvider` (scoped to `document.body`), and `slice.events.register(appEvents)` once in deterministic order without duplicate registrations across shell transitions.
- Keeps `src/App/index.js` minimal: router guards, global event registration, and `slice.router.start()`.

### 7.10 `DragDropService` singleton cleanup & `onDrop` teardown timing
Because `Service/DragDropService` is a long-lived singleton holding maps of DOM nodes and `_activeDrag` state:
- Always call `dnd.detach(node)` for every registered draggable/droppable/sortable/resizable node inside `beforeDestroy()` (and before rebuilding lists/boards).
- When `onDrop` triggers a destructive board or list rebuild, defer the rebuild with `queueMicrotask(() => rebuild())` so `DragDropService._endDrag()` finishes clearing `this._activeDrag` before the DOM is torn down.

---

## 8. Enforcing the rules automatically

Run the bundled skill scripts or add a `node --test` architecture test to CI:

```bash
# Detect native HTML controls & browser APIs that should use Slice registry components
node <skill-dir>/scripts/audit-native-elements.mjs

# Audit modularization, leaks, XSS, detached MultiRoute traps, and CSS hygiene
node <skill-dir>/scripts/audit-architecture.mjs

# Scaffold a project-local node:test architecture guardrail suite
node <skill-dir>/scripts/codemod.mjs --only scaffold-arch-test --write
```

---

## 9. Incremental adoption (Boy Scout rule) & checklist

1. All new views and features follow this standard from their first commit.
2. When modifying an existing large page (> 450 lines), extract the related pure logic into a role-named sibling file (`*.mapper.js`, `*.store.js`, `*.exporter.js`) or extract a `*Panel` before adding new functionality.

**Pre-done checklist:**
- [ ] Plain text uses `textContent`; rich HTML is sanitized with `HtmlService`.
- [ ] Reusable logic touching `slice.*`, shared state, or network lives in `AppServices/`, not `src/lib/`.
- [ ] `src/lib/` holds only pure stateless functions reused by ≥ 2 views.
- [ ] View-specific pure logic lives in role-named sibling files (no `helpers/`/`utils/`, no `*.view.js`).
- [ ] Official registry components are used instead of raw `<dialog>`, `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>`, or `window.confirm/prompt` (except documented dense matrices).
- [ ] Containers with Slice children use `swapChildren` / `destroyByContainer` / `DomService.reconcile`, never raw `innerHTML = ''`.
- [ ] `slice docs generate && slice doctor && slice lint` pass with exit code 0.
