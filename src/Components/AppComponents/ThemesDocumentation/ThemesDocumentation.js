export default class ThemesDocumentation extends HTMLElement {
   constructor(props) {
      super();
      slice.attachTemplate(this);

      slice.controller.setComponentProps(this, props);
      this.debuggerProps = [];
   }

   async init() {
      const themeConfigExample = await slice.build('CodeVisualizer', {
         language: 'json',
         value: `{
  "themeManager": {
    "enabled": true,
    "defaultTheme": "Slice",
    "saveThemeLocally": true,
    "useBrowserTheme": false
  }
}`
      });
      this.querySelector('.theme-config-example').appendChild(themeConfigExample);

      const themeApplyExample = await slice.build('CodeVisualizer', {
         language: 'javascript',
         value: `// Switch theme at runtime (persists when saveThemeLocally is true)
await slice.setTheme('Dark');

// Read the active theme name (null when themeManager is disabled)
const currentTheme = slice.theme;

// React to theme changes via EventManager
slice.events.bind(this).subscribe('theme:change', ({ theme, previous }) => {
   slice.logger.info('ThemeToggle', \`Switched \${previous} -> \${theme}\`);
});

// Follow live OS prefers-color-scheme changes
const stopWatching = slice.stylesManager.themeManager.watchSystemTheme();

// Toggle button using the modern onClick prop
const themeToggleButton = await slice.build('Button', {
   value: 'Toggle Theme',
   onClick: async () => {
      await slice.setTheme(slice.theme === 'Dark' ? 'Light' : 'Dark');
   }
});`
      });
      this.querySelector('.theme-apply-example').appendChild(themeApplyExample);

      const cssVarsExample = await slice.build('CodeVisualizer', {
         language: 'css',
         value: `:root {
  /* Tier 1 — System tokens */
  --slice-brand: #0066ff;
  --slice-surface-0: #ffffff;
  --slice-surface-1: #f8fafc;
  --slice-border-default: #e2e8f0;
  --slice-text-primary: #0f172a;
  --slice-text-secondary: #475569;
  --slice-density: 1;

  /* Tier 2 — Family tokens */
  --slice-field-height: 2.5rem;
  --slice-field-radius: 0.5rem;
  --slice-action-radius: 0.5rem;
  --slice-overlay-bg: rgba(15, 23, 42, 0.5);

  /* Legacy compatibility tokens */
  --primary-color: var(--slice-brand);
  --primary-background-color: var(--slice-surface-0);
  --font-primary-color: var(--slice-text-primary);
}`
      });
      this.querySelector('.css-vars-example').appendChild(cssVarsExample);

      const customThemeExample = await slice.build('CodeVisualizer', {
         language: 'css',
         value: `/* src/public/Themes/MyCustomTheme.css */
:root {
  --slice-brand: #9333ea;
  --slice-surface-0: #fefbff;
  --slice-surface-1: #f5f0ff;
  --slice-border-default: #e9d5ff;
  --slice-text-primary: #1a0b2e;
  --slice-text-secondary: #6b46c1;

  --primary-color: var(--slice-brand);
  --primary-background-color: var(--slice-surface-0);
  --secondary-color: #10b981;
  --font-primary-color: var(--slice-text-primary);
  --font-secondary-color: var(--slice-text-secondary);
}`
      });
      this.querySelector('.custom-theme-example').appendChild(customThemeExample);

      const themeGrid = await slice.build('Grid', {
         columns: 3,
         rows: 1
      });

      const createThemeSample = async (themeName, primaryColor, bgColor, textColor) => {
         const sample = document.createElement('div');
         sample.classList.add('theme-sample');
         sample.style.backgroundColor = bgColor;
         sample.style.color = textColor;
         sample.style.borderColor = primaryColor;

         const title = document.createElement('h3');
         title.textContent = themeName;

         const button = await slice.build('Button', {
            value: `Preview ${themeName}`,
            customColor: {
               button: primaryColor,
               label: '#ffffff'
            },
            onClick: async () => {
               await slice.setTheme(themeName);
            }
         });

         sample.appendChild(title);
         sample.appendChild(button);
         return sample;
      };

      const sliceSample = await createThemeSample('Slice', '#7C3AED', '#F8F7FF', '#1E1B4B');
      const lightSample = await createThemeSample('Light', '#2563EB', '#FFFFFF', '#0F172A');
      const darkSample = await createThemeSample('Dark', '#8B5CF6', '#0F172A', '#F8FAFC');

      await themeGrid.setItem(sliceSample);
      await themeGrid.setItem(lightSample);
      await themeGrid.setItem(darkSample);

      this.querySelector('.theme-samples').appendChild(themeGrid);
   }
}

customElements.define('slice-themesdocumentation', ThemesDocumentation);
