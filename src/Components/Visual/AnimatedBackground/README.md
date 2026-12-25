# AnimatedBackground

Decorative `aurora`, `mesh`, `orbs`, `beams`, `grid`, `waves` or `spotlight` effects behind a still, usable content subtree. Colors come from theme tokens or an instance palette; a native pause control is included. No external runtime dependency.

```js
const surface = await slice.build('AnimatedBackground', {
  effect: 'beams', content: alreadyBuiltComponent,
  colors: ['#3e7ec7', '#63cdb7', '#dda452'],
  customColor: { background: '#102f4e', text: '#f7fafd', accent: '#b7e7db' },
});
container.append(surface);
```

The surface moves and owns `content`. It preserves nodes across palette/effect changes and destroys replaced or removed content and its final subtree. Use unique instances per surface. `paused` is the requested state; `running` accounts for actual visibility and motion preferences. `pause()`, `play()` and `toggle()` report changes through `onPauseChange`; prop assignment is silent.

The component respects reduced motion and forced colors, pauses offscreen/in a hidden tab, suspends observation on detach and resumes it on reconnect. Only decoration clips overflow; semantic content remains in normal flow. If `controls` is hidden, the app must supply an equivalent external pause mechanism. Arbitrary colors/overlay require a contrast check.

See the authored [component documentation](../../../markdown/animated-background.md) for props, composition examples and the real Slice.js demo. Runtime/browser tests live beside the component.
