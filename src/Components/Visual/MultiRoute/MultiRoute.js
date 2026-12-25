export default class MultiRoute extends HTMLElement {
   constructor(props) {
      super();
      this.props = props;
      this.renderedComponents = new Map(); // Cache para componentes renderizados
   }

   _resolveRoutes() {
      if (Array.isArray(this.props?.routes)) {
         return this.props.routes;
      }
      if (typeof this.props?.parentPath === 'string' && typeof slice?.router?.getChildRoutes === 'function') {
         const derived = slice.router.getChildRoutes(this.props.parentPath);
         this.props.routes = derived;
         return derived;
      }
      return null;
   }

   init() {
      const routes = this._resolveRoutes();
      if (!routes || !Array.isArray(routes)) {
         slice.logger.logError('MultiRoute', 'No valid routes array or parentPath provided in props.');
         return;
      }
      // NOTE: MultiRoute does NOT register its routes in the Router. `routes.js` is the single
      // source of truth for what the Router knows. Pass `parentPath` to derive child routes
      // directly from `routes.js` (`children: [...]`), or pass an explicit `routes` array
      // matching paths already declared in `routes.js`.
   }

   /**
    * Encuentra una ruta que coincida con el path actual
    * Soporta rutas estáticas y dinámicas con parámetros ${param}
    */
   matchRoute(currentPath) {
      const routes = this._resolveRoutes();
      if (!Array.isArray(routes) || routes.length === 0) {
         return { route: null, params: {} };
      }

      // Normalize trailing slash so '/about/' behaves like '/about' (keep root '/').
      currentPath = currentPath.length > 1 ? currentPath.replace(/\/+$/, '') : currentPath;

      // 1. Match exacto, case-insensitive ('/About' coincide con '/about')
      const lowerPath = currentPath.toLowerCase();
      const exactMatch = routes.find(
         (route) => (route.path.length > 1 ? route.path.replace(/\/+$/, '') : route.path).toLowerCase() === lowerPath
      );
      if (exactMatch) {
         return { route: exactMatch, params: {} };
      }

      // 2. Si no hay match exacto, buscar rutas dinámicas
      for (const route of routes) {
         if (route.path.includes('${')) {
            const { regex, paramNames } = this.compilePathPattern(route.path);
            const match = currentPath.match(regex);
            
            if (match) {
               // Extraer parámetros de la URL
               const params = {};
               paramNames.forEach((name, i) => {
                  params[name] = match[i + 1];
               });
               
               return { route, params };
            }
         }
      }

      // 3. No se encontró ninguna ruta
      return { route: null, params: {} };
   }

   /**
    * Convierte un patrón de ruta con ${param} en una expresión regular
    * Ejemplo: "/user/${id}" -> /^\/user\/([^/]+)$/
    */
   compilePathPattern(pattern) {
      const paramNames = [];
      const regexPattern = '^' + pattern.replace(/\$\{([^}]+)\}/g, (_, paramName) => {
         paramNames.push(paramName);
         return '([^/]+)'; // Captura cualquier caracter excepto /
      }) + '$';

      return {
         // 'i': case-insensitive path matching. Captured param values keep their original case.
         regex: new RegExp(regexPattern, 'i'),
         paramNames
      };
   }

   _swapContent(node) {
      if (this.children.length === 1 && this.firstElementChild === node) {
         return;
      }
      if (typeof this.replaceChildren === 'function') {
         this.replaceChildren(node);
         return;
      }
      this.innerHTML = '';
      this.appendChild(node);
   }

   async render() {
      const routePath = slice.path;
      const { route: routeMatch, params } = this.matchRoute(routePath);

      if (routeMatch) {
         const { component, metadata } = routeMatch;
         const nextMetadata = metadata || {};

         if (this.renderedComponents.has(component)) {
            const cachedComponent = this.renderedComponents.get(component);

            // Actualizar props del componente cacheado (legacy this.props + Pattern A static props)
            if (cachedComponent.props) {
               cachedComponent.props = {
                  ...cachedComponent.props,
                  params: params,
                  metadata: nextMetadata // ✅ Incluir metadata
               };
            }

            const declaredProps = cachedComponent.constructor?.props;
            if (declaredProps && typeof declaredProps === 'object') {
               const patch = {};
               if (Object.prototype.hasOwnProperty.call(declaredProps, 'params')) {
                  patch.params = params;
               }
               if (Object.prototype.hasOwnProperty.call(declaredProps, 'metadata')) {
                  patch.metadata = nextMetadata;
               }
               if (Object.keys(patch).length > 0) {
                  if (typeof slice.setComponentProps === 'function') {
                     slice.setComponentProps(cachedComponent, patch);
                  } else if (typeof slice.controller?.setComponentProps === 'function') {
                     slice.controller.setComponentProps(cachedComponent, patch);
                  }
               }
            }

            // Ejecutar update() manteniendo la vista actual en pantalla (sin frames en blanco)
            if (cachedComponent.update) {
               await cachedComponent.update();
            }

            this._swapContent(cachedComponent);
         } else {
            if (!slice.controller.componentCategories.has(component)) {
               slice.logger.logError(`${this.sliceId}`, `Component ${component} not found`);
               return;
            }

            // Crear el componente con los parámetros y metadata de la ruta
            const buildOptions = routeMatch.errorComponent
               ? { fallback: routeMatch.errorComponent, boundary: this }
               : undefined;
            const newComponent = buildOptions
               ? await slice.build(component, { params: params, metadata: nextMetadata }, buildOptions)
               : await slice.build(component, { params: params, metadata: nextMetadata });

            if (!newComponent) {
               return;
            }
            
            this._swapContent(newComponent);
            this.renderedComponents.set(component, newComponent);
            // Mark as intentionally cached so the dev LeakInspector does not flag it
            // while it sits detached from the DOM between section changes.
            newComponent.__sliceCached = true;
         }

         // Emitir evento personalizado cuando el renderizado está completo
         this.dispatchEvent(new CustomEvent('route-rendered', {
            bubbles: true,
            detail: { 
               component, 
               path: routePath,
               params: params,
               metadata: nextMetadata // ✅ Incluir metadata en el evento
            }
         }));
      } else {
         // Nothing matched: show the `fallback` component when one was given
         // (the docs shell passes NotFound), otherwise leave the slot empty.
         await this.renderFallback();
      }
   }

   /**
    * Renders `props.fallback` for a path no route claims. Without a fallback the
    * slot is cleared, which is what a router with nothing to say has always done.
    * The instance is kept so moving between bad URLs does not rebuild it.
    */
   async renderFallback() {
      const fallbackName = this.props?.fallback;
      if (!fallbackName) {
         this.innerHTML = '';
         return false;
      }

      if (!this._fallbackComponent?.isConnected) {
         this._fallbackComponent = await slice.build(fallbackName, {});
      }

      this._swapContent(this._fallbackComponent);
      return true;
   }

   async renderIfCurrentRoute() {
      const routePath = slice.path;
      const { route: routeMatch } = this.matchRoute(routePath);

      if (routeMatch) {
         await this.render();
         return true;
      }

      if (this.props?.fallback) {
         await this.render();
         return true;
      }

      return false;
   }

   removeComponent() {
      const routePath = slice.path;
      const { route: routeMatch } = this.matchRoute(routePath);

      if (routeMatch) {
         const { component } = routeMatch;
         const cached = this.renderedComponents.get(component);
         if (cached) cached.__sliceCached = false;
         this.renderedComponents.delete(component);
         this.innerHTML = '';
      }
   }

   /**
    * Cleanup cuando el componente se destruye.
    *
    * Named beforeDestroy, NOT destroy: the framework only ever calls
    * `beforeDestroy()`, so a method called `destroy()` never runs.
    */
   beforeDestroy() {
      this.renderedComponents.forEach((cached) => { cached.__sliceCached = false; });
      this.renderedComponents.clear();
      this.innerHTML = '';
   }
}

customElements.define('slice-multi-route', MultiRoute);
