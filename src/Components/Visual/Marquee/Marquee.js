// Marquee — one accessible source list, native inert visual copies and one
// compositor animation. Interactive/media content remains a usable static list.
import { destroyNodes, toNodes } from '../../shared/content/nodes.js';
import { captureView, reparentNodes } from '../../shared/content/ownership.js';
import { followLink, setLink } from '../../shared/navigation/links.js';
import { texts } from '../../shared/text/texts.js';
import { needsStaticView, visualCopy } from './parts/visualCopy.js';

const t = texts('slice.marquee', {
   en: { label: 'Continuous strip', pause: 'Pause movement', play: 'Resume movement', static: 'Static list', empty: 'No items yet', item: 'Item {index}' },
   es: { label: 'Franja continua', pause: 'Pausar movimiento', play: 'Reanudar movimiento', static: 'Lista estática', empty: 'Aún no hay elementos', item: 'Elemento {index}' },
});

export default class Marquee extends HTMLElement {
   static props = {
      // Text, Node/live component, or { id?, text?, image?, imageAlt?, content?, path?, href?, target? }.
      items: { type: 'array', default: [] },
      speed: { type: 'number', default: 36 }, // Pixels/second, 1–300.
      direction: { type: 'string', default: 'normal', allowedValues: ['normal', 'reverse'] },
      gap: { type: 'number', default: 24 },
      itemWidth: { type: 'string', default: '' },
      paused: { type: 'boolean', default: false },
      pauseOnHover: { type: 'boolean', default: true },
      controls: { type: 'boolean', default: true },
      fade: { type: 'boolean', default: true },
      ariaLabel: { type: 'string', default: '' },
      texts: { type: 'object', default: null },
      customColor: { type: 'object', default: null },
      onPauseChange: { type: 'function', default: null },
   };
   constructor(props) {
      super(); slice.attachTemplate(this); this.classList.add('slice-marquee'); this.dataset.mode = 'static';
      for (const [name, part] of Object.entries({ viewport: 'viewport', track: 'track', source: 'source', copies: 'copies', control: 'control', empty: 'empty' })) this[`$${name}`] = this.querySelector(`.slice-marquee__${part}`);
      this._records = new Map(); this._nodeKeys = new WeakMap(); this._nodeSequence = 0;
      this._ready = false; this._disposed = false; this._watching = false; this._onscreen = false; this._hovered = false; this._running = false;
      this._dirty = true; this._frame = 0; this._animation = null; this._signature = ''; this._distance = 0;
      this._schedule = () => { if (this._ready && this.isConnected && !this._frame) this._frame = requestAnimationFrame(() => { this._frame = 0; this._measure(); }); };
      this._invalidate = () => { this._dirty = true; this._schedule(); };
      this._environment = () => { this._schedule(); this._sync(); };
      this.$viewport.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch' && matchMedia('(hover: hover) and (pointer: fine)').matches) { this._hovered = true; this._sync(); } });
      this.$viewport.addEventListener('pointerleave', () => { this._hovered = false; this._sync(); });
      this.$control.addEventListener('click', () => this.toggle());
      this.$source.addEventListener('load', this._invalidate, true);
      this.$source.addEventListener('click', event => { const a = event.target.closest('a[data-marquee-link]'); if (a) followLink(event, a.dataset.marqueeLink, a.target); });
      slice.controller.setComponentProps(this, props);
   }
   init() { this._ready = true; this._render(); slice.translator?.watch?.(this, () => this._render()); if (this.isConnected) this._connect(); }
   connectedCallback() { if (this._ready && !this._disposed) this._connect(); }
   disconnectedCallback() { this._unwatch(); }
   update() { this._invalidate(); }
   beforeDestroy() { this._disposed = true; this._ready = false; this._unwatch(); this._animation?.cancel(); destroyNodes([...this._records.values()].flatMap(record => record.nodes)); this._records.clear(); this.$copies.replaceChildren(); }

   get items() { return this._items; }
   set items(value) { this._items = Array.isArray(value) ? value.filter(item => item !== null && item !== undefined && item !== false && !item?.hidden) : []; if (this._ready) this._render(); }
   get speed() { return this._speed; }
   set speed(value) { this._speed = this._number(value, 1, 300, 36); this._animation?.updatePlaybackRate(this._speed); }
   get direction() { return this._direction; }
   set direction(value) { const prop = Marquee.props.direction; this._direction = prop.allowedValues.includes(value) ? value : prop.default; this._schedule(); }
   get gap() { return this._gap; }
   set gap(value) { this._gap = this._number(value, 0, 200, 24); this.style.setProperty('--slice-marquee-gap', `${this._gap}px`); this._invalidate(); }
   get itemWidth() { return this._itemWidth; }
   set itemWidth(value) { this._itemWidth = typeof value === 'string' && value && CSS.supports('width', value) ? value : ''; if (this._itemWidth) this.style.setProperty('--slice-marquee-item-width', this._itemWidth); else this.style.removeProperty('--slice-marquee-item-width'); this._invalidate(); }
   get paused() { return this._paused; }
   set paused(value) { this._paused = value === true; this._sync(); }
   get running() { return this._running; }
   get pauseOnHover() { return this._pauseOnHover; }
   set pauseOnHover(value) { this._pauseOnHover = value !== false; this._sync(); }
   get controls() { return this._controls; }
   set controls(value) { this._controls = value !== false; this._labels(); }
   get fade() { return this._fade; }
   set fade(value) { this._fade = value !== false; this.dataset.fade = String(this._fade); }
   get ariaLabel() { return this._ariaLabel; }
   set ariaLabel(value) { this._ariaLabel = typeof value === 'string' ? value : ''; this._labels(); }
   get texts() { return this._texts; }
   set texts(value) { this._texts = value && typeof value === 'object' ? value : null; this._labels(); }
   get customColor() { return this._customColor; }
   set customColor(value) { this._customColor = value && typeof value === 'object' ? value : null; for (const [key, token] of [['background', 'surface'], ['text', 'ink'], ['accent', 'accent']]) { const color = this._customColor?.[key]; if (typeof color === 'string' && CSS.supports('color', color)) this.style.setProperty(`--slice-marquee-${token}`, color); else this.style.removeProperty(`--slice-marquee-${token}`); } this._invalidate(); }
   get onPauseChange() { return this._onPauseChange; }
   set onPauseChange(value) { this._onPauseChange = typeof value === 'function' ? value : null; }
   pause() { this._changePause(true); }
   play() { this._changePause(false); }
   toggle() { this._changePause(!this._paused); }
   _changePause(value) { if (this._disposed || value === this._paused) return; this.paused = value; this._onPauseChange?.(value); }
   _number(value, min, max, fallback) { const n = Number(value); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback; }
   _text(key) { return typeof this._texts?.[key] === 'string' ? this._texts[key] : t(key); }
   _labels() { this.setAttribute('role', 'region'); this.setAttribute('aria-label', this._ariaLabel || this._text('label')); this.$empty.textContent = this._text('empty'); this.$control.hidden = !this._controls || !this._records.size; this.$control.disabled = this.dataset.mode !== 'moving'; this.$control.textContent = this._text(this.dataset.mode !== 'moving' ? 'static' : this._paused ? 'play' : 'pause'); }
   _key(item, index) { if (item instanceof Node) { if (!this._nodeKeys.has(item)) this._nodeKeys.set(item, `node-${++this._nodeSequence}`); return this._nodeKeys.get(item); } return String(item?.id ?? index); }
   _url(value, image = false) { if (typeof value !== 'string' || !value.trim()) return ''; if (image && /^data:image\/(png|jpe?g|gif|webp|avif);base64,/i.test(value)) return value; try { return (image ? ['http:', 'https:', 'blob:'] : ['http:', 'https:', 'mailto:', 'tel:']).includes(new URL(value, document.baseURI).protocol) ? value : ''; } catch { return ''; } }
   _dataNodes(item, record, index) {
      const href = this._url(item.path || item.href);
      const tag = href ? 'A' : 'SPAN';
      if (record.body?.tagName !== tag) { record.body = document.createElement(tag.toLowerCase()); record.body.className = 'slice-marquee__entry'; record.image = document.createElement('img'); record.image.className = 'slice-marquee__image'; record.image.decoding = 'async'; record.label = document.createElement('span'); record.body.append(record.image, record.label); record.imageSource = undefined; const image = record.image; image.addEventListener('error', () => { if (record.image !== image) return; record.imageFailed = true; image.hidden = true; record.label.hidden = false; record.label.textContent = String(record.item.text || record.item.imageAlt || t('item', { index: index + 1 })); this._invalidate(); }); }
      if (href) { setLink(record.body, href, item.target); record.body.dataset.marqueeLink = href; }
      const src = this._url(item.image, true);
      if (src !== record.imageSource) { record.imageSource = src; record.imageFailed = false; if (src) record.image.src = src; else record.image.removeAttribute('src'); }
      record.image.alt = String(item.imageAlt ?? ''); record.image.hidden = !src || record.imageFailed;
      record.label.textContent = String(item.text || (!src || record.imageFailed ? item.imageAlt || t('item', { index: index + 1 }) : '')); record.label.hidden = !record.label.textContent;
      if (href) record.body.setAttribute('aria-label', String(item.text || item.imageAlt || t('item', { index: index + 1 })));
      return [record.body];
   }
   _render() {
      const previous = [...this._records.values()]; const oldNodes = previous.flatMap(record => record.nodes); const restore = captureView(oldNodes); const next = new Map(); const claimed = new Set();
      this._items.forEach((item, index) => {
         const key = this._key(item, index); if (next.has(key)) return;
         const record = this._records.get(key) || { li: document.createElement('li'), nodes: [], source: null };
         record.li.className = 'slice-marquee__item'; record.item = item;
         const content = item instanceof Node || typeof item !== 'object' ? item : item.content;
         let nodes = typeof item === 'object' && !(item instanceof Node) && !('content' in item) ? this._dataNodes(item, record, index) : content === record.source && content instanceof DocumentFragment ? record.nodes : toNodes(content, 'slice-marquee__text').flatMap(node => node instanceof DocumentFragment ? [...node.childNodes] : [node]);
         if (nodes.some(node => node === this || node.contains?.(this) || oldNodes.some(root => root !== node && root.contains?.(node)))) nodes = record.nodes;
         record.nodes = nodes.filter(node => !claimed.has(node)); record.source = content; record.nodes.forEach(node => claimed.add(node));
         if (record.li.childNodes.length !== record.nodes.length || record.nodes.some((node, i) => record.li.childNodes[i] !== node)) record.li.replaceChildren(...record.nodes);
         reparentNodes(record.nodes, this); this.$source.append(record.li); next.set(key, record);
      });
      for (const [key, record] of this._records) if (!next.has(key)) record.li.remove();
      const roots = [...next.values()].flatMap(record => record.nodes);
      destroyNodes(oldNodes.filter(node => !roots.some(root => root === node || root.contains?.(node))));
      this._records = next; this.$empty.hidden = !!next.size; this.$viewport.hidden = !next.size; restore(); this._labels(); this._invalidate();
   }
   _static(reason) { this.dataset.mode = 'static'; this.dataset.reason = reason; this._animation?.cancel(); this._animation = null; this._signature = ''; this.$copies.replaceChildren(); this._sync(); }
   _measure() {
      if (!this._ready || !this.isConnected) return;
      if (!this._records.size) { this._static('empty'); return; }
      if (this._staticQuery?.matches || typeof this.$track.animate !== 'function') { this._static('preference'); return; }
      if (needsStaticView(this.$source)) { this._static('interactive-or-media'); return; }
      this.dataset.mode = 'moving'; delete this.dataset.reason;
      const distance = this.$source.getBoundingClientRect().width + this._gap;
      const copies = Math.ceil(this.$viewport.clientWidth / distance);
      const nodes = this.$source.querySelectorAll('*').length;
      if (!(distance > 1) || copies > 32 || nodes * copies > 1600 || nodes > 200) { this._static('budget'); return; }
      const rtl = getComputedStyle(this).direction === 'rtl';
      const signature = [distance, this.$source.getBoundingClientRect().height, this.$viewport.clientWidth, rtl, this._direction].join('/');
      if (signature === this._signature && !this._dirty) { this._sync(); return; }
      const phase = this._animation && this._distance ? ((Number(this._animation.currentTime) || 0) % (this._distance * 1000)) / (this._distance * 1000) : 0;
      const visualPhase = this._animation?.effect.getTiming().direction === 'reverse' ? 1 - phase : phase;
      this._animation?.cancel(); this.$copies.replaceChildren();
      const template = visualCopy(this.$source);
      for (let i = 0; i < copies; i++) { const copy = template.cloneNode(true); copy.setAttribute('aria-hidden', 'true'); copy.inert = true; this.$copies.append(copy); }
      this._distance = distance; this._signature = signature; this._dirty = false;
      this._animation = this.$track.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${rtl ? distance : -distance}px)` }], { duration: distance * 1000, iterations: Infinity, easing: 'linear', direction: this._direction });
      this._animation.pause(); this._animation.currentTime = (this._direction === 'reverse' ? 1 - visualPhase : visualPhase) * distance * 1000; this._animation.playbackRate = this._speed; this._sync();
   }
   _sync() {
      this._running = !!(this._ready && !this._disposed && this.isConnected && this._onscreen && !document.hidden && !this._staticQuery?.matches && !this._paused && !(this._pauseOnHover && this._hovered) && this.dataset.mode === 'moving' && this._animation);
      if (this._animation) { if (this._running && this._animation.playState !== 'running') this._animation.play(); else if (!this._running && this._animation.playState !== 'paused') this._animation.pause(); }
      this.dataset.running = String(this._running); this._labels();
   }
   _connect() {
      if (this._watching) return; this._watching = true;
      this._staticQuery = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)'); this._staticQuery.addEventListener('change', this._environment); document.addEventListener('visibilitychange', this._environment);
      this._observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => { if (!this._watching) return; this._onscreen = entries.at(-1)?.isIntersecting === true; this._sync(); }) : null;
      if (this._observer) this._observer.observe(this); else this._onscreen = true;
      this._resize = typeof ResizeObserver === 'function' ? new ResizeObserver(this._schedule) : null; this._resize?.observe(this); this._resize?.observe(this.$source);
      this._mutation = new MutationObserver(this._invalidate); this._mutation.observe(this.$source, { attributes: true, childList: true, characterData: true, subtree: true });
      this._theme = new MutationObserver(this._invalidate); this._theme.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme', 'dir'] });
      this._appearance = new MutationObserver(this._invalidate); this._appearance.observe(this, { attributes: true, attributeFilter: ['style', 'class', 'dir'] });
      window.addEventListener('resize', this._schedule, { passive: true }); this._invalidate();
   }
   _unwatch() { this._watching = false; this._onscreen = false; this._hovered = false; this._observer?.disconnect(); this._resize?.disconnect(); this._mutation?.disconnect(); this._theme?.disconnect(); this._appearance?.disconnect(); this._staticQuery?.removeEventListener('change', this._environment); document.removeEventListener('visibilitychange', this._environment); window.removeEventListener('resize', this._schedule); cancelAnimationFrame(this._frame); this._frame = 0; this._sync(); }
}
customElements.define('slice-marquee', Marquee);
