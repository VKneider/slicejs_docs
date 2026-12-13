import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { auditNativeElements } from '../slice-js-developer/scripts/audit-native-elements.mjs';
import { auditArchitecture } from '../slice-js-developer/scripts/audit-architecture.mjs';
import { runCodemods } from '../slice-js-developer/scripts/codemod.mjs';

const SKILL_ROOT = path.resolve(import.meta.dirname, '..');
const MANIFEST_PATH = path.join(SKILL_ROOT, 'manifest.json');
const SKILL_DIR = path.join(SKILL_ROOT, 'slice-js-developer');

function makeTempProject(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slice-skill-test-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

function walkRel(dir, base = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walkRel(path.join(dir, entry.name), rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out.sort();
}

describe('skill manifest & integrity', () => {
  it('matches VERSION and lists every file inside slice-js-developer/', () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    const versionFile = fs.readFileSync(path.join(SKILL_DIR, 'VERSION'), 'utf8');
    const versionLine = versionFile.split(/\r?\n/).find((l) => l.startsWith('version:'));
    assert.equal(versionLine?.split(':')[1]?.trim(), manifest.version);

    const diskFiles = walkRel(SKILL_DIR);
    const manifestFiles = [...manifest.files].sort();
    assert.deepEqual(manifestFiles, diskFiles);
  });
});

describe('audit-native-elements.mjs', () => {
  it('detects native controls, internal links, and browser APIs while skipping registry, hidden/ignored, JS-intercepted links, and hash cleanup', () => {
    const project = makeTempProject({
      'src/sliceConfig.json': JSON.stringify({ loading: { enabled: true } }),
      'src/Components/components.js': `const components = {
        "Button": "Visual",
        "Modal": "Visual",
        "OrdersPage": "AppComponents",
        "LandingView": "AppComponents"
      }; export default components;`,
      'src/Components/Visual/Button/Button.html': '<button class="slice-btn"></button>',
      // LandingView intercepts clicks in JS -> should NOT flag internal <a>
      'src/Components/AppComponents/LandingView/LandingView.html': '<a href="/orders">Orders</a>',
      'src/Components/AppComponents/LandingView/LandingView.js': `
        export default class LandingView extends HTMLElement {
          init() {
            this.querySelector('a').addEventListener('click', (e) => {
              e.preventDefault();
              slice.router.navigate('/orders');
            });
            // Same-path hash cleanup must NOT be flagged as router bypass
            history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }
      `,
      'src/Components/AppComponents/OrdersPage/OrdersPage.html': `
        <div class="orders">
          <dialog id="dlg"></dialog>
          <select name="status"></select>
          <input type="file" />
          <input type="hidden" name="csrf" value="1" />
          <!-- slice-audit:ignore native-table -->
          <table><tr><td>Matrix</td></tr></table>
          <a href="/periods">Periods</a>
          <a href="https://example.com" target="_blank">External</a>
          <a href="/api/export" download>Export</a>
        </div>
      `,
      'src/Components/AppComponents/OrdersPage/OrdersPage.js': `
        export default class OrdersPage extends HTMLElement {
          static props = {};
          async open() {
            const btn = document.createElement('button');
            if (window.confirm('Delete?')) {
              window.history.replaceState({}, '', '/orders/2');
            }
            const url = URL.createObjectURL(new Blob(['x']));
            return [btn, url];
          }
        }
      `,
    });

    try {
      const result = auditNativeElements(project);
      const rules = result.findings.map((f) => f.rule);

      assert.ok(rules.includes('native-dialog'));
      assert.ok(rules.includes('native-select'));
      assert.ok(rules.includes('native-file-input'));
      assert.ok(rules.includes('native-internal-link'));
      assert.ok(rules.includes('native-button'));
      assert.ok(rules.includes('native-confirm'));
      assert.ok(rules.includes('router-history-bypass'));
      assert.ok(rules.includes('native-blob-download'));

      // Ignored & safe cases must not appear
      assert.ok(!rules.includes('native-table'));
      assert.ok(!rules.includes('native-input'));
      assert.ok(!result.findings.some((f) => f.file.includes('Visual/Button')));
      assert.ok(
        !result.findings.some((f) => f.file.includes('LandingView.html') && f.rule === 'native-internal-link'),
        'JS-intercepted internal links must not be flagged',
      );
      assert.ok(
        !result.findings.some((f) => f.file.includes('LandingView.js') && f.rule === 'router-history-bypass'),
        'same-path hash cleanup replaceState must not be flagged',
      );

      const dialogFinding = result.findings.find((f) => f.rule === 'native-dialog');
      assert.equal(dialogFinding.installHint, 'installed: Modal');
      const selectFinding = result.findings.find((f) => f.rule === 'native-select');
      assert.equal(selectFinding.installHint, 'run: slice get Select');
    } finally {
      fs.rmSync(project, { recursive: true, force: true });
    }
  });
});

describe('audit-architecture.mjs', () => {
  it('flags non-doctor modularization, leak, XSS, and detached MultiRoute traps without Conclave false positives', () => {
    const project = makeTempProject({
      'src/sliceConfig.json': JSON.stringify({ loading: { enabled: true } }),
      'src/routes.js': `export default [
        { path: '/', component: 'AppShell' },
        { path: '/orders', component: 'OrdersPage' },
        { path: '/reports', component: 'ReportsPage' }
      ];`,
      'src/Components/components.js': `const components = {
        "AppShell": "AppComponents",
        "OrdersPage": "AppComponents",
        "ReportsPage": "AppComponents"
      }; export default components;`,
      'src/lib/badHelper.js': `export async function go() { return await slice.build('Modal', {}); }`,
      'src/Components/AppComponents/OrdersPage/orders.view.js': `export function build() { return document.createElement('div'); }`,
      'src/Components/AppComponents/OrdersPage/orders.helper.js': `export function make() { return document.createElement('span'); }`,
      'src/Components/AppComponents/OrdersPage/OrdersPage.html': `
        <button data-tooltip="Save" title="Save">Save</button>
      `,
      // Persistent shell hosting MultiRoute -> must NOT trigger route-missing-update
      'src/Components/AppComponents/AppShell/AppShell.js': `
        export default class AppShell extends HTMLElement {
          async init() {
            const mr = await slice.build('MultiRoute', { routes: [] });
            this.appendChild(mr);
          }
        }
      `,
      // Safe component: destroys container in _rebuild() and escapes innerHTML with esc()/ic()
      'src/Components/AppComponents/ReportsPage/ReportsPage.js': `
        export default class ReportsPage extends HTMLElement {
          async init() { await this._rebuild(); }
          async _rebuild() {
            slice.controller.destroyByContainer(this.$root);
            await this._buildShell();
          }
          async _buildShell() {
            this.$root.innerHTML = '';
            this.$title.innerHTML = \`\${ic('chart', 18)} \${esc(title)}\`;
            const empty = await slice.build('EmptyState', {});
            this.$root.appendChild(empty);
          }
        }
      `,
      'src/Components/AppComponents/OrdersPage/OrdersPage.js': `
        export default class OrdersPage extends HTMLElement {
          async init() {
            const svc = slice.getComponent('api') ?? await slice.build('ApiClient', { singleton: true, sliceId: 'api' });
            this.$box.innerHTML = '';
            this.$msg.innerHTML = \`<p>\${userText}</p>\`;
            return svc;
          }
          async update() {
            if (this.$toolbar.isConnected) return;
          }
        }
      `,
    });

    try {
      const result = auditArchitecture(project);
      const rules = new Set(result.findings.map((f) => f.rule));

      assert.ok(rules.has('loading-missing-delay'));
      assert.ok(rules.has('impure-lib'));
      assert.ok(rules.has('no-view-js'));
      assert.ok(rules.has('pure-sibling-file'));
      assert.ok(rules.has('unsafe-innerhtml-clear'));
      assert.ok(rules.has('unsafe-innerhtml-xss'));
      assert.ok(rules.has('detached-update-isconnected'));
      assert.ok(rules.has('redundant-singleton-check'));
      assert.ok(rules.has('duplicate-tooltip-title'));
      assert.ok(rules.has('route-missing-update'));

      // Non-false-positive guarantees
      assert.ok(
        !result.findings.some((f) => f.file.includes('AppShell.js') && f.rule === 'route-missing-update'),
        'AppShell hosting MultiRoute must not be flagged for missing update()',
      );
      assert.ok(
        !result.findings.some((f) => f.file.includes('ReportsPage.js') && f.rule === 'unsafe-innerhtml-clear'),
        'destroyByContainer(this.$root) in _rebuild() satisfies clear safety',
      );
      assert.ok(
        !result.findings.some((f) => f.file.includes('ReportsPage.js') && f.rule === 'unsafe-innerhtml-xss'),
        'all-escaped esc()/ic() template must not trigger XSS warning',
      );
    } finally {
      fs.rmSync(project, { recursive: true, force: true });
    }
  });
});

describe('codemod.mjs', () => {
  it('previews in dry-run, applies cleanly with --write, skips hash-cleanup replaceState, and is idempotent', () => {
    const project = makeTempProject({
      'src/sliceConfig.json': JSON.stringify({ loading: { enabled: true } }, null, 2),
      'src/routes.js': `export default [\n  { path: '/users/:id/posts/:postId', component: 'UserPage' }\n];\n`,
      'src/Components/components.js': `const components = { "UserPage": "AppComponents" }; export default components;`,
      'src/Components/AppComponents/UserPage/UserPage.html': `<button data-tooltip="Delete item" title="Delete">X</button>\n`,
      'src/Components/AppComponents/UserPage/UserPage.js': `export default class UserPage extends HTMLElement {
  async init() {
    const api = slice.getComponent('api') ?? await slice.build('ApiClient', { singleton: true, sliceId: 'api' });
    this.$list.innerHTML = '';
    window.history.replaceState({}, '', '/users/42');
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return api;
  }
}
`,
    });

    try {
      const dry = runCodemods(project, { all: true, write: false });
      assert.equal(dry.mode, 'dry-run');
      assert.ok(dry.changes.length >= 5);
      // static-props is opt-in and must not run under --all
      assert.ok(!dry.codemodsRun.includes('static-props'));

      const applied = runCodemods(project, { all: true, write: true });
      assert.equal(applied.mode, 'write');
      assert.ok(applied.changes.every((c) => c.applied));

      const routes = fs.readFileSync(path.join(project, 'src/routes.js'), 'utf8');
      assert.match(routes, /\/users\/\$\{id\}\/posts\/\$\{postId\}/);

      const html = fs.readFileSync(path.join(project, 'src/Components/AppComponents/UserPage/UserPage.html'), 'utf8');
      assert.ok(!/\btitle=/.test(html));
      assert.match(html, /aria-label="Delete item"/);

      const js = fs.readFileSync(path.join(project, 'src/Components/AppComponents/UserPage/UserPage.js'), 'utf8');
      assert.match(js, /slice\.controller\.destroyByContainer\(this\.\$list\);/);
      assert.match(js, /this\.\$list\.replaceChildren\(\);/);
      assert.ok(!/getComponent\('api'\)/.test(js));
      assert.match(js, /slice\.router\.navigate\('\/users\/42', \{ replace: true \}\)/);
      assert.match(
        js,
        /history\.replaceState\(null, '', window\.location\.pathname \+ window\.location\.search\)/,
        'hash cleanup replaceState must be left untouched',
      );

      const cfg = JSON.parse(fs.readFileSync(path.join(project, 'src/sliceConfig.json'), 'utf8'));
      assert.equal(cfg.loading.delayMs, 150);
      assert.equal(cfg.loading.minVisibleMs, 300);

      // Idempotency
      const second = runCodemods(project, { all: true, write: true });
      assert.equal(second.changes.length, 0);

      // Opt-in static-props works when explicitly requested
      const optIn = runCodemods(project, { only: ['static-props'], write: true });
      assert.equal(optIn.changes.length, 1);
      assert.match(fs.readFileSync(path.join(project, 'src/Components/AppComponents/UserPage/UserPage.js'), 'utf8'), /static props = \{\};/);

      // Scaffolds pass node --test
      const scaff = runCodemods(project, {
        only: ['scaffold-swap-helper', 'scaffold-arch-test'],
        write: true,
      });
      assert.equal(scaff.changes.length, 2);
      execFileSync(process.execPath, ['--test', path.join(project, 'tests/slice-architecture.test.js')], {
        stdio: 'pipe',
      });
    } finally {
      fs.rmSync(project, { recursive: true, force: true });
    }
  });
});
