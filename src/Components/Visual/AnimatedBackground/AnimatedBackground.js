// AnimatedBackground — decorative CSS motion behind live, owned content.
// CSS animates transforms; visibility and motion preferences decide when it runs.
import { destroyNodes, toNodes } from '../../shared/content/nodes.js';
import { captureView, reparentNodes } from '../../shared/content/ownership.js';
import { texts } from '../../shared/text/texts.js';

const t = texts('slice.animatedBackground', {
   en: { pause: 'Pause animation', play: 'Resume animation', paused: 'Animation paused' },
   es: { pause: 'Pausar animación', play: 'Reanudar animación', paused: 'Animación en pausa' },
});

export default class AnimatedBackground extends HTMLElement {
   static props = {
      effect: { type: 'string', default: 'aurora', allowedValues: ['aurora', 'mesh', 'orbs', 'beams', 'grid', 'waves', 'spotlight'] },
      colors: { type: 'array', default: [] },
      speed: { type: 'number', default: 1 }, // 0.1–3, relative to the 24-second base cycle.
      intensity: { type: 'number', default: .7 }, // 0–1; zero also suspends motion.
      overlay: { type: 'number', default: .45 }, // A veil of the base surface, 0–1.
      minHeight: { type: 'string', default: '360px' },
      content: { type: 'object', default: null }, // Node, live component, text or array; owned.
      paused: { type: 'boolean', default: false },
      controls: { type: 'boolean', default: true },
      texts: { type: 'object', default: null }, // Optional pause/play/paused text overrides.
      customColor: { type: 'object', default: null },
      onPauseChange: { type: 'function', default: null },
   };
   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.classList.add('slice-animated-background');
      this.$effects = this.querySelector('.slice-animated-background__effects');
      this.$content = this.querySelector('.slice-animated-background__content');
      this.$control = this.querySelector('.slice-animated-background__control');
      this._nodes = []; this._source = null;
      this._ready = false; this._disposed = false; this._watching = false;
      this._onscreen = false; this._running = false;
      this._environmentChanged = () => this._sync();
      this.$control.addEventListener('click', () => this._changePause(!this._paused));
      slice.controller.setComponentProps(this, props);
   }
   init() {
      this._ready = true; this._setContent(this._content);
      slice.translator?.watch?.(this, this._environmentChanged);
      if (this.isConnected) this._connect(); else this._sync();
   }
   connectedCallback() { if (this._ready && !this._disposed) this._connect(); }
   disconnectedCallback() { this._unwatch(); }
   update() { this._sync(); }
   beforeDestroy() {
      this._disposed = true; this._ready = false; this._unwatch();
      for (const animation of this.$effects.getAnimations?.({ subtree: true }) || []) animation.cancel();
      destroyNodes(this._nodes); this._nodes = [];
   }

   get effect() { return this._effect; }
   set effect(value) {
      const prop = AnimatedBackground.props.effect;
      this._effect = prop.allowedValues.includes(value) ? value : prop.default;
      this.dataset.effect = this._effect;
   }
   get colors() { return this._colors; }
   set colors(value) {
      this._colors = Array.isArray(value) ? value.filter(color => typeof color === 'string' && CSS.supports('color', color)).slice(0, 4) : [];
      for (let i = 0; i < 4; i++) {
         if (this._colors[i]) this.style.setProperty(`--slice-animated-background-color-${i + 1}`, this._colors[i]);
         else this.style.removeProperty(`--slice-animated-background-color-${i + 1}`);
      }
   }
   get speed() { return this._speed; }
   set speed(value) { this._speed = this._number(value, .1, 3, 1); this.style.setProperty('--slice-animated-background-duration', `${24 / this._speed}s`); }
   get intensity() { return this._intensity; }
   set intensity(value) { this._intensity = this._number(value, 0, 1, .7); this.style.setProperty('--slice-animated-background-intensity', String(this._intensity)); this._sync(); }
   get overlay() { return this._overlay; }
   set overlay(value) { this._overlay = this._number(value, 0, 1, .45); this.style.setProperty('--slice-animated-background-overlay', String(this._overlay)); }
   get minHeight() { return this._minHeight; }
   set minHeight(value) {
      this._minHeight = typeof value === 'string' && CSS.supports('min-height', value) ? value : '360px';
      this.style.setProperty('--slice-animated-background-min-height', this._minHeight);
   }
   get content() { return this._content; }
   set content(value) { if (this._ready) this._setContent(value); else this._content = value; }
   get paused() { return this._paused; }
   set paused(value) { this._paused = value === true; this._sync(); }
   /** Actual motion state also accounts for the viewport, page and user preferences. */
   get running() { return this._running; }
   get controls() { return this._controls; }
   set controls(value) { this._controls = value !== false; this.dataset.controls = String(this._controls); this.$control.hidden = !this._controls; }
   get texts() { return this._texts; }
   set texts(value) { this._texts = value && typeof value === 'object' ? value : null; this._sync(); }
   get customColor() { return this._customColor; }
   set customColor(value) {
      this._customColor = value && typeof value === 'object' ? value : null;
      for (const [key, token] of [['background', 'base'], ['text', 'ink'], ['accent', 'accent']]) {
         const color = this._customColor?.[key];
         if (typeof color === 'string' && CSS.supports('color', color)) this.style.setProperty(`--slice-animated-background-${token}`, color);
         else this.style.removeProperty(`--slice-animated-background-${token}`);
      }
   }
   get onPauseChange() { return this._onPauseChange; }
   set onPauseChange(value) { this._onPauseChange = typeof value === 'function' ? value : null; }
   pause() { this._changePause(true); }
   play() { this._changePause(false); }
   toggle() { this._changePause(!this._paused); }

   _number(value, min, max, fallback) { const number = Number(value); return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback; }
   _message(key) { return typeof this._texts?.[key] === 'string' ? this._texts[key] : t(key); }
   _changePause(value) {
      if (this._disposed || value === this._paused) return;
      this.paused = value; this._onPauseChange?.(value);
   }
   _setContent(value) {
      // Consumed fragments still represent the same owned nodes on reassignment.
      if (value === this._source && value instanceof DocumentFragment) return;
      const nodes = toNodes(value, 'slice-animated-background__text').flatMap(node => node instanceof DocumentFragment ? [...node.childNodes] : [node]);
      if (nodes.some(node => node === this || node.contains?.(this) || node === this.$content)) return;
      // A component is a unit: assigning one of its descendants must not destroy it.
      if (nodes.some(node => this._nodes.some(root => root !== node && root.contains?.(node)))) return;
      const restore = captureView(this._nodes);
      const previous = this._nodes;
      this._content = value; this._source = value; this._nodes = [...new Set(nodes)];
      if (this.$content.childNodes.length !== this._nodes.length || this._nodes.some((node, i) => this.$content.childNodes[i] !== node)) this.$content.replaceChildren(...this._nodes);
      reparentNodes(this._nodes, this);
      // A previous root may now be inside a newly supplied composite; keep it alive.
      destroyNodes(previous.filter(node => !this._nodes.some(root => root === node || root.contains?.(node))));
      restore();
   }
   _sync() {
      const allowed = !this._staticQuery?.matches && this._intensity > 0;
      this._running = !!(this._ready && !this._disposed && this.isConnected && this._onscreen && !document.hidden && allowed && !this._paused);
      this.dataset.running = String(this._running);
      this.$control.disabled = !allowed;
      this.$control.textContent = this._message(!allowed ? 'paused' : this._paused ? 'play' : 'pause');
   }
   _connect() {
      if (this._watching) return;
      this._watching = true;
      this._staticQuery = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
      this._staticQuery.addEventListener('change', this._environmentChanged);
      document.addEventListener('visibilitychange', this._environmentChanged);
      if (typeof IntersectionObserver === 'function') {
         this._observer = new IntersectionObserver(entries => {
            if (!this._watching) return;
            this._onscreen = entries[entries.length - 1]?.isIntersecting === true; this._sync();
         });
         this._observer.observe(this);
      } else this._onscreen = true;
      this._sync();
   }
   _unwatch() {
      this._watching = false; this._onscreen = false;
      this._observer?.disconnect(); this._staticQuery?.removeEventListener('change', this._environmentChanged);
      document.removeEventListener('visibilitychange', this._environmentChanged); this._sync();
   }
}
customElements.define('slice-animated-background', AnimatedBackground);
