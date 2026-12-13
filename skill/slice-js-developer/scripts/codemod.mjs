#!/usr/bin/env node
// Safe, idempotent, dry-run-first codemod runner for Slice.js v4.x projects.
//
// Usage:
//   node scripts/codemod.mjs --list
//   node scripts/codemod.mjs --only <name[,name2]> [--path <dir>] [--write] [--json]
//   node scripts/codemod.mjs --all [--path <dir>] [--write]
//
// Dry-run by default: pass --write to apply changes to disk.

import fs from 'node:fs';
import path from 'node:path';
import {
  isIgnored,
  lineOfIndex,
  parseArgs,
  readComponentsRegistry,
  relPath,
  resolveSliceProject,
  stripJsCommentsPreserveLines,
  walkFiles,
} from './_lib.mjs';

const HELP = `Usage: node codemod.mjs [options]

Safe, dry-run-first codemods for Slice.js v4.x projects.

Options:
  --list                  List all available codemods
  --only <names>          Comma-separated codemod names to run
  --all                   Run all code transforms (excludes scaffolds)
  --path <dir>            Project root (auto-detects src/sliceConfig.json)
  --write                 Apply changes to disk (default: dry-run preview)
  --force                 Overwrite existing files in scaffold transforms
  --json                  Emit JSON summary
  --help                  Show this help`;

const SWAP_CHILDREN_TEMPLATE = `/**
 * Atomically replace a container's children with newly built nodes and destroy
 * any Slice components that lived in the previous subtree (build-then-swap).
 *
 * Build new nodes off-DOM with non-colliding sliceIds before calling this so
 * there is no empty frame between teardown and mount.
 */
export function swapChildren(container, nodes = []) {
  if (!container) return;
  const oldWrap = document.createElement('div');
  while (container.firstChild) {
    oldWrap.appendChild(container.firstChild);
  }
  const next = Array.isArray(nodes) ? nodes.filter(Boolean) : [nodes].filter(Boolean);
  container.replaceChildren(...next);
  slice.controller.destroyByContainer(oldWrap);
}
`;

const ARCH_TEST_TEMPLATE = `import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');
const SRC_DIR = path.join(PROJECT_ROOT, 'src');
const COMPONENTS_DIR = path.join(SRC_DIR, 'Components');
const REGISTRY_CATEGORIES = new Set(['Visual', 'Service', 'shared']);

function collectAppFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const rel = path.relative(COMPONENTS_DIR, fullPath);
      const top = rel.split(path.sep)[0];
      if (REGISTRY_CATEGORIES.has(top)) continue;
      collectAppFiles(fullPath, out);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      if (entry.name === 'components.js' || /\\.(spec|test|generated)\\.js$/i.test(entry.name)) continue;
      out.push(fullPath);
    }
  }
  return out;
}

describe('Slice.js architecture guardrails', () => {
  it('forbids *.view.js files and bans DOM/HTML/slice.build in component sibling .js files', () => {
    const files = collectAppFiles(COMPONENTS_DIR);
    const violations = [];

    for (const file of files) {
      const base = path.basename(file, '.js');
      const parentDir = path.basename(path.dirname(file));
      if (base === parentDir) continue; // main component class

      const rel = path.relative(PROJECT_ROOT, file).replace(/\\\\/g, '/');
      if (/\\.(?:view|modal\\.view|scenes)\\.js$/i.test(rel)) {
        violations.push(\`\${rel}: forbidden legacy .view.js filename\`);
        continue;
      }
      const source = fs.readFileSync(file, 'utf8');
      if (/slice-audit:ignore-file/i.test(source)) continue;
      if (/\\bdocument\\.createElement\\s*\\(|\\binnerHTML\\b|\\bslice\\.build\\s*\\(/.test(source)) {
        violations.push(\`\${rel}: sibling file must stay pure (no DOM or slice.build)\`);
      }
    }

    assert.deepEqual(violations, [], \`Architecture violations:\\n\${violations.join('\\n')}\`);
  });

  it('keeps src/lib/ pure (no slice.* calls outside swapChildren.js)', () => {
    const libDir = path.join(SRC_DIR, 'lib');
    if (!fs.existsSync(libDir)) return;
    const violations = [];

    for (const entry of fs.readdirSync(libDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
      if (entry.name === 'swapChildren.js') continue;
      const fullPath = path.join(libDir, entry.name);
      const source = fs.readFileSync(fullPath, 'utf8');
      if (/slice-audit:ignore-file/i.test(source)) continue;
      if (/\\bslice\\.(build|events|context|controller|router)\\b/.test(source)) {
        violations.push(\`src/lib/\${entry.name}: move stateful/Slice logic into AppServices/\`);
      }
    }

    assert.deepEqual(violations, [], \`Impure src/lib/ files:\\n\${violations.join('\\n')}\`);
  });
});
`;

function detectEol(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function makeChange(file, projectRoot, codemod, before, after, details) {
  return {
    codemod,
    file: relPath(projectRoot, file),
    absPath: file,
    changed: before !== after,
    details,
    before,
    after,
  };
}

// 1. swap-children: replace unsafe `expr.innerHTML = ''` with destroyByContainer + replaceChildren
function transformSwapChildren(ctx) {
  const changes = [];
  const files = walkFiles(ctx.componentsDir, {
    extensions: new Set(['.js', '.mjs']),
    skipRegistry: true,
    componentsDir: ctx.componentsDir,
  });

  const lineRe = /^([ \t]*)([a-zA-Z_$][\w$.?]*)\.innerHTML\s*=\s*(?:''|""|``)\s*;?[ \t]*$/;

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    if (!/\bslice\.build\s*\(/.test(raw)) continue;
    const eol = detectEol(raw);
    const lines = raw.split(/\r?\n/);
    const out = [];
    let count = 0;

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const m = line.match(lineRe);
      if (m && !isIgnored(raw, i + 1, 'unsafe-innerhtml-clear')) {
        const [, indent, expr] = m;
        const escapedExpr = expr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const alreadyDestroyedInClass = new RegExp(`\\b(?:destroyByContainer|swapChildren)\\s*\\(\\s*${escapedExpr}\\b`).test(raw);
        const prevWindow = lines.slice(Math.max(0, i - 4), i).join('\n');
        if (!alreadyDestroyedInClass && !/\b(destroyByContainer|destroyComponent|swapChildren)\b/.test(prevWindow)) {
          out.push(`${indent}slice.controller.destroyByContainer(${expr});`);
          out.push(`${indent}${expr}.replaceChildren();`);
          count += 1;
          continue;
        }
      }
      out.push(line);
    }

    if (count > 0) {
      changes.push(
        makeChange(file, ctx.projectRoot, 'swap-children', raw, out.join(eol), [
          `Replaced ${count} unsafe .innerHTML = '' clear(s) with destroyByContainer + replaceChildren()`,
        ]),
      );
    }
  }
  return changes;
}

// 2. singleton-build: simplify `slice.getComponent(x) ?? await slice.build(Name, { singleton: true, ... })`
function transformSingletonBuild(ctx) {
  const changes = [];
  const files = walkFiles(ctx.srcDir, {
    extensions: new Set(['.js', '.mjs']),
    skipRegistry: true,
    componentsDir: ctx.componentsDir,
  });

  const re = /\bslice\.(?:controller\.)?getComponent\s*\([^)]+\)\s*(?:\?\?|\|\|)\s*\(?\s*(await\s+slice\.build\s*\(\s*['"`][^'"`]+['"`]\s*,\s*\{[^}]*\bsingleton\s*:\s*true\b[^}]*\}\s*\))\s*\)?/g;

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    let count = 0;
    const next = raw.replace(re, (_match, buildCall) => {
      count += 1;
      return buildCall;
    });

    if (count > 0) {
      changes.push(
        makeChange(file, ctx.projectRoot, 'singleton-build', raw, next, [
          `Simplified ${count} redundant getComponent() ?? await slice.build() singleton call(s)`,
        ]),
      );
    }
  }
  return changes;
}

// 3. route-params: convert Express-style `:param` to Slice `${param}` in src/routes.js
function transformRouteParams(ctx) {
  const routesPath = path.join(ctx.srcDir, 'routes.js');
  if (!fs.existsSync(routesPath)) return [];
  const raw = fs.readFileSync(routesPath, 'utf8');
  let count = 0;

  const next = raw.replace(/(\bpath\s*:\s*)(['"])(\/[^'"]*?)\2/g, (full, prefix, quote, routePath) => {
    if (!/\/:[A-Za-z_][\w-]*/.test(routePath)) return full;
    const converted = routePath.replace(/\/:([A-Za-z_][\w-]*)/g, (_m, param) => `/\${${param}}`);
    count += 1;
    return `${prefix}${quote}${converted}${quote}`;
  });

  if (count === 0) return [];
  return [
    makeChange(routesPath, ctx.projectRoot, 'route-params', raw, next, [
      `Converted ${count} route path(s) from :param to Slice \${param} syntax`,
    ]),
  ];
}

// 4. tooltip-dedupe: remove duplicate `title="..."` when `data-tooltip="..."` is present
function transformTooltipDedupe(ctx) {
  const changes = [];
  const files = walkFiles(ctx.componentsDir, {
    extensions: new Set(['.html']),
    skipRegistry: true,
    componentsDir: ctx.componentsDir,
  });

  const tagRe = /<([a-z0-9-]+)([^>]*)>/gi;

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    let count = 0;

    const next = raw.replace(tagRe, (full, tag, attrs) => {
      if (!/\bdata-tooltip\s*=\s*["'][^"']+["']/i.test(attrs)) return full;
      if (!/\btitle\s*=\s*["'][^"']*["']/i.test(attrs)) return full;

      const tipMatch = attrs.match(/\bdata-tooltip\s*=\s*(["'])([^"']+)\1/i);
      let updated = attrs.replace(/\s+\btitle\s*=\s*(["'])[^"']*\1/i, '');
      // Preserve accessibility if aria-label is missing on interactive tags
      if (/^(button|a)$/i.test(tag) && !/\baria-label\s*=/i.test(updated) && tipMatch) {
        updated += ` aria-label="${tipMatch[2]}"`;
      }
      count += 1;
      return `<${tag}${updated}>`;
    });

    if (count > 0) {
      changes.push(
        makeChange(file, ctx.projectRoot, 'tooltip-dedupe', raw, next, [
          `Removed ${count} duplicate title attribute(s) alongside data-tooltip`,
        ]),
      );
    }
  }
  return changes;
}

// 5. static-props: add `static props = {};` to component classes missing it
function transformStaticProps(ctx) {
  const changes = [];
  const files = walkFiles(ctx.componentsDir, {
    extensions: new Set(['.js', '.mjs']),
    skipRegistry: true,
    componentsDir: ctx.componentsDir,
  });

  for (const file of files) {
    const base = path.basename(file, path.extname(file));
    const parentDir = path.basename(path.dirname(file));
    if (base !== parentDir) continue; // main component files only

    const raw = fs.readFileSync(file, 'utf8');
    const cleaned = stripJsCommentsPreserveLines(raw);
    if (/\bstatic\s+props\s*=/.test(cleaned)) continue;

    const isRegistered = ctx.registryMap.has(base);
    const isVisual = /\bexport\s+default\s+class\s+[A-Za-z0-9_]+\s+extends\s+HTMLElement\b/.test(cleaned);
    if (!isVisual && !isRegistered) continue;

    const eol = detectEol(raw);
    const classRe = /(export\s+default\s+class\s+[A-Za-z0-9_]+(?:\s+extends\s+[A-Za-z0-9_.]+)?\s*\{)([ \t]*\r?\n)/;
    const m = raw.match(classRe);
    if (!m) continue;

    // Detect indentation from next non-empty line inside class
    const afterClass = raw.slice(m.index + m[0].length);
    const indentMatch = afterClass.match(/^([ \t]+)\S/m);
    const indent = indentMatch ? indentMatch[1] : '   ';

    const next = raw.replace(classRe, `$1${eol}${indent}static props = {};${eol}${eol}`);
    changes.push(
      makeChange(file, ctx.projectRoot, 'static-props', raw, next, [
        `Added \`static props = {};\` to ${base}`,
      ]),
    );
  }
  return changes;
}

// 6. loading-delay: add delayMs + minVisibleMs to sliceConfig.json when loading.enabled is true
function transformLoadingDelay(ctx) {
  if (!ctx.configPath || !fs.existsSync(ctx.configPath)) return [];
  const raw = fs.readFileSync(ctx.configPath, 'utf8');
  let cfg;
  try {
    cfg = JSON.parse(raw);
  } catch {
    return [];
  }

  if (cfg.loading?.enabled !== true) return [];
  if (cfg.loading.delayMs !== undefined && cfg.loading.minVisibleMs !== undefined) return [];

  const updated = structuredClone(cfg);
  if (updated.loading.delayMs === undefined) updated.loading.delayMs = 150;
  if (updated.loading.minVisibleMs === undefined) updated.loading.minVisibleMs = 300;

  const indentMatch = raw.match(/\n([ \t]+)"/);
  const indent = indentMatch ? indentMatch[1] : '  ';
  const eol = detectEol(raw);
  const next = JSON.stringify(updated, null, indent).replace(/\n/g, eol) + eol;

  return [
    makeChange(ctx.configPath, ctx.projectRoot, 'loading-delay', raw, next, [
      'Added loading.delayMs (150) and loading.minVisibleMs (300) to prevent route-transition flashes',
    ]),
  ];
}

// 7. router-navigate: replace simple history.replaceState/pushState with slice.router.navigate
function transformRouterNavigate(ctx) {
  const changes = [];
  const files = walkFiles(ctx.componentsDir, {
    extensions: new Set(['.js', '.mjs']),
    skipRegistry: true,
    componentsDir: ctx.componentsDir,
  });

  const re = /\b(?:window\.)?history\.(replaceState|pushState)\s*\(\s*(?:\{\s*\}|null)\s*,\s*(?:''|"")\s*,\s*([^)]+)\)/g;

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    let count = 0;
    const next = raw.replace(re, (full, method, urlExpr, offset) => {
      const line = lineOfIndex(raw, offset);
      if (isIgnored(raw, line, 'router-history-bypass')) return full;
      const trimmed = urlExpr.trim();
      // Skip same-path hash/search cleanup (`window.location.pathname + window.location.search`)
      if (method === 'replaceState' && /\blocation\.pathname\b/.test(trimmed)) return full;
      count += 1;
      return method === 'replaceState'
        ? `slice.router.navigate(${trimmed}, { replace: true })`
        : `slice.router.navigate(${trimmed})`;
    });

    if (count > 0) {
      changes.push(
        makeChange(file, ctx.projectRoot, 'router-navigate', raw, next, [
          `Replaced ${count} history.pushState/replaceState call(s) with slice.router.navigate()`,
        ]),
      );
    }
  }
  return changes;
}

// 8. scaffold-swap-helper: create src/lib/swapChildren.js
function scaffoldSwapHelper(ctx) {
  const target = path.join(ctx.srcDir, 'lib', 'swapChildren.js');
  if (fs.existsSync(target) && !ctx.force) return [];
  const before = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  return [
    makeChange(target, ctx.projectRoot, 'scaffold-swap-helper', before, SWAP_CHILDREN_TEMPLATE, [
      fs.existsSync(target) ? 'Updated src/lib/swapChildren.js' : 'Created src/lib/swapChildren.js (atomic build-then-swap helper)',
    ]),
  ];
}

// 9. scaffold-arch-test: create tests/slice-architecture.test.js
function scaffoldArchTest(ctx) {
  const target = path.join(ctx.projectRoot, 'tests', 'slice-architecture.test.js');
  if (fs.existsSync(target) && !ctx.force) return [];
  const before = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  return [
    makeChange(target, ctx.projectRoot, 'scaffold-arch-test', before, ARCH_TEST_TEMPLATE, [
      fs.existsSync(target)
        ? 'Updated tests/slice-architecture.test.js'
        : 'Created tests/slice-architecture.test.js (node:test architecture guardrails)',
    ]),
  ];
}

export const CODEMODS = [
  {
    name: 'swap-children',
    kind: 'transform',
    description: "Replace unsafe `el.innerHTML = ''` with `destroyByContainer(el); el.replaceChildren();`",
    run: transformSwapChildren,
  },
  {
    name: 'singleton-build',
    kind: 'transform',
    description: 'Simplify `slice.getComponent(id) ?? await slice.build(Name, { singleton: true })` to direct `await slice.build(...)`',
    run: transformSingletonBuild,
  },
  {
    name: 'route-params',
    kind: 'transform',
    description: 'Convert Express-style `:param` routes in `src/routes.js` to Slice `${param}` syntax',
    run: transformRouteParams,
  },
  {
    name: 'tooltip-dedupe',
    kind: 'transform',
    description: 'Remove duplicate `title="..."` attributes when `data-tooltip="..."` is already present',
    run: transformTooltipDedupe,
  },
  {
    name: 'static-props',
    kind: 'opt-in',
    description: 'Add `static props = {};` to Slice component classes missing it (opt-in; `slice types generate` does not require it)',
    run: transformStaticProps,
  },
  {
    name: 'loading-delay',
    kind: 'transform',
    description: 'Add `delayMs: 150, minVisibleMs: 300` to `sliceConfig.json` when `loading.enabled` is true',
    run: transformLoadingDelay,
  },
  {
    name: 'router-navigate',
    kind: 'transform',
    description: 'Replace `history.replaceState/pushState({}, "", url)` with `slice.router.navigate(...)`',
    run: transformRouterNavigate,
  },
  {
    name: 'scaffold-swap-helper',
    kind: 'scaffold',
    description: 'Create canonical `src/lib/swapChildren.js` atomic build-then-swap helper',
    run: scaffoldSwapHelper,
  },
  {
    name: 'scaffold-arch-test',
    kind: 'scaffold',
    description: 'Create `tests/slice-architecture.test.js` (`node:test` architecture guardrail suite)',
    run: scaffoldArchTest,
  },
];

export function runCodemods(targetDir = process.cwd(), { only = null, all = false, write = false, force = false } = {}) {
  const { projectRoot, srcDir, configPath } = resolveSliceProject(targetDir);
  const componentsDir = path.join(srcDir, 'Components');
  const { map: registryMap } = readComponentsRegistry(srcDir);

  let selected;
  if (only && only.length > 0) {
    const requested = new Set(only);
    selected = CODEMODS.filter((c) => requested.has(c.name));
    const unknown = only.filter((n) => !CODEMODS.some((c) => c.name === n));
    if (unknown.length > 0) {
      throw new Error(`Unknown codemod(s): ${unknown.join(', ')}. Use --list to see available codemods.`);
    }
  } else if (all) {
    selected = CODEMODS.filter((c) => c.kind === 'transform');
  } else {
    throw new Error('Specify --only <name> or --all (or --list to see available codemods).');
  }

  const ctx = { projectRoot, srcDir, configPath, componentsDir, registryMap, force };
  const allChanges = [];

  for (const mod of selected) {
    const changes = mod.run(ctx);
    for (const change of changes) {
      if (!change.changed) continue;
      if (write) {
        fs.mkdirSync(path.dirname(change.absPath), { recursive: true });
        fs.writeFileSync(change.absPath, change.after, 'utf8');
      }
      allChanges.push({
        codemod: change.codemod,
        file: change.file,
        details: change.details,
        applied: Boolean(write),
      });
    }
  }

  return {
    projectRoot,
    mode: write ? 'write' : 'dry-run',
    codemodsRun: selected.map((c) => c.name),
    changes: allChanges,
  };
}

// CLI entry
if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('codemod.mjs')) {
  const { flags } = parseArgs(process.argv.slice(2));
  if (flags.help || flags.h) {
    console.log(HELP);
    process.exit(0);
  }

  if (flags.list) {
    console.log('Available Slice.js codemods:\n');
    for (const mod of CODEMODS) {
      console.log(`  ${mod.name.padEnd(22)} [${mod.kind.padEnd(9)}] ${mod.description}`);
    }
    process.exit(0);
  }

  const target = typeof flags.path === 'string' ? flags.path : process.cwd();
  const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()).filter(Boolean) : null;
  const all = Boolean(flags.all);
  const write = Boolean(flags.write);
  const force = Boolean(flags.force);

  try {
    const result = runCodemods(target, { only, all, write, force });
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
      process.exit(0);
    }

    const header = `Slice.js Codemod (${result.mode.toUpperCase()})`;
    console.log(header);
    console.log('='.repeat(header.length));
    console.log(`Codemods: ${result.codemodsRun.join(', ')} | Files affected: ${result.changes.length}\n`);

    if (result.changes.length === 0) {
      console.log('No changes needed.');
    } else {
      for (const c of result.changes) {
        const verb = result.mode === 'write' ? 'UPDATED' : 'WOULD UPDATE';
        console.log(`  ${verb} [${c.codemod}] ${c.file}`);
        for (const d of c.details) console.log(`    - ${d}`);
      }
      if (!write) {
        console.log('\nDry-run only — re-run with --write to apply these changes.');
      }
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
