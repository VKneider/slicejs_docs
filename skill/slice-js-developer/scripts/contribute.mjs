#!/usr/bin/env node
// Audit local modifications to Slice.js registry components (Visual/ & Service/)
// and generate ready-to-use upstream Issue / PR / handoff drafts.
// Zero dependencies, Node >= 20 ESM. Read-only unless `--out <file>` is passed.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  parseArgs,
  resolveSliceProject,
  readJsonSafe,
  readComponentsRegistry,
  stripJsCommentsPreserveLines,
} from './_lib.mjs';

const toPosix = (p) => String(p || '').replace(/\\/g, '/');

export const DEFAULT_REMOTE_BASE =
  'https://raw.githubusercontent.com/VKneider/slicejs-components/master/src/Components';

export const TARGET_REPOS = {
  components: {
    repo: 'VKneider/slicejs-components',
    url: 'https://github.com/VKneider/slicejs-components',
    label: 'Slice.js Components (Visual / Service registry)',
    readFirst: ['CONTRIBUTING.md', 'COMPONENT_API_STANDARDS.md', 'WANTED_COMPONENTS.md', 'AGENTS.md'],
    checklist: [
      'Confirm the component or fix is generic (no app-specific imports, copy, routes, or storage keys).',
      'Keep public `static props` backward-compatible (use deprecated aliases instead of breaking renames).',
      'Add or update `<ComponentName>.spec.js` (Playwright E2E against the real Slice runtime).',
      'Add or update `src/markdown/<component>.md` and run the repo docs lint/generate commands.',
      'Run the component unit, lint, Playwright E2E, and build gates documented in `CONTRIBUTING.md`.',
    ],
  },
  framework: {
    repo: 'VKneider/slice.js',
    url: 'https://github.com/VKneider/slice.js',
    label: 'Slice.js Web Framework (runtime, router, lifecycle, server, SEO)',
    readFirst: ['AGENTS.md', '.github/ISSUE_TEMPLATE/bug_report.md', '.github/PULL_REQUEST_TEMPLATE.md'],
    checklist: [
      'Confirm the issue reproduces outside app-specific code (ideally in a minimal `slice init` app).',
      'Include expected vs actual behavior, console/stack output, and minimal reproduction steps.',
      'Exclude secrets, tokens, or real user data from `sliceConfig.json` and logs.',
      'If opening a PR, add a regression test under `Slice/tests/` and update `slice.js_docs` if behavior changed.',
    ],
  },
  cli: {
    repo: 'VKneider/slicejs-cli',
    url: 'https://github.com/VKneider/slicejs-cli',
    label: 'Slice.js CLI (dev server, bundler, doctor, types, docs, registry)',
    readFirst: ['AGENTS.md', 'CHANGELOG.md'],
    checklist: [
      'Include the exact CLI command executed (and `--json` output if available).',
      'Include expected vs actual exit code and diagnostic output.',
      'Confirm whether the issue reproduces on a minimal project fixture.',
      'If opening a PR, add a `node:test` case under `tests/` and update CLI docs in `slice.js_docs`.',
    ],
  },
  docs: {
    repo: 'VKneider/slice.js_docs',
    url: 'https://github.com/VKneider/slice.js_docs',
    label: 'Slice.js Docs & Developer Skill',
    readFirst: ['AGENTS.md'],
    checklist: [
      'Identify the exact `markdown/` page or `skill/slice-js-developer/` reference affected.',
      'Edit Markdown source files only (never hand-edit generated component pages or `llm.txt`).',
      'Run the docs parser / LLM builder and skill manifest tests before opening a PR.',
    ],
  },
};

const LOCAL_MARKER_RE = /(?:\/\/|\/\*|<!--)\s*slice-local\s*:\s*([^\r\n*]+?)(?:\*\/|-->|$)/i;
const SYNC_COMMIT_RE = /\b(slice\s+sync|slice\s+get|sync\s+registry|update\s+visual\s+components)\b/i;
const APP_COUPLING_IMPORT_RE =
  /(?:import\s+[\s\S]*?\s+from\s+|import\s*\(\s*)['"`](\.\.?\/[^'"`]+)['"`]/g;
const SENSITIVE_KEY_RE = /(secret|token|password|passwd|apikey|api_key|private|credential|cookie|session|auth)/i;

function runGit(cwd, args) {
  try {
    const out = execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    });
    return { ok: true, out };
  } catch {
    return { ok: false, out: '' };
  }
}

function isGitRepo(dir) {
  const res = runGit(dir, ['rev-parse', '--is-inside-work-tree']);
  return res.ok && res.out.trim() === 'true';
}

function listComponentFiles(compDir) {
  const files = [];
  if (!fs.existsSync(compDir)) return files;
  const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        visit(full);
      } else if (entry.isFile() && /\.(js|mjs|html|css|md)$/i.test(entry.name)) {
        files.push(full);
      }
    }
  };
  visit(compDir);
  return files.sort();
}

function extractLocalMarkers(compDir, projectRoot) {
  const markers = [];
  for (const file of listComponentFiles(compDir)) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const match = lines[i].match(LOCAL_MARKER_RE);
      if (match) {
        markers.push({
          file: toPosix(path.relative(projectRoot, file)),
          line: i + 1,
          note: match[1].trim(),
        });
      }
    }
  }
  return markers;
}

function checkUpstreamPortability(compDir, projectRoot, registryMap) {
  const issues = [];
  const componentsRoot = path.resolve(compDir, '..', '..');

  for (const file of listComponentFiles(compDir)) {
    if (!/\.(js|mjs)$/i.test(file) || /\.(spec|test)\.(js|mjs)$/i.test(file)) continue;
    const raw = fs.readFileSync(file, 'utf8');
    const clean = stripJsCommentsPreserveLines(raw);
    const relFile = toPosix(path.relative(projectRoot, file));

    APP_COUPLING_IMPORT_RE.lastIndex = 0;
    let m;
    while ((m = APP_COUPLING_IMPORT_RE.exec(clean)) !== null) {
      const spec = m[1];
      const resolved = path.resolve(path.dirname(file), spec);
      const relToComponents = toPosix(path.relative(componentsRoot, resolved));
      // Allowed inside a registry component: own folder, sibling shared/, Visual/, Service/
      const isAllowed =
        relToComponents.startsWith('Visual/') ||
        relToComponents.startsWith('Service/') ||
        relToComponents.startsWith('shared/') ||
        resolved.startsWith(path.resolve(compDir));
      if (!isAllowed) {
        issues.push({
          kind: 'app-import',
          file: relFile,
          detail: `Imports app-specific path "${spec}" — decouple before opening a PR to slicejs-components.`,
        });
      }
    }

    // Check slice.build('SomeAppComponent') calls against registryMap
    const buildRe = /slice\.build\s*\(\s*['"`]([A-Za-z0-9_-]+)['"`]/g;
    let bm;
    while ((bm = buildRe.exec(clean)) !== null) {
      const builtName = bm[1];
      const cat = registryMap.get(builtName);
      if (cat && cat !== 'Visual' && cat !== 'Service' && cat !== 'Structural') {
        issues.push({
          kind: 'app-component-build',
          file: relFile,
          detail: `Calls slice.build("${builtName}") which belongs to app category "${cat}" — inject via props/slots instead.`,
        });
      }
    }
  }

  return issues;
}

function inspectGitComponentHistory(projectRoot, compDir) {
  const relDir = toPosix(path.relative(projectRoot, compDir));
  const statusRes = runGit(projectRoot, ['status', '--porcelain', '--', relDir]);
  const uncommittedFiles = statusRes.ok
    ? statusRes.out
        .trimEnd()
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => line.slice(3).trim())
    : [];

  const logRes = runGit(projectRoot, [
    'log',
    '--follow',
    '--format=%H|%cs|%s',
    '--max-count=30',
    '--',
    relDir,
  ]);
  const commits = logRes.ok
    ? logRes.out
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => {
          const [hash, date, ...subjectParts] = line.split('|');
          return { hash, date, subject: subjectParts.join('|') };
        })
    : [];

  // Find the latest baseline commit (oldest commit, or most recent slice sync/get commit)
  let baselineCommit = commits.length > 0 ? commits[commits.length - 1] : null;
  let commitsSinceBaseline = [];
  if (commits.length > 1) {
    const syncIdx = commits.findIndex((c) => SYNC_COMMIT_RE.test(c.subject));
    if (syncIdx !== -1) {
      baselineCommit = commits[syncIdx];
      commitsSinceBaseline = commits.slice(0, syncIdx);
    } else {
      commitsSinceBaseline = commits.slice(0, commits.length - 1);
    }
  }

  return {
    uncommittedFiles,
    commitCount: commits.length,
    baselineCommit,
    commitsSinceBaseline,
    lastCommit: commits[0] || null,
  };
}

function normalizeEol(text) {
  return String(text || '').replace(/\r\n/g, '\n');
}

async function inspectRemoteComponent(category, componentName, compDir, { remoteBase, fetchImpl }) {
  const fetcher = fetchImpl || globalThis.fetch;
  if (typeof fetcher !== 'function') {
    return { status: 'unreachable', changedFiles: [], checkedFiles: 0, error: 'fetch is unavailable' };
  }

  const localFiles = listComponentFiles(compDir).filter(
    (f) => /\.(js|html|css)$/i.test(f) && !/\.(spec|test)\.js$/i.test(f),
  );
  const changedFiles = [];
  let foundAnyRemote = false;
  let notFoundCount = 0;
  let networkFailed = false;

  for (const file of localFiles) {
    const relInComp = toPosix(path.relative(compDir, file));
    const url = `${remoteBase.replace(/\/$/, '')}/${category}/${componentName}/${relInComp}`;
    try {
      const res = await fetcher(url, {
        signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(6000) : undefined,
      });
      if (res.status === 404) {
        notFoundCount += 1;
        continue;
      }
      if (!res.ok) {
        networkFailed = true;
        continue;
      }
      foundAnyRemote = true;
      const remoteText = await res.text();
      const localText = fs.readFileSync(file, 'utf8');
      if (normalizeEol(remoteText) !== normalizeEol(localText)) {
        changedFiles.push(relInComp);
      }
    } catch {
      networkFailed = true;
    }
  }

  if (networkFailed && !foundAnyRemote && notFoundCount === 0) {
    return { status: 'unreachable', changedFiles: [], checkedFiles: localFiles.length };
  }
  if (!foundAnyRemote && notFoundCount === localFiles.length && localFiles.length > 0) {
    return { status: 'local-only', changedFiles: [], checkedFiles: localFiles.length };
  }
  if (changedFiles.length > 0) {
    return { status: 'modified', changedFiles, checkedFiles: localFiles.length };
  }
  return { status: 'identical', changedFiles: [], checkedFiles: localFiles.length };
}

/**
 * Audit `src/Components/Visual/` and `src/Components/Service/` for local overrides,
 * sync overwrite risks, and upstream contribution candidates.
 */
export async function auditRegistryOverrides(
  startDir = process.cwd(),
  { remote = false, remoteBase = DEFAULT_REMOTE_BASE, fetchImpl = null } = {},
) {
  const { projectRoot, srcDir, configPath } = resolveSliceProject(startDir);
  const { map: registryMap } = readComponentsRegistry(srcDir);
  const gitAvailable = isGitRepo(projectRoot);
  const components = [];

  for (const category of ['Visual', 'Service']) {
    const catDir = path.join(srcDir, 'Components', category);
    if (!fs.existsSync(catDir)) continue;

    const entries = fs
      .readdirSync(catDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const compName = entry.name;
      const compDir = path.join(catDir, compName);
      const files = listComponentFiles(compDir);
      if (files.length === 0) continue;

      const markers = extractLocalMarkers(compDir, projectRoot);
      const gitInfo = gitAvailable ? inspectGitComponentHistory(projectRoot, compDir) : null;
      const remoteInfo = remote
        ? await inspectRemoteComponent(category, compName, compDir, { remoteBase, fetchImpl })
        : null;

      const reasons = [];
      if (markers.length > 0) {
        reasons.push(`${markers.length} \`slice-local:\` marker(s)`);
      }
      if (gitInfo && gitInfo.uncommittedFiles.length > 0) {
        reasons.push(`${gitInfo.uncommittedFiles.length} uncommitted file(s)`);
      }
      if (gitInfo && gitInfo.commitsSinceBaseline.length > 0) {
        reasons.push(`${gitInfo.commitsSinceBaseline.length} local commit(s) after install/sync`);
      }
      if (remoteInfo?.status === 'modified') {
        reasons.push(`differs from upstream registry (${remoteInfo.changedFiles.join(', ')})`);
      } else if (remoteInfo?.status === 'local-only') {
        reasons.push('not in official upstream registry (local-only component)');
      }

      const isLocalOnly = remoteInfo?.status === 'local-only';
      const isModified =
        reasons.length > 0 &&
        !(remoteInfo?.status === 'identical' && markers.length === 0 && !(gitInfo?.uncommittedFiles.length > 0));

      const couplingIssues =
        isModified || isLocalOnly ? checkUpstreamPortability(compDir, projectRoot, registryMap) : [];

      const syncRisk =
        isModified && category === 'Visual'
          ? 'high (`slice sync -f` overwrites Visual/)'
          : isModified && category === 'Service'
            ? 'low (only `slice get <Name> --service --force` overwrites Service/)'
            : 'none';

      components.push({
        name: compName,
        category,
        dir: toPosix(path.relative(projectRoot, compDir)),
        fileCount: files.length,
        modified: isModified,
        localOnly: isLocalOnly,
        reasons,
        markers,
        git: gitInfo,
        remote: remoteInfo,
        syncRisk,
        upstreamReady: (isModified || isLocalOnly) && couplingIssues.length === 0,
        couplingIssues,
      });
    }
  }

  const modified = components.filter((c) => c.modified);
  const localOnly = components.filter((c) => c.localOnly);
  const syncRiskVisual = modified.filter((c) => c.category === 'Visual');
  const upstreamReady = modified.filter((c) => c.upstreamReady);

  return {
    projectRoot,
    srcDir,
    configPath,
    gitAvailable,
    remoteChecked: remote,
    summary: {
      totalInstalled: components.length,
      modifiedCount: modified.length,
      localOnlyCount: localOnly.length,
      syncRiskVisualCount: syncRiskVisual.length,
      upstreamReadyCount: upstreamReady.length,
    },
    components,
  };
}

function sanitizeConfig(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeConfig);
  const out = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEY_RE.test(key)) {
      out[key] = '<redacted>';
    } else {
      out[key] = sanitizeConfig(value);
    }
  }
  return out;
}

function detectPackageManager(projectRoot) {
  if (fs.existsSync(path.join(projectRoot, 'pnpm-lock.yaml'))) return 'pnpm';
  if (fs.existsSync(path.join(projectRoot, 'yarn.lock'))) return 'yarn';
  if (fs.existsSync(path.join(projectRoot, 'package-lock.json'))) return 'npm';
  return 'unknown';
}

function readPackageVersion(projectRoot, pkgName) {
  const pkgJson = readJsonSafe(path.join(projectRoot, 'package.json'));
  const declared =
    pkgJson?.dependencies?.[pkgName] || pkgJson?.devDependencies?.[pkgName] || null;
  const installedPkg = readJsonSafe(path.join(projectRoot, 'node_modules', pkgName, 'package.json'));
  const installed = installedPkg?.version || null;
  return { declared, installed };
}

function extractStaticPropNames(jsFile) {
  if (!jsFile || !fs.existsSync(jsFile)) return [];
  const source = stripJsCommentsPreserveLines(fs.readFileSync(jsFile, 'utf8'));
  const startMatch = source.match(/static\s+props\s*=\s*\{/);
  if (!startMatch) return [];
  const startIdx = startMatch.index + startMatch[0].length;
  let depth = 1;
  let i = startIdx;
  const names = [];
  let lineStart = true;
  let token = '';

  while (i < source.length && depth > 0) {
    const ch = source[i];
    if (ch === '{') {
      depth += 1;
      lineStart = false;
      token = '';
    } else if (ch === '}') {
      depth -= 1;
      lineStart = false;
      token = '';
    } else if (depth === 1) {
      if (ch === '\n' || ch === ',') {
        lineStart = true;
        token = '';
      } else if (lineStart && /[A-Za-z0-9_$]/.test(ch)) {
        token += ch;
      } else if (lineStart && ch === ':' && token) {
        names.push(token);
        lineStart = false;
        token = '';
      } else if (lineStart && !/\s/.test(ch)) {
        lineStart = false;
        token = '';
      }
    }
    i += 1;
  }
  return names;
}

function locateComponentFolder(srcDir, registryMap, componentName) {
  if (!componentName) return null;
  const registeredCat = registryMap.get(componentName);
  const categories = registeredCat
    ? [registeredCat, 'Visual', 'Service', 'AppComponents']
    : ['Visual', 'Service', 'AppComponents'];

  const seen = new Set();
  for (const cat of categories) {
    if (seen.has(cat)) continue;
    seen.add(cat);
    const candidate = path.join(srcDir, 'Components', cat, componentName);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      return { category: cat, dir: candidate };
    }
  }

  // Fallback: scan any category under src/Components/
  const compsRoot = path.join(srcDir, 'Components');
  if (fs.existsSync(compsRoot)) {
    for (const entry of fs.readdirSync(compsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(compsRoot, entry.name, componentName);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
        return { category: entry.name, dir: candidate };
      }
    }
  }
  return null;
}

function collectComponentDiff(projectRoot, compDir, maxLines = 220) {
  if (!isGitRepo(projectRoot)) return { diff: '', truncated: false, source: 'no-git' };
  const relDir = toPosix(path.relative(projectRoot, compDir));

  // Prefer working-tree diff (staged + unstaged) first
  const wt = runGit(projectRoot, ['diff', 'HEAD', '--', relDir]);
  let rawDiff = wt.ok ? wt.out.trim() : '';
  let source = 'working-tree';

  if (!rawDiff) {
    const history = inspectGitComponentHistory(projectRoot, compDir);
    if (history.baselineCommit && history.commitsSinceBaseline.length > 0) {
      const rangeDiff = runGit(projectRoot, [
        'diff',
        `${history.baselineCommit.hash}..HEAD`,
        '--',
        relDir,
      ]);
      if (rangeDiff.ok && rangeDiff.out.trim()) {
        rawDiff = rangeDiff.out.trim();
        source = `${history.baselineCommit.hash.slice(0, 7)}..HEAD`;
      }
    }
  }

  if (!rawDiff) return { diff: '', truncated: false, source: 'clean' };

  const lines = rawDiff.split(/\r?\n/);
  if (lines.length <= maxLines) {
    return { diff: rawDiff, truncated: false, source };
  }
  return {
    diff: `${lines.slice(0, maxLines).join('\n')}\n... (${lines.length - maxLines} more diff line(s) truncated)`,
    truncated: true,
    source,
  };
}

/**
 * Generate a ready-to-paste Markdown contribution / handoff draft for
 * `slicejs-components`, `slice.js`, `slicejs-cli`, or `slice.js_docs`.
 */
export function buildContributionDraft(
  startDir = process.cwd(),
  { target = 'components', component = null, title = null } = {},
) {
  const normalizedTarget = String(target || 'components').toLowerCase();
  const targetMeta = TARGET_REPOS[normalizedTarget];
  if (!targetMeta) {
    throw new Error(
      `Unknown --target "${target}". Expected one of: ${Object.keys(TARGET_REPOS).join(', ')}.`,
    );
  }

  const { projectRoot, srcDir, configPath } = resolveSliceProject(startDir);
  const { map: registryMap } = readComponentsRegistry(srcDir);
  const frameworkVer = readPackageVersion(projectRoot, 'slicejs-web-framework');
  const cliVer = readPackageVersion(projectRoot, 'slicejs-cli');
  const pm = detectPackageManager(projectRoot);
  const rawConfig = readJsonSafe(configPath);
  const safeConfig = rawConfig ? sanitizeConfig(rawConfig) : null;

  let componentReport = null;
  if (component) {
    const located = locateComponentFolder(srcDir, registryMap, component);
    if (located) {
      const files = listComponentFiles(located.dir).map((f) => toPosix(path.relative(projectRoot, f)));
      const jsFile = path.join(located.dir, `${component}.js`);
      const propNames = extractStaticPropNames(jsFile);
      const markers = extractLocalMarkers(located.dir, projectRoot);
      const couplingIssues = checkUpstreamPortability(located.dir, projectRoot, registryMap);
      const diffInfo = collectComponentDiff(projectRoot, located.dir);
      componentReport = {
        name: component,
        category: located.category,
        dir: toPosix(path.relative(projectRoot, located.dir)),
        files,
        propNames,
        markers,
        couplingIssues,
        upstreamReady: couplingIssues.length === 0,
        diff: diffInfo,
      };
    } else {
      componentReport = {
        name: component,
        found: false,
      };
    }
  }

  const draftTitle =
    title ||
    (component
      ? `[${component}] Describe improvement or bug fix`
      : normalizedTarget === 'components'
        ? 'Component proposal or fix'
        : normalizedTarget === 'cli'
          ? 'CLI issue or enhancement'
          : normalizedTarget === 'docs'
            ? 'Documentation / skill update'
            : 'Framework bug report or feature proposal');

  const lines = [];
  lines.push(`# ${draftTitle}`);
  lines.push('');
  lines.push(`- **Target repository:** \`${targetMeta.repo}\` (${targetMeta.url})`);
  lines.push(`- **Area:** ${targetMeta.label}`);
  lines.push(`- **Read first in target repo:** ${targetMeta.readFirst.map((f) => `\`${f}\``).join(', ')}`);
  lines.push('');
  lines.push('## Environment');
  lines.push('');
  lines.push('| Field | Value |');
  lines.push('| --- | --- |');
  lines.push(
    `| \`slicejs-web-framework\` | ${frameworkVer.installed || 'not installed'} (declared: ${frameworkVer.declared || 'none'}) |`,
  );
  lines.push(
    `| \`slicejs-cli\` | ${cliVer.installed || 'not installed'} (declared: ${cliVer.declared || 'none'}) |`,
  );
  lines.push(`| Node.js | ${process.version} |`);
  lines.push(`| Package manager | ${pm} |`);
  lines.push(`| OS | ${os.platform()} ${os.release()} (${os.arch()}) |`);
  lines.push('');
  lines.push('## Summary / Problem');
  lines.push('');
  lines.push('<!-- Describe what happened, why it affects generic Slice.js apps, and expected vs actual behavior. -->');
  lines.push('');

  if (componentReport) {
    lines.push(`## Component Details (\`${componentReport.name}\`)`);
    lines.push('');
    if (componentReport.found === false) {
      lines.push(`> Component \`${componentReport.name}\` was not found under \`src/Components/\`.`);
      lines.push('');
    } else {
      lines.push(`- **Location:** \`${componentReport.dir}\` (category: \`${componentReport.category}\`)`);
      lines.push(`- **Files:** ${componentReport.files.map((f) => `\`${f}\``).join(', ')}`);
      if (componentReport.propNames.length > 0) {
        lines.push(`- **Declared \`static props\`:** ${componentReport.propNames.map((p) => `\`${p}\``).join(', ')}`);
      }
      lines.push(
        `- **Upstream portability check:** ${componentReport.upstreamReady ? 'CLEAN (no app-specific imports detected)' : 'NEEDS DECOUPLING (see issues below)'}`,
      );
      lines.push('');

      if (componentReport.markers.length > 0) {
        lines.push('### Local Notes (`slice-local:`)');
        for (const mk of componentReport.markers) {
          lines.push(`- \`${mk.file}:${mk.line}\` — ${mk.note}`);
        }
        lines.push('');
      }

      if (componentReport.couplingIssues.length > 0) {
        lines.push('### App-Coupling Issues to Decouple Before PR');
        for (const ci of componentReport.couplingIssues) {
          lines.push(`- \`${ci.file}\` (${ci.kind}): ${ci.detail}`);
        }
        lines.push('');
      }

      if (componentReport.diff.diff) {
        lines.push(`### Local Diff (\`${componentReport.diff.source}\`)`);
        lines.push('');
        lines.push('```diff');
        lines.push(componentReport.diff.diff);
        lines.push('```');
        lines.push('');
      }
    }
  }

  lines.push('## Proposed Fix / API');
  lines.push('');
  lines.push('<!-- Summarize the backward-compatible fix, new prop, or minimal reproduction steps. -->');
  lines.push('');

  if (safeConfig) {
    lines.push('## Relevant `sliceConfig.json` (sanitized)');
    lines.push('');
    lines.push('```json');
    lines.push(JSON.stringify(safeConfig, null, 2));
    lines.push('```');
    lines.push('');
  }

  lines.push('## Pre-Submission Checklist');
  lines.push('');
  for (const item of targetMeta.checklist) {
    lines.push(`- [ ] ${item}`);
  }
  lines.push('');

  return {
    target: normalizedTarget,
    repo: targetMeta.repo,
    title: draftTitle,
    environment: {
      framework: frameworkVer,
      cli: cliVer,
      node: process.version,
      packageManager: pm,
      os: `${os.platform()} ${os.release()} (${os.arch()})`,
    },
    component: componentReport,
    markdown: lines.join('\n'),
  };
}

function formatAuditText(result) {
  const { summary, components, gitAvailable, remoteChecked } = result;
  const lines = [];
  lines.push(`Slice Registry Overrides Audit (${toPosix(result.projectRoot)})`);
  lines.push(
    `Installed registry components: ${summary.totalInstalled} | Modified locally: ${summary.modifiedCount} | Local-only: ${summary.localOnlyCount} | Sync-risk (Visual/): ${summary.syncRiskVisualCount} | Upstream-ready: ${summary.upstreamReadyCount}`,
  );
  lines.push(
    `Signals checked: slice-local markers${gitAvailable ? ', git history' : ' (no git)'}${remoteChecked ? ', remote registry' : ' (offline; pass --remote to diff upstream)'}`,
  );
  lines.push('');

  const flagged = components.filter((c) => c.modified || c.localOnly);
  if (flagged.length === 0) {
    lines.push('OK: No local overrides detected in src/Components/Visual/ or src/Components/Service/.');
    lines.push('Tip: When you intentionally fix or extend a Visual/Service component, add a `// slice-local: <reason>` comment so future `slice sync` runs and audits surface it.');
    return lines.join('\n');
  }

  for (const comp of flagged) {
    const tag = comp.localOnly ? 'LOCAL-ONLY' : 'MODIFIED';
    const readyTag = comp.upstreamReady ? 'upstream-ready' : 'coupled-to-app';
    lines.push(`[${tag}] ${comp.category}/${comp.name} (${readyTag}) — ${comp.dir}`);
    lines.push(`  Why: ${comp.reasons.join('; ')}`);
    lines.push(`  Sync risk: ${comp.syncRisk}`);
    for (const mk of comp.markers) {
      lines.push(`  Note: ${mk.file}:${mk.line} — ${mk.note}`);
    }
    for (const ci of comp.couplingIssues) {
      lines.push(`  Coupling: ${ci.file} — ${ci.detail}`);
    }
    lines.push(
      `  -> Draft PR/handoff: node <skill-dir>/scripts/contribute.mjs draft --target components --component ${comp.name}`,
    );
  }

  return lines.join('\n');
}

function formatAuditMarkdown(result) {
  const { summary, components } = result;
  const lines = [];
  lines.push('# Slice Registry Overrides Audit');
  lines.push('');
  lines.push(
    `- Installed: **${summary.totalInstalled}** | Modified locally: **${summary.modifiedCount}** | Local-only: **${summary.localOnlyCount}** | Sync-risk (\`Visual/\`): **${summary.syncRiskVisualCount}** | Upstream-ready: **${summary.upstreamReadyCount}**`,
  );
  lines.push('');
  const flagged = components.filter((c) => c.modified || c.localOnly);
  if (flagged.length === 0) {
    lines.push('No local overrides detected in `Visual/` or `Service/`.');
    return lines.join('\n');
  }
  lines.push('| Component | Status | Sync Risk | Upstream Ready | Details |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const c of flagged) {
    lines.push(
      `| \`${c.category}/${c.name}\` | ${c.localOnly ? 'local-only' : 'modified'} | ${c.syncRisk} | ${c.upstreamReady ? 'yes' : 'no'} | ${c.reasons.join('; ')} |`,
    );
  }
  return lines.join('\n');
}

function printHelp() {
  console.log(`Usage:
  node scripts/contribute.mjs audit [--path <dir>] [--remote] [--format text|json|markdown]
  node scripts/contribute.mjs draft --target components|framework|cli|docs [--component <Name>] [--title "..."] [--path <dir>] [--out <file>] [--format markdown|json]

Subcommands:
  audit   Inspect src/Components/Visual/ and Service/ for local overrides, sync risks, and PR candidates.
  draft   Generate a sanitized Markdown Issue/PR/handoff draft with versions, config, and component diff.
`);
}

async function main() {
  const { flags, positionals } = parseArgs(process.argv.slice(2));
  if (flags.help || flags.h) {
    printHelp();
    return;
  }

  const subcommand = positionals[0] || 'audit';
  const targetDir = flags.path || process.cwd();

  if (subcommand === 'audit') {
    const result = await auditRegistryOverrides(targetDir, {
      remote: Boolean(flags.remote),
      remoteBase: typeof flags['remote-base'] === 'string' ? flags['remote-base'] : DEFAULT_REMOTE_BASE,
    });
    const format = String(flags.format || 'text').toLowerCase();
    if (format === 'json') {
      console.log(JSON.stringify(result, null, 2));
    } else if (format === 'markdown') {
      console.log(formatAuditMarkdown(result));
    } else {
      console.log(formatAuditText(result));
    }
    return;
  }

  if (subcommand === 'draft') {
    const draft = buildContributionDraft(targetDir, {
      target: typeof flags.target === 'string' ? flags.target : 'components',
      component: typeof flags.component === 'string' ? flags.component : null,
      title: typeof flags.title === 'string' ? flags.title : null,
    });

    if (typeof flags.out === 'string') {
      const outPath = path.resolve(flags.out);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, draft.markdown, 'utf8');
      if (String(flags.format || '').toLowerCase() === 'json') {
        console.log(JSON.stringify({ ...draft, outPath }, null, 2));
      } else {
        console.log(`Wrote contribution draft for ${draft.repo} to ${outPath}`);
      }
      return;
    }

    if (String(flags.format || '').toLowerCase() === 'json') {
      console.log(JSON.stringify(draft, null, 2));
    } else {
      console.log(draft.markdown);
    }
    return;
  }

  console.error(`Unknown subcommand "${subcommand}". Expected "audit" or "draft".`);
  printHelp();
  process.exitCode = 1;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main().catch((err) => {
    console.error(err?.message || String(err));
    process.exitCode = 1;
  });
}
