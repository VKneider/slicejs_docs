#!/usr/bin/env node
// Audit Slice.js app architecture, modularization, lifecycle leaks, XSS safety,
// detached MultiRoute traps, and CSS theme hygiene.
//
// Generalized from production Slice.js v4.x guardrails.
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
  readComponentsRegistry,
  readJsonSafe,
  relPath,
  resolveSliceProject,
  stripCssCommentsPreserveLines,
  stripHtmlCommentsPreserveLines,
  stripJsCommentsPreserveLines,
  walkFiles,
} from './_lib.mjs';

const HELP = `Usage: node audit-architecture.mjs [options]

Audit Slice.js modularization, lifecycle/leaks, XSS boundaries, MultiRoute traps,
and CSS theme hygiene in app-owned code.

Options:
  --path <dir>            Project root (auto-detects src/sliceConfig.json)
  --format <fmt>          Output format: text (default), json, markdown
  --rule <id>             Run only a specific rule id
  --fail-on <level>       Exit 1 on: error, warn (default: none)
  --help                  Show this help`;

function extractMethodBlock(cleaned, methodName) {
  const re = new RegExp(`(^|\\n)[ \\t]*(?:async\\s+)?${methodName}\\s*\\([^)]*\\)\\s*\\{`, 'm');
  const m = re.exec(cleaned);
  if (!m) return null;
  const openBrace = m.index + m[0].length - 1;
  let depth = 1;
  let quote = null;
  for (let i = openBrace + 1; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (quote) {
      if (ch === '\\') {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return {
          body: cleaned.slice(openBrace + 1, i),
          bodyStart: openBrace + 1,
        };
      }
    }
  }
  return null;
}

function extractRouteComponents(srcDir) {
  const routesPath = path.join(srcDir, 'routes.js');
  if (!fs.existsSync(routesPath)) return new Set();
  const cleaned = stripJsCommentsPreserveLines(fs.readFileSync(routesPath, 'utf8'));
  const names = new Set();
  const re = /\bcomponent\s*:\s*['"`]([A-Za-z0-9_]+)['"`]/g;
  let m;
  while ((m = re.exec(cleaned)) !== null) {
    names.add(m[1]);
  }
  return names;
}

function checkConfig(projectRoot, configPath, findings) {
  if (!configPath) return;
  const cfg = readJsonSafe(configPath);
  if (!cfg) return;
  const rel = relPath(projectRoot, configPath);

  if (cfg.loading?.enabled === true && cfg.loading.delayMs === undefined) {
    findings.push({
      file: rel,
      line: 1,
      severity: 'warn',
      rule: 'loading-missing-delay',
      message: 'loading.enabled is true without delayMs (defaults to 0ms and flashes on fast routes). Set "delayMs": 150, "minVisibleMs": 300.',
    });
  }

  if (cfg.context?.enabled === true && cfg.events?.enabled === false) {
    findings.push({
      file: rel,
      line: 1,
      severity: 'error',
      rule: 'context-requires-events',
      message: 'context.enabled is true while events.enabled is false; ContextManager reactivity requires EventManager.',
    });
  }
}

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

function checkJsFile(projectRoot, componentsDir, file, routeComponents, registryMap, findings) {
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

  // Main component class checks
  const isClass = /\bexport\s+default\s+class\b/.test(cleaned);
  const isVisualClass = /\bextends\s+HTMLElement\b/.test(cleaned);

  // 3. Component size thresholds (>800 error/high, >450 warn)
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

  // 4. Missing static props on component class
  if (isClass && !/\bstatic\s+props\s*=/.test(cleaned) && !isIgnored(raw, 1, 'missing-static-props')) {
    findings.push({
      file: rel,
      line: 1,
      severity: 'warn',
      rule: 'missing-static-props',
      message: 'Component class does not declare `static props` (declare `static props = {}` if it accepts no props so `slice types generate` stays accurate).',
    });
  }

  // 5. innerHTML = '' without destroyByContainer / swapChildren nearby
  const clearRe = /\.innerHTML\s*=\s*(?:''|""|``)/g;
  let cm;
  while ((cm = clearRe.exec(cleaned)) !== null) {
    const line = lineOfIndex(cleaned, cm.index);
    if (isIgnored(raw, line, 'unsafe-innerhtml-clear')) continue;
    const windowBefore = cleaned.slice(Math.max(0, cm.index - 260), cm.index);
    if (/\b(destroyByContainer|destroyComponent|swapChildren)\b/.test(windowBefore)) continue;
    findings.push({
      file: rel,
      line,
      severity: 'error',
      rule: 'unsafe-innerhtml-clear',
      message: 'Clearing container with `.innerHTML = ""` without `destroyByContainer` / `swapChildren` leaks child Slice components.',
    });
  }

  // 6. Interpolated innerHTML without HtmlService / sanitize (potential XSS)
  const xssRe = /\.innerHTML\s*[+]?=\s*`[^`]*\$\{[^}]+\}[^`]*`/g;
  let xm;
  while ((xm = xssRe.exec(cleaned)) !== null) {
    const line = lineOfIndex(cleaned, xm.index);
    if (isIgnored(raw, line, 'unsafe-innerhtml-xss')) continue;
    if (/\bsanitize(?:RichText)?\s*\(/i.test(xm[0])) continue;
    findings.push({
      file: rel,
      line,
      severity: 'error',
      rule: 'unsafe-innerhtml-xss',
      message: 'Interpolated template assigned to `.innerHTML` without `HtmlService.sanitize(...)`. Use `textContent` for plain text or sanitize rich HTML.',
    });
  }

  // 7. Detached MultiRoute.update() trap: .isConnected checked inside update()
  const updateBlock = extractMethodBlock(cleaned, 'update');
  if (updateBlock && /\.isConnected\b/.test(updateBlock.body)) {
    const localIdx = updateBlock.body.search(/\.isConnected\b/);
    const line = lineOfIndex(cleaned, updateBlock.bodyStart + localIdx);
    if (!isIgnored(raw, line, 'detached-update-isconnected')) {
      findings.push({
        file: rel,
        line,
        severity: 'error',
        rule: 'detached-update-isconnected',
        message: 'Checking `.isConnected` inside `update()` fails under MultiRoute (cached views run `update()` while detached). Check `child.parentElement === container` instead.',
      });
    }
  }

  // 8. Route component missing update()
  if (isVisualClass && routeComponents.has(base) && !/\b(?:async\s+)?update\s*\(/.test(cleaned)) {
    // Only warn for non-trivial views (pages that fetch or build children)
    if (/\b(?:fetch|api|slice\.build|load)\b/i.test(cleaned) && !isIgnored(raw, 1, 'route-missing-update')) {
      findings.push({
        file: rel,
        line: 1,
        severity: 'warn',
        rule: 'route-missing-update',
        message: `Routed component "${base}" is referenced in routes.js but has no \`update()\` method (cached MultiRoute views will show stale data on revisit).`,
      });
    }
  }

  // 9. Redundant singleton ternary: slice.getComponent(...) ?? await slice.build(..., { singleton: true ... })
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

  // 10. console.log in components
  const consoleRe = /\bconsole\.log\s*\(/g;
  let logM;
  while ((logM = consoleRe.exec(cleaned)) !== null) {
    const line = lineOfIndex(cleaned, logM.index);
    if (isIgnored(raw, line, 'no-console-log')) continue;
    findings.push({
      file: rel,
      line,
      severity: 'warn',
      rule: 'no-console-log',
      message: 'Prefer `slice.logger.logInfo(...)` over `console.log(...)` so production log filtering works.',
    });
  }

  // 11. Duplicate title + data-tooltip in JS string/attributes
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

  // 12. Undeclared/unregistered component warning if class exists in app category
  if (isClass && registryMap.size > 0 && !registryMap.has(base) && !isIgnored(raw, 1, 'unregistered-component')) {
    findings.push({
      file: rel,
      line: 1,
      severity: 'error',
      rule: 'unregistered-component',
      message: `Component "${base}" is not registered in src/Components/components.js. Run \`slice component list\` or \`slice docs generate\`.`,
    });
  }
}

function checkHtmlFile(projectRoot, file, findings) {
  const raw = fs.readFileSync(file, 'utf8');
  const rel = relPath(projectRoot, file);
  const cleaned = stripHtmlCommentsPreserveLines(raw);

  // Duplicate title + data-tooltip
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

function checkCssFile(projectRoot, file, findings) {
  const raw = fs.readFileSync(file, 'utf8');
  const rel = relPath(projectRoot, file);
  const cleaned = stripCssCommentsPreserveLines(raw);

  // 1. transition: all
  const transRe = /\btransition\s*:\s*all\b/gi;
  let tm;
  while ((tm = transRe.exec(cleaned)) !== null) {
    const line = lineOfIndex(cleaned, tm.index);
    if (isIgnored(raw, line, 'no-transition-all')) continue;
    findings.push({
      file: rel,
      line,
      severity: 'warn',
      rule: 'no-transition-all',
      message: 'Avoid `transition: all`; transition explicit properties (e.g. `opacity, transform, border-color`).',
    });
  }

  // 2. Hardcoded hex colors outside var(--token, #fallback)
  const lines = cleaned.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const lineText = lines[i];
    if (!/#[0-9a-fA-F]{3,8}\b/.test(lineText)) continue;
    // Ignore CSS custom property declarations (--foo: #...) and fallbacks inside var(--x, #...)
    if (/^\s*--[a-zA-Z0-9_-]+\s*:/.test(lineText)) continue;
    const withoutVarFallbacks = lineText.replace(/var\s*\([^)]*\)/g, '');
    if (!/#[0-9a-fA-F]{3,8}\b/.test(withoutVarFallbacks)) continue;
    const lineNum = i + 1;
    if (isIgnored(raw, lineNum, 'hardcoded-hex-color')) continue;
    findings.push({
      file: rel,
      line: lineNum,
      severity: 'warn',
      rule: 'hardcoded-hex-color',
      message: 'Hardcoded hex color in component CSS breaks theme switching; use `var(--token)` instead.',
    });
  }
}

export function auditArchitecture(targetDir = process.cwd(), options = {}) {
  const { projectRoot, srcDir, configPath } = resolveSliceProject(targetDir);
  const componentsDir = path.join(srcDir, 'Components');
  const { map: registryMap } = readComponentsRegistry(srcDir);
  const routeComponents = extractRouteComponents(srcDir);

  const findings = [];
  checkConfig(projectRoot, configPath, findings);
  checkLibDir(projectRoot, srcDir, findings);
  checkComponentFolders(projectRoot, componentsDir, findings);

  const files = walkFiles(componentsDir, {
    extensions: new Set(['.js', '.mjs', '.html', '.css']),
    skipRegistry: true,
    componentsDir,
  });

  for (const file of files) {
    if (file.endsWith('.js') || file.endsWith('.mjs')) {
      checkJsFile(projectRoot, componentsDir, file, routeComponents, registryMap, findings);
    } else if (file.endsWith('.html')) {
      checkHtmlFile(projectRoot, file, findings);
    } else if (file.endsWith('.css')) {
      checkCssFile(projectRoot, file, findings);
    }
  }

  const ruleFilter = options.rule || null;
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

  const result = auditArchitecture(target, { rule });
  console.log(
    formatFindings(result.findings, {
      format,
      title: 'Slice.js Architecture & Lifecycle Audit',
      summary: result.summary,
    }),
  );

  if (failOn === 'warn' && result.findings.length > 0) process.exit(1);
  if (failOn === 'error' && result.summary.errors > 0) process.exit(1);
}
