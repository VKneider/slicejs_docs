export default class LoggerDocumentation extends HTMLElement {
  constructor(props) {
    super();
    slice.attachTemplate(this);
    slice.controller.setComponentProps(this, props);
    this.debuggerProps = [];
    this._contentClick = null;
  }

  async init() {
    this.markdownPath = "logger.md";
    this.markdownContent = "---\ntitle: Logger\nroute: /Documentation/Structural/Logger\nnavLabel: Logger\nsection: Tooling\ngroup: ''\norder: 60\ndescription: Structured logging and filters for Slice.js.\ncomponent: LoggerDocumentation\ntags: [logger, diagnostics, debugging]\n---\n\n# Logger\n\n## Overview\nLogger collects structured logs and routes them to configured outputs (console, custom transports, and the optional `LogViewer` panel). It supports structured `meta` payloads, component-scoped loggers (`scope`/`child`), timing helpers (`time`/`timeEnd`), pluggable transports (`addTransport`), and redacted JSON/text log exports (`exportLogs`).\n\n## Enable\n```json title=\"sliceConfig.json\"\n{\n  \"logger\": {\n    \"enabled\": true,\n    \"showLogs\": {\n      \"console\": { \"error\": true, \"warning\": true, \"info\": true }\n    }\n  }\n}\n```\n\n## Logger UI (Optional)\nYou can enable the LogViewer debug panel with a keyboard shortcut.\n\n```json title=\"sliceConfig.json\"\n{\n  \"logger\": {\n    \"enabled\": true,\n    \"ui\": {\n      \"enabled\": true,\n      \"shortcut\": \"alt+shift+l\"\n    }\n  }\n}\n```\n\nThe panel shows a live, scrollable feed of all logs with level/component filtering, a search input (matching message, component, route, and `meta`), expandable structured `meta` JSON blocks, selectable text/stack traces, a **Copy JSON** button (calling `slice.logger.exportLogs({ format: 'json' })` with automatic secret redaction), and separate minimize/close buttons. It is built with the same `--si-*` tokens as the other debugger panels, is dev-only (skipped automatically when `slice.isProduction()` is true), and only subscribes to live logs while open (rAF-batched while preserving expanded error stacks and reading scroll position).\n\n## API Reference\n| Method | Signature | Notes |\n| --- | --- | --- |\n| `error` | `(sliceId, message, errorOrMeta?, meta?)` | Log an error with optional `Error`, structured `meta`, or both. |\n| `warn` | `(sliceId, message, errorOrMeta?, meta?)` | Log a warning with optional `Error` and/or structured `meta`. |\n| `info` | `(sliceId, message, errorOrMeta?, meta?)` | Log info with optional structured `meta`. |\n| `debug` | `(sliceId, message, errorOrMeta?, meta?)` | Log debug detail with optional structured `meta`. |\n| `scope` / `child` | `(componentOrId)` | Returns a bound logger (`error`, `warn`, `info`, `debug`, `time`, `timeEnd`) that fills in `sliceId` automatically. |\n| `time` / `timeEnd` | `(sliceId, label)` / `(sliceId, label, meta?)` | Measures elapsed time in ms (`time()` also returns an `end(meta?)` closure) and logs `durationMs` at `debug` level. |\n| `addTransport` | `(fn \\| { name?, minLevel?, write })` | Register a custom log sink (e.g. Sentry, remote collector, test sink). Returns an unsubscribe function. Transport errors are isolated. |\n| `removeTransport` | `(name)` | Remove a registered transport by name. |\n| `exportLogs` | `({ format?, level?, component?, category?, limit? })` | Export buffered logs as `'json'` (default) or `'text'`. Automatically redacts sensitive keys (`token`, `password`, `secret`, `apiKey`, `authorization`, `cookie`, etc.). |\n| `getLogs` | `()` | Returns all log entries (each includes `timestamp`, `logType`, `componentCategory`, `componentSliceId`, `message`, `error`, `meta`, `route`). |\n| `clearLogs` | `()` | Clears stored logs. |\n| `getLogsByLogType` | `(type)` | Filter by type: `error`, `warn`, `info`, `debug`. |\n| `getLogsByComponentCategory` | `(category)` | Filter by component category (`Structural`, `Visual`, `Service`, `AppComponents`, etc.). |\n| `getLogsByComponent` | `(sliceId)` | Filter by component `sliceId`. |\n| `onLog` / `offLog` | `(callback)` | Subscribe / unsubscribe to logs in real time. |\n\nThe names `logError` / `logWarning` / `logInfo` still work but are **deprecated** — prefer\n`error` / `warn` / `info`.\n\n## Usage\n```javascript title=\"Scoped logger, structured meta & timing\"\nexport default class CheckoutPage extends HTMLElement {\n  async init() {\n    const log = slice.logger.scope(this);\n    const end = log.time('load-cart');\n    log.info('Cart loaded', { items: 3, currency: 'USD' });\n    end({ cacheHit: true });\n  }\n}\n```\n\n```javascript title=\"Log with Error + structured meta\"\ntry {\n  await doWork();\n} catch (error) {\n  slice.logger.error('MyService', 'Work failed', error, { retryAttempt: 2 });\n}\n```\n\n```javascript title=\"Custom transport & redacted export\"\nconst stopTransport = slice.logger.addTransport({\n  name: 'telemetry',\n  minLevel: 'warn',\n  write: (entry) => sendToTelemetry(entry),\n});\n\nconst redactedJson = slice.logger.exportLogs({ format: 'json', level: ['warn', 'error'] });\n```\n\n## Notes\n- Logging is disabled when `logger.enabled` is false.\n- Log outputs depend on `logger.showLogs` configuration (`console.warning` and `console.warn` are both accepted).\n- Every log entry captures the current `route` (`slice.path`) and classifies framework managers (`Router`, `ContextManager`, `EventManager`, `ThemeManager`, etc.) under the `Structural` category.\n- The in-memory buffer is capped at 1,000 entries (oldest dropped first), and `clearLogs()` notifies active `LogViewer` listeners immediately.\n";
    this.setupRouterLinks();
    if (true) {
      await this.setupCopyButton();
    }
      {
         const container = this.querySelector('[data-block-id="doc-block-1"]');
         if (container) {
            const breadcrumbs = await slice.build('Breadcrumbs', {
               items: [{"text":"Docs","path":"/Documentation"},{"text":"Tooling"}]
            });
            if (breadcrumbs) {
               container.appendChild(breadcrumbs);
            }
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-2"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "{\n  \"logger\": {\n    \"enabled\": true,\n    \"showLogs\": {\n      \"console\": { \"error\": true, \"warning\": true, \"info\": true }\n    }\n  }\n}",
               language: "json"
            });
            if ("sliceConfig.json") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "sliceConfig.json";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-3"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "{\n  \"logger\": {\n    \"enabled\": true,\n    \"ui\": {\n      \"enabled\": true,\n      \"shortcut\": \"alt+shift+l\"\n    }\n  }\n}",
               language: "json"
            });
            if ("sliceConfig.json") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "sliceConfig.json";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-4"]');
         if (container) {
            const table = await slice.build('Table', {
               headers: ["Method","Signature","Notes"],
               rows: [[{"html":"<code>error</code>"},{"html":"<code>(sliceId, message, errorOrMeta?, meta?)</code>"},{"html":"Log an error with optional <code>Error</code>, structured <code>meta</code>, or both."}],[{"html":"<code>warn</code>"},{"html":"<code>(sliceId, message, errorOrMeta?, meta?)</code>"},{"html":"Log a warning with optional <code>Error</code> and/or structured <code>meta</code>."}],[{"html":"<code>info</code>"},{"html":"<code>(sliceId, message, errorOrMeta?, meta?)</code>"},{"html":"Log info with optional structured <code>meta</code>."}],[{"html":"<code>debug</code>"},{"html":"<code>(sliceId, message, errorOrMeta?, meta?)</code>"},{"html":"Log debug detail with optional structured <code>meta</code>."}],[{"html":"<code>scope</code> / <code>child</code>"},{"html":"<code>(componentOrId)</code>"},{"html":"Returns a bound logger (<code>error</code>, <code>warn</code>, <code>info</code>, <code>debug</code>, <code>time</code>, <code>timeEnd</code>) that fills in <code>sliceId</code> automatically."}],[{"html":"<code>time</code> / <code>timeEnd</code>"},{"html":"<code>(sliceId, label)</code> / <code>(sliceId, label, meta?)</code>"},{"html":"Measures elapsed time in ms (<code>time()</code> also returns an <code>end(meta?)</code> closure) and logs <code>durationMs</code> at <code>debug</code> level."}],[{"html":"<code>addTransport</code>"},{"html":"<code>(fn | { name?, minLevel?, write })</code>"},{"html":"Register a custom log sink (e.g. Sentry, remote collector, test sink). Returns an unsubscribe function. Transport errors are isolated."}],[{"html":"<code>removeTransport</code>"},{"html":"<code>(name)</code>"},{"html":"Remove a registered transport by name."}],[{"html":"<code>exportLogs</code>"},{"html":"<code>({ format?, level?, component?, category?, limit? })</code>"},{"html":"Export buffered logs as <code>'json'</code> (default) or <code>'text'</code>. Automatically redacts sensitive keys (<code>token</code>, <code>password</code>, <code>secret</code>, <code>apiKey</code>, <code>authorization</code>, <code>cookie</code>, etc.)."}],[{"html":"<code>getLogs</code>"},{"html":"<code>()</code>"},{"html":"Returns all log entries (each includes <code>timestamp</code>, <code>logType</code>, <code>componentCategory</code>, <code>componentSliceId</code>, <code>message</code>, <code>error</code>, <code>meta</code>, <code>route</code>)."}],[{"html":"<code>clearLogs</code>"},{"html":"<code>()</code>"},{"html":"Clears stored logs."}],[{"html":"<code>getLogsByLogType</code>"},{"html":"<code>(type)</code>"},{"html":"Filter by type: <code>error</code>, <code>warn</code>, <code>info</code>, <code>debug</code>."}],[{"html":"<code>getLogsByComponentCategory</code>"},{"html":"<code>(category)</code>"},{"html":"Filter by component category (<code>Structural</code>, <code>Visual</code>, <code>Service</code>, <code>AppComponents</code>, etc.)."}],[{"html":"<code>getLogsByComponent</code>"},{"html":"<code>(sliceId)</code>"},{"html":"Filter by component <code>sliceId</code>."}],[{"html":"<code>onLog</code> / <code>offLog</code>"},{"html":"<code>(callback)</code>"},{"html":"Subscribe / unsubscribe to logs in real time."}]]
            });
            if (table) {
               container.appendChild(table);
            }
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-5"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "export default class CheckoutPage extends HTMLElement {\n  async init() {\n    const log = slice.logger.scope(this);\n    const end = log.time('load-cart');\n    log.info('Cart loaded', { items: 3, currency: 'USD' });\n    end({ cacheHit: true });\n  }\n}",
               language: "javascript"
            });
            if ("Scoped logger, structured meta & timing") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "Scoped logger, structured meta & timing";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-6"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "try {\n  await doWork();\n} catch (error) {\n  slice.logger.error('MyService', 'Work failed', error, { retryAttempt: 2 });\n}",
               language: "javascript"
            });
            if ("Log with Error + structured meta") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "Log with Error + structured meta";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
      {
         const container = this.querySelector('[data-block-id="doc-block-7"]');
         if (container) {
            const code = await slice.build('CodeVisualizer', {
               value: "const stopTransport = slice.logger.addTransport({\n  name: 'telemetry',\n  minLevel: 'warn',\n  write: (entry) => sendToTelemetry(entry),\n});\n\nconst redactedJson = slice.logger.exportLogs({ format: 'json', level: ['warn', 'error'] });",
               language: "javascript"
            });
            if ("Custom transport & redacted export") {
               const label = document.createElement('div');
               label.classList.add('code-block-title');
               label.textContent = "Custom transport & redacted export";
               container.appendChild(label);
            }
            container.appendChild(code);
         }
      }
  }

  async update() {
    // Refresh dynamic content here if needed
  }

  beforeDestroy() {
    if (this._contentClick) {
      this.removeEventListener('click', this._contentClick);
      this._contentClick = null;
    }
  }

  // Internal markdown links are plain anchors with data-route. One delegated
  // handler keeps them inside the SPA, including "/page#section" links, without
  // building a component for every link on the page.
  setupRouterLinks() {
    this._contentClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest?.('a[data-route]');
      if (!anchor) return;

      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('#')) {
        event.preventDefault();
        this.scrollToHash(href.slice(1));
        return;
      }
      if (!href.startsWith('/') || href.startsWith('//')) return;

      event.preventDefault();
      const hashIndex = href.indexOf('#');
      const path = hashIndex === -1 ? href : href.slice(0, hashIndex);
      const hash = hashIndex === -1 ? '' : href.slice(hashIndex + 1);
      Promise.resolve(slice.router.navigate(path)).then(() => {
        if (hash) requestAnimationFrame(() => this.scrollToHash(hash));
      });
    };
    this.addEventListener('click', this._contentClick);
  }

  scrollToHash(hash) {
    let id = hash;
    try {
      id = decodeURIComponent(hash);
    } catch {
      id = hash;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async setupCopyButton() {
    const container = this.querySelector('[data-copy-md]');
    if (!container) return;

    const copyMenu = await slice.build('CopyMarkdownMenu', {
      markdownPath: this.markdownPath,
      markdownContent: this.markdownContent,
      label: '❐'
    });

    container.appendChild(copyMenu);
  }

  async copyMarkdown() {}
}

customElements.define('slice-loggerdocumentation', LoggerDocumentation);
