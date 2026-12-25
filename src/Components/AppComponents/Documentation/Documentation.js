const START_SEQUENCE = [
  {
    step: '01',
    title: 'Installation',
    description: 'Scaffold a project with slice init and run the zero-build development server.',
    path: '/Documentation/Installation',
  },
  {
    step: '02',
    title: 'Project anatomy',
    description: 'Understand src/, api/, sliceConfig.json, routes.js, and the component registry.',
    path: '/Documentation/Project-Anatomy',
  },
  {
    step: '03',
    title: 'Component anatomy & lifecycle',
    description: 'Master attachTemplate, prop setters, slice.build(), init(), update(), and beforeDestroy().',
    path: '/Documentation/Component-Anatomy',
  },
  {
    step: '04',
    title: 'Routing & App Shell',
    description: 'Wire Route, MultiRoute, dynamic ${param} segments, and composable navigation guards.',
    path: '/Documentation/Routing',
  },
];

const ARCH_LINKS = [
  {
    icon: 'grid',
    title: 'Visual components',
    description: 'DOM-owning UI components with three-file templates (.js, .html, .css) and automatic destroy cascades.',
    path: '/Documentation/Visual',
  },
  {
    icon: 'code',
    title: 'Services & SRP',
    description: 'DOM-free business logic, API adapters, and singleton stores cleanly separated from presentation.',
    path: '/Documentation/Service',
  },
  {
    icon: 'cog',
    title: 'Structural components',
    description: 'Router, Controller, StylesManager, ContextManager, EventManager, and Translator.',
    path: '/Documentation/Structural',
  },
  {
    icon: 'clock',
    title: 'Lifecycle methods',
    description: 'When to use constructor, init(), update(), and beforeDestroy() without leaks.',
    path: '/Documentation/LifeCycle-Methods',
  },
  {
    icon: 'database',
    title: 'Context vs Events',
    description: 'Choose shared reactive state (ContextManager) vs. cross-domain signals (EventManager).',
    path: '/Documentation/Structural/Context-vs-Events',
  },
  {
    icon: 'file-code',
    title: 'Documentation & AGENTS.md',
    description: 'Domain-modular structure, category AGENTS.md files, component READMEs, and slice docs check.',
    path: '/Documentation/Documentation-System',
  },
];

const TOOLKIT_LINKS = [
  {
    icon: 'command',
    title: 'Slice CLI & agentic doctor',
    description: 'dev, esbuild production build, slice doctor --json diagnostics, lint, and typecheck.',
    path: '/Documentation/CLI',
  },
  {
    icon: 'bars-from-left',
    title: 'Themes & 3-tier tokens',
    description: 'CSS-variable themes, structural --slice-* tokens, density scopes, and touch ergonomics.',
    path: '/Documentation/Themes',
  },
  {
    icon: 'clipboard-check',
    title: 'Testing Trophy',
    description: 'Fast Node integration (createSliceTestEnv), real-browser Playwright mount(), and E2E.',
    path: '/Documentation/Testing',
  },
  {
    icon: 'bug',
    title: 'DevTools, DevDock & Leak Inspector',
    description: 'Alt+Shift+D DevDock, Logger v2, orphan detection, and slice.inspect().',
    path: '/Documentation/DevTools',
  },
  {
    icon: 'book-open',
    title: 'Slice MCP (slicejs-mcp)',
    description: 'Authoritative framework and component catalogs plus live runtime inspection for AI agents.',
    path: '/Documentation/Slice-MCP',
  },
  {
    icon: 'arrow-up-right-from-square',
    title: 'Slice.js Components Library',
    description: 'Browse the official reusable Visual and Service components at components.slicejs.com.',
    href: 'https://components.slicejs.com',
  },
];

export default class Documentation extends HTMLElement {
  constructor(props) {
    super();
    slice.attachTemplate(this);
    this._builtChildren = [];
    this._copyTimer = null;
    slice.controller.setComponentProps(this, props);
    this.debuggerProps = [];
  }

  async init() {
    await this._renderHeaderActions();
    await this._setupCopy();
    this._renderSequence();
    await this._renderIndex('.hub-arch-list', ARCH_LINKS);
    await this._renderIndex('.hub-toolkit-list', TOOLKIT_LINKS);
  }

  async _renderHeaderActions() {
    const container = this.querySelector('.hub-actions');
    if (!container) return;

    const startBtn = await slice.build('Button', {
      value: 'Start with Installation',
      variant: 'filled',
      size: 'md',
      onClick: async () => {
        await slice.router.navigate('/Documentation/Installation');
      },
    });

    const apiBtn = await slice.build('Button', {
      value: 'API Reference',
      variant: 'outlined',
      size: 'md',
      onClick: async () => {
        await slice.router.navigate('/Documentation/API-Reference');
      },
    });

    const gotchasBtn = await slice.build('Button', {
      value: 'Common Gotchas',
      variant: 'ghost',
      size: 'md',
      onClick: async () => {
        await slice.router.navigate('/Documentation/Common-Gotchas');
      },
    });

    this._builtChildren.push(startBtn, apiBtn, gotchasBtn);
    container.append(startBtn, apiBtn, gotchasBtn);
  }

  async _setupCopy() {
    const copyBtn = this.querySelector('.hub-copy');
    const iconSlot = this.querySelector('.hub-copy-icon');
    const labelEl = this.querySelector('.hub-copy-label');
    const cmdEl = this.querySelector('.hub-cmd');
    if (!copyBtn || !iconSlot || !labelEl || !cmdEl) return;

    const icon = await slice.build('Icon', { name: 'file-copy', size: '15px', color: 'currentColor' });
    if (icon) {
      this._builtChildren.push(icon);
      iconSlot.appendChild(icon);
    }

    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cmdEl.textContent.trim());
        labelEl.textContent = 'Copied';
        if (icon) icon.name = 'check';
        clearTimeout(this._copyTimer);
        this._copyTimer = setTimeout(() => {
          labelEl.textContent = 'Copy';
          if (icon) icon.name = 'file-copy';
        }, 1800);
      } catch {
        // Clipboard unavailable in insecure context
      }
    });
  }

  _renderSequence() {
    const list = this.querySelector('.hub-sequence');
    if (!list) return;

    for (const item of START_SEQUENCE) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hub-step';

      const num = document.createElement('span');
      num.className = 'hub-step-num';
      num.textContent = item.step;

      const copy = document.createElement('span');
      copy.className = 'hub-step-copy';

      const title = document.createElement('span');
      title.className = 'hub-step-title';
      title.textContent = item.title;

      const desc = document.createElement('span');
      desc.className = 'hub-step-desc';
      desc.textContent = item.description;

      copy.append(title, desc);
      btn.append(num, copy);
      btn.addEventListener('click', async () => {
        await slice.router.navigate(item.path);
      });

      li.appendChild(btn);
      list.appendChild(li);
    }
  }

  async _renderIndex(selector, items) {
    const container = this.querySelector(selector);
    if (!container) return;

    for (const item of items) {
      const isExternal = Boolean(item.href);
      const el = document.createElement(isExternal ? 'a' : 'button');
      el.className = 'hub-row';

      if (isExternal) {
        el.href = item.href;
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      } else {
        el.type = 'button';
        el.addEventListener('click', async () => {
          await slice.router.navigate(item.path);
        });
      }

      const iconWrap = document.createElement('span');
      iconWrap.className = 'hub-row-icon';
      iconWrap.setAttribute('aria-hidden', 'true');

      const icon = await slice.build('Icon', {
        name: item.icon,
        size: '18px',
        color: 'currentColor',
      });
      if (icon) {
        this._builtChildren.push(icon);
        iconWrap.appendChild(icon);
      }

      const body = document.createElement('span');
      body.className = 'hub-row-body';

      const title = document.createElement('span');
      title.className = 'hub-row-title';
      title.textContent = item.title;

      const desc = document.createElement('span');
      desc.className = 'hub-row-desc';
      desc.textContent = item.description;

      body.append(title, desc);
      el.append(iconWrap, body);
      container.appendChild(el);
    }
  }

  async update() {}

  beforeDestroy() {
    clearTimeout(this._copyTimer);
    for (const child of this._builtChildren) {
      slice.controller.destroyComponent(child);
    }
    this._builtChildren = [];
  }
}

customElements.define('slice-documentation', Documentation);
