// AgentSetup — compact switcher for copying CLI setup commands and AI agent setup prompts.
//
// Two ways to configure it:
//   1) Shorthand props for the common CLI + AI Prompt pair:
//        await slice.build('AgentSetup', {
//          command: 'npx slicejs-cli init my-app',
//          prompt: 'Set up a Slice.js app in this workspace...'
//        });
//   2) Full `items` array for arbitrary tabs (CLI, Agent Skill, AI Prompt, MCP, etc.):
//        await slice.build('AgentSetup', {
//          items: [
//            { id: 'cli', label: 'CLI', kind: 'command', icon: 'terminal', content: 'npx slicejs-cli init my-app' },
//            { id: 'prompt', label: 'AI Prompt', kind: 'prompt', icon: 'wand-magic-sparkles', content: '...', hint: '...' }
//          ]
//        });

import { texts } from '../../shared/text/texts.js';

const TEXTS = {
  regionLabel: 'Quick start and agent setup',
  tablistLabel: 'Setup mode',
  cliTab: 'CLI',
  promptTab: 'AI Prompt',
  copy: 'Copy',
  copied: 'Copied',
  copyCommandAria: 'Copy command',
  copyPromptAria: 'Copy agent prompt',
  copiedCommandStatus: 'Command copied to clipboard.',
  copiedPromptStatus: 'Prompt copied to clipboard.',
  copyFailedStatus: 'Could not copy to clipboard.',
  showFullPrompt: 'Show full prompt',
  showLess: 'Show less',
};

const ES = {
  regionLabel: 'Inicio rápido y configuración para agentes',
  tablistLabel: 'Modo de instalación',
  cliTab: 'CLI',
  promptTab: 'Prompt IA',
  copy: 'Copiar',
  copied: 'Copiado',
  copyCommandAria: 'Copiar comando',
  copyPromptAria: 'Copiar prompt para agente',
  copiedCommandStatus: 'Comando copiado al portapapeles.',
  copiedPromptStatus: 'Prompt copiado al portapapeles.',
  copyFailedStatus: 'No se pudo copiar al portapapeles.',
  showFullPrompt: 'Ver prompt completo',
  showLess: 'Ver menos',
};

const t = texts('slice.agentSetup', { en: TEXTS, es: ES });

const COPY_RESET_MS = 1800;
const COLLAPSE_CHAR_THRESHOLD = 140;

let instanceCounter = 0;

function iconNameOf(icon) {
  if (icon === false) return '';
  if (typeof icon === 'string') return icon.trim();
  if (icon && typeof icon === 'object' && typeof icon.name === 'string') return icon.name.trim();
  return '';
}

async function copyTextToClipboard(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-9999px';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    area.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

export default class AgentSetup extends HTMLElement {
  static props = {
    items: { type: 'array', default: [] },
    command: { type: 'string', default: '' },
    prompt: { type: 'string', default: '' },
    commandPrefix: { type: 'string', default: '$' },
    activeTab: { type: 'string', default: '' },
    variant: { type: 'string', default: 'outlined', allowedValues: ['outlined', 'soft', 'filled'] },
    size: { type: 'string', default: 'md', allowedValues: ['sm', 'md'] },
    hint: { type: 'string', default: '' },
    collapsible: { type: 'boolean', default: true },
    expanded: { type: 'boolean', default: false },
    ariaLabel: { type: 'string', default: '' },
    texts: { type: 'object', default: null },
    onChange: { type: 'function', default: null },
    onCopy: { type: 'function', default: null },
  };

  constructor(props) {
    super();
    slice.attachTemplate(this);
    this.classList.add('slice-agent-setup');

    this.$shell = this.querySelector('.slice-agent-setup__shell');
    this.$tabs = this.querySelector('.slice-agent-setup__tabs');
    this.$copyBtn = this.querySelector('.slice-agent-setup__copy');
    this.$copyIcon = this.querySelector('.slice-agent-setup__copy-icon');
    this.$copyLabel = this.querySelector('.slice-agent-setup__copy-label');
    this.$panel = this.querySelector('.slice-agent-setup__panel');
    this.$commandRow = this.querySelector('.slice-agent-setup__command-row');
    this.$prefix = this.querySelector('.slice-agent-setup__prefix');
    this.$command = this.querySelector('.slice-agent-setup__command');
    this.$promptWrap = this.querySelector('.slice-agent-setup__prompt-wrap');
    this.$prompt = this.querySelector('.slice-agent-setup__prompt');
    this.$toggleBtn = this.querySelector('.slice-agent-setup__toggle');
    this.$toggleLabel = this.querySelector('.slice-agent-setup__toggle-label');
    this.$toggleIcon = this.querySelector('.slice-agent-setup__toggle-icon');
    this.$hint = this.querySelector('.slice-agent-setup__hint');
    this.$status = this.querySelector('.slice-agent-setup__status');

    // Internal state (never `_<propName>`).
    this._uid = `slice-agent-setup-${++instanceCounter}`;
    this._ready = false;
    this._resolvedItems = [];
    this._currentId = '';
    this._isExpanded = false;
    this._isCopied = false;
    this._copyTimer = null;
    this._iconRev = 0;
    this._tabButtons = new Map();
    this._tabIcons = new Map();
    this._copyIconEl = null;
    this._copyIconShown = '';
    this._toggleIconEl = null;
    this._toggleIconShown = '';

    this._onTabClick = this._onTabClick.bind(this);
    this._onTabKeyDown = this._onTabKeyDown.bind(this);
    this._onCopyClick = () => { this.copy(); };
    this._onToggleClick = this._onToggleClick.bind(this);

    this.$tabs.addEventListener('click', this._onTabClick);
    this.$tabs.addEventListener('keydown', this._onTabKeyDown);
    this.$copyBtn.addEventListener('click', this._onCopyClick);
    this.$toggleBtn.addEventListener('click', this._onToggleClick);

    slice.controller.setComponentProps(this, props || {});
    this._rebuild();
  }

  async init() {
    this._ready = true;
    slice.translator?.watch?.(this, () => {
      this._rebuild();
      this._syncIcons();
    });
    await this._syncIcons();
  }

  beforeDestroy() {
    this._ready = false;
    this._iconRev += 1;
    if (this._copyTimer) {
      clearTimeout(this._copyTimer);
      this._copyTimer = null;
    }
    this._destroyIcons();
  }

  // ── Props ──────────────────────────────────────────────────────

  get items() { return this._items; }
  set items(value) {
    this._items = Array.isArray(value) ? value : [];
    this._rebuild();
    if (this._ready) this._syncIcons();
  }

  get command() { return this._command; }
  set command(value) {
    this._command = value == null ? '' : String(value);
    this._rebuild();
    if (this._ready) this._syncIcons();
  }

  get prompt() { return this._prompt; }
  set prompt(value) {
    this._prompt = value == null ? '' : String(value);
    this._rebuild();
    if (this._ready) this._syncIcons();
  }

  get commandPrefix() { return this._commandPrefix; }
  set commandPrefix(value) {
    this._commandPrefix = value == null ? '' : String(value);
    this._rebuild();
  }

  get activeTab() { return this._currentId; }
  set activeTab(value) {
    const id = value == null ? '' : String(value);
    this._activeTab = id;
    if (this._resolvedItems.some((item) => item.id === id)) {
      this._selectId(id, { emit: false });
    } else if (this._resolvedItems.length > 0 && !this._currentId) {
      this._selectId(this._resolvedItems[0].id, { emit: false });
    }
  }

  get activeItem() {
    const found = this._resolvedItems.find((item) => item.id === this._currentId);
    return found ? found.raw : null;
  }

  get variant() { return this._variant; }
  set variant(value) {
    const { allowedValues, default: fallback } = AgentSetup.props.variant;
    this._variant = allowedValues.includes(value) ? value : fallback;
    this.dataset.variant = this._variant;
  }

  get size() { return this._size; }
  set size(value) {
    const { allowedValues, default: fallback } = AgentSetup.props.size;
    this._size = allowedValues.includes(value) ? value : fallback;
    this.dataset.size = this._size;
  }

  get hint() { return this._hint; }
  set hint(value) {
    this._hint = value == null ? '' : String(value);
    this._paintPanel();
  }

  get collapsible() { return this._collapsible; }
  set collapsible(value) {
    this._collapsible = value !== false;
    this._paintPanel();
  }

  get expanded() { return this._isExpanded; }
  set expanded(value) {
    this._expanded = Boolean(value);
    this._isExpanded = this._expanded;
    this._paintPanel();
    if (this._ready) this._syncToggleIcon();
  }

  get ariaLabel() { return this._ariaLabel; }
  set ariaLabel(value) {
    this._ariaLabel = value == null ? '' : String(value);
    this._paintChrome();
  }

  get texts() { return this._texts; }
  set texts(value) {
    this._texts = value && typeof value === 'object' ? { ...value } : null;
    this._rebuild();
  }

  get onChange() { return this._onChange; }
  set onChange(fn) {
    this._onChange = typeof fn === 'function' ? fn : null;
  }

  get onCopy() { return this._onCopy; }
  set onCopy(fn) {
    this._onCopy = typeof fn === 'function' ? fn : null;
  }

  // ── Public methods ─────────────────────────────────────────────

  selectTab(id) {
    if (!this._resolvedItems.some((item) => item.id === id)) return false;
    this._selectId(id, { emit: true });
    return true;
  }

  async copy() {
    const active = this._getActiveEntry();
    if (!active || !active.content) return false;

    const copied = await copyTextToClipboard(active.content);
    this._setCopiedState(copied, active);

    if (this._onCopy) {
      this._onCopy({
        id: active.id,
        item: active.raw,
        text: active.content,
        copied,
      });
    }
    return copied;
  }

  // ── Internal helpers ───────────────────────────────────────────

  _msg(key) {
    if (this._texts && typeof this._texts[key] === 'string' && this._texts[key].length > 0) {
      return this._texts[key];
    }
    return t(key);
  }

  _normalizeItems() {
    const source = Array.isArray(this._items) && this._items.length > 0 ? this._items : null;
    if (source) {
      return source
        .filter((entry) => entry && typeof entry === 'object')
        .map((entry, index) => {
          const kind = entry.kind === 'prompt' ? 'prompt' : 'command';
          const id = String(entry.id || `mode-${index}`);
          const label = String(entry.label || id);
          const content = entry.content == null ? '' : String(entry.content);
          const prefix =
            entry.prefix !== undefined
              ? String(entry.prefix)
              : kind === 'command'
                ? this._commandPrefix || ''
                : '';
          const icon =
            entry.icon === false
              ? ''
              : iconNameOf(entry.icon) || (kind === 'prompt' ? 'wand-magic-sparkles' : 'terminal');
          return {
            id,
            label,
            content,
            kind,
            prefix,
            icon,
            hint: entry.hint == null ? '' : String(entry.hint),
            copyLabel: entry.copyLabel == null ? '' : String(entry.copyLabel),
            raw: entry,
          };
        });
    }

    const built = [];
    if (this._command) {
      const raw = { id: 'cli', label: this._msg('cliTab'), kind: 'command', content: this._command };
      built.push({
        id: 'cli',
        label: raw.label,
        content: this._command,
        kind: 'command',
        prefix: this._commandPrefix || '',
        icon: 'terminal',
        hint: '',
        copyLabel: '',
        raw,
      });
    }
    if (this._prompt) {
      const raw = { id: 'prompt', label: this._msg('promptTab'), kind: 'prompt', content: this._prompt };
      built.push({
        id: 'prompt',
        label: raw.label,
        content: this._prompt,
        kind: 'prompt',
        prefix: '',
        icon: 'wand-magic-sparkles',
        hint: '',
        copyLabel: '',
        raw,
      });
    }
    return built;
  }

  _getActiveEntry() {
    return this._resolvedItems.find((item) => item.id === this._currentId) || this._resolvedItems[0] || null;
  }

  _rebuild() {
    if (!this.$tabs) return;
    this._resolvedItems = this._normalizeItems();

    const preferred = this._activeTab && this._resolvedItems.some((item) => item.id === this._activeTab)
      ? this._activeTab
      : this._currentId && this._resolvedItems.some((item) => item.id === this._currentId)
        ? this._currentId
        : this._resolvedItems[0]?.id || '';

    this._currentId = preferred;
    this._renderTabs();
    this._paintChrome();
    this._paintPanel();
  }

  _renderTabs() {
    this._destroyTabIcons();
    this._tabButtons.clear();
    this.$tabs.replaceChildren();

    const showTabs = this._resolvedItems.length > 1;
    this.$tabs.hidden = !showTabs;
    this.$tabs.setAttribute('aria-label', this._msg('tablistLabel'));

    for (const item of this._resolvedItems) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slice-agent-setup__tab';
      btn.id = `${this._uid}-tab-${item.id}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-controls', `${this._uid}-panel`);
      btn.dataset.tabId = item.id;

      const iconSlot = document.createElement('span');
      iconSlot.className = 'slice-agent-setup__tab-icon';
      iconSlot.setAttribute('aria-hidden', 'true');
      iconSlot.hidden = !item.icon;

      const labelSlot = document.createElement('span');
      labelSlot.className = 'slice-agent-setup__tab-label';
      labelSlot.textContent = item.label;

      btn.append(iconSlot, labelSlot);
      this.$tabs.appendChild(btn);
      this._tabButtons.set(item.id, { btn, iconSlot, item });
    }

    this.$panel.id = `${this._uid}-panel`;
    this._syncTabSelection();
  }

  _syncTabSelection() {
    const active = this._getActiveEntry();
    for (const [id, entry] of this._tabButtons.entries()) {
      const selected = Boolean(active && id === active.id);
      entry.btn.classList.toggle('is-active', selected);
      entry.btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      entry.btn.tabIndex = selected ? 0 : -1;
    }
    if (active && this._resolvedItems.length > 1) {
      this.$panel.setAttribute('aria-labelledby', `${this._uid}-tab-${active.id}`);
    } else {
      this.$panel.removeAttribute('aria-labelledby');
    }
  }

  _paintChrome() {
    if (!this.$shell) return;
    this.$shell.setAttribute('aria-label', this._ariaLabel || this._msg('regionLabel'));
    this.$tabs.setAttribute('aria-label', this._msg('tablistLabel'));
    this._paintCopyButton();
  }

  _paintCopyButton() {
    const active = this._getActiveEntry();
    const isPrompt = active?.kind === 'prompt';
    const baseLabel = active?.copyLabel || this._msg('copy');
    this.$copyLabel.textContent = this._isCopied ? this._msg('copied') : baseLabel;
    this.$copyBtn.classList.toggle('is-copied', this._isCopied);
    this.$copyBtn.disabled = !active || !active.content;
    this.$copyBtn.setAttribute(
      'aria-label',
      active?.copyLabel || this._msg(isPrompt ? 'copyPromptAria' : 'copyCommandAria')
    );
  }

  _paintPanel() {
    if (!this.$panel) return;
    const active = this._getActiveEntry();

    if (!active) {
      this.dataset.kind = '';
      this.$commandRow.hidden = true;
      this.$promptWrap.hidden = true;
      this.$hint.hidden = true;
      this._paintCopyButton();
      return;
    }

    this.dataset.kind = active.kind;
    const isPrompt = active.kind === 'prompt';

    this.$commandRow.hidden = isPrompt;
    this.$promptWrap.hidden = !isPrompt;

    if (!isPrompt) {
      this.$prefix.textContent = active.prefix;
      this.$prefix.hidden = !active.prefix;
      this.$command.textContent = active.content;
    } else {
      this.$prompt.textContent = active.content;
      const canCollapse =
        this._collapsible !== false &&
        (active.content.includes('\n') || active.content.length > COLLAPSE_CHAR_THRESHOLD);
      this.$promptWrap.classList.toggle('is-collapsible', canCollapse);
      this.$promptWrap.classList.toggle('is-expanded', !canCollapse || this._isExpanded);
      this.$toggleBtn.hidden = !canCollapse;
      this.$toggleBtn.setAttribute('aria-expanded', this._isExpanded ? 'true' : 'false');
      this.$toggleLabel.textContent = this._msg(this._isExpanded ? 'showLess' : 'showFullPrompt');
    }

    const hintText = active.hint || this._hint || '';
    this.$hint.textContent = hintText;
    this.$hint.hidden = !hintText;

    this._paintCopyButton();
  }

  _selectId(id, { emit = true } = {}) {
    if (this._currentId === id) return;
    this._currentId = id;
    this._activeTab = id;
    this._isExpanded = Boolean(this._expanded);
    this._clearCopiedState();
    this._syncTabSelection();
    this._paintPanel();
    if (this._ready) {
      this._syncCopyIcon();
      this._syncToggleIcon();
    }
    if (emit && this._onChange) {
      const active = this._getActiveEntry();
      this._onChange(id, active ? active.raw : null);
    }
  }

  _setCopiedState(copied, active) {
    if (this._copyTimer) {
      clearTimeout(this._copyTimer);
      this._copyTimer = null;
    }
    this._isCopied = Boolean(copied);
    this._paintCopyButton();
    if (this._ready) this._syncCopyIcon();

    if (copied) {
      this.$status.textContent = this._msg(
        active.kind === 'prompt' ? 'copiedPromptStatus' : 'copiedCommandStatus'
      );
      this._copyTimer = setTimeout(() => {
        this._copyTimer = null;
        this._clearCopiedState();
        if (this._ready) this._syncCopyIcon();
      }, COPY_RESET_MS);
    } else {
      this.$status.textContent = this._msg('copyFailedStatus');
    }
  }

  _clearCopiedState() {
    if (this._copyTimer) {
      clearTimeout(this._copyTimer);
      this._copyTimer = null;
    }
    this._isCopied = false;
    this.$status.textContent = '';
    this._paintCopyButton();
  }

  // ── Event handlers ─────────────────────────────────────────────

  _onTabClick(event) {
    const target = event.target instanceof Element ? event.target.closest('[role="tab"]') : null;
    if (!target || !this.$tabs.contains(target)) return;
    const id = target.dataset.tabId;
    if (id) this._selectId(id, { emit: true });
  }

  _onTabKeyDown(event) {
    const count = this._resolvedItems.length;
    if (count <= 1) return;

    const currentIndex = this._resolvedItems.findIndex((item) => item.id === this._currentId);
    let nextIndex = -1;

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (currentIndex + 1 + count) % count;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (currentIndex - 1 + count) % count;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = count - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextItem = this._resolvedItems[nextIndex];
    if (!nextItem) return;
    this._selectId(nextItem.id, { emit: true });
    this._tabButtons.get(nextItem.id)?.btn.focus();
  }

  _onToggleClick() {
    this._isExpanded = !this._isExpanded;
    this._paintPanel();
    if (this._ready) this._syncToggleIcon();
  }

  // ── Icon lifecycle ─────────────────────────────────────────────

  async _syncIcons() {
    const rev = ++this._iconRev;
    await Promise.all([
      this._syncTabIcons(rev),
      this._syncCopyIcon(rev),
      this._syncToggleIcon(rev),
    ]);
  }

  async _syncTabIcons(rev = this._iconRev) {
    const jobs = [];
    for (const [id, entry] of this._tabButtons.entries()) {
      if (!entry.item.icon) continue;
      jobs.push(
        slice.build('Icon', { name: entry.item.icon, size: '14px', color: 'currentColor' }).then((icon) => {
          if (!icon) return;
          if (!this._ready || rev !== this._iconRev) {
            slice.controller.destroyComponent(icon);
            return;
          }
          const currentEntry = this._tabButtons.get(id);
          if (!currentEntry) {
            slice.controller.destroyComponent(icon);
            return;
          }
          const prev = this._tabIcons.get(id);
          if (prev) slice.controller.destroyComponent(prev);
          this._tabIcons.set(id, icon);
          currentEntry.iconSlot.replaceChildren(icon);
        })
      );
    }
    await Promise.all(jobs);
  }

  async _syncCopyIcon(rev = this._iconRev) {
    const name = this._isCopied ? 'check' : 'clipboard';
    if (this._copyIconEl) {
      if (this._copyIconShown !== name) {
        this._copyIconEl.name = name;
        this._copyIconShown = name;
      }
      return;
    }
    const icon = await slice.build('Icon', { name, size: '14px', color: 'currentColor' });
    if (!icon) return;
    if (!this._ready || rev !== this._iconRev || this._copyIconEl) {
      slice.controller.destroyComponent(icon);
      return;
    }
    this._copyIconEl = icon;
    this._copyIconShown = name;
    const latest = this._isCopied ? 'check' : 'clipboard';
    if (latest !== name) {
      icon.name = latest;
      this._copyIconShown = latest;
    }
    this.$copyIcon.replaceChildren(icon);
  }

  async _syncToggleIcon(rev = this._iconRev) {
    const name = this._isExpanded ? 'chevron-up' : 'chevron-down';
    if (this._toggleIconEl) {
      if (this._toggleIconShown !== name) {
        this._toggleIconEl.name = name;
        this._toggleIconShown = name;
      }
      return;
    }
    const icon = await slice.build('Icon', { name, size: '13px', color: 'currentColor' });
    if (!icon) return;
    if (!this._ready || rev !== this._iconRev || this._toggleIconEl) {
      slice.controller.destroyComponent(icon);
      return;
    }
    this._toggleIconEl = icon;
    this._toggleIconShown = name;
    const latest = this._isExpanded ? 'chevron-up' : 'chevron-down';
    if (latest !== name) {
      icon.name = latest;
      this._toggleIconShown = latest;
    }
    this.$toggleIcon.replaceChildren(icon);
  }

  _destroyTabIcons() {
    for (const icon of this._tabIcons.values()) {
      slice.controller.destroyComponent(icon);
    }
    this._tabIcons.clear();
  }

  _destroyIcons() {
    this._destroyTabIcons();
    if (this._copyIconEl) {
      slice.controller.destroyComponent(this._copyIconEl);
      this._copyIconEl = null;
      this._copyIconShown = '';
    }
    if (this._toggleIconEl) {
      slice.controller.destroyComponent(this._toggleIconEl);
      this._toggleIconEl = null;
      this._toggleIconShown = '';
    }
  }
}

customElements.define('slice-agent-setup', AgentSetup);
