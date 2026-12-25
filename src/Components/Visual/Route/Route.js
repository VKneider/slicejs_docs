export default class Route extends HTMLElement {
   constructor(props) {
      super();
      this.props = props;
      this.rendered = false;
   }

   init() {
      if (!this.props.path) {
         this.props.path = ' ';
      }

      // Derive missing component/metadata/errorComponent from routes.js (Router's pathToRouteMap).
      const routeEntry = slice.router?.pathToRouteMap?.get(this.props.path);
      if (!this.props.component) {
         this.props.component = routeEntry?.component || ' ';
      }
      if (!this.props.metadata && routeEntry?.metadata) {
         this.props.metadata = routeEntry.metadata;
      }
      if (!this.props.errorComponent && routeEntry?.errorComponent) {
         this.props.errorComponent = routeEntry.errorComponent;
      }
      // NOTE: Route does NOT register itself in the Router. `routes.js` is the single source of
      // truth for what the Router knows. The Router resolves the URL on first load / refresh /
      // deep-link BEFORE this component mounts, so a path that only lived in a Route would 404
      // on a direct load. Declare every path in `routes.js`.
   }

   get path() {
      return this.props.path;
   }

   set path(value) {
      this.props.path = value;
   }

   get component() {
      return this.props.component;
   }

   set component(value) {
      this.props.component = value;
   }

   /**
    * Verifica si el path actual coincide con el path del Route
    * Soporta rutas estáticas y dinámicas con parámetros ${param}
    */
   matchesCurrentPath() {
      // Normalize trailing slash so '/about/' behaves like '/about' (keep root '/').
      const raw = slice.path;
      const currentPath = raw.length > 1 ? raw.replace(/\/+$/, '') : raw;
      const routePath = this.props.path.length > 1 ? this.props.path.replace(/\/+$/, '') : this.props.path;

      // 1. Match exacto, case-insensitive ('/About' coincide con '/about')
      if (routePath.toLowerCase() === currentPath.toLowerCase()) {
         return { matches: true, params: {} };
      }

      // 2. Si la ruta tiene parámetros dinámicos ${param}
      if (this.props.path.includes('${')) {
         const { regex, paramNames } = this.compilePathPattern(this.props.path);
         const match = currentPath.match(regex);
         
         if (match) {
            // Extraer parámetros de la URL
            const params = {};
            paramNames.forEach((name, i) => {
               params[name] = match[i + 1];
            });
            
            return { matches: true, params };
         }
      }

      return { matches: false, params: {} };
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

   _refreshCachedProps(cachedComponent, params, metadata) {
      if (cachedComponent.props) {
         cachedComponent.props = {
            ...cachedComponent.props,
            params: params,
            metadata: metadata
         };
      }

      const declaredProps = cachedComponent.constructor?.props;
      if (declaredProps && typeof declaredProps === 'object') {
         const patch = {};
         if (Object.prototype.hasOwnProperty.call(declaredProps, 'params')) {
            patch.params = params;
         }
         if (Object.prototype.hasOwnProperty.call(declaredProps, 'metadata')) {
            patch.metadata = metadata;
         }
         if (Object.keys(patch).length > 0) {
            if (typeof slice.setComponentProps === 'function') {
               slice.setComponentProps(cachedComponent, patch);
            } else if (typeof slice.controller?.setComponentProps === 'function') {
               slice.controller.setComponentProps(cachedComponent, patch);
            }
         }
      }
   }

   async render(params = {}) {
      const metadata = this.props.metadata || {};

      if (Route.componentCache[this.props.component]) {
         const cachedComponent = Route.componentCache[this.props.component];
         this._refreshCachedProps(cachedComponent, params, metadata);

         // Keep the current view mounted while awaiting update() to prevent blank-frame flicker.
         if (cachedComponent.update) {
            await cachedComponent.update();
         }

         this._swapContent(cachedComponent);
      } else {
         if (!this.props.component) {
            return;
         }

         if (!slice.controller.componentCategories.has(this.props.component)) {
            slice.logger.logError(`${this.sliceId}`, `Component ${this.props.component} not found`);
            return;
         }

         // Crear el componente con los parámetros y metadata de la ruta
         const buildOptions = this.props.errorComponent
            ? { fallback: this.props.errorComponent, boundary: this }
            : undefined;
         const component = buildOptions
            ? await slice.build(
                 this.props.component,
                 { sliceId: this.props.component, params: params, metadata: metadata },
                 buildOptions
              )
            : await slice.build(this.props.component, {
                 sliceId: this.props.component,
                 params: params,
                 metadata: metadata
              });

         if (!component) {
            return;
         }

         this._swapContent(component);
         Route.componentCache[this.props.component] = component;
         // Mark as intentionally cached so the dev LeakInspector does not flag it
         // when it sits detached from the DOM between route changes.
         component.__sliceCached = true;
      }
      this.rendered = true;
   }

   async renderIfCurrentRoute() {
      const { matches, params } = this.matchesCurrentPath();
      
      if (matches) {
         if (this.rendered) {
            if (Route.componentCache[this.props.component]) {
               const cachedComponent = Route.componentCache[this.props.component];
               this._refreshCachedProps(cachedComponent, params, this.props.metadata || {});

               if (cachedComponent.update) {
                  await cachedComponent.update();
               }
               this._swapContent(cachedComponent);
               return true;
            }
         }
         await this.render(params);
         return true;
      }
      return false;
   }

   removeComponent() {
      const cached = Route.componentCache[this.props.component];
      if (cached) {
         // No longer cached — clear the marker so a genuine post-removal leak is caught.
         cached.__sliceCached = false;
      }
      delete Route.componentCache[this.props.component];
      this.innerHTML = '';
      this.rendered = false;
   }

   /**
    * Cleanup cuando el componente se destruye.
    *
    * Named beforeDestroy, NOT destroy: the framework only ever calls
    * `beforeDestroy()`, so a method called `destroy()` is dead code that reads
    * like it works. Because `Route.componentCache` is a module-level object,
    * never clearing it leaked the cached child out of the registry entirely.
    */
   beforeDestroy() {
      this.removeComponent();
   }
}

Route.componentCache = {};

customElements.define('slice-route', Route);