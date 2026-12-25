import { texts } from '../../shared/text/texts.js';
import { lockScroll } from '../../shared/overlay/scrollLock.js';

// A modal dialog on the native <dialog> element.
//
// showModal() gives the hard parts for free: the top layer (no z-index wars,
// no clipping by a transformed or overflow:hidden ancestor), the rest of the
// page made inert, focus kept inside, and ::backdrop. This component adds what
// apps keep re-writing around it:
//
//   - looks: size, a centred / top / drawer / sheet / fullscreen layout, a
//     different layout on phones, tone (info, success, warning, danger);
//   - content from props (title, description, icon, content, actions) as well
//     as appendBody() / appendFooter();
//   - a single close path with a reason ('escape', 'backdrop', 'close-button',
//     'action', 'swipe', 'form', 'api'), guarded by onBeforeClose, so "you have
//     unsaved changes" is one callback;
//   - show(), a promise for the answer;
//   - enter AND exit animations, focus handed back to whatever opened it,
//     scroll lock shared by stacked modals, drag and resize.
//
// Contract other components rely on (ConfirmActionModal, Table, ThemeCreator,
// Form docs): the .slice-modal / __header / __title / __body / __footer /
// __close classes, `open`, appendBody(), appendFooter(), close(), and
// onClose({ returnValue }) firing synchronously from close().

const TEXTS = {
   close: 'Close',
};

// Spanish mirrors TEXTS key by key; the app can override any of them with its dictionary.
const ES = {
   close: 'Cerrar',
};

const t = texts('slice.modal', { en: TEXTS, es: ES });

const TONE_ICONS = {
   info: 'info-circle',
   success: 'check-circle',
   warning: 'exclamation-circle',
   danger: 'exclamation-circle',
};

// Long enough for the exit transition in Modal.css (220ms) to finish.
const EXIT_MS = 260;

let uid = 0;

export default class Modal extends HTMLElement {
   static props = {
      open: { type: 'boolean', default: false },
      title: { type: 'string', default: '' },
      description: { type: 'string', default: '' },
      icon: { type: 'string', default: '' },
      tone: {
         type: 'string',
         default: 'neutral',
         allowedValues: ['neutral', 'info', 'success', 'warning', 'danger']
      },
      size: {
         type: 'string',
         default: 'md',
         allowedValues: ['sm', 'md', 'lg', 'xl', 'full']
      },
      layout: {
         type: 'string',
         default: 'center',
         allowedValues: ['center', 'top', 'drawer', 'sheet', 'fullscreen']
      },
      side: {
         type: 'string',
         default: 'right',
         allowedValues: ['right', 'left', 'top', 'bottom']
      },
      mobileLayout: {
         type: 'string',
         default: '',
         allowedValues: ['', 'sheet', 'fullscreen']
      },
      breakpoint: { type: 'number', default: 600 },
      accent: { type: 'boolean', default: true },
      content: { type: 'any', default: null },
      actions: { type: 'array', default: [] },
      actionsAlign: {
         type: 'string',
         default: 'end',
         allowedValues: ['end', 'start', 'between', 'stretch']
      },
      dismissable: { type: 'boolean', default: true },
      // Close by dragging toward the edge it came from: a sheet down, a drawer to
      // its side. Off for drawers whose content scrolls sideways.
      swipeToClose: { type: 'boolean', default: true },
      closeOnBackdrop: { type: 'boolean', default: true },
      closeOnEscape: { type: 'boolean', default: true },
      closeLabel: { type: 'string', default: 'Close' },
      ariaLabel: { type: 'string', default: '' },
      // Per-instance overrides of any built-in text (see TEXTS).
      texts: { type: 'object', default: null },
      initialFocus: { type: 'string', default: '' },
      returnFocus: { type: 'boolean', default: true },
      scrollLock: { type: 'boolean', default: true },
      destroyOnClose: { type: 'boolean', default: false },
      width: { type: 'string', default: '' },
      maxWidth: { type: 'string', default: '' },
      draggable: { type: 'boolean', default: false },
      resizable: { type: 'boolean', default: false },
      customColor: { type: 'object', default: null },
      // Multi-detent sheet heights (e.g. [0.4, 0.85] or ['40%', '85%']) when effectiveLayout === 'sheet'.
      snapPoints: { type: 'array', default: [] },
      initialSnap: { type: 'number', default: 0 },
      onSnapChange: { type: 'function', default: null },
      onOpen: { type: 'function', default: null },
      onBeforeClose: { type: 'function', default: null },
      onClose: { type: 'function', default: null }
   };


   constructor(props) {
      super();
      slice.attachTemplate(this);

      this.$dialog = this.querySelector('.slice-modal');
      this.$handle = this.querySelector('.slice-modal__handle');
      this.$header = this.querySelector('.slice-modal__header');
      this.$icon = this.querySelector('.slice-modal__icon');
      this.$title = this.querySelector('.slice-modal__title');
      this.$description = this.querySelector('.slice-modal__description');
      this.$body = this.querySelector('.slice-modal__body');
      this.$footer = this.querySelector('.slice-modal__footer');
      this.$close = this.querySelector('.slice-modal__close');

      const id = `slice-modal-${++uid}`;
      this.$title.id = `${id}-title`;
      this.$description.id = `${id}-desc`;

      this._open = false;
      this._title = '';
      this._description = '';
      this._iconName = '';
      this._tone = 'neutral';
      this._size = 'md';
      this._layout = 'center';
      this._side = 'right';
      this._swipeToClose = true;
      this._mobileLayout = '';
      this._breakpoint = 600;
      this._accent = true;
      this._content = null;
      this._contentNodes = [];
      this._actions = [];
      this._actionNodes = [];
      this._actionsToken = 0;
      this._actionsAlign = 'end';
      this._dismissable = true;
      this._closeOnBackdrop = true;
      this._closeOnEscape = true;
      this._closeLabel = null;
      this._ariaLabel = '';
      this._texts = {};
      this._initialFocus = '';
      this._returnFocus = true;
      this._scrollLockEnabled = true;
      this._destroyOnClose = false;
      this._customColor = null;
      this._onOpen = null;
      this._onBeforeClose = null;
      this._onClose = null;
      this._scrollLocked = false;
      this._releaseScroll = /** @type {(() => void) | null} */ (null);
      this._draggable = false;
      this._resizable = false;
      this._dnd = null;
      this._inited = false;
      this._closeReason = null;
      this._guarding = false;
      this._waiters = [];
      this._returnTo = null;
      this._iconEl = null;
      this._iconToken = 0;
      this._mq = null;
      this._swipe = null;
      this._pressedOnBackdrop = false;
      this._snapList = [];
      this._snapStart = 0;
      this._snapIndex = 0;
      this._snapHandler = null;
      this._vvAttached = false;

      this._handleClose = this._handleClose.bind(this);
      this._handleKeyDown = this._handleKeyDown.bind(this);
      this._trackKey = this._trackKey.bind(this);
      this._keyInFlight = null;
      this._handleCancel = this._handleCancel.bind(this);
      this._handleDialogClose = this._handleDialogClose.bind(this);
      this._handleBackdropClick = this._handleBackdropClick.bind(this);
      this._handleDialogPointerDown = this._handleDialogPointerDown.bind(this);
      this._handleMedia = this._handleMedia.bind(this);
      this._handleSwipeStart = this._handleSwipeStart.bind(this);
      this._handleSwipeMove = this._handleSwipeMove.bind(this);
      this._handleSwipeEnd = this._handleSwipeEnd.bind(this);
      this._handleViewportResize = this._handleViewportResize.bind(this);

      slice.controller.setComponentProps(this, props || {});
      this._syncHeader();
      this._syncLabelling();
   }

   // ── Props ──────────────────────────────────────────────────────

   _pick(name, value) {
      const { allowedValues, default: fallback } = Modal.props[name];
      return allowedValues.includes(value) ? value : fallback;
   }

   set open(value) {
      const next = value === true;
      // During construction the host is not connected yet and showModal() would
      // throw; just record the state and let init() apply it. Once mounted, the
      // prop drives the dialog so `modal.open = true/false` actually works.
      if (!this.$dialog || !this.isConnected) {
         this._open = next;
         return;
      }
      if (next) this.showModal();
      else if (this.$dialog.open) this.close();
      else this._open = false;
   }
   get open() { return this._open; }
   get isOpen() { return this._open; }

   set title(value) {
      this._title = typeof value === 'string' ? value : '';
      if (this.$title) this.$title.textContent = this._title;
      this._syncHeader();
      this._syncLabelling();
   }
   get title() { return this._title; }

   set description(value) {
      this._description = typeof value === 'string' ? value : '';
      if (this.$description) {
         this.$description.textContent = this._description;
         this.$description.hidden = !this._description;
      }
      this._syncHeader();
      this._syncLabelling();
   }
   get description() { return this._description; }

   set icon(value) {
      this._iconName = typeof value === 'string' ? value : '';
      this._renderIcon();
   }
   get icon() { return this._iconName; }

   set tone(value) {
      this._tone = this._pick('tone', value);
      if (this.$dialog) this.$dialog.dataset.tone = this._tone;
      this._renderIcon();
   }
   get tone() { return this._tone; }

   set size(value) {
      this._size = this._pick('size', value);
      this.dataset.size = this._size;
      if (this.$dialog) this.$dialog.dataset.size = this._size;
   }
   get size() { return this._size; }

   set layout(value) {
      this._layout = this._pick('layout', value);
      this._applyLayout();
   }
   get layout() { return this._layout; }

   set side(value) {
      this._side = this._pick('side', value);
      this._applyLayout();
   }
   get side() { return this._side; }

   set mobileLayout(value) {
      this._mobileLayout = this._pick('mobileLayout', value ?? '');
      this._watchMedia();
      this._applyLayout();
   }
   get mobileLayout() { return this._mobileLayout; }

   set breakpoint(value) {
      const n = Number(value);
      this._breakpoint = Number.isFinite(n) && n > 0 ? n : 600;
      this._watchMedia();
      this._applyLayout();
   }
   get breakpoint() { return this._breakpoint; }

   set accent(value) {
      this._accent = value !== false;
      if (this.$dialog) this.$dialog.classList.toggle('slice-modal--plain', !this._accent);
   }
   get accent() { return this._accent; }

   set content(value) {
      this._content = value ?? null;
      this._renderContent();
   }
   get content() { return this._content; }

   set actions(value) {
      this._actions = Array.isArray(value) ? value : [];
      this._renderActions();
   }
   get actions() { return this._actions; }

   set actionsAlign(value) {
      this._actionsAlign = this._pick('actionsAlign', value);
      if (this.$footer) this.$footer.dataset.align = this._actionsAlign;
   }
   get actionsAlign() { return this._actionsAlign; }

   set dismissable(value) {
      this._dismissable = value !== false;
      if (this.$close) this.$close.hidden = !this._dismissable;
      this._syncHeader();
   }
   get dismissable() { return this._dismissable; }

   set closeOnBackdrop(value) { this._closeOnBackdrop = value !== false; }
   get closeOnBackdrop() { return this._closeOnBackdrop; }

   set closeOnEscape(value) { this._closeOnEscape = value !== false; }
   get closeOnEscape() { return this._closeOnEscape; }

   set closeLabel(value) {
      // 'Close' is the English default, not an override: keeping null lets the
      // built-in t('close') answer, so the label follows the translator.
      const text = typeof value === 'string' && value ? value : null;
      this._closeLabel = text === Modal.props.closeLabel.default ? null : text;
      this._syncCloseLabel();
   }
   get closeLabel() { return this._closeLabel ?? this._t('close'); }

   get texts() { return this._texts; }
   set texts(value) {
      this._texts = value && typeof value === 'object' ? { ...value } : {};
      this._syncCloseLabel();
   }

   set ariaLabel(value) {
      this._ariaLabel = typeof value === 'string' ? value : '';
      this._syncLabelling();
   }
   get ariaLabel() { return this._ariaLabel; }

   set initialFocus(value) { this._initialFocus = typeof value === 'string' ? value : ''; }
   get initialFocus() { return this._initialFocus; }

   set returnFocus(value) { this._returnFocus = value !== false; }
   get returnFocus() { return this._returnFocus; }

   set scrollLock(value) { this._scrollLockEnabled = value !== false; }
   get scrollLock() { return this._scrollLockEnabled; }

   set destroyOnClose(value) { this._destroyOnClose = value === true; }
   get destroyOnClose() { return this._destroyOnClose; }

   set width(value) {
      if (!this.$dialog) return;
      if (value) this.$dialog.style.setProperty('--modal-width', value);
      else this.$dialog.style.removeProperty('--modal-width');
   }

   set maxWidth(value) {
      if (!this.$dialog) return;
      if (value) this.$dialog.style.setProperty('--modal-max-width', value);
      else this.$dialog.style.removeProperty('--modal-max-width');
   }

   set draggable(value) {
      this._draggable = value === true;
      this.classList.toggle('is-draggable', this._draggable);
      this._syncDnD();
   }
   get draggable() { return this._draggable; }

   set resizable(value) {
      this._resizable = value === true;
      this.classList.toggle('is-resizable', this._resizable);
      this._syncDnD();
   }
   get resizable() { return this._resizable; }

   set customColor(value) {
      this._customColor = value || null;
      if (!this._customColor || !this.$dialog) return;
      if (this._customColor.background) this.$dialog.style.setProperty('--modal-bg', this._customColor.background);
      if (this._customColor.text) this.$dialog.style.setProperty('--modal-text', this._customColor.text);
      if (this._customColor.accent) this.$dialog.style.setProperty('--modal-accent', this._customColor.accent);
   }
   get customColor() { return this._customColor; }

   set onOpen(value) { this._onOpen = typeof value === 'function' ? value : null; }
   get onOpen() { return this._onOpen; }

   set onBeforeClose(value) { this._onBeforeClose = typeof value === 'function' ? value : null; }
   get onBeforeClose() { return this._onBeforeClose; }

   set onClose(value) { this._onClose = typeof value === 'function' ? value : null; }
   get onClose() { return this._onClose; }

   set snapPoints(value) {
      this._snapList = Array.isArray(value) ? value.filter((v) => v !== null && v !== undefined && v !== '') : [];
      if (this._snapIndex >= this._snapList.length) this._snapIndex = Math.max(0, this._snapList.length - 1);
      if (this.$dialog?.open) {
         if (this._hasSnapPoints()) this._applySnap(this._snapIndex, false);
         else if (!this._dndEnabled()) this.$dialog.style.height = '';
      }
   }
   get snapPoints() { return [...this._snapList]; }

   set initialSnap(value) {
      const n = Number(value);
      this._snapStart = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
   }
   get initialSnap() { return this._snapStart; }

   set onSnapChange(value) { this._snapHandler = typeof value === 'function' ? value : null; }
   get onSnapChange() { return this._snapHandler; }

   get currentSnap() { return this._snapIndex; }

   snapTo(index) {
      if (!this._hasSnapPoints()) return;
      this._applySnap(index, true);
   }

   // ── Public API ─────────────────────────────────────────────────

   showModal() {
      this._open = true;
      this.removeAttribute('open');
      if (!this.$dialog || !this.isConnected) return;
      // showModal() throws InvalidStateError if the dialog is already open.
      if (this.$dialog.open) return;

      const active = document.activeElement;
      this._returnTo = active && active !== document.body && !this.$dialog.contains(active) ? active : null;
      this._closeReason = null;
      this._cancelExit();
      this._applyLayout();

      // Lock scroll BEFORE showModal() so Chrome cannot scroll the page when
      // auto-focusing the dialog ("scroll the dialog into view" step).
      if (this._scrollLockEnabled) this._lockScroll();
      if (this._dndEnabled()) this._resetDnDLayout();
      if (this._hasSnapPoints()) this._applySnap(this._snapStart, false);
      this.$dialog.showModal();
      if (this.effectiveLayout === 'sheet') this._attachViewport();
      this._focusInitial();
      if (this._dndEnabled()) this._pinForDnD();
      if (this._onOpen) this._onOpen({ modal: this });
   }

   // Open and wait for the answer: resolves with { returnValue, reason } once
   // the modal closes, however it closes.
   show() {
      return new Promise((resolve) => {
         this._waiters.push(resolve);
         if (this.isConnected) this.showModal();
         else this._open = true;
      });
   }

   // Closes now, without asking onBeforeClose: a call from code is a decision
   // already made. Use requestClose() to go through the guard.
   close(returnValue) {
      this._open = false;
      if (!this.$dialog) return;
      // Closed from inside an Enter or Space keydown (Enter in a field that
      // submits): focus is about to go back to the opener, and the browser would
      // finish that same key press on it - "clicking" the button that opened
      // this modal and opening it again. Consume the key here.
      const key = this._keyInFlight;
      if (key && !key.defaultPrevented && (key.key === 'Enter' || key.key === ' ')) key.preventDefault();
      if (!this._closeReason) this._closeReason = 'api';
      if (this.$dialog.open) {
         if (returnValue !== undefined) this.$dialog.close(String(returnValue));
         else this.$dialog.close();
      }
      this._restoreScroll();
   }

   // The close path for anything a person did. Asks onBeforeClose first and
   // resolves with whether the modal actually closed.
   async requestClose(reason = 'api', returnValue) {
      if (!this.$dialog?.open || this._guarding) return false;
      if (this._onBeforeClose) {
         this._guarding = true;
         let allowed;
         try {
            const answer = await this._onBeforeClose({ reason, returnValue, modal: this });
            allowed = answer !== false;
         } catch (error) {
            slice.logger?.logError?.('Modal', 'onBeforeClose threw; keeping the modal open', error);
            allowed = false;
         } finally {
            this._guarding = false;
         }
         if (!allowed || !this.$dialog.open) return false;
      }
      this._closeReason = reason;
      this.close(returnValue);
      return true;
   }

   toggle(force) {
      const next = typeof force === 'boolean' ? force : !this._open;
      this.open = next;
   }

   appendBody(node) {
      if (node && this.$body) this.$body.appendChild(node);
   }

   appendFooter(node) {
      if (node && this.$footer) this.$footer.appendChild(node);
   }

   get bodyElement() { return this.$body; }
   get footerElement() { return this.$footer; }

   // ── Lifecycle ──────────────────────────────────────────────────

   async init() {
      this.$close.addEventListener('click', this._handleClose);
      this.$dialog.addEventListener('keydown', this._handleKeyDown);
      this.$dialog.addEventListener('keydown', this._trackKey, true);
      this.$dialog.addEventListener('cancel', this._handleCancel);
      this.$dialog.addEventListener('close', this._handleDialogClose);
      this.$dialog.addEventListener('click', this._handleBackdropClick);
      this.$dialog.addEventListener('pointerdown', this._handleDialogPointerDown);
      this.$dialog.addEventListener('pointerdown', this._handleSwipeStart);

      this._syncCloseLabel();
      // A language change repaints the ✕ name; open/closed is not touched.
      slice.translator?.watch?.(this, () => this._syncCloseLabel());

      this._inited = true;
      this._watchMedia();
      this._applyLayout();

      if (this._dndEnabled()) {
         this._dnd = await slice.build('DragDropService', { singleton: true });
         this._applyDnD();
      }

      if (this._open) {
         requestAnimationFrame(() => {
            if (this.isConnected && this._open) this.showModal();
         });
      }
   }

   disconnectedCallback() {
      // Listeners are added once in init() and are NOT re-added on reconnect, so
      // tearing them down here would break a detach/reattach cycle (e.g. the
      // router caches instances via innerHTML='' + appendChild without re-running
      // init()). Listener cleanup lives in beforeDestroy(). Here we only release
      // the scroll lock for teardown that never reaches beforeDestroy().
      this._restoreScroll();
   }

   beforeDestroy() {
      this._cancelExit();
      if (this.$dialog.open) {
         this._closeReason = this._closeReason || 'api';
         this.$dialog.close();
      }
      this._restoreScroll();
      this._settleWaiters({ returnValue: '', reason: 'destroy' });
      if (this._dnd) this._dnd.detach(this.$dialog);
      this._endSwipe(false);
      this._detachViewport();
      this._removeListeners();
      if (this._mq) {
         this._mq.removeEventListener('change', this._handleMedia);
         this._mq = null;
      }
      this._destroyNodes(this._actionNodes);
      this._actionNodes = [];
      // Whatever went into the body and footer (content, appendBody,
      // appendFooter: a Form, a Table, Buttons) was added after this modal was
      // built, so the controller's cascade does not know about it. The modal
      // owns it now: destroy it with the modal, or every one-off modal with a
      // Form inside leaks that Form.
      slice.controller.destroyByContainer(this.$body);
      slice.controller.destroyByContainer(this.$footer);
      if (this._iconEl) {
         slice.controller.destroyComponent(this._iconEl);
         this._iconEl = null;
      }
   }

   // ── Rendering ──────────────────────────────────────────────────

   _t(key) {
      return this._texts[key] ?? t(key);
   }

   // The ✕ names itself; the template ships the English word, the locale may not.
   _syncCloseLabel() {
      if (this.$close) this.$close.setAttribute('aria-label', this._t('close'));
   }

   // A header with nothing but the ✕ shrinks to a corner button, and with
   // nothing at all it disappears, so a content-only modal has no empty band.
   _syncHeader() {
      if (!this.$header) return;
      const hasText = !!(this._title || this._description);
      const hasIcon = !!this._effectiveIcon();
      const bare = !hasText && !hasIcon;
      this.$header.classList.toggle('is-bare', bare);
      this.$header.hidden = bare && !this._dismissable;
   }

   _syncLabelling() {
      const d = this.$dialog;
      if (!d) return;
      if (this._title) d.setAttribute('aria-labelledby', this.$title.id);
      else d.removeAttribute('aria-labelledby');
      if (this._ariaLabel && !this._title) d.setAttribute('aria-label', this._ariaLabel);
      else d.removeAttribute('aria-label');
      if (this._description) d.setAttribute('aria-describedby', this.$description.id);
      else d.removeAttribute('aria-describedby');
   }

   _effectiveIcon() {
      if (this._iconName === 'none') return '';
      return this._iconName || TONE_ICONS[this._tone] || '';
   }

   async _renderIcon() {
      if (!this.$icon) return;
      const name = this._effectiveIcon();
      this._syncHeader();
      const token = ++this._iconToken;
      if (!name) {
         this.$icon.hidden = true;
         if (this._iconEl) {
            slice.controller.destroyComponent(this._iconEl);
            this._iconEl.remove();
            this._iconEl = null;
         }
         return;
      }
      this.$icon.hidden = false;
      if (this._iconEl) {
         this._iconEl.name = name;
         return;
      }
      const el = await slice.build('Icon', { name, size: '20px' });
      if (!el) return;
      if (token !== this._iconToken || this._iconEl) {
         slice.controller.destroyComponent(el);
         if (this._iconEl && token === this._iconToken) this._iconEl.name = this._effectiveIcon();
         return;
      }
      this._iconEl = el;
      this.$icon.appendChild(el);
   }

   _renderContent() {
      if (!this.$body) return;
      for (const node of this._contentNodes) node.remove();
      this._contentNodes = [];
      const list = Array.isArray(this._content) ? this._content : [this._content];
      const anchor = this.$body.firstChild;
      for (const item of list) {
         if (item === null || item === undefined || item === false || item === '') continue;
         let node;
         if (item instanceof Node) {
            node = item;
         } else {
            node = document.createElement('p');
            node.className = 'slice-modal__text';
            node.textContent = String(item);
         }
         this.$body.insertBefore(node, anchor);
         this._contentNodes.push(node);
      }
   }

   async _renderActions() {
      if (!this.$footer) return;
      const token = ++this._actionsToken;
      const built = [];
      const own = [];
      for (const action of this._actions) {
         if (!action) continue;
         if (action instanceof Node) {
            built.push(action);
            continue;
         }
         if (typeof action !== 'object' || action.hidden) continue;
         const node = await this._buildAction(action);
         if (node) own.push(node);
         // A newer `actions` arrived while this one was building: drop ours.
         if (token !== this._actionsToken) {
            this._destroyNodes(own);
            return;
         }
         if (node) built.push(node);
      }
      this._destroyNodes(this._actionNodes.filter((n) => !built.includes(n)));
      for (const node of built) this.$footer.appendChild(node);
      this._actionNodes = built;
   }

   async _buildAction(action) {
      const { value, text, label, variant, icon, size, close, onClick, autofocus, disabled, className } = action;
      const caption = value ?? text ?? label ?? '';
      // An action with no handler is a "Cancel"/"OK" button: it closes. One
      // with a handler stays open unless it says `close`.
      const closes = close !== undefined ? close : typeof onClick !== 'function';
      const props = {
         value: String(caption),
         variant: variant || 'filled',
         onClick: async () => {
            if (button.disabled || button.$button?.disabled) return;
            let result;
            if (typeof onClick === 'function') result = await onClick({ modal: this, action });
            if (result === false || closes === false) return;
            const returnValue = closes === true ? String(action.returnValue ?? caption) : String(closes);
            await this.requestClose('action', returnValue);
         }
      };
      if (size) props.size = size;
      if (icon) props.icon = icon;
      if (className) props.className = className;
      if (disabled) props.disabled = true;
      const button = await slice.build('Button', props);
      if (!button) return null;
      button.classList.add('slice-modal__action');
      if (autofocus && button.$button) button.$button.setAttribute('autofocus', '');
      return button;
   }

   _destroyNodes(nodes) {
      for (const node of nodes) {
         if (!node) continue;
         if (node.sliceId && !this._actions.includes(node)) slice.controller.destroyComponent(node);
         node.remove();
      }
   }

   // ── Layout ─────────────────────────────────────────────────────

   _watchMedia() {
      if (!this._inited) return;
      if (this._mq) this._mq.removeEventListener('change', this._handleMedia);
      this._mq = null;
      if (!this._mobileLayout || typeof window.matchMedia !== 'function') return;
      this._mq = window.matchMedia(`(max-width: ${this._breakpoint}px)`);
      this._mq.addEventListener('change', this._handleMedia);
   }

   _handleMedia() {
      this._applyLayout();
   }

   get effectiveLayout() {
      if (this._mobileLayout && this._mq?.matches) return this._mobileLayout;
      return this._layout;
   }

   _applyLayout() {
      const d = this.$dialog;
      if (!d) return;
      const layout = this.effectiveLayout;
      const prev = d.dataset.layout;
      d.dataset.layout = layout;
      if (layout === 'drawer') d.dataset.side = this._side;
      else delete d.dataset.side;
      d.classList.toggle('is-swipeable', !!this._swipeDirection());
      if (prev && prev !== layout && this._inited) {
         // Drag and resize only make sense for a floating box.
         this._syncDnD();
         if (d.open && this._dndEnabled()) {
            this._resetDnDLayout();
            this._pinForDnD();
         } else if (!this._dndEnabled()) {
            this._resetDnDLayout();
         }
      }
   }

   _floats() {
      const layout = this.effectiveLayout;
      return layout === 'center' || layout === 'top';
   }

   // ── Focus ──────────────────────────────────────────────────────

   _focusInitial() {
      const d = this.$dialog;
      let target = null;
      if (this._initialFocus && this._initialFocus !== 'dialog') {
         if (this._initialFocus === 'first') {
            target = d.querySelector('button:not([disabled]):not([hidden]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
            if (target === this.$close && this._firstFocusableAfterClose()) target = this._firstFocusableAfterClose();
         } else {
            try { target = d.querySelector(this._initialFocus); } catch { target = null; }
         }
      } else if (this._initialFocus !== 'dialog') {
         target = d.querySelector('[autofocus]');
      }
      if (target && typeof target.focus === 'function') {
         target.focus({ preventScroll: true });
      } else if (document.activeElement === this.$close) {
         // The browser hands focus to the first focusable thing, which is the
         // ✕: it would open wearing a focus ring and invite an accidental
         // Enter. Start on the dialog itself; Tab reaches the ✕ next.
         this.$close.blur();
      }
      // A modal <dialog> only handles Escape while focus is inside it, and UA
      // auto-focus can land on the body. Claim focus explicitly.
      if (!d.contains(document.activeElement)) {
         if (!d.hasAttribute('tabindex')) d.setAttribute('tabindex', '-1');
         d.focus({ preventScroll: true });
      }
   }

   _firstFocusableAfterClose() {
      const all = this.$dialog.querySelectorAll('.slice-modal__body button:not([disabled]), .slice-modal__body [href], .slice-modal__body input:not([disabled]), .slice-modal__body select:not([disabled]), .slice-modal__body textarea:not([disabled]), .slice-modal__body [tabindex]:not([tabindex="-1"]), .slice-modal__footer button:not([disabled])');
      return all[0] || null;
   }

   _restoreFocus() {
      const target = this._returnTo;
      this._returnTo = null;
      if (!this._returnFocus || !target || !target.isConnected) return;
      const active = document.activeElement;
      if (active && active !== document.body && !this.$dialog.contains(active)) return;
      try { target.focus({ preventScroll: true }); } catch { /* not focusable any more */ }
   }

   // ── Scroll lock ────────────────────────────────────────────────

   // Shared with every overlay (shared/overlay/scrollLock.js): stacked modals
   // and a Lightbox over a modal hold one lock, released by the last to close.
   _lockScroll() {
      // Per instance, so the same modal never holds the lock twice
      // (e.g. showModal() + a stray init path).
      if (this._scrollLocked) return;
      this._scrollLocked = true;
      this._releaseScroll = lockScroll();
   }

   _restoreScroll() {
      // Idempotent: safe to call from every close path.
      if (!this._scrollLocked) return;
      this._scrollLocked = false;
      this._releaseScroll?.();
      this._releaseScroll = null;
   }

   // ── Drag & resize (DragDropService integration) ───────────────

   _dndEnabled() {
      return (this._draggable || this._resizable) && this._floats();
   }

   // (Re)wire the dialog with the DnD service from the current flags. Idempotent:
   // detach first so toggling never stacks duplicate resize-handle containers.
   _applyDnD() {
      if (!this._dnd || !this.$dialog) return;
      this._dnd.detach(this.$dialog);
      const on = this._dndEnabled();
      // A resizable modal must not be capped by the default max-width/height,
      // otherwise resizing wider/taller has no visible effect.
      this.$dialog.style.maxWidth = on && this._resizable ? 'none' : '';
      this.$dialog.style.maxHeight = on && this._resizable ? 'none' : '';
      if (!on) return;
      if (this._draggable) {
         this._dnd.makeDraggable(this.$dialog, {
            handle: '.slice-modal__header',
            ghost: false,
            freePosition: true,
            threshold: 4,        // a click on the header (e.g. the ✕) must not start a drag
            autoScroll: false,   // the background scroll is locked while a modal is open
         });
      }
      if (this._resizable) {
         this._dnd.makeResizable(this.$dialog, {
            handles: ['se', 'sw', 'ne', 'nw', 'e', 'w', 's', 'n'],
            minWidth: 280,
            minHeight: 140,
         });
      }
   }

   // From the draggable/resizable/layout setters: build the service on demand
   // when DnD becomes enabled after init(); detach when it is turned off.
   _syncDnD() {
      if (!this._inited) return;
      if (this._dndEnabled()) {
         if (this._dnd) {
            this._applyDnD();
         } else {
            slice.build('DragDropService', { singleton: true }).then((s) => {
               this._dnd = s;
               this._applyDnD();
            });
         }
      } else if (this._dnd) {
         this._applyDnD();
      }
   }

   // A modal opened with showModal() is UA-centred via margin:auto. Drag/resize
   // need real viewport coordinates, so pin it to fixed + explicit left/top.
   // offsetWidth/Height ignore the enter transform, so the measurement is stable.
   _pinForDnD() {
      const d = this.$dialog;
      const w = d.offsetWidth;
      const h = d.offsetHeight;
      const top = this.effectiveLayout === 'top'
         ? Math.min(window.innerHeight * 0.12, 120)
         : (window.innerHeight - h) / 2;
      d.style.position = 'fixed';
      d.style.margin = '0';
      d.style.left = Math.max(8, (window.innerWidth - w) / 2) + 'px';
      d.style.top = Math.max(8, top) + 'px';
   }

   // Clear drag/resize inline styles so each open starts from the default size.
   _resetDnDLayout() {
      const s = this.$dialog.style;
      s.position = '';
      s.left = '';
      s.top = '';
      s.right = '';
      s.bottom = '';
      s.margin = '';
      s.width = '';
      s.height = '';
      s.transform = '';
   }

   // ── Swipe to close (sheet, drawer) ─────────────────────────────

   get swipeToClose() { return this._swipeToClose !== false; }
   set swipeToClose(value) {
      this._swipeToClose = value !== false;
      this.$dialog?.classList.toggle('is-swipeable', !!this._swipeDirection());
   }

   /**
    * Where a swipe closes this modal: the edge it came from. null when it does
    * not (centred, top, fullscreen, or swipeToClose off).
    * @returns {{ axis: 'x' | 'y', sign: 1 | -1, anywhere: boolean } | null}
    */
   _swipeDirection() {
      if (this._swipeToClose === false) return null;
      const layout = this.effectiveLayout;
      if (layout === 'sheet') return { axis: 'y', sign: 1, anywhere: false };
      if (layout !== 'drawer') return null;
      switch (this._side) {
         case 'left': return { axis: 'x', sign: -1, anywhere: true };
         case 'top': return { axis: 'y', sign: -1, anywhere: false };
         case 'bottom': return { axis: 'y', sign: 1, anywhere: false };
         default: return { axis: 'x', sign: 1, anywhere: true };
      }
   }

   _handleSwipeStart(event) {
      const dir = this._swipeDirection();
      if (!dir || !this.$dialog.open) return;
      if (event.button !== undefined && event.button !== 0) return;
      if (event.target.closest('button, a, input, select, textarea, [role="button"], [contenteditable="true"]')) return;
      // Up and down (sheets, top / bottom drawers) compete with scrolling the
      // content: only from the handle or the header. Sideways (left / right
      // drawers) anywhere with a finger; with a mouse from the header, so
      // selecting text in the drawer is not a swipe.
      const fromBar = !!event.target.closest('.slice-modal__handle, .slice-modal__header');
      if (!fromBar && (!dir.anywhere || event.pointerType === 'mouse')) return;
      // From the bar with a mouse: no text selection, and no native drag of a
      // selection (which would cancel the pointer half-way through).
      if (fromBar && event.pointerType === 'mouse') event.preventDefault();
      const at = dir.axis === 'x' ? event.clientX : event.clientY;
      const snapMode = dir.axis === 'y' && dir.sign === 1 && this._hasSnapPoints();
      this._swipe = {
         id: event.pointerId,
         dir,
         snapMode,
         startHeight: snapMode ? this.$dialog.offsetHeight : 0,
         start: at,
         startCross: dir.axis === 'x' ? event.clientY : event.clientX,
         last: at,
         lastT: performance.now(),
         velocity: 0,
         dist: 0,
         // A sideways swipe waits until the finger clearly goes sideways: a
         // vertical move is the content scrolling, and lets go.
         locked: !dir.anywhere || fromBar,
      };
      if (this._swipe.locked) this.$dialog.classList.add('is-swiping');
      window.addEventListener('pointermove', this._handleSwipeMove);
      window.addEventListener('pointerup', this._handleSwipeEnd);
      window.addEventListener('pointercancel', this._handleSwipeEnd);
   }

   _handleSwipeMove(event) {
      const s = this._swipe;
      if (!s || event.pointerId !== s.id) return;
      const at = s.dir.axis === 'x' ? event.clientX : event.clientY;
      const cross = s.dir.axis === 'x' ? event.clientY : event.clientX;
      const along = (at - s.start) * s.dir.sign;
      if (!s.locked) {
         if (Math.abs(cross - s.startCross) > 10 && Math.abs(cross - s.startCross) > Math.abs(along)) {
            this._endSwipe(false);
            return;
         }
         if (along < 8) return;
         s.locked = true;
         this.$dialog.classList.add('is-swiping');
      }
      const now = performance.now();
      s.velocity = ((at - s.last) * s.dir.sign) / Math.max(1, now - s.lastT);
      s.last = at;
      s.lastT = now;

      if (s.snapMode) {
         const points = this._resolvedSnaps();
         const minPx = points[0].px;
         const maxPx = points[points.length - 1].px;
         const rawHeight = s.startHeight - (at - s.start);
         if (rawHeight >= minPx) {
            s.dist = 0;
            this.$dialog.style.height = `${Math.min(maxPx + 24, Math.round(rawHeight))}px`;
            this.$dialog.style.transform = '';
         } else {
            s.dist = minPx - rawHeight;
            this.$dialog.style.height = `${minPx}px`;
            this.$dialog.style.transform = `translateY(${Math.round(s.dist)}px)`;
         }
         return;
      }

      s.dist = Math.max(0, along);
      const offset = s.dist * s.dir.sign;
      this.$dialog.style.transform = s.dist
         ? (s.dir.axis === 'x' ? `translateX(${offset}px)` : `translateY(${offset}px)`)
         : '';
   }

   async _handleSwipeEnd(event) {
      const s = this._swipe;
      if (!s || (event && event.pointerId !== s.id)) return;
      if (s.snapMode) {
         const points = this._resolvedSnaps();
         const minPx = points[0].px;
         const curHeight = this.$dialog.offsetHeight;
         const isPointerUp = event?.type === 'pointerup';
         const dismiss = s.locked && isPointerUp && (
            s.dist > minPx * 0.3
            || (s.dist > 24 && s.velocity > 0.6)
         );
         this._endSwipe(true);
         if (dismiss && this._dismissable) {
            const closed = await this.requestClose('swipe');
            if (!closed) {
               this.$dialog.style.transform = '';
               this._applySnap(this._snapIndex, false);
            }
            return;
         }
         this.$dialog.style.transform = '';
         const curPos = points.findIndex((p) => p.index === this._snapIndex);
         let target;
         if (isPointerUp && s.velocity < -0.55 && curPos >= 0 && curPos < points.length - 1) {
            target = points[curPos + 1].index;
         } else if (isPointerUp && s.velocity > 0.55 && curPos > 0) {
            target = points[curPos - 1].index;
         } else {
            let best = points[0];
            let bestDiff = Math.abs(curHeight - best.px);
            for (let i = 1; i < points.length; i++) {
               const diff = Math.abs(curHeight - points[i].px);
               if (diff < bestDiff) {
                  best = points[i];
                  bestDiff = diff;
               }
            }
            target = best.index;
         }
         this._applySnap(target, true);
         return;
      }

      const size = (s.dir.axis === 'x' ? this.$dialog.offsetWidth : this.$dialog.offsetHeight) || 1;
      const dismiss = s.locked && event?.type === 'pointerup' && (s.dist > size * 0.3 || (s.dist > 24 && s.velocity > 0.6));
      this._endSwipe(true);
      if (dismiss && this._dismissable) {
         const closed = await this.requestClose('swipe');
         if (!closed) this.$dialog.style.transform = '';
      } else {
         this.$dialog.style.transform = '';
      }
   }

   // ── Sheet snap points & visualViewport keyboard offset ─────────

   _hasSnapPoints() {
      return this.effectiveLayout === 'sheet' && this._snapList.length > 0;
   }

   _resolveSnapPx(snap) {
      const vh = window.visualViewport?.height || window.innerHeight || 800;
      const cap = Math.round(vh * 0.94);
      let px = cap;
      if (typeof snap === 'number' && Number.isFinite(snap)) {
         px = snap > 0 && snap <= 1 ? Math.round(vh * snap) : Math.round(snap);
      } else if (typeof snap === 'string') {
         const trimmed = snap.trim();
         const num = parseFloat(trimmed);
         if (Number.isFinite(num)) {
            if (trimmed.endsWith('%') || trimmed.endsWith('vh') || trimmed.endsWith('dvh')) {
               px = Math.round(vh * (num / 100));
            } else {
               px = Math.round(num);
            }
         }
      }
      return Math.max(80, Math.min(cap, px));
   }

   _resolvedSnaps() {
      return this._snapList
         .map((value, index) => ({ index, value, px: this._resolveSnapPx(value) }))
         .sort((a, b) => a.px - b.px);
   }

   _applySnap(index, notify) {
      if (!this._snapList.length || !this.$dialog) return;
      const clamped = Math.max(0, Math.min(this._snapList.length - 1, Math.floor(Number(index) || 0)));
      const changed = clamped !== this._snapIndex;
      this._snapIndex = clamped;
      const value = this._snapList[clamped];
      const height = this._resolveSnapPx(value);
      this.$dialog.style.height = `${height}px`;
      if (notify && changed && this._snapHandler) {
         this._snapHandler({ index: clamped, value, height, modal: this });
      }
   }

   _attachViewport() {
      if (this._vvAttached || !window.visualViewport) return;
      this._vvAttached = true;
      window.visualViewport.addEventListener('resize', this._handleViewportResize);
      window.visualViewport.addEventListener('scroll', this._handleViewportResize);
      this._handleViewportResize();
   }

   _detachViewport() {
      if (this._vvAttached && window.visualViewport) {
         window.visualViewport.removeEventListener('resize', this._handleViewportResize);
         window.visualViewport.removeEventListener('scroll', this._handleViewportResize);
      }
      this._vvAttached = false;
      this.$dialog?.style.removeProperty('--modal-kb-offset');
   }

   _handleViewportResize() {
      if (!window.visualViewport || !this.$dialog) return;
      const kb = Math.max(0, Math.round(window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop));
      this.$dialog.style.setProperty('--modal-kb-offset', `${kb}px`);
   }

   _endSwipe(keepTransform) {
      window.removeEventListener('pointermove', this._handleSwipeMove);
      window.removeEventListener('pointerup', this._handleSwipeEnd);
      window.removeEventListener('pointercancel', this._handleSwipeEnd);
      this._swipe = null;
      if (!this.$dialog) return;
      this.$dialog.classList.remove('is-swiping');
      if (!keepTransform) this.$dialog.style.transform = '';
   }

   // ── Event handlers ─────────────────────────────────────────────

   _handleClose() {
      this.requestClose('close-button');
   }

   // Remembers the key being dispatched inside the dialog for the rest of this
   // task, so close() can tell it is running inside a key press.
   _trackKey(event) {
      this._keyInFlight = event;
      window.setTimeout(() => {
         if (this._keyInFlight === event) this._keyInFlight = null;
      }, 0);
   }

   _handleKeyDown(event) {
      if (event.key !== 'Escape') return;
      // Something inside (an open Select or DropDown) already used this Escape.
      if (event.defaultPrevented) return;
      // Handled here instead of by the browser, so onBeforeClose can run and a
      // non-dismissable modal stays put.
      event.preventDefault();
      if (this._dismissable && this._closeOnEscape) this.requestClose('escape');
   }

   // A close request the keydown did not see (the Android back gesture, or an
   // Escape pressed while focus was outside the dialog).
   _handleCancel(event) {
      event.preventDefault();
      if (this._dismissable && this._closeOnEscape) this.requestClose('escape');
   }

   _handleDialogClose() {
      this._open = false;
      // The native <dialog> fires 'close' on EVERY close path. Restoring scroll
      // here is the single source of truth so no path can leave the page locked.
      this._restoreScroll();
      this._endSwipe(false);
      this._detachViewport();
      const reason = this._closeReason || 'form';
      this._closeReason = null;
      const detail = { returnValue: this.$dialog.returnValue, reason };
      this._restoreFocus();
      if (typeof this._onClose === 'function') this._onClose(detail);
      this._settleWaiters(detail);
      this.dispatchEvent(new CustomEvent('modal-close', { detail, bubbles: true }));
      if (this._destroyOnClose) this._scheduleDestroy();
   }

   _settleWaiters(detail) {
      const waiters = this._waiters;
      this._waiters = [];
      for (const resolve of waiters) resolve(detail);
   }

   _scheduleDestroy() {
      this._cancelExit();
      this._exitTimer = window.setTimeout(() => {
         this._exitTimer = null;
         if (this._open) return;   // reopened in the meantime
         slice.controller.destroyComponent(this);
         this.remove();
      }, EXIT_MS);
   }

   _cancelExit() {
      if (this._exitTimer) {
         window.clearTimeout(this._exitTimer);
         this._exitTimer = null;
      }
   }

   _handleDialogPointerDown(event) {
      // Only a press that STARTS on the backdrop (the dialog element itself, not
      // its content) counts as an outside click, so a drag or a text selection
      // released outside never closes the modal.
      this._pressedOnBackdrop = event.target === this.$dialog;
   }

   _handleBackdropClick(event) {
      if (event.target !== this.$dialog || !this._pressedOnBackdrop) return;
      this._pressedOnBackdrop = false;
      if (!this._dismissable || !this._closeOnBackdrop) {
         // Say "no" visibly instead of ignoring the click.
         this.$dialog.classList.remove('is-refusing');
         void this.$dialog.offsetWidth;
         this.$dialog.classList.add('is-refusing');
         return;
      }
      this.requestClose('backdrop');
   }

   _removeListeners() {
      this.$close.removeEventListener('click', this._handleClose);
      this.$dialog.removeEventListener('keydown', this._handleKeyDown);
      this.$dialog.removeEventListener('keydown', this._trackKey, true);
      this.$dialog.removeEventListener('cancel', this._handleCancel);
      this.$dialog.removeEventListener('close', this._handleDialogClose);
      this.$dialog.removeEventListener('click', this._handleBackdropClick);
      this.$dialog.removeEventListener('pointerdown', this._handleDialogPointerDown);
      this.$dialog.removeEventListener('pointerdown', this._handleSwipeStart);
   }
}

customElements.define('slice-modal', Modal);