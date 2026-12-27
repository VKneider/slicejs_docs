import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { writeComponentFiles } from '../lib/generator.js';

test('generated script blocks precompile async functions without new Function or AsyncFunction (CSP-safe)', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'slice-docs-csp-'));
  const outputDir = path.join(tmpRoot, 'AppComponents');

  writeComponentFiles({
    frontMatter: {
      title: 'Csp Script Demo',
      route: '/Documentation/Test/CspScriptDemo',
      section: 'Guides',
      group: '',
      order: 99,
      component: 'CspScriptDemoDocumentation',
      markdownSource: '# Csp Script Demo'
    },
    html: '<div data-demo="ok"></div>',
    jsBlocks: [
      {
        id: 'doc-block-1',
        type: 'script',
        content: "const val = await Promise.resolve('ran-ok');\ncomponent.__result = val; // trailing comment"
      },
      {
        id: 'doc-block-2',
        type: 'script',
        content: 'const broken = ;'
      }
    ]
  }, outputDir, 'test/csp-script-demo.md');

  const generatedJsPath = path.join(outputDir, 'CspScriptDemoDocumentation', 'CspScriptDemoDocumentation.js');
  const generatedJs = fs.readFileSync(generatedJsPath, 'utf8');

  assert.doesNotMatch(generatedJs, /\bnew\s+Function\b/);
  assert.doesNotMatch(generatedJs, /\bAsyncFunction\b/);
  assert.match(generatedJs, /const fn = async function \(component, slice, document\)/);

  const prevHTMLElement = globalThis.HTMLElement;
  const prevCustomElements = globalThis.customElements;
  const prevSlice = globalThis.slice;
  const prevDocument = globalThis.document;
  const warnings = [];
  const origWarn = console.warn;

  try {
    globalThis.HTMLElement = class {
      addEventListener() {}
      removeEventListener() {}
      querySelector() { return null; }
    };
    globalThis.customElements = { define() {} };
    globalThis.slice = {
      attachTemplate() {},
      controller: { setComponentProps() {} }
    };
    globalThis.document = {};
    console.warn = (...args) => warnings.push(args);

    const mod = await import(pathToFileURL(generatedJsPath).href);
    const instance = new mod.default({});
    await instance.init();

    assert.equal(instance.__result, 'ran-ok');
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0][0], 'Inline script failed:');
    assert.ok(warnings[0][1] instanceof SyntaxError);
  } finally {
    globalThis.HTMLElement = prevHTMLElement;
    globalThis.customElements = prevCustomElements;
    globalThis.slice = prevSlice;
    globalThis.document = prevDocument;
    console.warn = origWarn;
  }
});
