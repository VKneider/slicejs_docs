import { documentationRoutes, getAllRoutes, createTreeViewItems } from './documentationRoutes.js';
import docsIndex from './docsIndex.js';

const scrollContentToTop = () => {
   const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
   window.scrollTo({ top: 0, behavior });
};

export default class DocumentationPage extends HTMLElement {
   constructor(props) {
      super();
      slice.attachTemplate(this);

      slice.controller.setComponentProps(this, props);
      this.debuggerProps = [];
   }

   async init() {
      const titleByRoute = new Map(docsIndex.map(d => [d.route, d.title]));
      slice.router.afterEach((to) => {
        // The docs page owns titles only for docs routes; the router's
        // metadata titles must survive on /Playground, /about, /404, etc.
        if (!to.path.startsWith('/Documentation')) return;
        const title = titleByRoute.get(to.path) || 'Slice - Documentation';
        document.title = `${title} | Slice.js`;
      });

      // Usar la configuración de rutas centralizada
      const routesConfig = documentationRoutes;

      const currentTheme = () => slice.stylesManager?.themeManager?.currentTheme || 'DARK';
      const logoFor = (theme) => theme === 'LIGHT' ? '/images/slicejs-mark-light.svg' : '/images/slicejs-mark-accent.svg';

      const themeSelector = await slice.build('ThemeSelector');
      const navBar = await slice.build('Navbar', {
         position: 'fixed',
         variant: 'surface',
         brand: {
            src: logoFor(currentTheme()),
            text: 'Slice.js',
            path: '/',
            alt: 'Slice.js',
         },
         items: [
            { text: 'Home', path: '/' },
            { text: 'Documentation', path: '/Documentation' },
            { text: 'Components', href: 'https://components.slicejs.com', target: '_blank' },
         ],
         actions: [themeSelector],
      });

      const syncNavLogo = (themeName) => {
         const img = navBar.querySelector('.slice_nav_brand_img, .logo_container img');
         if (img) {
            img.src = logoFor(themeName || currentTheme());
            img.width = 24;
            img.height = 28;
         }
      };
      syncNavLogo();

      this._onThemeChanged = (event) => {
         syncNavLogo(event?.detail?.themeName || event?.theme);
      };
      document.addEventListener('themeChanged', this._onThemeChanged);
      this._themeSub = slice.events?.subscribe?.('theme:change', (payload) => {
         syncNavLogo(payload?.theme || payload?.themeName);
      }, { component: this });


      // Obtener todas las rutas planas para el MultiRoute
      const multiRouteItems = getAllRoutes(routesConfig);

      // Asegurarse que la ruta por defecto esté incluida
      if (!multiRouteItems.some(route => route.path === routesConfig.defaultRoute.path)) {
         multiRouteItems.push(routesConfig.defaultRoute);
      }

      console.log('MultiRoute items:', multiRouteItems);

      // Crear el MultiRoute con todas las rutas
      const VisualComponentsMultiRoute = await slice.build('MultiRoute', {
         routes: multiRouteItems
      });

      // Crear el TreeView con la estructura jerárquica
      const treeviewItems = createTreeViewItems(routesConfig);
      const treeview = await slice.build('TreeView', {
         items: treeviewItems,
         activePath: slice.path,
         followRoute: true,
         preserveScroll: true,
         stateKey: 'docs-nav',
         size: 'sm',
         indicator: 'tint',
         ariaLabel: 'Documentation',
         onClick: async (row) => {
            if (!row?.path) return;

            await slice.router.navigate(row.path);
            scrollContentToTop();
            if (typeof mainMenu.handleCloseMenu === 'function') {
               mainMenu.handleCloseMenu();
            }
         },
      });

      const searchInput = await slice.build('InputSearchDocs', {
         docsIndex,
         maxResults: 10,
         onSelect: async (item) => {
            if (!item?.route) return;
            await slice.router.navigate(item.route);
            if (typeof mainMenu.handleCloseMenu === 'function') {
               mainMenu.handleCloseMenu();
            }
         }
      });

      const mainMenu = await slice.build('MainMenu', {});
      mainMenu.add(searchInput);
      mainMenu.setMenuTree(treeview);

      const myNavigation = await slice.build('MyNavigation', {
         page: VisualComponentsMultiRoute,
      });

      const layOut = await slice.build('Layout', {
         view: VisualComponentsMultiRoute,
      });

      layOut.onLayOut(mainMenu);
      layOut.onLayOut(navBar);
      layOut.onLayOut(myNavigation);

      if (window.location.pathname === '/Documentation') {
         await VisualComponentsMultiRoute.renderIfCurrentRoute();
      }

      this.appendChild(layOut);
   }

   beforeDestroy() {
      if (this._onThemeChanged) {
         document.removeEventListener('themeChanged', this._onThemeChanged);
         this._onThemeChanged = null;
      }
   }
}

customElements.define('slice-documentation-page', DocumentationPage);
