# Marquee

A horizontal informational strip with pixel-based speed, normal/reverse direction, optional edge fades and pause controls. It owns one source list and creates only inert native visual snapshots, never duplicate Slice component instances.

```js
const strip = await slice.build('Marquee', {
  ariaLabel: 'Components', items: ['Navbar', 'Card', 'Grid'], speed: 36,
});
container.append(strip);
```

Data entries may contain `{ id, text, image, imageAlt, content, path, href, target }`; live non-interactive components can be provided directly. `itemWidth` controls width, `gap` spacing. Supplied nodes retain identity and are destroyed when removed/replaced or when the strip is destroyed. Pause intent and actual `running` state are distinct; `pause()`, `play()` and `toggle()` report changes through `onPauseChange`, while prop assignment is silent.

Reduced motion, forced colors, interactive/media content, complex SVG references and budget limits use the complete static source list. Use ElementCarrousel for interactive slides. Keep controls enabled or supply an external pause mechanism. Snapshot styles are refreshed after observed size/content/theme changes; use `update()` for otherwise unobserved ancestor styling changes. No external runtime dependency.

The authored [guide](../../../markdown/marquee.md) documents all props, fallbacks, ownership, accessibility and live examples. `parts/visualCopy.js` is private to this component.
