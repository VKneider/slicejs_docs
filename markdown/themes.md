---
title: Themes
route: /Documentation/Themes
navLabel: Themes
section: Configuration
group: ''
order: 30
description: Configure and switch Slice.js themes using CSS variables and the three-tier Token Design System.
component: ThemesDocumentation
generate: false
tags: [themes, styles, tokens, design-system, configuration]
---

# Themes & Design Tokens in Slice.js

Slice.js themes are CSS-variable driven. A theme is a plain CSS file under `src/public/Themes/` that defines color, surface, geometry, elevation, density, typography, focus, motion, and layering tokens under `:root`. Slice.js ships with canonical starter themes (`Light`, `Dark`, and `Slice`).

## Why Themes & Tokens

- Keep color, surface, border, radius, shadow, and density decisions centralized in one CSS file
- Switch look and feel at runtime without touching components
- Guarantee exact height and rhythm parity across sibling controls (`Button`, `Input`, `Select`, `DatePicker`, `DropDown`, `Tabs`)
- Skin entire applications (from clean modern to sharp enterprise or neo-brutalist styles) without forking installed component CSS

## Three-Tier Token Architecture

Slice.js organizes theme variables into three layers:

1. **Tier 1 — System tokens (`:root`):** the 15 required color tokens plus semantic `--slice-*` structural tokens (surfaces, borders, 5-step radii, 4-step elevation shadows, responsive control heights, typography, focus rings, motion durations, and `z-index` layers).
2. **Tier 2 — Family tokens (`:root`):** shared visual defaults per control family — form fields (`--slice-field-*`), action controls (`--slice-action-*`), and surfaces/overlays (`--slice-overlay-*`) — so an app can style inputs differently from action buttons and modals globally.
3. **Tier 3 — Component hooks (`slice-<name>` host):** component-scoped `--slice-<name>-*` properties that inherit from Tier 2 and Tier 1 with literal fallbacks, keeping standalone `slice get` installs self-contained.

## Theme Structure

Themes live in `src/public/Themes/` as one CSS file per theme (`Light.css`, `Dark.css`, `Slice.css`). Base structural `--slice-*` defaults, `[data-slice-density]`, touch ergonomics, and reduced-motion rules also live in `src/public/Styles/sliceStyles.css` (loaded first by `StylesManager`), so even a minimal custom theme defining only the 15 required color variables inherits the full geometry and accessibility rhythm out of the box. The active theme is injected after `sliceStyles.css` and can override any token. The theme name passed to `slice.setTheme()` matches the file name without `.css`.

## Required Theme Color Variables (15)

Every theme MUST define these 15 variables. The Theme Creator reads them, and Visual components rely on them being present.

| Variable | Purpose |
|----------|---------|
| `--primary-color` | Main accent / brand color |
| `--primary-background-color` | App-level background surface |
| `--primary-color-contrast` | Readable color on top of the primary color |
| `--primary-color-shade` | Darker variant of the primary color |
| `--secondary-color` | Secondary accent color |
| `--secondary-background-color` | Secondary surface background |
| `--secondary-color-contrast` | Readable color on top of the secondary color |
| `--tertiary-background-color` | Tertiary surface background |
| `--font-primary-color` | Default body text color |
| `--font-secondary-color` | Muted / secondary text color |
| `--success-color` | Success state color |
| `--warning-color` | Warning state color |
| `--danger-color` | Error / danger state color |
| `--medium-color` | Neutral mid-tone color |
| `--disabled-color` | Disabled / inactive color |

Recommended color companions: `--primary-color-rgb`, `--secondary-color-rgb` (raw `R, G, B` triplets for `rgba(var(--primary-color-rgb), 0.16)`), `--info-color`, `--*-contrast` (`success`, `warning`, `danger`, `info`, `medium`), and `--*-color-readable` (`primary`, `success`, `warning`, `danger`, `info` for ≥ 4.5:1 text contrast on soft tinted backgrounds).

## Tier 1 Structural & Responsive Tokens (`--slice-*`)

All structural tokens are optional for backward compatibility (components always carry literal fallbacks), and are included out of the box in `slice init` starter themes:

| Group | Tokens | Defaults (desktop / fine pointer) |
|-------|--------|-----------------------------------|
| **Surfaces** | `--slice-surface`, `--slice-surface-raised`, `--slice-surface-subtle`, `--slice-scrim` | Mapped to background tokens + translucent backdrop |
| **Borders** | `--slice-border-width`, `--slice-border-color`, `--slice-border-color-strong`, `--slice-border-color-subtle`, `--slice-border-raised` | `var(--slice-border, 1px)` and theme-tinted alphas |
| **Radii** | `--slice-radius-xs`, `sm`, `md`, `lg`, `xl`, `full` | `4px` / `6px` / `var(--border-radius-slice, 8px)` / `12px` / `16px` / `9999px` |
| **Elevation** | `--slice-shadow-xs`, `sm`, `md`, `lg` | Subtle to top-level overlay shadows |
| **Control rhythm** | `--slice-density`, `--slice-control-height-sm\|md\|lg`, `--slice-control-px-sm\|md\|lg`, `--slice-control-gap-sm\|md\|lg`, `--slice-control-font-sm\|md\|lg`, `--slice-field-font-min`, `--slice-touch-target` | `density: 1`, heights `2rem / 2.5rem / 3rem` (`32 / 40 / 48px`), `field-font-min: 0px` |
| **Container rhythm** | `--slice-gutter`, `--slice-surface-pad-sm\|md\|lg` | `clamp(0.75rem, 2vw, 1.5rem)`, `0.75rem / 1rem / 1.5rem` |
| **Typography** | `--slice-font-sans`, `--slice-font-display`, `--slice-font-mono`, `--slice-text-xs\|sm\|md\|lg`, `--slice-text-heading`, `--slice-font-weight-medium\|semibold\|bold` | `system-ui` / `monospace`, weights `500 / 600 / 700` |
| **Focus & states** | `--slice-focus-ring-color`, `--slice-focus-ring-width`, `--slice-focus-ring-offset`, `--slice-focus-shadow`, `--slice-disabled-opacity` | `2px` ring, `2px` offset, `3px` tinted glow, `0.55` disabled |
| **Motion** | `--slice-duration-fast`, `base`, `slow`, `--slice-ease-standard` | `120ms` / `200ms` / `300ms` |
| **Z-index** | `--slice-z-sticky`, `fixed`, `dropdown`, `modal`, `tooltip`, `toast` | `100` / `200` / `1000` / `2000` / `3000` / `4000` |

### Built-In Responsiveness & Accessibility

Starter themes ship three media blocks on `:root` so components adapt automatically without repeating media queries:

- **`@media (pointer: coarse)` (touch devices):** scales `--slice-control-height-sm|md|lg` to `40 / 44 / 52px` (meeting Apple HIG 44pt, Material 3, and WCAG 2.2 AAA), sets `--slice-touch-target: 2.75rem` (`44px`), and raises `--slice-field-font-min: 1rem` (`16px`) to prevent forced iOS Safari auto-zoom on inputs.
- **`@media (max-width: 640px)`:** tightens `--slice-gutter` and `--slice-surface-pad-md|lg` to preserve mobile screen space.
- **`@media (prefers-reduced-motion: reduce)`:** collapses `--slice-duration-fast|base|slow` to `0.01ms`.

### Global & Subtree Density

Adjust density across an entire app on `:root` (`--slice-density: 0.875`), or scope it to any subtree using the `data-slice-density` attribute (`compact`, `comfortable`, or a custom `--slice-density` multiplier):

```html title="Compact density on a dense dashboard section"
<section data-slice-density="compact">
  <!-- Controls inside resolve to sm 28px, md 35px, lg 42px (and still scale up on touch) -->
</section>
```

## Tier 2 Family Tokens (Skinning Without Forks)

Family tokens let a theme give form fields, action controls, and floating overlays distinct visual treatments:

```css title="src/public/Themes/StickerBook.css (example custom skin)"
:root {
  /* Core palette + fonts */
  --primary-color: #ff6b4a;
  --primary-background-color: #fff8ef;
  --font-primary-color: #1a1a2e;
  --slice-font-sans: "Plus Jakarta Sans", system-ui, sans-serif;
  --slice-font-display: "Fredoka", sans-serif;

  /* Hard ink borders & offset shadows instead of soft blurred glows */
  --slice-surface-raised: #ffffff;
  --slice-border-width: 2px;
  --slice-border-color: #e7e1d2;
  --slice-radius-md: 10px;
  --slice-radius-lg: 14px;
  --slice-radius-xl: 18px;
  --slice-shadow-sm: 3px 3px 0 var(--font-primary-color);
  --slice-shadow-md: 4px 4px 0 var(--font-primary-color);
  --slice-shadow-lg: 6px 6px 0 var(--font-primary-color);
  --slice-focus-shadow: none;

  /* Family roles */
  --slice-field-border-focus: var(--primary-color);
  --slice-action-border-color: var(--font-primary-color);
  --slice-action-shadow: var(--slice-shadow-sm);
  --slice-action-shadow-hover: var(--slice-shadow-md);
  --slice-action-shadow-active: 1px 1px 0 var(--font-primary-color);
  --slice-action-hover-transform: translate(-1px, -1px);
  --slice-action-active-transform: translate(2px, 2px);
  --slice-action-ripple-display: none;
  --slice-overlay-border-color: var(--font-primary-color);
}
```

## Switching Themes

Slice.js applies themes through the StylesManager. Pass the theme name (matching the CSS file name in `src/public/Themes/`):

```javascript title="Switching a theme"
await slice.setTheme('Dark');
```

```javascript title="Back to light"
await slice.setTheme('Light');
```

## Per-Theme CSS Marker

When a theme is applied, the StylesManager sets a `data-slice-theme` attribute on `<html>` with the active theme name. This lets CSS react per theme without JavaScript:

```css title="Vary something per theme"
[data-slice-theme="Light"] .brand-logo { filter: invert(1); }
[data-slice-theme="Dark"]  .brand-logo { filter: none; }
```

```javascript title="Read it in JS too"
document.documentElement.getAttribute('data-slice-theme'); // 'Dark'
slice.theme;                                                // same value
```

:::tip
Prefer theme **CSS variables** (`var(--token)`) for colors, surfaces, borders, radii, shadows, and density — they swap automatically. Use `data-slice-theme` only for things variables cannot express (a filter, a background image, a one-off layout tweak).
:::

## Using Tokens in Components

Consume Tier 1 / Tier 2 tokens through component-scoped Tier 3 hooks with literal fallbacks so components work standalone even when an app does not define structural tokens:

```css title="Three-tier token consumption in a component"
slice-my-card {
  --slice-my-card-bg: var(--slice-surface-raised, var(--primary-background-color));
  --slice-my-card-border: var(--slice-border-color, color-mix(in srgb, var(--font-primary-color) 16%, transparent));
  --slice-my-card-radius: var(--slice-radius-lg, 12px);
  --slice-my-card-shadow: var(--slice-shadow-sm, 0 2px 8px rgb(0 0 0 / 0.08));
  display: block;
}

slice-my-card .card {
  background: var(--slice-my-card-bg);
  color: var(--font-primary-color);
  border: var(--slice-border-width, 1px) solid var(--slice-my-card-border);
  border-radius: var(--slice-my-card-radius);
  box-shadow: var(--slice-my-card-shadow);
}
```

## Guidelines

- Define all 15 required color tokens in every theme so `ThemeCreator` and all Visual components stay readable
- Use `--primary-color-rgb` / `--secondary-color-rgb` as raw `R, G, B` triplets (`147, 51, 234`), or prefer `color-mix(in srgb, var(--token) X%, transparent)`
- Keep structural customizations in `:root` (Tier 1 / Tier 2) or host hooks (Tier 3) instead of overriding internal component classes with `!important`
- Always provide literal fallbacks on `--slice-*` tokens inside reusable components so `slice get` remains zero-dependency

:::warning
Avoid hard-coded hex values, shadows, or arbitrary `z-index` numbers in component CSS when a canonical token exists. Hard-coded values will not adapt when switching between Light, Dark, or custom brand themes.
:::
