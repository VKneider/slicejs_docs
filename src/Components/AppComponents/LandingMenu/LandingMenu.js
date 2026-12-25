const WORKBENCH_TABS = {
   component: {
      file: 'UserCard.js',
      language: 'javascript',
      note: 'Zero build in dev. Deterministic esbuild chunks for production.',
      code: `export default class UserCard extends HTMLElement {
  static props = {
    name: { type: 'string', default: '' },
    role: { type: 'string', default: 'Engineer' }
  };

  constructor(props) {
    super();
    slice.attachTemplate(this);
    this.$name = this.querySelector('.user-name');
    this.$role = this.querySelector('.user-role');
    slice.controller.setComponentProps(this, props);
  }

  set name(v) { this.$name.textContent = v; }
  set role(v) { this.$role.textContent = v; }
}
customElements.define('slice-user-card', UserCard);`
   },
   composition: {
      file: 'TeamPage.js',
      language: 'javascript',
      note: 'Built-in routing, ContextManager, EventManager, and copy-and-own components.',
      code: `// Reuse official Visual & Service components via \`slice get\`
const card = await slice.build('Card', {
  title: 'Component reuse across projects',
  text: 'Copy-and-own source styled by one 3-tier token system.'
});

// Reactive shared state + auto-cleaned subscriptions
slice.context.watch('team', this, (members) => {
  this.syncList(members);
});

await slice.router.navigate('/team/42');`
   },
   agentic: {
      file: 'slice doctor · mcp',
      language: 'bash',
      note: 'Actionable CLI findings + live MCP catalogs and runtime inspection.',
      code: `$ slice doctor
[OK]   sliceConfig.json matches schema
[OK]   27 Visual components · 0 orphan instances
[WARN] route.missing-update  src/Components/Users/UserPage.js:14
       -> Fix: implement async update() for dynamic route params

$ npx slicejs-mcp
# Exposes slice_framework_*, slice_components_*, and
# live slice_inspect_runtime() for AI coding agents.`
   }
};

const PILLARS = [
   {
      icon: 'code',
      title: 'Platform-first runtime',
      description: 'Standard Custom Elements, ES modules, and CSS custom properties. Your HTML, CSS, and JavaScript skills transfer directly.'
   },
   {
      icon: 'bars-from-left',
      title: 'SRP & per-domain AGENTS.md',
      description: 'Clean boundaries across Visual, Service, Structural, and domain folders — structured so humans and coding agents navigate the codebase predictably.'
   },
   {
      icon: 'grid',
      title: 'Reusable component library',
      description: 'Install official Visual and Service components from slicejs-components with slice get, customize source you own, and pair them with the built-in feature toolkit.'
   },
   {
      icon: 'command',
      title: 'Agentic CLI & live MCP',
      description: 'slice doctor emits actionable diagnostics ([code], file:line, Fix), while slicejs-mcp gives agents authoritative docs and live dev runtime snapshots.'
   }
];

export default class LandingMenu extends HTMLElement {
   constructor(props) {
      super();
      slice.attachTemplate(this);
      this._activeTab = 'component';
      this._codeViz = null;
      this._copyTimer = null;
      this._builtChildren = [];
      slice.controller.setComponentProps(this, props);
      this.debuggerProps = [];
   }

   async init() {
      this._syncThemeMarks();
      this._onThemeChanged = () => this._syncThemeMarks();
      document.addEventListener('themeChanged', this._onThemeChanged);

      await this._renderActions();
      await this._setupCopyCommand();
      await this._setupWorkbench();
      await this._renderPillars();
      this._wireFooterRoutes();
   }

   _syncThemeMarks() {
      const theme = slice.stylesManager?.themeManager?.currentTheme || 'DARK';
      const src = theme === 'LIGHT' ? '/images/slicejs-mark-light.svg' : '/images/slicejs-mark-dark.svg';
      this.querySelectorAll('.hero-mark, .footer-mark').forEach((img) => {
         img.src = src;
      });
   }

   async _renderActions() {
      const actions = this.querySelector('.hero-actions');
      if (!actions) return;

      const primaryBtn = await slice.build('Button', {
         value: 'Read the Documentation',
         variant: 'filled',
         size: 'md',
         onClick: async () => {
            await slice.router.navigate('/Documentation');
         },
      });

      const componentsBtn = await slice.build('Button', {
         value: 'Browse Components',
         variant: 'outlined',
         size: 'md',
         onClick: () => {
            window.open('https://components.slicejs.com', '_blank', 'noopener,noreferrer');
         },
      });

      const githubLink = document.createElement('a');
      githubLink.className = 'hero-github-link';
      githubLink.href = 'https://github.com/VKneider/slice.js';
      githubLink.target = '_blank';
      githubLink.rel = 'noopener noreferrer';
      githubLink.setAttribute('aria-label', 'Slice.js on GitHub');

      const githubIcon = await slice.build('Icon', {
         name: 'github',
         size: '18px',
         color: 'currentColor',
      });
      if (githubIcon) {
         githubIcon.setAttribute('aria-hidden', 'true');
         this._builtChildren.push(githubIcon);
         githubLink.appendChild(githubIcon);
      }
      const label = document.createElement('span');
      label.textContent = 'GitHub';
      githubLink.appendChild(label);

      this._builtChildren.push(primaryBtn, componentsBtn);
      actions.append(primaryBtn, componentsBtn, githubLink);
   }

   async _setupCopyCommand() {
      const copyBtn = this.querySelector('.hero-cli-copy');
      const iconSlot = this.querySelector('.hero-cli-copy-icon');
      const labelEl = this.querySelector('.hero-cli-copy-label');
      const statusEl = this.querySelector('.hero-cli-status');
      const cmdEl = this.querySelector('.hero-cli-cmd');
      if (!copyBtn || !iconSlot || !labelEl || !cmdEl) return;

      const copyIcon = await slice.build('Icon', { name: 'file-copy', size: '16px', color: 'currentColor' });
      if (copyIcon) {
         this._builtChildren.push(copyIcon);
         iconSlot.appendChild(copyIcon);
      }

      copyBtn.addEventListener('click', async () => {
         try {
            await navigator.clipboard.writeText(cmdEl.textContent.trim());
            labelEl.textContent = 'Copied';
            copyBtn.classList.add('is-copied');
            if (copyIcon) copyIcon.name = 'check';
            if (statusEl) statusEl.textContent = 'Init command copied to clipboard.';
            clearTimeout(this._copyTimer);
            this._copyTimer = setTimeout(() => {
               labelEl.textContent = 'Copy';
               copyBtn.classList.remove('is-copied');
               if (copyIcon) copyIcon.name = 'file-copy';
               if (statusEl) statusEl.textContent = '';
            }, 1800);
         } catch {
            if (statusEl) statusEl.textContent = 'Copy unavailable. Select the command manually.';
         }
      });
   }

   async _setupWorkbench() {
      const tabs = Array.from(this.querySelectorAll('.workbench-tab'));
      tabs.forEach((tab) => {
         tab.addEventListener('click', async () => {
            const key = tab.dataset.tab;
            if (!key || key === this._activeTab) return;
            this._activeTab = key;
            tabs.forEach((btn) => {
               const active = btn.dataset.tab === key;
               btn.classList.toggle('is-active', active);
               btn.setAttribute('aria-selected', String(active));
            });
            await this._renderWorkbenchCode(key);
         });
      });

      await this._renderWorkbenchCode(this._activeTab);
   }

   async _renderWorkbenchCode(key) {
      const spec = WORKBENCH_TABS[key];
      const body = this.querySelector('.workbench-body');
      const fileEl = this.querySelector('.workbench-file');
      const noteEl = this.querySelector('.workbench-note');
      if (!spec || !body) return;

      if (fileEl) fileEl.textContent = spec.file;
      if (noteEl) noteEl.textContent = spec.note;

      const nextCode = await slice.build('CodeVisualizer', {
         language: spec.language,
         value: spec.code,
      });

      const previous = this._codeViz;
      this._codeViz = nextCode;
      body.replaceChildren(nextCode);
      if (previous) {
         slice.controller.destroyComponent(previous);
      }
   }

   async _renderPillars() {
      const grid = this.querySelector('.pillars-grid');
      if (!grid) return;

      for (const item of PILLARS) {
         const col = document.createElement('article');
         col.className = 'pillar-item';

         const head = document.createElement('div');
         head.className = 'pillar-head';

         const icon = await slice.build('Icon', {
            name: item.icon,
            size: '18px',
            color: 'currentColor',
         });
         if (icon) {
            icon.setAttribute('aria-hidden', 'true');
            icon.classList.add('pillar-icon');
            this._builtChildren.push(icon);
            head.appendChild(icon);
         }

         const title = document.createElement('h3');
         title.textContent = item.title;
         head.appendChild(title);

         const desc = document.createElement('p');
         desc.textContent = item.description;

         col.append(head, desc);
         grid.appendChild(col);
      }
   }

   _wireFooterRoutes() {
      this.querySelectorAll('.footer-link[data-route]').forEach((btn) => {
         btn.addEventListener('click', async () => {
            const target = btn.dataset.route;
            if (target) await slice.router.navigate(target);
         });
      });
   }

   beforeDestroy() {
      clearTimeout(this._copyTimer);
      if (this._onThemeChanged) {
         document.removeEventListener('themeChanged', this._onThemeChanged);
         this._onThemeChanged = null;
      }
      if (this._codeViz) {
         slice.controller.destroyComponent(this._codeViz);
         this._codeViz = null;
      }
      for (const child of this._builtChildren) {
         slice.controller.destroyComponent(child);
      }
      this._builtChildren = [];
   }
}

customElements.define('slice-landing-menu', LandingMenu);
