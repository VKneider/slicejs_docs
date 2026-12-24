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
  /* Tier 1 — Required color tokens */
  --primary-color: #2563eb;
  --primary-color-rgb: 37, 99, 235;
  --primary-background-color: #ffffff;
  --secondary-background-color: #f8fafc;
  --font-primary-color: #0f172a;
  --font-secondary-color: #475569;

  /* Tier 1 — System structural tokens (--slice-*) */
  --slice-surface: var(--primary-background-color);
  --slice-surface-raised: var(--secondary-background-color);
  --slice-border-color: rgba(var(--primary-color-rgb), 0.16);
  --slice-radius-md: 8px;
  --slice-density: 1;
  --slice-control-height-md: calc(2.5rem * var(--slice-density));

  /* Tier 2 — Family tokens */
  --slice-field-shadow: none;
  --slice-action-border-color: transparent;
  --slice-action-shadow: none;
}`
      });
      this.querySelector('.css-vars-example').appendChild(cssVarsExample);

      const customThemeExample = await slice.build('CodeVisualizer', {
         language: 'css',
         value: `/* src/public/Themes/MyCustomTheme.css */
/* Base structural tokens live in sliceStyles.css; override colors and any --slice-* token here. */
:root {
  --primary-color: #9333ea;
  --primary-color-rgb: 147, 51, 234;
  --primary-background-color: #fefbff;
  --primary-color-contrast: #ffffff;
  --primary-color-shade: #7c3aed;

  --secondary-color: #10b981;
  --secondary-background-color: #f5f0ff;
  --secondary-color-contrast: #ffffff;
  --tertiary-background-color: #ede9fe;

  --font-primary-color: #1a0b2e;
  --font-secondary-color: #6b46c1;

  --success-color: #059669;
  --warning-color: #f59e0b;
  --danger-color: #dc2626;
  --medium-color: #94a3b8;
  --disabled-color: #e2e8f0;

  /* Optional structural skin overrides */
  --slice-surface-raised: #ffffff;
  --slice-radius-md: 10px;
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
