// Marquee-only visual snapshots. Never clone autonomous custom elements: their
// constructors would run again. Copies contain inert native presentation nodes.
const UNSUPPORTED = 'a[href],button,input,select,textarea,summary,iframe,video,audio,canvas,object,embed,script,style,link,[contenteditable]:not([contenteditable="false"]),[tabindex]:not([tabindex="-1"]),[role="button"],svg [id],svg use,svg image,svg foreignObject,svg animate,svg animateTransform,svg animateMotion';

export function needsStaticView(root) {
   if (root.matches?.(UNSUPPORTED) || root.querySelector?.(UNSUPPORTED)) return true;
   return [root, ...root.querySelectorAll('*')].some(node => node.shadowRoot || (node.localName.includes('-') && !node.sliceId));
}

function freezeStyle(source, target, pseudo = null) {
   const style = getComputedStyle(source, pseudo);
   target.style.cssText = [...style].map(name => `${name}:${style.getPropertyValue(name)};`).join('');
   target.style.setProperty('animation', 'none', 'important');
   target.style.setProperty('transition', 'none', 'important');
   target.style.setProperty('pointer-events', 'none', 'important');
   target.style.setProperty('view-transition-name', 'none');
   target.style.setProperty('anchor-name', 'none');
   return style;
}

function pseudoCopy(source, name) {
   const style = getComputedStyle(source, name);
   const value = style.content;
   if (!value || value === 'none' || value === 'normal' || !/^['"]/.test(value)) return null;
   const span = document.createElement('span');
   freezeStyle(source, span, name);
   try { span.textContent = JSON.parse(value); } catch { span.textContent = value.slice(1, -1); }
   return span;
}

export function visualCopy(source) {
   if (source.nodeType === Node.TEXT_NODE) return document.createTextNode(source.textContent);
   if (!(source instanceof Element)) return null;
   if (source.matches('script,style,link')) return null;
   const svg = source.namespaceURI === 'http://www.w3.org/2000/svg';
   const tag = source.localName.includes('-') || source.hasAttribute('is') ? 'div' : source.localName;
   const copy = svg ? document.createElementNS(source.namespaceURI, tag) : document.createElement(tag);
   // SVG paths need geometric attributes; references/IDs use the static fallback.
   if (svg) for (const attribute of source.attributes) {
      if (!/^(?:id|on|aria-|data-)/i.test(attribute.name) && !attribute.name.includes('href')) copy.setAttribute(attribute.name, attribute.value);
   }
   freezeStyle(source, copy);
   if (source instanceof HTMLImageElement) {
      copy.src = source.currentSrc || source.src; copy.alt = ''; copy.decoding = 'async';
   } else {
      const before = !svg && pseudoCopy(source, '::before'); if (before) copy.append(before);
      for (const child of source.childNodes) { const node = visualCopy(child); if (node) copy.append(node); }
      const after = !svg && pseudoCopy(source, '::after'); if (after) copy.append(after);
   }
   return copy;
}
