// ScrollStory — readable chapters and a sticky, scroll-selected preview.
// Supplied nodes keep their identity; mobile returns each preview to its chapter.
import { destroyNodes, heading, headingLevel, toNodes } from '../../shared/content/nodes.js';
import { captureView, reparentNodes } from '../../shared/content/ownership.js';
import { texts } from '../../shared/text/texts.js';

const t = texts('slice.scrollStory', {
   en: { region: { ariaLabel: 'Story' }, chapters: { ariaLabel: 'Chapters' }, empty: 'No chapters yet', unavailable: 'Preview unavailable' },
   es: { region: { ariaLabel: 'Historia' }, chapters: { ariaLabel: 'Capítulos' }, empty: 'Aún no hay capítulos', unavailable: 'Vista previa no disponible' },
});
let sequence = 0;

export default class ScrollStory extends HTMLElement {
   static props = {
      // [{ id?, title, text?, image?, imageAlt?, caption?, content?: Node | Node[] }]
      items: { type: 'array', default: [] },
      activeIndex: { type: 'number', default: 0 },
      mediaPosition: { type: 'string', default: 'end', allowedValues: ['start', 'end'] },
      animation: { type: 'string', default: 'fade', allowedValues: ['fade', 'slide', 'none'] },
      stickyOffset: { type: 'number', default: 80 },
      stepHeight: { type: 'string', default: '65vh' },
      mediaAspectRatio: { type: 'string', default: '4 / 3' },
      headingLevel: { type: 'number', default: 3 },
      trackScroll: { type: 'boolean', default: true },
      navigation: { type: 'boolean', default: true },
      ariaLabel: { type: 'string', default: '' },
      customColor: { type: 'object', default: null },
      onChange: { type: 'function', default: null },
   };
   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.classList.add('slice-scroll-story');
      for (const [name, cls] of Object.entries({ layout: 'layout', steps: 'steps', sticky: 'sticky', media: 'media', nav: 'navigation', empty: 'empty' })) this[`$${name}`] = this.querySelector(`.slice-scroll-story__${cls}`);
      this._records = new Map(); this._ordered = [];
      this._ready = false; this._disposed = false; this._watching = false;
      this._stacked = true; this._frame = 0; this._key = null;
      this._serial = ++sequence; this._rowSequence = 0; this._animationTask = null; this._pageScrollFrame = 0;
      this._schedule = () => {
         if (!this._ready || !this.isConnected || this._frame) return;
         this._frame = requestAnimationFrame(() => { this._frame = 0; this._measure(); });
      };
      this._motionChanged = () => {
         this._animationTask?.cancel();
         if (this._motionQuery?.matches) {
            cancelAnimationFrame(this._pageScrollFrame);
            this._pageScrollFrame = 0;
         }
         this._schedule();
      };
      this._manualInput = () => {
         this._scrollTarget = null;
         cancelAnimationFrame(this._pageScrollFrame);
         this._pageScrollFrame = 0;
      };
      this.$nav.addEventListener('click', event => {
         const button = event.target.closest('button[data-chapter]');
         if (button) this.selectStep(Number(button.dataset.chapter));
      });
      this.$nav.addEventListener('keydown', event => this._navigate(event));
      this.addEventListener('focusout', this._schedule);
      slice.controller.setComponentProps(this, props);
   }
   init() {
      this._ready = true; this._render();
      slice.translator?.watch?.(this, () => this._labels());
      if (this.isConnected) this._connect();
   }
   connectedCallback() { if (this._ready && !this._disposed) this._connect(); }
   // Suspend observation on temporary detach, resume on reconnect; keep owned content alive.
   disconnectedCallback() { this._unwatch(); }
   update() { this._schedule(); }
   beforeDestroy() {
      this._disposed = true; this._ready = false; this._unwatch(); this._animationTask?.cancel(); cancelAnimationFrame(this._pageScrollFrame); this._pageScrollFrame = 0;
      for (const record of this._ordered) this._pause(record);
      destroyNodes(this._ordered.flatMap(record => record.nodes));
      this._records.clear(); this._ordered = [];
   }
   get items() { return this._items; }
   set items(value) { this._items = Array.isArray(value) ? value.filter(item => item && typeof item === 'object' && !item.hidden) : []; if (this._ready) this._render(); }
   get activeIndex() { return this._activeIndex; }
   set activeIndex(value) {
      if (this._ready) this._activate(this._index(value), 'prop', false);
      else this._activeIndex = Math.max(0, Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 0);
   }
   get mediaPosition() { return this._mediaPosition; }
   set mediaPosition(value) { this._mediaPosition = this._pick('mediaPosition', value); this.dataset.mediaPosition = this._mediaPosition; }
   get animation() { return this._animation; }
   set animation(value) { this._animation = this._pick('animation', value); this._animationTask?.cancel(); }
   get stickyOffset() { return this._stickyOffset; }
   set stickyOffset(value) {
      this._stickyOffset = Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : 80;
      this.style.setProperty('--slice-scroll-story-top', `${this._stickyOffset}px`); this._schedule();
   }
   get stepHeight() { return this._stepHeight; }
   set stepHeight(value) { this._stepHeight = typeof value === 'string' && CSS.supports('min-height', value) ? value : '65vh'; this.style.setProperty('--slice-scroll-story-step-height', this._stepHeight); this._schedule(); }
   get mediaAspectRatio() { return this._mediaAspectRatio; }
   set mediaAspectRatio(value) {
      const parts = String(value).split('/').map(part => Number(part.trim()));
      this._mediaAspectRatio = parts.length <= 2 && parts.every(part => Number.isFinite(part) && part > 0) ? String(value) : '4 / 3';
      this.style.setProperty('--slice-scroll-story-ratio', this._mediaAspectRatio);
   }
   get headingLevel() { return this._headingLevel; }
   set headingLevel(value) { this._headingLevel = headingLevel(value, 3); if (this._ready) this._render(); }
   get trackScroll() { return this._trackScroll; }
   set trackScroll(value) { this._trackScroll = value !== false; this._schedule(); }
   get navigation() { return this._navigation; }
   set navigation(value) { this._navigation = value !== false; this.$nav.hidden = !this._navigation; }
   get ariaLabel() { return this._ariaLabel; }
   set ariaLabel(value) { this._ariaLabel = typeof value === 'string' ? value : ''; this._labels(); }
   get customColor() { return this._customColor; }
   set customColor(value) {
      this._customColor = value && typeof value === 'object' ? value : null;
      for (const [key, token] of [['background', 'surface'], ['text', 'ink'], ['accent', 'accent']]) {
         const color = this._customColor?.[key];
         if (typeof color === 'string' && CSS.supports('color', color)) this.style.setProperty(`--slice-scroll-story-${token}`, color);
         else this.style.removeProperty(`--slice-scroll-story-${token}`);
      }
   }
   get onChange() { return this._onChange; }
   set onChange(value) { this._onChange = typeof value === 'function' ? value : null; }

   /** Explicit selection. Prop assignment changes selection without scrolling/notifying. */
   selectStep(index, { scroll = true } = {}) {
      if (!this._ordered.length || !this._ready) return;
      const next = this._index(index); this._activate(next, 'navigation', true);
      if (!scroll || this._disposed) return;
      const record = this._ordered[next]; const root = this._scrollRoot(); const bounds = this._bounds(root);
      const top = record.step.getBoundingClientRect().top - bounds.top + (root ? root.scrollTop : window.scrollY) - this._stickyOffset - 16;
      this._scrollTarget = { key: record.key, until: performance.now() + 1200 };
      if (this._motion()) this._smoothScroll(root || window, top);
      else (root || window).scrollTo({ top, behavior: 'instant' });
   }
   _smoothScroll(target, to) {
      cancelAnimationFrame(this._pageScrollFrame);
      const start = target === window ? window.scrollY : target.scrollTop;
      const distance = to - start;
      if (!Number.isFinite(distance) || Math.abs(distance) < 1) return;
      const started = performance.now();
      const duration = Math.min(650, Math.max(360, Math.abs(distance) * .42));
      const ease = (value) => 1 - Math.pow(1 - value, 3);
      const step = (now) => {
         if (this._disposed || !this._scrollTarget) return;
         if (this._motionQuery?.matches) {
            target.scrollTo({ top: to, behavior: 'instant' });
            return;
         }
         const progress = Math.min(1, (now - started) / duration);
         target.scrollTo({ top: start + distance * ease(progress), behavior: 'instant' });
         if (progress < 1) this._pageScrollFrame = requestAnimationFrame(step);
      };
      this._pageScrollFrame = requestAnimationFrame(step);
   }
   _pick(prop, value) { const spec = ScrollStory.props[prop]; return spec.allowedValues.includes(value) ? value : spec.default; }
   _index(value) { const number = Number(value); return Math.max(0, Math.min(Math.max(0, this._ordered.length - 1), Number.isFinite(number) ? Math.trunc(number) : 0)); }
   _labels() {
      this.setAttribute('role', 'region'); this.setAttribute('aria-label', this._ariaLabel || t('region.ariaLabel'));
      this.$nav.setAttribute('aria-label', t('chapters.ariaLabel'));
   }
   _record(key) {
      const step = document.createElement('li'); step.className = 'slice-scroll-story__step';
      const body = document.createElement('div'); body.className = 'slice-scroll-story__copy';
      const text = document.createElement('p'); text.className = 'slice-scroll-story__text';
      const inline = document.createElement('div'); inline.className = 'slice-scroll-story__inline';
      body.append(text); step.append(body, inline);
      const panel = document.createElement('figure'); panel.className = 'slice-scroll-story__panel';
      panel.id = `slice-scroll-story-${this._serial}-${++this._rowSequence}`;
      const frame = document.createElement('div'); frame.className = 'slice-scroll-story__frame';
      const image = document.createElement('img'); image.className = 'slice-scroll-story__image'; image.decoding = 'async';
      const content = document.createElement('div'); content.className = 'slice-scroll-story__content';
      const fallback = document.createElement('p'); fallback.className = 'slice-scroll-story__fallback';
      fallback.dataset.t = 'slice.scrollStory.unavailable'; fallback.textContent = t('unavailable');
      const caption = document.createElement('figcaption'); caption.className = 'slice-scroll-story__caption';
      frame.append(image, content, fallback); panel.append(frame, caption);
      const button = document.createElement('button'); button.type = 'button'; button.className = 'slice-scroll-story__chapter'; button.setAttribute('aria-controls', panel.id);
      const record = { key, step, body, text, inline, panel, frame, image, content, fallback, caption, button, nodes: [], source: null, imageSource: '', failed: false };
      image.addEventListener('error', () => { record.failed = true; this._paintMedia(record); }); image.addEventListener('load', this._schedule);
      return record;
   }
   _render() {
      const restore = captureView(this._ordered.map(record => record.step).concat(this._ordered.map(record => record.panel), [this.$nav]));
      const previousNodes = this._ordered.flatMap(record => record.nodes); const next = new Map(); const claimed = new Set();
      this._items.forEach((item, index) => {
         const key = String(item.id ?? index); if (next.has(key)) return;
         const record = this._records.get(key) || this._record(key); record.item = item;
         if (!record.title || record.title.tagName !== `H${this._headingLevel}`) {
            const title = heading(this._headingLevel, 'slice-scroll-story__title');
            if (record.title) record.title.replaceWith(title); else record.body.prepend(title); record.title = title;
         }
         record.body.dataset.step = `${String(next.size + 1).padStart(2, '0')} / ${String(this._items.length).padStart(2, '0')}`;
         record.title.textContent = String(item.title ?? ''); record.text.textContent = String(item.text ?? ''); record.text.hidden = !item.text;
         record.caption.textContent = String(item.caption ?? ''); record.caption.hidden = !item.caption;
         record.button.textContent = String(item.title ?? ''); record.button.dataset.chapter = String(next.size);
         let nodes = record.source === item.content ? record.nodes : toNodes(item.content, 'slice-scroll-story__content-text').flatMap(node => node instanceof DocumentFragment ? [...node.childNodes] : [node]);
         // Never replace an owned composite with its own descendant.
         if (nodes.some(node => previousNodes.some(root => root !== node && root.contains?.(node)))) nodes = record.nodes;
         record.nodes = nodes.filter(node => !claimed.has(node)); record.nodes.forEach(node => claimed.add(node)); record.source = item.content;
         if (record.nodes.length !== record.content.childNodes.length || record.nodes.some((node, i) => record.content.childNodes[i] !== node)) { this._pause(record); record.content.replaceChildren(...record.nodes); }
         reparentNodes(record.nodes, this);
         const source = record.nodes.length ? '' : this._imageUrl(item.image);
         if (source !== record.imageSource) { record.imageSource = source; record.failed = false; if (source) record.image.src = source; else record.image.removeAttribute('src'); }
         record.image.alt = String(item.imageAlt ?? ''); record.image.loading = next.size === 0 ? 'eager' : 'lazy'; this._paintMedia(record);
         this.$steps.append(record.step); this.$nav.append(record.button); next.set(key, record);
      });
      for (const [key, record] of this._records) if (!next.has(key)) { this._pause(record); record.step.remove(); record.panel.remove(); record.button.remove(); }
      destroyNodes(previousNodes.filter(node => !claimed.has(node)));
      this._records = next; this._ordered = [...next.values()];
      this._activeIndex = next.has(this._key) ? this._ordered.findIndex(record => record.key === this._key) : this._index(this._activeIndex);
      this._key = this._ordered[this._activeIndex]?.key ?? null;
      this.$layout.hidden = !this._ordered.length; this.$empty.hidden = !!this._ordered.length;
      this._arrange(); this._paintSelection(); this._labels(); restore();
      this._resize?.disconnect(); if (this._watching) this._observeSizes(); this._schedule();
   }
   _paintMedia(record) {
      record.frame.classList.toggle('has-content', record.nodes.length > 0);
      record.content.hidden = !record.nodes.length; record.image.hidden = !!record.nodes.length || !record.imageSource || record.failed;
      record.fallback.hidden = record.nodes.length > 0 || (!!record.imageSource && !record.failed);
   }
   _imageUrl(value) {
      if (typeof value !== 'string' || !value.trim()) return '';
      if (/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(value)) return value;
      try { return ['http:', 'https:', 'blob:'].includes(new URL(value, document.baseURI).protocol) ? value : ''; } catch { return ''; }
   }
   _arrange() {
      this.dataset.layout = this._stacked ? 'stacked' : 'split'; this.$sticky.hidden = this._stacked;
      for (const record of this._ordered) { const destination = this._stacked ? record.inline : this.$media; if (record.panel.parentNode !== destination) destination.append(record.panel); }
   }
   _paintSelection() {
      this._ordered.forEach((record, index) => {
         const active = index === this._activeIndex; record.step.classList.toggle('is-active', active);
         record.button.setAttribute('aria-current', active ? 'step' : 'false'); record.panel.hidden = !this._stacked && !active; record.panel.inert = !this._stacked && !active;
      });
   }
   _pause(record) { for (const media of record.panel.querySelectorAll('video, audio')) media.pause(); }
   _activate(index, source, notify) {
      if (!this._ordered.length) { this._activeIndex = 0; this._key = null; return; }
      const next = this._index(index); const previousIndex = this._activeIndex; const previous = this._ordered[previousIndex];
      if (next === previousIndex && this._key === this._ordered[next].key) return;
      if (!this._stacked && previous?.panel.contains(document.activeElement)) {
         if (source === 'scroll') return;
         this._ordered[next].button.focus({ preventScroll: true });
      }
      this._activeIndex = next; this._key = this._ordered[next].key;
      if (previous) this._pause(previous); this._animationTask?.cancel(); this._paintSelection();
      if (!this._stacked && this._motion()) {
         const direction = next > previousIndex ? 1 : -1;
         const frames = this._animation === 'slide'
            ? [
               { opacity: 0, transform: `translateY(${direction * 6}px) scale(.995)`, filter: 'blur(2px)' },
               { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0)' },
              ]
            : [{ opacity: .55 }, { opacity: 1 }];
         this._animationTask = this._ordered[next].panel.animate?.(frames, {
            duration: this._animation === 'slide' ? 340 : 240,
            easing: 'cubic-bezier(.2,.7,.2,1)',
         });
      }
      if (notify) this._onChange?.(next, { item: this._ordered[next].item, previousIndex, source });
   }
   _motion() { return this._animation !== 'none' && !this._motionQuery?.matches; }
   _navigate(event) {
      const button = event.target.closest('button[data-chapter]'); if (!button) return;
      const index = Number(button.dataset.chapter); const rtl = getComputedStyle(this).direction === 'rtl';
      const next = { ArrowRight: index + (rtl ? -1 : 1), ArrowLeft: index + (rtl ? 1 : -1), Home: 0, End: this._ordered.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault(); const target = this._index(next); this._ordered[target].button.focus({ preventScroll: true }); this.selectStep(target);
   }
   _scrollRoot() {
      for (let node = this.parentElement; node && node !== document.body; node = node.parentElement) if (/(auto|scroll|overlay)/.test(getComputedStyle(node).overflowY)) return node;
      return null;
   }
   _bounds(root) {
      if (!root) return { top: 0, bottom: innerHeight, height: innerHeight };
      const rect = root.getBoundingClientRect(); const top = Math.max(0, rect.top + root.clientTop); const bottom = Math.min(innerHeight, rect.top + root.clientTop + root.clientHeight);
      return { top, bottom, height: Math.max(0, bottom - top) };
   }
   _measure() {
      if (!this._ordered.length || !this.isConnected) return;
      const stacked = this.getBoundingClientRect().width < 760 || innerHeight < 520;
      if (stacked !== this._stacked) {
         const restore = captureView(this._ordered.map(record => record.panel));
         const focused = this._ordered.findIndex(record => record.panel.contains(document.activeElement));
         if (!stacked && focused >= 0) { this._activeIndex = focused; this._key = this._ordered[focused].key; }
         this._stacked = stacked; this._arrange(); this._paintSelection(); restore();
      }
      if (!this._trackScroll) return;
      const bounds = this._bounds(this._scrollRoot()); const rect = this.getBoundingClientRect();
      if (!bounds.height || rect.bottom <= bounds.top || rect.top >= bounds.bottom) return;
      if (this._scrollTarget && this._scrollTarget.until > performance.now() && this._records.has(this._scrollTarget.key)) return;
      this._scrollTarget = null;
      const line = bounds.top + Math.min(bounds.height - 24, Math.max(this._stickyOffset + 24, bounds.height * .5)); let closest = 0; let distance = Infinity;
      this._ordered.forEach((record, index) => { const box = record.step.getBoundingClientRect(); const delta = Math.abs((box.top + box.bottom) / 2 - line); if (delta < distance) { distance = delta; closest = index; } });
      this._activate(closest, 'scroll', true);
   }
   _observeSizes() { this._resize?.observe(this); for (const record of this._ordered) this._resize?.observe(record.step); }
   _connect() {
      if (this._watching) return;
      this._watching = true; document.addEventListener('scroll', this._schedule, { capture: true, passive: true }); window.addEventListener('resize', this._schedule, { passive: true });
      for (const type of ['wheel', 'touchstart', 'keydown']) document.addEventListener(type, this._manualInput, { capture: true, passive: true });
      this._motionQuery = matchMedia('(prefers-reduced-motion: reduce)'); this._motionQuery.addEventListener('change', this._motionChanged);
      this._resize = typeof ResizeObserver === 'function' ? new ResizeObserver(this._schedule) : null; this._observeSizes(); this._schedule();
   }
   _unwatch() {
      this._watching = false; document.removeEventListener('scroll', this._schedule, true); window.removeEventListener('resize', this._schedule);
      for (const type of ['wheel', 'touchstart', 'keydown']) document.removeEventListener(type, this._manualInput, true);
      this._motionQuery?.removeEventListener('change', this._motionChanged); this._resize?.disconnect(); cancelAnimationFrame(this._frame); this._frame = 0;
   }
}
customElements.define('slice-scroll-story', ScrollStory);
