#!/usr/bin/env node
// Detect native HTML controls and raw browser APIs in app-owned Slice.js code
// that should use official Slice.js registry components/services instead.
//
// Usage:
//   node scripts/audit-native-elements.mjs [--path <dir>] [--format text|json|markdown]
//                                          [--severity high|medium|all] [--fail-on high|any]
//
// Escape hatches (for intentional exceptions like dense editable matrices):
//   <!-- slice-audit:ignore --> or <!-- slice-audit:ignore native-table -->
//   /* slice-audit:ignore */   or // slice-audit:ignore native-button

import fs from 'node:fs';
import path from 'node:path';
import {
  formatFindings,
  isIgnored,
  lineOfIndex,
  parseArgs,
  readComponentsRegistry,
  relPath,
  resolveSliceProject,
  stripHtmlCommentsPreserveLines,
  stripJsCommentsPreserveLines,
  walkFiles,
} from './_lib.mjs';

const HELP = `Usage: node audit-native-elements.mjs [options]

Detect native HTML controls and browser APIs in app-owned Slice.js files that
should use official Slice registry components or services.

Options:
  --path <dir>            Project root (auto-detects src/sliceConfig.json)
  --format <fmt>          Output format: text (default), json, markdown
  --severity <level>      Filter: high, medium, all (default: all)
  --fail-on <level>       Exit 1 if findings match: high, any (default: none)
  --help                  Show this help`;

const NATIVE_ELEMENT_RULES = [
  {
    rule: 'native-dialog',
    tag: 'dialog',
    severity: 'high',
    recommended: ['Modal', 'ConfirmActionModal'],
    kind: 'Visual',
    reason: 'Use Visual/Modal (or Visual/ConfirmActionModal) instead of raw <dialog>.',
  },
  {
    rule: 'native-select',
    tag: 'select',
    severity: 'high',
    recommended: ['Select'],
    kind: 'Visual',
    reason: 'Use Visual/Select instead of raw <select> for theme tokens, search, and keyboard consistency.',
  },
  {
    rule: 'native-textarea',
    tag: 'textarea',
    severity: 'medium',
    recommended: ['Textarea'],
    kind: 'Visual',
    reason: 'Use Visual/Textarea instead of raw <textarea> in forms and dialogs.',
  },
  {
    rule: 'native-table',
    tag: 'table',
    severity: 'medium',
    recommended: ['Table'],
    kind: 'Visual',
    reason: 'Use Visual/Table for columnar data (ignore with slice-audit:ignore for dense editable matrices).',
  },
  {
    rule: 'native-button',
    tag: 'button',
    severity: 'medium',
    recommended: ['Button'],
    kind: 'Visual',
    reason: 'Use Visual/Button for consistent variants and theme styling (or mark dense matrix cells with slice-audit:ignore).',
  },
  {
    rule: 'native-details',
    tag: 'details',
    severity: 'low',
    recommended: ['Details'],
    kind: 'Visual',
    reason: 'Consider Visual/Details for themed disclosure panels.',
  },
  {
    rule: 'native-progress',
    tag: 'progress',
    severity: 'low',
    recommended: ['ProgressBar'],
    kind: 'Visual',
    reason: 'Consider Visual/ProgressBar for themed progress indicators.',
  },
];

const INPUT_TYPE_MAP = {
  checkbox: {
    rule: 'native-checkbox',
    severity: 'medium',
    recommended: ['Checkbox', 'Switch'],
    kind: 'Visual',
    reason: 'Use Visual/Checkbox (form value) or Visual/Switch (immediate setting) instead of <input type="checkbox">.',
  },
  radio: {
    rule: 'native-radio',
    severity: 'medium',
    recommended: ['RadioGroup'],
    kind: 'Visual',
    reason: 'Use Visual/RadioGroup instead of raw <input type="radio">.',
  },
  file: {
    rule: 'native-file-input',
    severity: 'high',
    recommended: ['FileUpload'],
    kind: 'Visual',
    reason: 'Use Visual/FileUpload (dropzone, size/accept validation) instead of raw <input type="file">.',
  },
  date: {
    rule: 'native-date-input',
    severity: 'medium',
    recommended: ['DatePicker'],
    kind: 'Visual',
    reason: 'Use Visual/DatePicker instead of raw <input type="date">.',
  },
  'datetime-local': {
    rule: 'native-date-input',
    severity: 'medium',
    recommended: ['DatePicker'],
    kind: 'Visual',
    reason: 'Use Visual/DatePicker instead of raw <input type="datetime-local">.',
  },
  range: {
    rule: 'native-range-input',
    severity: 'medium',
    recommended: ['Slider'],
    kind: 'Visual',
    reason: 'Use Visual/Slider instead of raw <input type="range">.',
  },
  color: {
    rule: 'native-color-input',
    severity: 'medium',
    recommended: ['ColorPicker'],
    kind: 'Visual',
    reason: 'Use Visual/ColorPicker instead of raw <input type="color">.',
  },
};

const DEFAULT_INPUT_SPEC = {
  rule: 'native-input',
  severity: 'medium',
  recommended: ['Input'],
  kind: 'Visual',
  reason: 'Use Visual/Input instead of raw <input> in forms/filters (ignore in dense editable matrices).',
};

const BROWSER_API_RULES = [
  {
    rule: 'native-confirm',
    pattern: /\b(?:window\.)?confirm\s*\(/g,
    severity: 'high',
    recommended: ['ConfirmActionModal'],
    kind: 'Visual',
    reason: 'Avoid blocking window.confirm(); use Visual/ConfirmActionModal (or a shell confirm service).',
  },
  {
    rule: 'native-prompt',
    pattern: /\b(?:window\.)?prompt\s*\(/g,
    severity: 'high',
    recommended: ['ConfirmActionModal', 'Modal'],
    kind: 'Visual',
    reason: 'Avoid blocking window.prompt(); use Visual/Modal or ConfirmActionModal.',
  },
  {
    rule: 'native-alert',
    pattern: /\b(?:window\.)?alert\s*\(/g,
    severity: 'high',
    recommended: ['Alert', 'ToastProvider'],
    kind: 'Visual',
    reason: 'Avoid blocking window.alert(); use Visual/Alert or Service/ToastProvider.',
  },
  {
    rule: 'native-blob-download',
    pattern: /\bURL\.createObjectURL\s*\(/g,
    severity: 'medium',
    recommended: ['FileDownloadService'],
    kind: 'Service',
    reason: 'Consider Service/FileDownloadService instead of manual Blob + URL.createObjectURL download boilerplate.',
  },
  {
    rule: 'router-history-bypass',
    pattern: /\b(?:window\.)?history\.(?:pushState|replaceState)\s*\(/g,
    severity: 'high',
    recommended: ['slice.router.navigate'],
    kind: 'Runtime',
    reason: 'Calling history.pushState/replaceState bypasses Slice Router (desyncs activeRoute, titles, and router:change). Use slice.router.navigate(path, { replace: true }).',
  },
  {
    rule: 'router-location-pathname',
    pattern: /\bwindow\.location\.pathname\b/g,
    severity: 'low',
    recommended: ['slice.path'],
    kind: 'Runtime',
    reason: 'Prefer slice.path / slice.href() over window.location.pathname (safe with localePrefix and router state).',
  },
];

function installHintFor(recommended, kind, registryMap) {
  if (kind === 'Runtime') return 'built-in';
  const installed = recommended.filter((name) => registryMap.has(name));
  if (installed.length > 0) return `installed: ${installed.join(', ')}`;
  const flag = kind === 'Service' ? ' --service' : '';
  return `run: slice get ${recommended[0]}${flag}`;
}

function classifyInputTag(attrs) {
  const typeMatch = attrs.match(/\btype\s*=\s*(?:["']([^"']+)["']|([^\s>]+))/i);
  const type = (typeMatch?.[1] || typeMatch?.[2] || 'text').toLowerCase();
  if (type === 'hidden') return null;
  if (type === 'submit' || type === 'button' || type === 'reset') {
    return {
      rule: 'native-button',
      severity: 'medium',
      recommended: ['Button'],
      kind: 'Visual',
      reason: `Use Visual/Button instead of <input type="${type}">.`,
    };
  }
  return INPUT_TYPE_MAP[type] || DEFAULT_INPUT_SPEC;
}

function scanHtmlTags(rawSource, cleanedSource, relFile, registryMap, findings, { hasJsRouterIntercept = false } = {}) {
  // 1. Standard native elements
  for (const spec of NATIVE_ELEMENT_RULES) {
    const re = new RegExp(`<${spec.tag}(?=[\\s/>])([^>]*)>`, 'gi');
    let m;
    while ((m = re.exec(cleanedSource)) !== null) {
      const line = lineOfIndex(cleanedSource, m.index);
      if (isIgnored(rawSource, line, spec.rule)) continue;
      findings.push({
        file: relFile,
        line,
        severity: spec.severity,
        rule: spec.rule,
        recommended: spec.recommended,
        installHint: installHintFor(spec.recommended, spec.kind, registryMap),
        message: `<${spec.tag}> found — ${spec.reason}`,
      });
    }
  }

  // 2. <input ...> classified by type
  const inputRe = /<input(?=[\s/>])([^>]*)>/gi;
  let im;
  while ((im = inputRe.exec(cleanedSource)) !== null) {
    const spec = classifyInputTag(im[1] || '');
    if (!spec) continue;
    const line = lineOfIndex(cleanedSource, im.index);
    if (isIgnored(rawSource, line, spec.rule)) continue;
    findings.push({
      file: relFile,
      line,
      severity: spec.severity,
      rule: spec.rule,
      recommended: spec.recommended,
      installHint: installHintFor(spec.recommended, spec.kind, registryMap),
      message: `<input> found — ${spec.reason}`,
    });
  }

  // 3. Internal SPA links <a href="/..."> without target="_blank", download, or JS click interception
  if (hasJsRouterIntercept) return;
  const anchorRe = /<a(?=[\s>])([^>]*)>/gi;
  let am;
  while ((am = anchorRe.exec(cleanedSource)) !== null) {
    const attrs = am[1] || '';
    if (/\btarget\s*=\s*["']?_blank["']?/i.test(attrs)) continue;
    if (/\bdownload\b/i.test(attrs)) continue;
    const hrefMatch = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const href = hrefMatch[1].trim();
    if (!href.startsWith('/') || href.startsWith('//') || href.startsWith('/api/')) continue;
    const line = lineOfIndex(cleanedSource, am.index);
    if (isIgnored(rawSource, line, 'native-internal-link')) continue;
    findings.push({
      file: relFile,
      line,
      severity: 'high',
      rule: 'native-internal-link',
      recommended: ['Link'],
      installHint: installHintFor(['Link'], 'Visual', registryMap),
      message: `Internal <a href="${href}"> triggers a full page reload — use Visual/Link or intercept click with slice.router.navigate().`,
    });
  }
}

function scanJsFile(rawSource, relFile, registryMap, findings) {
  const cleaned = stripJsCommentsPreserveLines(rawSource);

  // 1. document.createElement('<nativeTag>')
  const createElRe = /\bdocument\.createElement\s*\(\s*['"`](dialog|button|input|select|textarea|table|details|progress)['"`]\s*\)/gi;
  let cm;
  while ((cm = createElRe.exec(cleaned)) !== null) {
    const tag = cm[1].toLowerCase();
    const line = lineOfIndex(cleaned, cm.index);
    if (tag === 'input') {
      // Peek next 3 lines for .type = '...'
      const snippet = cleaned.slice(cm.index, cm.index + 240);
      const tMatch = snippet.match(/\.type\s*=\s*['"`]([a-z-]+)['"`]/i);
      const spec = classifyInputTag(tMatch ? `type="${tMatch[1]}"` : '');
      if (!spec || isIgnored(rawSource, line, spec.rule)) continue;
      findings.push({
        file: relFile,
        line,
        severity: spec.severity,
        rule: spec.rule,
        recommended: spec.recommended,
        installHint: installHintFor(spec.recommended, spec.kind, registryMap),
        message: `document.createElement('input') — ${spec.reason}`,
      });
      continue;
    }

    const spec = NATIVE_ELEMENT_RULES.find((r) => r.tag === tag);
    if (!spec || isIgnored(rawSource, line, spec.rule)) continue;
    findings.push({
      file: relFile,
      line,
      severity: spec.severity,
      rule: spec.rule,
      recommended: spec.recommended,
      installHint: installHintFor(spec.recommended, spec.kind, registryMap),
      message: `document.createElement('${tag}') — ${spec.reason}`,
    });
  }

  // 2. HTML markup embedded in template literals / strings (innerHTML / insertAdjacentHTML)
  // Scan only lines containing innerHTML or insertAdjacentHTML or template strings with tags
  const htmlChunkRe = /(?:innerHTML\s*[+]?=\s*|insertAdjacentHTML\s*\([^,]+,\s*)(`[\s\S]*?`|'[^'\n]*'|"[^"\n]*")/g;
  let hm;
  while ((hm = htmlChunkRe.exec(cleaned)) !== null) {
    const chunk = hm[1];
    const baseOffset = hm.index + hm[0].length - chunk.length;
    const innerFindings = [];
    // Compute offsets relative to chunk, then shift line number
    scanHtmlTags(rawSource, chunk, relFile, registryMap, innerFindings);
    const startLine = lineOfIndex(cleaned, baseOffset);
    for (const f of innerFindings) {
      const actualLine = startLine + f.line - 1;
      if (isIgnored(rawSource, actualLine, f.rule)) continue;
      findings.push({
        ...f,
        line: actualLine,
        message: `HTML string: ${f.message}`,
      });
    }
  }

  // 3. Raw browser APIs with official Slice replacements
  for (const api of BROWSER_API_RULES) {
    api.pattern.lastIndex = 0;
    let m;
    while ((m = api.pattern.exec(cleaned)) !== null) {
      // Avoid matching method definitions like `confirm(options) {` or `this.confirm(` or `ui.confirm(`
      if (api.rule === 'native-confirm' || api.rule === 'native-prompt' || api.rule === 'native-alert') {
        const before = cleaned.slice(Math.max(0, m.index - 24), m.index);
        if (/(?:[.\w$]\s*$|function\s+$|async\s+$)/.test(before) && !/\bwindow\.\s*$/.test(before)) continue;
        // Skip class method declarations like `confirm(opts = {}) {`
        const afterParen = cleaned.slice(m.index + m[0].length, m.index + m[0].length + 120);
        if (/^[^)]*\)\s*\{/.test(afterParen)) continue;
      }
      // Skip same-path hash/search cleanup like `history.replaceState(null, '', window.location.pathname + window.location.search)`
      if (api.rule === 'router-history-bypass') {
        const callSnippet = cleaned.slice(m.index, m.index + 160);
        if (/replaceState\s*\([^)]*location\.pathname/.test(callSnippet)) continue;
      }
      const line = lineOfIndex(cleaned, m.index);
      if (isIgnored(rawSource, line, api.rule)) continue;
      findings.push({
        file: relFile,
        line,
        severity: api.severity,
        rule: api.rule,
        recommended: api.recommended,
        installHint: installHintFor(api.recommended, api.kind, registryMap),
        message: api.reason,
      });
    }
  }
}

export function auditNativeElements(targetDir = process.cwd(), options = {}) {
  const { projectRoot, srcDir } = resolveSliceProject(targetDir);
  const componentsDir = path.join(srcDir, 'Components');
  const { map: registryMap } = readComponentsRegistry(srcDir);

  const scanRoot = fs.existsSync(componentsDir) ? componentsDir : srcDir;
  const files = walkFiles(scanRoot, {
    extensions: new Set(['.html', '.js', '.mjs']),
    skipRegistry: true,
    componentsDir,
  });

  const findings = [];
  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    const rel = relPath(projectRoot, file);
    if (file.endsWith('.html')) {
      const cleaned = stripHtmlCommentsPreserveLines(raw);
      const siblingJs = file.replace(/\.html$/i, '.js');
      let hasJsRouterIntercept = false;
      if (fs.existsSync(siblingJs)) {
        const jsSrc = fs.readFileSync(siblingJs, 'utf8');
        hasJsRouterIntercept = /\bpreventDefault\s*\(\)/.test(jsSrc) && /\bslice\.router\.navigate\s*\(/.test(jsSrc);
      }
      scanHtmlTags(raw, cleaned, rel, registryMap, findings, { hasJsRouterIntercept });
    } else {
      scanJsFile(raw, rel, registryMap, findings);
    }
  }

  const severityFilter = options.severity || 'all';
  const filtered = findings.filter((f) => {
    if (severityFilter === 'high') return f.severity === 'high';
    if (severityFilter === 'medium') return f.severity === 'high' || f.severity === 'medium';
    return true;
  });

  const counts = {
    filesScanned: files.length,
    total: filtered.length,
    high: filtered.filter((f) => f.severity === 'high').length,
    medium: filtered.filter((f) => f.severity === 'medium').length,
    low: filtered.filter((f) => f.severity === 'low').length,
  };

  return { projectRoot, srcDir, findings: filtered, summary: counts };
}

// CLI entry
if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('audit-native-elements.mjs')) {
  const { flags } = parseArgs(process.argv.slice(2));
  if (flags.help || flags.h) {
    console.log(HELP);
    process.exit(0);
  }

  const target = typeof flags.path === 'string' ? flags.path : process.cwd();
  const format = typeof flags.format === 'string' ? flags.format : 'text';
  const severity = typeof flags.severity === 'string' ? flags.severity : 'all';
  const failOn = typeof flags['fail-on'] === 'string' ? flags['fail-on'] : 'none';

  const result = auditNativeElements(target, { severity });
  console.log(
    formatFindings(result.findings, {
      format,
      title: 'Slice.js Native Elements -> Registry Audit',
      summary: result.summary,
    }),
  );

  if (failOn === 'any' && result.findings.length > 0) process.exit(1);
  if (failOn === 'high' && result.summary.high > 0) process.exit(1);
}
