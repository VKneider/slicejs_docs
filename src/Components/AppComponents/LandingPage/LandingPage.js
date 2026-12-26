export default class LandingPage extends HTMLElement {
   constructor(props) {
      super();
      slice.attachTemplate(this);
      slice.controller.setComponentProps(this, props);
      this.debuggerProps = [];
   }

   async init() {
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
            { text: 'Documentation', path: '/Documentation' },
            { text: 'Components', href: 'https://components.slicejs.com', target: '_blank' },
            { text: 'CLI', path: '/Documentation/CLI' },
            { text: 'MCP', path: '/Documentation/Slice-MCP' },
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

      const divView = document.createElement('div');
      divView.classList.add('landing_page');

      const landingMenu = await slice.build('LandingMenu', {});
      divView.appendChild(landingMenu);

      const layOut = await slice.build('Layout', {
         layout: navBar,
         view: divView,
      });

      this.appendChild(layOut);
   }

   beforeDestroy() {
      if (this._onThemeChanged) {
         document.removeEventListener('themeChanged', this._onThemeChanged);
         this._onThemeChanged = null;
      }
   }
}

customElements.define('slice-landingpage', LandingPage);
