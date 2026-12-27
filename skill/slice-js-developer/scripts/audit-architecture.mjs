#!/usr/bin/env node
// Audit Slice.js app-level architecture, modularization, lifecycle leaks, XSS
// boundaries, and detached MultiRoute traps — strictly complementary to
// `slice doctor` / `slice build` / `slice lint` (no duplicated CLI checks).
//
// Usage:
//   node scripts/audit-architecture.mjs [--path <dir>] [--format text|json|markdown]
//                                       [--fail-on error|warn] [--rule <id>]

import fs from 'node:fs';
import path from 'node:path';
import {
  REGISTRY_CATEGORIES,
  formatFindings,
  isIgnored,
  lineOfIndex,
  parseArgs,
  relPath,
  resolveSliceProject,
  stripHtmlCommentsPreserveLines,
  stripJsCommentsPreserveLines,
  walkFiles,
} from './_lib.mjs';

const HELP = `Usage: node audit-architecture.mjs [options]

Audit Slice.js app-level modularization conventions (folder boundaries, pure
siblings, pure src/lib/, component size thresholds, redundant singleton checks,
duplicate tooltips). Strictly complementary to \`slice doctor\`, which natively
owns AST lifecycle, security (XSS), CSS, and routing invariants.

Options:
  --path <dir>            Project root (auto-detects src/sliceConfig.json)
  --format <fmt>          Output format: text (default), json, markdown
  --rule <id>             Run only a specific rule id
  --fail-on <level>       Exit 1 on: error, warn (default: none)
  --help                  Show this help`;

const RETIRED_RULES = Object.freeze({
  'unsafe-innerhtml-clear': 'Moved to `slice doctor` (AST-backed, fixable): run `slice doctor --fix --only component.unsafe-innerhtml-clear` or `slice doctor explain component.unsafe-innerhtml-clear`.',
  'route-missing-update': 'Moved to `slice doctor` (AST-backed): run `slice doctor explain route.missing-update`.',
  'unsafe-innerhtml-xss': 'Moved to `slice doctor` (AST-backed): run `slice doctor explain component.unsafe-innerhtml-xss`.',
  'detached-update-isconnected': 'Moved to `slice doctor` (AST-backed): run `slice doctor explain component.detached-update-isconnected`.',
  'loading-missing-delay': 'Retired: Slice v4.x defaults app-level Loading to delayMs: 150, minVisibleMs: 300 automatically.'
});

function checkLibDir(projectRoot, srcDir, findings) {
  const libDir = path.join(srcDir, 'lib');
  if (!fs.existsSync(libDir)) return;
  const files = walkFiles(libDir, { extensions: new Set(['.js', '.mjs']) });
  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    const rel = relPath(projectRoot, file);
    if (path.basename(file) === 'swapChildren.js') continue;
    const cleaned = stripJsCommentsPreserveLines(raw);
    const sliceRe = /\bslice\.(build|events|context|controller|router)\b/g;
    let m;
    while ((m = sliceRe.exec(cleaned)) !== null) {
      const line = lineOfIndex(cleaned, m.index);
      if (isIgnored(raw, line, 'impure-lib')) continue;
      findings.push({
        file: rel,
        line,
        severity: 'warn',
        rule: 'impure-lib',
        message: `src/lib/ should stay 100% pure (zero slice.*); move stateful/Slice logic using slice.${m[1]} to a Service in AppServices/.`,
      });
      break;
    }
  }
}

function checkComponentFolders(projectRoot, componentsDir, findings) {
  if (!fs.existsSync(componentsDir)) return;

  function scanDirs(dir) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      const relFromComp = path.relative(componentsDir, full);
      const top = relFromComp.split(path.sep)[0];
      if (REGISTRY_CATEGORIES.has(top)) continue;

      if (/^(helpers|utils)$/i.test(entry.name)) {
        findings.push({
          file: relPath(projectRoot, full),
          line: 1,
          severity: 'warn',
          rule: 'no-junk-drawer-dir',
          message: `Avoid generic "${entry.name}/" folder inside Components/. Use role-named sibling files (*.mapper.js, *.store.js) or pure src/lib/.`,
        });
      }
      scanDirs(full);
    }
  }

  scanDirs(componentsDir);
}

function checkJsFile(projectRoot, file, findings) {
  const raw = fs.readFileSync(file, 'utf8');
  const rel = relPath(projectRoot, file);
  const cleaned = stripJsCommentsPreserveLines(raw);
  const base = path.basename(file, path.extname(file));
  const parentDir = path.basename(path.dirname(file));
  const isSibling = base !== parentDir;
  const lineCount = raw.split(/\r?\n/).length;

  // 1. Forbidden legacy *.view.js / *.modal.view.js / *.scenes.js
  if (/\.(?:view|modal\.view|scenes)\.js$/i.test(rel)) {
    if (!isIgnored(raw, 1, 'no-view-js')) {
      findings.push({
        file: rel,
        line: 1,
        severity: 'error',
        rule: 'no-view-js',
        message: 'Forbidden legacy UI helper filename (*.view.js / *.scenes.js). Convert into a real Slice Visual component via `slice component create`.',
      });
    }
    return;
  }

  // 2. Sibling JS files inside component folders must remain pure (no DOM / slice.build)
  if (isSibling) {
    const domRe = /\b(document\.createElement\s*\(|innerHTML\b|slice\.build\s*\()/g;
    let m;
    while ((m = domRe.exec(cleaned)) !== null) {
      const line = lineOfIndex(cleaned, m.index);
      if (isIgnored(raw, line, 'pure-sibling-file')) continue;
      findings.push({
        file: rel,
        line,
        severity: 'error',
        rule: 'pure-sibling-file',
        message: `Sibling file must stay pure (found ${m[1].trim()}). Move UI construction to a real Slice Visual component or AppService.`,
      });
      break;
    }
    return;
  }

  // 3. Component size thresholds (>800 error, >450 warn)
  if (lineCount > 800 && !isIgnored(raw, 1, 'monolithic-component')) {
    findings.push({
      file: rel,
      line: 1,
      severity: 'error',
      rule: 'monolithic-component',
      message: `Component is ${lineCount} lines (> 800). Split interactive tabs/dialogs into *Panel/*Modal components and extract pure logic to role-named sibling files.`,
    });
  } else if (lineCount > 450 && !isIgnored(raw, 1, 'large-component')) {
    findings.push({
      file: rel,
      line: 1,
      severity: 'warn',
      rule: 'large-component',
      message: `Component is ${lineCount} lines (> 450). Review blocks to extract into *Panel/*Modal or *.mapper.js / *.store.js before adding new features.`,
    });
  }

  // 4. Redundant singleton ternary: slice.getComponent(...) ?? await slice.build(..., { singleton: true ... })
  const singletonRe = /\bslice\.(?:controller\.)?getComponent\s*\([^)]+\)\s*(?:\?\?|\|\|)\s*\(?\s*await\s+slice\.build\s*\(/g;
  let sm;
  while ((sm = singletonRe.exec(cleaned)) !== null) {
    const line = lineOfIndex(cleaned, sm.index);
    if (isIgnored(raw, line, 'redundant-singleton-check')) continue;
    findings.push({
      file: rel,
      line,
      severity: 'warn',
      rule: 'redundant-singleton-check',
      message: 'Redundant `slice.getComponent() ?? await slice.build()` — `await slice.build(Name, { singleton: true, sliceId })` already returns the existing singleton.',
    });
  }

  // 5. Duplicate title + data-tooltip in JS strings/attributes
  const dupTipRe = /title\s*=\s*["'][^"']+["'][^>]*data-tooltip\s*=|data-tooltip\s*=\s*["'][^"']+["'][^>]*title\s*=/gi;
  let dt;
  while ((dt = dupTipRe.exec(cleaned)) !== null) {
    const line = lineOfIndex(cleaned, dt.index);
    if (isIgnored(raw, line, 'duplicate-tooltip-title')) continue;
    findings.push({
      file: rel,
      line,
      severity: 'warn',
      rule: 'duplicate-tooltip-title',
      message: 'Element has both `title` and `data-tooltip` (renders a native tooltip over ToolTipProvider). Remove `title` and keep `data-tooltip` + `aria-label`.',
    });
  }
}

function checkHtmlFile(projectRoot, file, findings) {
  const raw = fs.readFileSync(file, 'utf8');
  const rel = relPath(projectRoot, file);
  const cleaned = stripHtmlCommentsPreserveLines(raw);

  const tagRe = /<[a-z0-9-]+(?=[\s>])([^>]*)>/gi;
  let m;
  while ((m = tagRe.exec(cleaned)) !== null) {
    const attrs = m[1] || '';
    if (/\btitle\s*=/.test(attrs) && /\bdata-tooltip\s*=/.test(attrs)) {
      const line = lineOfIndex(cleaned, m.index);
      if (isIgnored(raw, line, 'duplicate-tooltip-title')) continue;
      findings.push({
        file: rel,
        line,
        severity: 'warn',
        rule: 'duplicate-tooltip-title',
        message: 'Element has both `title` and `data-tooltip` (causes double tooltip with ToolTipProvider). Remove `title` and keep `data-tooltip` + `aria-label`.',
      });
    }
  }
}

export function auditArchitecture(targetDir = process.cwd(), options = {}) {
  const ruleFilter = options.rule || null;
  if (ruleFilter && RETIRED_RULES[ruleFilter]) {
    throw new Error(`Rule "${ruleFilter}" was retired from audit-architecture.mjs. ${RETIRED_RULES[ruleFilter]}`);
  }

  const { projectRoot, srcDir } = resolveSliceProject(targetDir);
  const componentsDir = path.join(srcDir, 'Components');

  const findings = [];
  checkLibDir(projectRoot, srcDir, findings);
  checkComponentFolders(projectRoot, componentsDir, findings);

  const files = walkFiles(componentsDir, {
    extensions: new Set(['.js', '.mjs', '.html']),
    skipRegistry: true,
    componentsDir,
  });

  for (const file of files) {
    if (file.endsWith('.js') || file.endsWith('.mjs')) {
      checkJsFile(projectRoot, file, findings);
    } else if (file.endsWith('.html')) {
      checkHtmlFile(projectRoot, file, findings);
    }
  }

  const filtered = ruleFilter ? findings.filter((f) => f.rule === ruleFilter) : findings;

  const summary = {
    filesScanned: files.length,
    total: filtered.length,
    errors: filtered.filter((f) => f.severity === 'error').length,
    warnings: filtered.filter((f) => f.severity === 'warn').length,
  };

  return { projectRoot, srcDir, findings: filtered, summary };
}

// CLI entry
if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('audit-architecture.mjs')) {
  const { flags } = parseArgs(process.argv.slice(2));
  if (flags.help || flags.h) {
    console.log(HELP);
    process.exit(0);
  }

  const target = typeof flags.path === 'string' ? flags.path : process.cwd();
  const format = typeof flags.format === 'string' ? flags.format : 'text';
  const rule = typeof flags.rule === 'string' ? flags.rule : null;
  const failOn = typeof flags['fail-on'] === 'string' ? flags['fail-on'] : 'none';

  try {
    const result = auditArchitecture(target, { rule });
    console.log(
      formatFindings(result.findings, {
        format,
        title: 'Slice.js Architecture & Modularization Audit',
        summary: result.summary,
      }),
    );

    if (failOn === 'warn' && result.findings.length > 0) process.exit(1);
    if (failOn === 'error' && result.summary.errors > 0) process.exit(1);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
