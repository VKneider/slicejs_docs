---
title: Common Gotchas
route: /Documentation/Common-Gotchas
navLabel: Common Gotchas
section: Getting Started
group: ''
order: 80
description: The traps Slice.js developers hit first — DOM timing, cleanup, routing, props — and how to avoid each one.
component: CommonGotchasDocumentation
tags: [gotchas, troubleshooting, errors, cleanup]
---

# Common Gotchas

The handful of surprises that trip up most newcomers. Each one is the symptom, the cause, and the
fix — skim it once and save yourself the debugging.

## The DOM is empty until `attachTemplate`
`querySelector` returns `null` if you call it before `slice.attachTemplate(this)`. The template is
injected by that call.

```javascript title="Recommended: cache refs after attachTemplate"
constructor(props) {
  super();
  slice.attachTemplate(this);                 // template is now in the DOM
  this.$title = this.querySelector('.title'); // works
  slice.controller.setComponentProps(this, props);
}
```

## `slice.build()` returns `null` when a build fails (unless you pass an Error Boundary)
A missing entry in `components.js` (or a wrong `paths.components` path/type, or a thrown `init()`)
makes `build` roll back and resolve to `null` by default. Guard the result, or pass Error Boundary
options (`fallback`, `onError`, or `throwOnError: true` which throws a structured `SliceBuildError`).

```javascript title="Guard the result or use an Error Boundary"
const node = await slice.build('UserCard', props, {
  fallback: (err) => {
    const el = document.createElement('p');
    el.textContent = `Could not load card (${err.phase})`;
    return el;
  }
});
if (node) container.appendChild(node);
```

## A computed name in `slice.build()` isn't bundled
The bundler links a component into its bundle by reading the name you pass to `slice.build` **statically**. A string literal, a template with no expressions, or a constant/config value that resolves to one all get bundled. A **truly dynamic** name (`slice.build(props.name)`) can't be resolved — `slice build` prints a `Dynamic slice.build(...)` warning and the component still works, but loads individually at runtime (no bundle optimization). Prefer a literal or a resolvable constant.

```javascript title="Bundled vs. not"
await slice.build('UserCard', props);          // Bundled (literal)
const NAME = 'UserCard'; await slice.build(NAME); // Bundled (resolvable constant)
await slice.build(props.componentName, props);  // Warning: loads individually
```

## Clearing `innerHTML` does NOT destroy components
`container.innerHTML = ''` removes the DOM but leaves the Slice instances registered — a leak, and
their `beforeDestroy` never runs.

:::warning
Destroy through the framework so `beforeDestroy` runs and the registry is cleaned:
`slice.controller.destroyComponent(sliceId)` for one, or
`slice.controller.destroyByContainer(node)` for a subtree.
:::

## Components built with `slice.build` are NOT auto-destroyed
A parent does not automatically destroy children you built with `slice.build`. Destroy them
explicitly (or via `destroyByContainer`) when you tear down or refresh a region.

## Services have no DOM — clean them up yourself
A Service is never cascaded by a parent's destroy (it has no DOM). Release its timers, listeners,
and subscriptions in `beforeDestroy()`. See
[Service Patterns](/Documentation/Architecture/Service-Patterns).

## `beforeDestroy()` is not awaited
It runs synchronously right before destruction. Keep it synchronous or fire-and-forget — do not
rely on an `await` inside it completing.

## Setters can run before `init()`
`setComponentProps` runs in the **constructor**, before `init()`. If you cache DOM refs in
`init()`, a setter may fire before they exist — guard with `?.`.

```javascript title="Guard refs cached in init()"
set name(v) { this._name = v; this.applyName?.(); }   // setter may run before init()
async init() { this.$name = this.querySelector('.name'); this.applyName(); }
applyName() { if (this.$name) this.$name.textContent = this._name; }
```

## `update()` is not called on first build
The framework calls `update()` only for **refreshes** (cached-route revisits, or when you call it).
`init()` does the first paint. See [LifeCycle Methods](/Documentation/LifeCycle-Methods).

## Route params are strings, one per segment
A `${param}` captures a **single** URL segment and arrives as a **string**. For multiple values use
several segments or query params, and parse types yourself.

```javascript title="Params are strings"
// route: /user/${id}
const id = Number(params.id);   // it's a string — convert if you need a number
```

## A refresh keeps the props you don't pass
Refreshing a built component with `slice.setComponentProps(comp, { a })` updates `a` and **leaves
the rest as-is** — omitted props are not reset to their defaults. To reset one, pass its value
explicitly. (Defaults only apply at build.)

## `ContextManager.setState()` replaces — use `patch()` to merge
`slice.context.setState('cart', { discount: 0.1 })` **replaces** the whole state object and drops
other keys. Use `slice.context.patch('cart', { discount: 0.1 })` (or a functional updater
`(prev) => ({ ...prev, discount: 0.1 })`). For persisted contexts (`persist: true`), stored state
also replaces `initialState` verbatim by default — pass `merge: true` (or `pick`/`omit`) when you
want missing `initialState` defaults shallow-merged on hydration.

:::related
- [Component Anatomy](/Documentation/Component-Anatomy) - The lifecycle order these gotchas come from.
- [LifeCycle Methods](/Documentation/LifeCycle-Methods) - `init()`, `update()` and `beforeDestroy()`.
- [Service Patterns](/Documentation/Architecture/Service-Patterns) - Why Services are never cascaded.
- [Refreshing Component Data](/Documentation/Architecture/Refreshing-Component-Data) - Reconcile lists instead of rebuilding.
:::
