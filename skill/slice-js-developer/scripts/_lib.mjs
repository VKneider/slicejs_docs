// Shared zero-dependency helpers for slice-js-developer skill scripts.
// Node >= 20 ESM only; works on Windows, macOS, and Linux.

import fs from 'node:fs';
import path from 'node:path';

export const REGISTRY_CATEGORIES = new Set(['Visual', 'Service', 'shared']);
export const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-static',
  'build',
  '.git',
  '.claude',
  '.opencode',
  '.agents',
  'coverage',
  'playwright-report',
  'test-results',
  'bundles',
]);

/**
 * Parse simple CLI flags: --flag, --key value, --key=value, positional args.
 */
export function parseArgs(argv) {
  const flags = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      positionals.push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    if (eq !== -1) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      continue;
    }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = true;
    }
  }
  return { flags, positionals };
}

/**
 * Locate the Slice.js project root and src/ directory starting from startDir.
 */
export function resolveSliceProject(startDir = process.cwd()) {
  const abs = path.resolve(startDir);
  const candidates = [
    { root: abs, src: path.join(abs, 'src'), config: path.join(abs, 'src', 'sliceConfig.json') },
    { root: abs, src: path.join(abs, 'src'), config: path.join(abs, 'sliceConfig.json') },
    {
      root: path.join(abs, 'frontend'),
      src: path.join(abs, 'frontend', 'src'),
      config: path.join(abs, 'frontend', 'src', 'sliceConfig.json'),
    },
    {
      root: path.join(abs, 'app'),
      src: path.join(abs, 'app', 'src'),
      config: path.join(abs, 'app', 'src', 'sliceConfig.json'),
    },
  ];

  for (const c of candidates) {
    if (fs.existsSync(c.config)) {
      return {
        projectRoot: c.root,
        srcDir: fs.existsSync(c.src) ? c.src : c.root,
        configPath: c.config,
      };
    }
  }

  // Fallback: directory already has src/Components
  const fallbackSrc = fs.existsSync(path.join(abs, 'src', 'Components'))
    ? path.join(abs, 'src')
    : fs.existsSync(path.join(abs, 'Components'))
      ? abs
      : path.join(abs, 'src');

  return {
    projectRoot: abs,
    srcDir: fallbackSrc,
    configPath: fs.existsSync(path.join(fallbackSrc, 'sliceConfig.json'))
      ? path.join(fallbackSrc, 'sliceConfig.json')
      : null,
  };
}

export function readJsonSafe(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Parse src/Components/components.js into a Map<componentName, category>.
 * Supports both CLI v4 flat map ({ "Button": "Visual" }) and legacy grouped shape ({ Visual: ["Button"] }).
 */
export function readComponentsRegistry(srcDir) {
  const map = new Map();
  const regPath = path.join(srcDir, 'Components', 'components.js');
  if (!fs.existsSync(regPath)) return { map, path: null };

  const source = fs.readFileSync(regPath, 'utf8');
  // Strip comments first
  const clean = stripJsCommentsPreserveLines(source);

  // Detect grouped shape: Category: [ 'A', 'B' ]
  const groupedRe = /['"]?([A-Za-z0-9_]+)['"]?\s*:\s*\[([^\]]*)\]/g;
  let gm;
  let foundGrouped = false;
  while ((gm = groupedRe.exec(clean)) !== null) {
    foundGrouped = true;
    const category = gm[1];
    const items = gm[2].match(/['"`]([A-Za-z0-9_]+)['"`]/g) || [];
    for (const raw of items) {
      map.set(raw.slice(1, -1), category);
    }
  }

  if (!foundGrouped) {
    const flatRe = /['"`]?([A-Za-z0-9_]+)['"`]?\s*:\s*['"`]([A-Za-z0-9_]+)['"`]/g;
    let fm;
    while ((fm = flatRe.exec(clean)) !== null) {
      map.set(fm[1], fm[2]);
    }
  }

  return { map, path: regPath };
}

/**
 * Walk files recursively with directory skip filters and extension filtering.
 */
export function walkFiles(dir, { extensions = null, skipDirs = SKIP_DIRS, skipRegistry = false, componentsDir = null } = {}) {
  const results = [];
  if (!dir || !fs.existsSync(dir)) return results;

  function visit(current) {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name)) continue;
        if (skipRegistry && componentsDir) {
          const rel = path.relative(componentsDir, full);
          if (!rel.startsWith('..')) {
            const top = rel.split(path.sep)[0];
            if (REGISTRY_CATEGORIES.has(top)) continue;
          }
        }
        visit(full);
      } else if (entry.isFile()) {
        if (/\.(spec|test|generated)\.(m?js|ts|d\.ts)$/i.test(entry.name)) continue;
        if (entry.name === 'components.js') continue;
        if (!extensions || extensions.has(path.extname(entry.name).toLowerCase())) {
          results.push(full);
        }
      }
    }
  }

  visit(dir);
  results.sort();
  return results;
}

/**
 * Replace JS comments with spaces while preserving line numbers and string literals.
 */
export function stripJsCommentsPreserveLines(source) {
  let out = '';
  let i = 0;
  const len = source.length;
  let quote = null;

  while (i < len) {
    const ch = source[i];
    const next = source[i + 1];

    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < len && source[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      out += '  ';
      i += 2;
      while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
        out += source[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      if (i < len) {
        out += '  ';
        i += 2;
      }
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

/**
 * Replace HTML comments with spaces while preserving line numbers.
 */
export function stripHtmlCommentsPreserveLines(source) {
  return source.replace(/<!--[\s\S]*?-->/g, (match) => match.replace(/[^\n]/g, ' '));
}

/**
 * Replace CSS comments with spaces while preserving line numbers.
 */
export function stripCssCommentsPreserveLines(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '));
}

/**
 * Check if a file or specific 1-based line has an opt-out pragma:
 *   slice-audit:ignore-file [ruleId]
 *   slice-audit:ignore [ruleId] (on same line or previous line)
 */
export function isIgnored(rawSource, lineNumber, ruleId) {
  const lines = rawSource.split(/\r?\n/);

  // File-level pragma in first 10 lines
  const head = lines.slice(0, 10).join('\n');
  const fileMatch = head.match(/slice-audit:ignore-file(?:\s+([a-z0-9_,-]+))?/i);
  if (fileMatch) {
    if (!fileMatch[1]) return true;
    const rules = fileMatch[1].split(',').map((r) => r.trim().toLowerCase());
    if (rules.includes(ruleId.toLowerCase())) return true;
  }

  const checkLine = (idx) => {
    const text = lines[idx];
    if (!text) return false;
    const m = text.match(/slice-audit:ignore(?!-file)(?:\s+([a-z0-9_,-]+))?/i);
    if (!m) return false;
    if (!m[1]) return true;
    const rules = m[1].split(',').map((r) => r.trim().toLowerCase());
    return rules.includes(ruleId.toLowerCase());
  };

  return checkLine(lineNumber - 1) || checkLine(lineNumber - 2);
}

/**
 * Compute 1-based line number from a character offset.
 */
export function lineOfIndex(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text[i] === '\n') line += 1;
  }
  return line;
}

export function relPath(root, filePath) {
  return path.relative(root, filePath).replace(/\\/g, '/');
}

export function formatFindings(findings, { format = 'text', title = 'Slice Audit Report', summary = {} } = {}) {
  if (format === 'json') {
    return JSON.stringify({ title, summary, findings }, null, 2);
  }

  if (format === 'markdown') {
    const lines = [`# ${title}`, ''];
    const summaryPairs = Object.entries(summary).map(([k, v]) => `**${k}:** ${v}`);
    if (summaryPairs.length) lines.push(summaryPairs.join(' · '), '');
    if (findings.length === 0) {
      lines.push('No issues found.');
      return lines.join('\n');
    }
    lines.push('| Severity | Rule | Location | Suggestion |');
    lines.push('| --- | --- | --- | --- |');
    for (const f of findings) {
      const loc = `${f.file}${f.line ? `:${f.line}` : ''}`;
      const msg = String(f.message).replace(/\|/g, '\\|');
      lines.push(`| ${f.severity} | \`${f.rule}\` | \`${loc}\` | ${msg} |`);
    }
    return lines.join('\n');
  }

  // Plain text
  const out = [title, '='.repeat(title.length)];
  const summaryPairs = Object.entries(summary).map(([k, v]) => `${k}: ${v}`);
  if (summaryPairs.length) out.push(summaryPairs.join(' | '));
  out.push('');

  if (findings.length === 0) {
    out.push('OK — no findings.');
    return out.join('\n');
  }

  const byFile = new Map();
  for (const f of findings) {
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push(f);
  }

  for (const [file, items] of byFile.entries()) {
    out.push(file);
    for (const f of items) {
      const loc = f.line ? `L${f.line}` : '-';
      const badge = f.severity.toUpperCase().padEnd(6);
      const installTag = f.installHint ? ` [${f.installHint}]` : '';
      out.push(`  ${badge} ${loc.padEnd(6)} (${f.rule}) ${f.message}${installTag}`);
    }
    out.push('');
  }

  return out.join('\n').trimEnd();
}
