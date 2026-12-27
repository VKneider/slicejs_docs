---
id: "0001"
title: "Align slice-js-developer skill with upgraded slice doctor (retire promoted audit rules and codemods)"
repo: "slice.js_docs"
status: done
area: docs
priority: medium
created: 2026-12-26
updated: 2026-12-26
target: "TBD"
owners: []
related: []
depends_on:
  - "slicejs-cli:0008"
blocks: []
---

# Align slice-js-developer skill with upgraded slice doctor (retire promoted audit rules and codemods)

## Summary

Once `slicejs-cli:0008` ships deterministic AST rules, `slice doctor --fix`, consultable `rules`/`explain`, and `--format toon` output, update the canonical `slice-js-developer` skill (and framework CLI docs) to retire duplicated regex rules and codemods from `scripts/`, keep opinionated architecture/UI guidance cleanly separated in the skill, and steer coding agents to `slice doctor` as the authoritative diagnostic tool.

## Problem / motivation

Following the precedent set in `slice-js-developer` v1.37.0 (when `unsafe-innerhtml-clear` and `route-missing-update` moved to `slice doctor`), keeping duplicated rules or codemods across both `slicejs-cli` and `skill/slice-js-developer/scripts/` causes drift, double-reporting for coding agents, and stale manual rule tables in `SKILL.md`.

## Proposed direction

1. **Retire promoted checks from `scripts/audit-architecture.mjs`:**
   - Remove `detached-update-isconnected` and `unsafe-innerhtml-xss` (now owned by `slice doctor` via Babel AST).
   - Remove or scope `loading-missing-delay` (already defaulted to `150ms`/`300ms` by the framework since v1.38.0).
   - Keep app-architecture conventions (`no-view-js`, `pure-sibling-file`, `no-junk-drawer-dir`, `impure-lib`, `large-component`, `monolithic-component`, `redundant-singleton-check`).
2. **Retire promoted checks from `scripts/audit-native-elements.mjs`:**
   - Remove `router-history-bypass` (and `native-internal-link` if promoted in `slicejs-cli:0008`).
   - Keep UI/UX registry-component recommendations (`<button>`, `<input>`, `<select>`, `<table>`, `<dialog>`, `window.confirm/alert`, `URL.createObjectURL`).
3. **Retire absorbed codemods from `scripts/codemod.mjs`:**
   - Remove or delegate `route-params`, `swap-children`, and `router-navigate` once `slice doctor --fix` owns their deterministic AST equivalents.
   - Keep opinionated refactors and scaffolds (`singleton-build`, `tooltip-dedupe`, `static-props`, `scaffold-swap-helper`, `scaffold-arch-test`).
4. **Update `SKILL.md` and `references/config-theming-cli.md` / `references/gotchas-and-diagnostics.md`:**
   - Replace static rule enumerations where appropriate with pointers to `slice doctor rules --format toon`, `slice doctor explain <code> --format toon`, and `slice doctor --fix --dry-run`.
   - Document the clean boundary between `slice doctor` (framework invariants + deterministic fixes) and skill scripts (opinionated app modularization + UI component audits + upstream contribution drafts).
5. **Update framework documentation pages:**
   - Update `markdown/cli-commands.md` and `markdown/getting-started/development-workflow.md` to document `--fix`, `--dry-run`, `rules`, `explain`, and `--format text|json|toon|sarif|md`.
   - Run `pnpm docs:generate`, `pnpm docs:llm`, bump skill `VERSION` + `skill/manifest.json`, and run `pnpm sync:skill` in the workspace.

## Alternatives considered

- **Keep duplicated checks in skill scripts for older CLI versions:** Rejected; v1.37.0 already established that the skill targets current `4.x` CLI/framework and avoids duplicating `slice doctor` checks.
- **Delete `scripts/` from the skill completely:** Rejected; `audit-architecture.mjs` (modularization guardrails), `audit-native-elements.mjs` (UI component adoption), `codemod.mjs` (scaffolds/opinionated refactors), and `contribute.mjs` (copy-and-own audits + upstream PR drafts) remain valuable and intentionally do not belong in `slicejs-cli`.

## Scope

### In scope

- Retiring promoted rules/codemods in `skill/slice-js-developer/scripts/{audit-architecture,audit-native-elements,codemod}.mjs`.
- Updating `SKILL.md`, `references/config-theming-cli.md`, `references/gotchas-and-diagnostics.md`, `VERSION`, and `skill/manifest.json`.
- Updating `markdown/cli-commands.md` and `markdown/getting-started/development-workflow.md`, regenerating docs and `llm.txt`.
- Syncing the vendored skill in `slice-workspace` via `pnpm sync:skill`.

### Out of scope

- Implementing the CLI checks or formatters themselves (owned by `slicejs-cli:0008`).
- Changing `scripts/contribute.mjs` or `references/component-selection.md`.

## Compatibility and risk

- **Public API impact:** Skill script flags/CLI signatures stay backward compatible; only promoted rule IDs / codemod names are retired (with a clear changelog note in `VERSION`).
- **Existing apps affected:** Projects running `scripts/audit-architecture.mjs --rule <removed>` or `scripts/codemod.mjs --only <removed>` should be pointed to `slice doctor` / `slice doctor --fix` in the error message or release notes.
- **Migration / breaking change:** Minor — document retired rule/codemod names and their `slice doctor` replacements.
- **Security / performance:** Smaller, faster skill scripts with zero overlap against `slice doctor`.

## Validation plan

- **Unit tests:** Run any skill script self-checks / smoke tests against `repos/conclave` and `repos/slicejs-lab` to confirm zero overlap with `slice doctor`.
- **Browser/e2e tests:** Not applicable.
- **Product check (Conclave):** Verify `slice doctor --format toon` + `audit-architecture.mjs` produce disjoint finding sets on Conclave.
- **Artifact/release check:** `pnpm docs:generate`, `pnpm docs:llm`, `pnpm sync:skill`, `pnpm check:skill`, and `pnpm doctor`.

## Documentation impact

- **Framework docs pages:** `markdown/cli-commands.md`, `markdown/getting-started/development-workflow.md`.
- **Component docs:** None.
- **Skill / agent guidance:** Canonical `skill/slice-js-developer/` + synced workspace copy.
- **Workspace docs:** None.

## Open questions

All open questions resolved during the `vk-grill` design interview.

## Decision log

- 2026-12-26 - Created as `proposed`, depending on `slicejs-cli:0008`.
- 2026-12-26 - Completed `vk-grill` design review and moved to `in-progress`: retired rule IDs and codemod names emit explicit redirect guidance (`Moved to: slice doctor ...`) instead of generic unknown errors.
- 2026-12-26 - Retired promoted rules/codemods in `skill/slice-js-developer/scripts/`, updated skill v1.53.0 + framework CLI docs + regenerated pages/`llm.txt`, synced workspace skill (`pnpm sync:skill`), and verified `slice.js_docs` tests (29/29 pass). Marked `done`.
