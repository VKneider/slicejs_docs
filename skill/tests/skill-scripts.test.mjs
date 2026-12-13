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
  it('detects native controls, internal links, and browser APIs while skipping registry and hidden/ignored inputs', () => {
    const project = makeTempProject({
      'src/sliceConfig.json': JSON.stringify({ loading: { enabled: true } }),
      'src/Components/components.js': `const components = {
        "Button": "Visual",
        "Modal": "Visual",
        "OrdersPage": "AppComponents"
      }; export default components;`,
      // Registry file should be skipped completely
      'src/Components/Visual/Button/Button.html': '<button class="slice-btn"></button>',
      // App view with violations + valid exceptions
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
      assert.ok(!rules.includes('native-table'), 'slice-audit:ignore must suppress native-table');
      assert.ok(!rules.includes('native-input'), 'input type=hidden must be skipped');
      assert.ok(
        !result.findings.some((f) => f.file.includes('Visual/Button')),
        'registry Visual/ files must be skipped',
      );

      // Install hints distinguish installed vs missing components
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
  it('flags modularization violations, leaks, XSS, detached MultiRoute traps, and CSS/config issues', () => {
    const project = makeTempProject({
      'src/sliceConfig.json': JSON.stringify({
        loading: { enabled: true },
        events: { enabled: false },
        context: { enabled: true },
      }),
      'src/routes.js': `export default [{ path: '/orders', component: 'OrdersPage' }];`,
      'src/Components/components.js': `const components = { "OrdersPage": "AppComponents" }; export default components;`,
      'src/lib/badHelper.js': `export async function go() { return await slice.build('Modal', {}); }`,
      'src/Components/AppComponents/OrdersPage/orders.view.js': `export function build() { return document.createElement('div'); }`,
      'src/Components/AppComponents/OrdersPage/orders.helper.js': `export function make() { return document.createElement('span'); }`,
      'src/Components/AppComponents/OrdersPage/OrdersPage.html': `
        <button data-tooltip="Save" title="Save">Save</button>
      `,
      'src/Components/AppComponents/OrdersPage/OrdersPage.css': `
        .orders { transition: all 0.2s; color: #ff0000; background: var(--bg, #ffffff); }
      `,
      'src/Components/AppComponents/OrdersPage/OrdersPage.js': `
        export default class OrdersPage extends HTMLElement {
          async init() {
            const svc = slice.getComponent('api') ?? await slice.build('ApiClient', { singleton: true, sliceId: 'api' });
            this.$box.innerHTML = '';
            this.$msg.innerHTML = \`<p>\${userText}</p>\`;
            console.log(svc);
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
      assert.ok(rules.has('context-requires-events'));
      assert.ok(rules.has('impure-lib'));
      assert.ok(rules.has('no-view-js'));
      assert.ok(rules.has('pure-sibling-file'));
      assert.ok(rules.has('missing-static-props'));
      assert.ok(rules.has('unsafe-innerhtml-clear'));
      assert.ok(rules.has('unsafe-innerhtml-xss'));
      assert.ok(rules.has('detached-update-isconnected'));
      assert.ok(rules.has('redundant-singleton-check'));
      assert.ok(rules.has('no-console-log'));
      assert.ok(rules.has('duplicate-tooltip-title'));
      assert.ok(rules.has('no-transition-all'));
      assert.ok(rules.has('hardcoded-hex-color'));

      // var(--bg, #ffffff) fallback must NOT trigger hardcoded-hex-color twice
      const hexFindings = result.findings.filter((f) => f.rule === 'hardcoded-hex-color');
      assert.equal(hexFindings.length, 1);
    } finally {
      fs.rmSync(project, { recursive: true, force: true });
    }
  });
});

describe('codemod.mjs', () => {
  it('previews in dry-run, applies cleanly with --write, and is idempotent on re-run', () => {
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
    return api;
  }
}
`,
    });

    try {
      // Dry-run must NOT modify files
      const dry = runCodemods(project, { all: true, write: false });
      assert.equal(dry.mode, 'dry-run');
      assert.ok(dry.changes.length >= 6);
      assert.match(fs.readFileSync(path.join(project, 'src/routes.js'), 'utf8'), /\/users\/:id/);

      // Apply all transforms
      const applied = runCodemods(project, { all: true, write: true });
      assert.equal(applied.mode, 'write');
      assert.ok(applied.changes.every((c) => c.applied));

      const routes = fs.readFileSync(path.join(project, 'src/routes.js'), 'utf8');
      assert.match(routes, /\/users\/\$\{id\}\/posts\/\$\{postId\}/);

      const html = fs.readFileSync(path.join(project, 'src/Components/AppComponents/UserPage/UserPage.html'), 'utf8');
      assert.ok(!/\btitle=/.test(html));
      assert.match(html, /aria-label="Delete item"/);

      const js = fs.readFileSync(path.join(project, 'src/Components/AppComponents/UserPage/UserPage.js'), 'utf8');
      assert.match(js, /static props = \{\};/);
      assert.match(js, /slice\.controller\.destroyByContainer\(this\.\$list\);/);
      assert.match(js, /this\.\$list\.replaceChildren\(\);/);
      assert.ok(!/getComponent\('api'\)/.test(js));
      assert.match(js, /slice\.router\.navigate\('\/users\/42', \{ replace: true \}\)/);

      const cfg = JSON.parse(fs.readFileSync(path.join(project, 'src/sliceConfig.json'), 'utf8'));
      assert.equal(cfg.loading.delayMs, 150);
      assert.equal(cfg.loading.minVisibleMs, 300);

      // Second run must be completely idempotent (0 changes)
      const second = runCodemods(project, { all: true, write: true });
      assert.equal(second.changes.length, 0);

      // Scaffolds create files and pass node --test
      const scaff = runCodemods(project, {
        only: ['scaffold-swap-helper', 'scaffold-arch-test'],
        write: true,
      });
      assert.equal(scaff.changes.length, 2);
      assert.ok(fs.existsSync(path.join(project, 'src/lib/swapChildren.js')));
      assert.ok(fs.existsSync(path.join(project, 'tests/slice-architecture.test.js')));

      // Run the scaffolded architecture test itself to prove it passes!
      execFileSync(process.execPath, ['--test', path.join(project, 'tests/slice-architecture.test.js')], {
        stdio: 'pipe',
      });
    } finally {
      fs.rmSync(project, { recursive: true, force: true });
    }
  });
});
