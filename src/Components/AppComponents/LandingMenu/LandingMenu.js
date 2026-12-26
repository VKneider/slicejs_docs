const COPY_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
const CHECK_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

const SETTER_PROOF_CODE = `export default class Callout extends HTMLElement {
  static props = {
    tone:    { type: 'string', default: 'info' },
    variant: { type: 'string', default: 'soft' },
    size:    { type: 'string', default: 'md' },
    title:   { type: 'string', default: '' },
    text:    { type: 'string', default: '' }
  };

  constructor(props) {
    super();
    slice.attachTemplate(this);
    this.$title = this.querySelector('.slice-callout__title');
    this.$text  = this.querySelector('.slice-callout__text');
    slice.controller.setComponentProps(this, props);
  }

  // Assigning target.title = '...' runs this setter directly.
  set title(v) { this.$title.textContent = v; }
  set text(v)  { this.$text.textContent = v; }
}
customElements.define('slice-callout', Callout);`;

const STORY_PLATFORM_CODE = `// Zero compilation in development — plain ES modules in the browser.
const card = await slice.build('UserCard', {
  name: 'Elena Vance',
  role: 'Systems Engineer'
});

// Explicit lifecycle order:
// constructor() -> init() -> update() -> beforeDestroy()
this.querySelector('.team-grid').appendChild(card);`;

const STORY_TOOLKIT_CODE = `// 1. Deterministic Router + composable navigation guards
slice.router.beforeEach((to) => {
  if (to.meta?.requiresAuth && !session.isSignedIn()) return '/login';
}, { component: this });

// 2. Reactive shared state + auto-cleaned watcher
slice.context.watch('workspace', this, (state) => this.sync(state));

// 3. First-class i18n + Error Boundaries
const label = slice.t('orders.title');
const panel = await slice.build('OrdersPanel', props, {
  fallback: () => renderErrorState()
});`;

const STORY_AGENTIC_CODE = `$ slice doctor --json
[OK]   sliceConfig.json matches schema
[OK]   All components valid · 0 orphan leaks · AGENTS.md current
[WARN] route.missing-update  src/Components/Users/UserPage.js:14
       -> Fix: implement async update() for dynamic route params

$ slice diagram --view /orders --format drawio --out orders.drawio
[OK]   Exported editable Draw.io architecture diagram

$ npx slicejs-mcp
# Exposes slice_framework_*, slice_components_*,
# and live slice_inspect_runtime() to AI coding agents.`;

const PROJECT_TREE_ITEMS = [
   {
      value: 'src/',
      expanded: true,
      items: [
         {
            value: 'Components/',
            expanded: true,
            items: [
               { value: 'Visual/ (Button, Card, Table, ScrollStory…)' },
               { value: 'Service/ (FetchManager, QueryService…)' },
               { value: 'Structural/ (Router, Context, DevDock)' },
               {
                  value: 'Domains/Orders/',
                  expanded: true,
                  items: [
                     { value: 'AGENTS.md (domain rules & contracts)' },
                     { value: 'OrderList/ (HTML · CSS · JS)' },
                     { value: 'OrderService/ (business logic)' }
                  ]
               }
            ]
         },
         { value: 'public/Themes/ (DARK.css · LIGHT.css)' },
         { value: 'routes.js (nested routes & guards)' },
         { value: 'sliceConfig.json' }
      ]
   },
   { value: 'api/index.js (Express + SEO prerender)' }
];

const ECOSYSTEM_FEATURES = [
   {
      icon: 'arrow-up-right-from-square',
      title: 'Deterministic Router & Guards',
      text: 'Nested MultiRoute shells, dynamic ${param} segments, composable beforeEach/beforeLeave guards, and scroll restoration.',
      href: '/Documentation/Routing'
   },
   {
      icon: 'database',
      title: 'ContextManager & EventManager',
      text: 'Reactive shared state with selectors, tab sync, and persistence alongside a typed, auto-cleaned event bus.',
      href: '/Documentation/Structural/ContextManager'
   },
   {
      icon: 'book-open',
      title: 'Built-In i18n & Server SEO',
      text: 'First-class Translator (slice.t(), reactive locale updates) paired with server-side SEO head prerendering and sitemaps.',
      href: '/Documentation/Structural/Translator'
   },
   {
      icon: 'bug',
      title: 'DevDock, Leak Inspector & HMR',
      text: 'Six dev-only runtime panels, orphan-component leak detection, live CSS hot-swap, and isolated Shadow-DOM error overlay.',
      href: '/Documentation/DevTools'
   },
   {
      icon: 'clipboard-check',
      title: 'Native ESM Bundler & Testing Trophy',
      text: 'Zero-build ES modules in dev, strict-CSP esbuild chunks in production, plus official Node and Playwright leak-gated harnesses.',
      href: '/Documentation/Testing'
   },
   {
      icon: 'terminal',
      title: 'Agentic CLI, Diagrams & Live MCP',
      text: 'Actionable slice doctor --json diagnostics, per-domain AGENTS.md generation, interactive slice diagram exports, and live slicejs-mcp.',
      href: '/Documentation/Slice-MCP'
   }
];

const REGISTRY_MARQUEE_ITEMS = [
   'Table',
   'ScrollStory',
   'SplitPane',
   'MiniInspector',
   'Timeline',
   'Modal',
   'Form',
   'TreeView',
   'DatePicker',
   'FetchManager',
   'QueryService',
   'RealtimeService',
   'IndexedDbManager',
   'ShortcutService',
   'UndoRedoService',
   'DragDropService',
   'TourService',
   'Navbar',
   'DataList',
   'Toast',
   'DataGridEngine',
   'Tabs',
   'ThemeSelector',
   'CodeVisualizer'
];

const EVOLUTION_MILESTONES = [
   {
      dateLabel: '2022',
      title: 'University Project Origins',
      text: 'Started as a university software engineering project testing whether modern web apps could be built cleanly on native Custom Elements, ES modules, and plain JavaScript without a Virtual DOM.',
      badge: 'Origin'
   },
   {
      dateLabel: '2024',
      title: 'Core Runtime, Router & State',
      text: 'Matured into a browser runtime with an explicit four-stage lifecycle (constructor, init, update, beforeDestroy), SPA Router and MultiRoute, ContextManager, EventManager, and CSS theming.'
   },
   {
      dateLabel: '2025',
      title: 'Peer-Reviewed Publication & Component Registry',
      text: 'Published in Revista Tecnocientífica URU (No. 28, archived open-access on Zenodo) alongside the first copy-and-own Visual & Service component registry installed via slice get.',
      badge: 'Zenodo DOI',
      tone: 'info',
      href: 'https://doi.org/10.5281/zenodo.17651991',
      target: '_blank'
   },
   {
      dateLabel: 'i18n & SEO',
      title: 'Built-In Internationalization & Server SEO',
      text: 'Introduced first-class Translator (slice.t(), reactive locale switching, structured content dictionaries) and automatic server-side SEO head prerendering with sitemap validation.'
   },
   {
      dateLabel: 'Production',
      title: 'Production Hardening & Static Export',
      text: 'Locked down production static serving, strict CSP enforcement, atomic route transitions, and zero-server static-site export via slice export.'
   },
   {
      dateLabel: 'Platform',
      title: 'Complete App Platform & Testing Trophy',
      text: 'Added Error Boundaries (slice.onError), composable navigation guards, unified DevDock with Leak Inspector and live CSS hot-swap, native ESM esbuild code-splitting, 3-tier --slice-* tokens, and official Node/Playwright test harnesses.',
      badge: 'Core Runtime',
      tone: 'accent'
   },
   {
      dateLabel: 'Ecosystem',
      title: 'Agentic Tooling, Component Registry & Architecture Diagrams',
      text: 'Shipped slice doctor --json diagnostics, per-domain AGENTS.md generation, live slicejs-mcp runtime inspection, an expanded copy-and-own Visual & Service registry, and zero-dependency interactive architecture/event diagrams exporting to Draw.io, Excalidraw, SVG, D2, and Mermaid.',
      badge: 'Current',
      tone: 'success',
      state: 'current'
   }
];

export default class LandingMenu extends HTMLElement {
   constructor(props) {
      super();
      slice.attachTemplate(this);
      slice.controller.setComponentProps(this, props);
      this.debuggerProps = [];
      this._onThemeChanged = null;
      this._copyTimers = new Map();
      this._disposed = false;
      this._sectionObserver = null;
      this._idleTimers = new Set();
   }

   async init() {
      await this._buildHero();

      this._bindCopyButtons();
      this._bindInternalRoutes();

      this._hydrateBelowFold([
         ['.landing-proof', () => this._buildSetterProof()],
         ['.landing-story', () => this._buildScrollStory()],
         ['.landing-ecosystem', () => this._buildEcosystem()],
         ['.landing-evolution', () => this._buildEvolution()],
         ['.landing-tradeoffs', () => this._buildTradeoffsAndCta()]
      ]);
   }

   _hydrateBelowFold(entries) {
      const pending = new Map();
      const runTask = async (key) => {
         const fn = pending.get(key);
         if (!fn || this._disposed) return;
         pending.delete(key);
         await fn();
      };

      const targets = [];
      for (const [selector, fn] of entries) {
         const el = this.querySelector(selector);
         if (!el) continue;
         pending.set(selector, fn);
         targets.push([selector, el]);
      }

      if (typeof IntersectionObserver === 'function' && targets.length > 0) {
         this._sectionObserver = new IntersectionObserver(
            (observed) => {
               for (const item of observed) {
                  if (!item.isIntersecting) continue;
                  const sel = item.target.dataset.landingSectionKey;
                  this._sectionObserver?.unobserve(item.target);
                  if (sel) runTask(sel);
               }
            },
            { rootMargin: '450px 0px' }
         );
         for (const [sel, el] of targets) {
            el.dataset.landingSectionKey = sel;
            this._sectionObserver.observe(el);
         }
      }

      const drainNext = () => {
         if (this._disposed || pending.size === 0) return;
         const nextKey = pending.keys().next().value;
         const timer = setTimeout(async () => {
            this._idleTimers.delete(timer);
            await runTask(nextKey);
            if (!this._disposed && pending.size > 0) drainNext();
         }, 45);
         this._idleTimers.add(timer);
      };
      drainNext();
   }

   beforeDestroy() {
      this._disposed = true;
      if (this._sectionObserver) {
         this._sectionObserver.disconnect();
         this._sectionObserver = null;
      }
      for (const timer of this._idleTimers) {
         clearTimeout(timer);
      }
      this._idleTimers.clear();
      for (const timer of this._copyTimers.values()) {
         clearTimeout(timer);
      }
      this._copyTimers.clear();
      if (slice.controller?.destroyByContainer) {
         slice.controller.destroyByContainer(this);
      }
   }

   async _buildHero() {
      const slot = this.querySelector('.hero-bg-slot');
      if (!slot) return;

      const heroInner = document.createElement('div');
      heroInner.className = 'hero-inner';

      const emblem = document.createElement('div');
      emblem.className = 'hero-emblem';
      emblem.innerHTML = `<svg class="hero-emblem-mark" viewBox="0 0 100 118" fill="none" width="84" height="99" role="img" aria-label="Slice.js"><path fill="currentColor" d="M9 22 C35 4 65 4 91 22 C93 23.4 93.4 26 92 28 L87.5 34.5 C64 19 36 19 12.5 34.5 L8 28 C6.6 26 7 23.4 9 22 Z" /><path fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" d="M16 39 C38 25 62 25 84 39 C74.5 58 64 76.5 62 92 L62 98.5 A 5.25 5.25 0 0 1 51.5 98.5 L51.5 93 A 2.75 2.75 0 0 0 46 93 L46 107.5 A 5.5 5.5 0 0 1 35 107.5 L35 90 C33.8 75 24.5 57.5 16 39 Z M38 50 m-7.5 0 a7.5 7.5 0 1 0 15 0 a7.5 7.5 0 1 0 -15 0 M61 58 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M45.5 73 m-6.5 0 a6.5 6.5 0 1 0 13 0 a6.5 6.5 0 1 0 -13 0" /></svg>`;

      const meta = document.createElement('div');
      meta.className = 'hero-meta';
      meta.innerHTML = `<span>Native Web Components</span><span class="hero-meta-sep" aria-hidden="true">/</span><span>Zero Virtual DOM</span><span class="hero-meta-sep" aria-hidden="true">/</span><span>MIT Open Source</span>`;

      const title = document.createElement('h1');
      title.id = 'landing-hero-title';
      title.className = 'hero-title';
      title.textContent = 'Build your apps one slice at a time.';

      const subtitle = document.createElement('p');
      subtitle.className = 'hero-tagline';
      subtitle.textContent = 'Native Web Components. Explicit lifecycle. Zero hidden magic.';

      const lede = document.createElement('p');
      lede.className = 'hero-lede';
      lede.textContent =
         'A complete frontend framework built directly on native Web Components and plain JavaScript — structured, predictable, and ready to scale from your first file to production.';

      const actions = document.createElement('div');
      actions.className = 'hero-actions';

      const [docsBtn, componentsBtn, githubIcon] = await Promise.all([
         slice.build('Button', {
            value: 'Read the Documentation',
            variant: 'filled',
            onClick: () => slice.router.navigate('/Documentation')
         }),
         slice.build('Button', {
            value: 'Explore Components',
            variant: 'outlined',
            onClick: () => window.open('https://components.slicejs.com', '_blank', 'noopener,noreferrer')
         }),
         slice.build('Icon', {
            name: 'github',
            size: '16px'
         })
      ]);

      const githubLink = document.createElement('a');
      githubLink.className = 'hero-github-link';
      githubLink.href = 'https://github.com/VKneider/slice.js';
      githubLink.target = '_blank';
      githubLink.rel = 'noopener noreferrer';
      githubLink.append(githubIcon, document.createTextNode('GitHub'));

      actions.append(docsBtn, componentsBtn, githubLink);

      const cliWrap = document.createElement('div');
      cliWrap.className = 'cli-bar';
      cliWrap.setAttribute('role', 'region');
      cliWrap.setAttribute('aria-label', 'Quick start command');
      cliWrap.innerHTML = `
         <code class="cli-cmd">npx slicejs-cli init my-app</code>
         <button type="button" class="cli-copy" data-cli-copy aria-label="Copy init command">
            <span class="cli-copy-icon" aria-hidden="true"></span>
            <span class="cli-copy-label">Copy</span>
         </button>
      `;

      heroInner.append(emblem, meta, title, subtitle, lede, actions, cliWrap);

      const bg = await slice.build('AnimatedBackground', {
         effect: 'grid',
         intensity: 0.65,
         overlay: 0.46,
         speed: 1.05,
         minHeight: '540px',
         controls: false,
         content: heroInner
      });

      slot.appendChild(bg);
   }

   async _buildSetterProof() {
      const headerSlot = this.querySelector('.proof-header-slot');
      const splitSlot = this.querySelector('.proof-split-slot');
      if (!headerSlot || !splitSlot) return;

      const header = await slice.build('SectionHeader', {
         eyebrow: '01 / Zero Virtual DOM',
         title: 'Real setters, live DOM.',
         description:
            'Slice.js maps static props directly to standard JavaScript setters. Edit any field in MiniInspector — the live Callout Custom Element updates immediately without virtual DOM diffing.',
         headingLevel: 2,
         actions: [{ label: 'Read Static Props', href: '/Documentation/Static-Props' }]
      });
      headerSlot.appendChild(header);

      const codePane = document.createElement('div');
      codePane.className = 'proof-pane proof-pane--code';
      const codeLabel = document.createElement('div');
      codeLabel.className = 'proof-pane-label';
      codeLabel.textContent = 'Callout.js · Plain ES module + static props';
      const codeVis = await slice.build('CodeVisualizer', {
         value: SETTER_PROOF_CODE,
         language: 'javascript'
      });
      codePane.append(codeLabel, codeVis);

      const livePane = document.createElement('div');
      livePane.className = 'proof-pane proof-pane--live';
      const liveLabel = document.createElement('div');
      liveLabel.className = 'proof-pane-label';
      liveLabel.textContent = 'Live DOM · Try editing tone (success, warning, danger) or variant (outlined, ghost)';

      const liveCallout = await slice.build('Callout', {
         tone: 'info',
         variant: 'soft',
         size: 'md',
         title: 'Native Web Component',
         text: 'Assigning target.title or target.tone fires the setter directly — zero diffing, zero build step.'
      });

      const inspector = await slice.build('MiniInspector', {
         target: liveCallout,
         title: 'Live Callout props'
      });

      livePane.append(liveLabel, liveCallout, inspector);

      const split = await slice.build('SplitPane', {
         orientation: 'horizontal',
         sizes: [52, 48],
         panels: [
            { id: 'source', label: 'Component source', content: codePane, minSize: 32 },
            { id: 'live', label: 'Live setter inspector', content: livePane, minSize: 34 }
         ]
      });

      splitSlot.appendChild(split);
   }

   async _buildScrollStory() {
      const headerSlot = this.querySelector('.story-header-slot');
      const storySlot = this.querySelector('.story-slot');
      if (!headerSlot || !storySlot) return;

      const header = await slice.build('SectionHeader', {
         eyebrow: '02 / All-in-One Platform',
         title: 'Everything you need in one coherent framework.',
         description:
            'A small runtime does not mean gluing together twenty mismatched libraries. Scroll through the five layers that ship together out of the box.',
         headingLevel: 2
      });
      headerSlot.appendChild(header);

      const [ch1Code, ch2Tree, ch3Code, ch4Demo, ch5Code] = await Promise.all([
         this._wrapStoryFrame(
            'UserCard.js · Zero-build ESM',
            await slice.build('CodeVisualizer', { value: STORY_PLATFORM_CODE, language: 'javascript' })
         ),
         this._buildStoryTreeFrame(),
         this._wrapStoryFrame(
            'AppShell.js · Router + Context + Translator + Error Boundary',
            await slice.build('CodeVisualizer', { value: STORY_TOOLKIT_CODE, language: 'javascript' })
         ),
         this._buildStoryComponentsFrame(),
         this._wrapStoryFrame(
            'Terminal · Agentic CLI, Diagrams & Live MCP',
            await slice.build('CodeVisualizer', { value: STORY_AGENTIC_CODE, language: 'bash' })
         )
      ]);

      const story = await slice.build('ScrollStory', {
         stickyOffset: 84,
         stepHeight: '52vh',
         mediaAspectRatio: '16 / 11',
         animation: 'slide',
         headingLevel: 3,
         navigation: true,
         ariaLabel: 'Slice.js framework capabilities',
         items: [
            {
               id: 'platform',
               title: 'Platform-first native Web Components',
               text: 'Standard Custom Elements, ES modules, and CSS custom properties. Your HTML, CSS, and JavaScript skills transfer directly with zero dev compilation.',
               caption: 'Develop directly in the browser with live CSS hot-swap; compile strict-CSP native ESM chunks with esbuild for production.',
               content: ch1Code
            },
            {
               id: 'srp',
               title: 'SRP layers & per-domain AGENTS.md',
               text: 'Clean boundaries separate Visual UI, Service logic, Structural runtime managers, and domain modules — each ready to carry its own AGENTS.md and component contracts.',
               caption: 'Both human engineers and AI coding agents navigate the repository from deterministic structure instead of guesswork.',
               content: ch2Tree
            },
            {
               id: 'toolkit',
               title: 'Complete built-in application toolkit',
               text: 'Deterministic routing with composable guards, reactive ContextManager, typed EventManager, Translator i18n, Error Boundaries, DevDock, Leak Inspector, and server SEO ship in one cohesive core.',
               caption: 'Every manager follows the same lifecycle cleanup contract so subscriptions and views never leak across navigations.',
               content: ch3Code
            },
            {
               id: 'components',
               title: 'Copy-and-own components & services',
               text: 'Reuse official Visual components and browser Services across projects with slice get. Source files live in your repository, share one 3-tier token system, and stay updatable via slice sync.',
               caption: 'No black-box UI dependency lock-in — inspect, customize, and theme every primitive directly.',
               content: ch4Demo
            },
            {
               id: 'agentic',
               title: 'Agentic CLI, architecture diagrams & live MCP',
               text: 'Run slice doctor --json for structured fix plans, generate interactive Draw.io/Excalidraw/SVG architecture diagrams with slice diagram, and connect slicejs-mcp for live runtime inspection.',
               caption: 'Documentation, diagnostics, and live browser state stay aligned with every framework release.',
               content: ch5Code
            }
         ]
      });

      storySlot.appendChild(story);
   }

   _wrapStoryFrame(label, node) {
      const wrap = document.createElement('div');
      wrap.className = 'story-frame-box';
      const head = document.createElement('div');
      head.className = 'story-frame-head';
      head.textContent = label;
      const body = document.createElement('div');
      body.className = 'story-frame-body';
      body.appendChild(node);
      wrap.append(head, body);
      return wrap;
   }

   async _buildStoryTreeFrame() {
      const tree = await slice.build('TreeView', {
         items: PROJECT_TREE_ITEMS,
         size: 'sm',
         indicator: 'tint',
         ariaLabel: 'Domain-modular Slice.js project layout'
      });
      return this._wrapStoryFrame('Project Anatomy · SRP + Per-Domain AGENTS.md', tree);
   }

   async _buildStoryComponentsFrame() {
      const showcase = document.createElement('div');
      showcase.className = 'story-comp-demo';

      const badges = document.createElement('div');
      badges.className = 'story-comp-row';
      const [b1, b2, b3] = await Promise.all([
         slice.build('Badge', { label: 'Visual UI', tone: 'accent', size: 'sm' }),
         slice.build('Badge', { label: 'Services', tone: 'info', size: 'sm' }),
         slice.build('Badge', { label: '3-tier tokens', tone: 'success', indicator: true, size: 'sm' })
      ]);
      badges.append(b1, b2, b3);

      const actionBtn = await slice.build('Button', {
         value: 'Browse Registry',
         variant: 'soft',
         size: 'sm',
         onClick: () => window.open('https://components.slicejs.com/docs', '_blank', 'noopener,noreferrer')
      });

      const card = await slice.build('Card', {
         title: 'Copy-and-own UI primitives',
         subtitle: 'slice get Card Table Modal Form',
         text: 'Accessible, keyboard-navigable Web Components styled automatically by your DARK.css and LIGHT.css tokens.',
         badge: { label: 'Synced', tone: 'success' },
         variant: 'outlined',
         size: 'sm',
         actions: [actionBtn]
      });

      showcase.append(badges, card);
      return this._wrapStoryFrame('components.slicejs.com · Live Token-Driven Components', showcase);
   }

   async _buildEcosystem() {
      const headerSlot = this.querySelector('.ecosystem-header-slot');
      const featuresSlot = this.querySelector('.ecosystem-features-slot');
      const marqueeSlot = this.querySelector('.ecosystem-marquee-slot');
      if (!headerSlot || !featuresSlot || !marqueeSlot) return;

      const [header, featureList, marquee] = await Promise.all([
         slice.build('SectionHeader', {
            eyebrow: '03 / Built-In Capabilities',
            title: 'Designed for real production software.',
            description:
               'Every subsystem shares the same naming conventions, cleanup semantics, and three-tier CSS token architecture.',
            headingLevel: 2,
            actions: [
               { label: 'Explore components', href: 'https://components.slicejs.com/docs', target: '_blank' }
            ]
         }),
         slice.build('FeatureList', {
            items: ECOSYSTEM_FEATURES,
            layout: 'grid',
            columns: 3,
            variant: 'plain',
            tone: 'accent',
            headingLevel: 3
         }),
         slice.build('Marquee', {
            items: REGISTRY_MARQUEE_ITEMS,
            speed: 28,
            gap: 12,
            pauseOnHover: true,
            controls: true,
            fade: true,
            ariaLabel: 'Official Slice.js Visual and Service components'
         })
      ]);

      headerSlot.appendChild(header);
      featuresSlot.appendChild(featureList);
      marqueeSlot.appendChild(marquee);
   }

   async _buildEvolution() {
      const headerSlot = this.querySelector('.evolution-header-slot');
      const timelineSlot = this.querySelector('.evolution-timeline-slot');
      const quoteSlot = this.querySelector('.evolution-quote-slot');
      if (!headerSlot || !timelineSlot || !quoteSlot) return;

      const [header, timeline, quote] = await Promise.all([
         slice.build('SectionHeader', {
            eyebrow: '04 / Evolution',
            title: 'From university project to complete platform.',
            description:
               'Born in academia, published in a peer-reviewed journal, and continuously hardened with routing, i18n, DevDock, native esbuild bundling, diagrams, and MCP.',
            headingLevel: 2
         }),
         slice.build('Timeline', {
            items: EVOLUTION_MILESTONES,
            layout: 'split',
            marker: 'dot',
            tone: 'accent',
            variant: 'soft',
            headingLevel: 3,
            ariaLabel: 'Slice.js technical evolution timeline'
         }),
         slice.build('Quote', {
            variant: 'outlined',
            size: 'md',
            text:
               'Slice.js started from a straightforward engineering question: how far can we go building structured, maintainable web applications directly on native browser standards without surrendering clarity to opaque abstractions?',
            author: 'Revista Tecnocientífica URU · No. 28 (2025)',
            jobTitle: 'Peer-reviewed publication',
            organization: 'DOI 10.5281/zenodo.17651991',
            source: 'Read paper on Zenodo',
            href: 'https://doi.org/10.5281/zenodo.17651991'
         })
      ]);

      headerSlot.appendChild(header);
      timelineSlot.appendChild(timeline);
      quoteSlot.appendChild(quote);
   }

   async _buildTradeoffsAndCta() {
      const headerSlot = this.querySelector('.tradeoffs-header-slot');
      const ctaBtnSlot = this.querySelector('.cta-btn-slot');

      if (headerSlot) {
         const header = await slice.build('SectionHeader', {
            eyebrow: '05 / Honest Engineering',
            title: 'Trade-offs chosen on purpose.',
            description:
               'What defines a framework is what it chooses not to hide. Every architectural choice below states its real cost.',
            headingLevel: 2
         });
         headerSlot.appendChild(header);
      }

      if (ctaBtnSlot) {
         const btn = await slice.build('Button', {
            value: 'Read the Documentation',
            variant: 'filled',
            onClick: () => slice.router.navigate('/Documentation')
         });
         ctaBtnSlot.appendChild(btn);
      }
   }

   _bindCopyButtons() {
      const statusSlot = this.querySelector('.cli-status');
      this.querySelectorAll('[data-cli-copy]').forEach((btn) => {
         const iconSlot = btn.querySelector('.cli-copy-icon');
         const labelSlot = btn.querySelector('.cli-copy-label');
         const cmd = btn.closest('.cli-bar')?.querySelector('.cli-cmd')?.textContent?.trim() || 'npx slicejs-cli init my-app';
         if (iconSlot) iconSlot.innerHTML = COPY_SVG;

         btn.addEventListener('click', async () => {
            try {
               await navigator.clipboard?.writeText(cmd);
            } catch {
               // Ignore clipboard permission errors
            }
            if (iconSlot) iconSlot.innerHTML = CHECK_SVG;
            if (labelSlot) labelSlot.textContent = 'Copied';
            if (statusSlot) statusSlot.textContent = 'Command copied to clipboard.';
            btn.classList.add('is-copied');

            const prev = this._copyTimers.get(btn);
            if (prev) clearTimeout(prev);
            const timer = setTimeout(() => {
               if (iconSlot) iconSlot.innerHTML = COPY_SVG;
               if (labelSlot) labelSlot.textContent = 'Copy';
               if (statusSlot) statusSlot.textContent = '';
               btn.classList.remove('is-copied');
               this._copyTimers.delete(btn);
            }, 1800);
            this._copyTimers.set(btn, timer);
         });
      });
   }

   _bindInternalRoutes() {
      this.querySelectorAll('[data-route]').forEach((btn) => {
         btn.addEventListener('click', () => {
            const path = btn.dataset.route;
            if (path) slice.router.navigate(path);
         });
      });
   }
}

customElements.define('slice-landing-menu', LandingMenu);
