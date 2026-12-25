# ScrollStory

A native-scroll story with persistent previews, explicit chapter controls and a mobile reading stack. Use it for a product walkthrough or project case study; use FeatureList for benefits visible together, Timeline for dated events and Tabs for non-scrolling selection.

```js
const story = await slice.build('ScrollStory', {
  ariaLabel: 'How it works', animation: 'slide', mediaPosition: 'end',
  items: [
    { id: 'first', title: 'Start with one piece', text: 'Explain the first step.', image: '/images/first.webp', imageAlt: 'The first step' },
    { id: 'next', title: 'Put it together', text: 'Explain the next step.', content: alreadyBuiltComponent },
  ],
});
container.append(story);
```

`content` is moved into and owned by the story. Existing keyed nodes survive item updates and viewport changes; removed/replaced content is destroyed. Do not share one instance among chapters. `activeIndex` changes selection silently; `selectStep(index, { scroll })` navigates explicitly. `onChange(index, { item, previousIndex, source })` reports navigation/scroll changes. Media sources, responsive behavior, focus preservation and every prop are documented in the authored [component guide](../../../markdown/scroll-story.md).

Set `stickyOffset` for your fixed header. Use a normal scrolling ancestor; an intervening `overflow: hidden` can break CSS sticky positioning. Reduced motion removes animation, not content. Temporary detach suspends observation and reconnect resumes it; `beforeDestroy()` cleans resources and the supplied component subtree. No external animation dependency.

Live integration examples are parser-generated `:::script` scenarios in `src/markdown/scroll-story.md`.
