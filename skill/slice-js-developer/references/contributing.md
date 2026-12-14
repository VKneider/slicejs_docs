# Owning Registry Components & Contributing Back

Slice.js follows a **copy-and-own** model for UI and Service components: `slice get <Name>` copies
the source files directly into your app (`src/Components/Visual/<Name>/` and
`src/Components/Service/<Name>/`). Developers are free to inspect, fix, customize, and extend those
files — and when a fix or component is generic, contribute it upstream to the Slice.js ecosystem.

Scope: all four ecosystem repositories — **`slicejs-components`**, **`slice.js`**,
**`slicejs-cli`**, and **`slice.js_docs`**.

---

## 0. Copy-and-Own: `Visual/` & `Service/` vs `node_modules/`

Understand the boundary clearly before choosing between editing locally and reporting upstream:

| Location | Ownership | What to do when you hit a bug or limitation |
| --- | --- | --- |
| `src/Components/Visual/<Name>/` | **Owned by your app** (copied by `slice get`) | **You can edit it directly.** Tag local edits with `// slice-local: <reason>` and note them in `src/Components/Visual/AGENTS.md`. `slice sync --check` / `--diff <Name>` inspects upstream changes, `slice sync -y` preserves local edits via `slice-components.lock.json`, and only `slice sync --force` overwrites `Visual/`. |
| `src/Components/Service/<Name>/` | **Owned by your app** (copied by `slice get`) | **You can edit it directly.** Tag local edits with `// slice-local: <reason>`. `slice sync --check` reports Service updates; writing skips Services unless `--include-service` or `slice get <Name> --service --force` is passed. |
| `node_modules/slicejs-web-framework` | **Read-only package** | Never edit in `node_modules/`. Work around cleanly in app code if urgent, and prepare a minimal repro + issue/PR draft for `slice.js`. |
| `node_modules/slicejs-cli` | **Read-only package** | Never edit in `node_modules/`. Capture the command + `--json` output and prepare an issue/PR draft for `slicejs-cli`. |

### Never do silent workarounds on `Visual/` or `Service/`
When you hit a bug, CSS quirk, accessibility gap, or missing generic prop in an installed `Visual/`
or `Service/` component, **do not silently bury a hack or wrapper in app code**. Pause and give the
developer the real choice:

1. **Fix or extend the component directly** in `src/Components/Visual/<Name>/` (or `Service/<Name>/`):
   - Keep public `static props` backward-compatible so callers do not break and upstreaming stays easy.
   - Keep app-specific imports, copy, routes, and domain services **out** of `Visual/`/`Service/` (inject via props/slots).
   - Add a `// slice-local: <short reason>` comment (or `/* slice-local: ... */` in CSS, `<!-- slice-local: ... -->` in HTML) and list the override in `src/Components/Visual/AGENTS.md`.
2. **Keep `Visual/` untouched and wrap/work around it in `AppComponents/`** if the developer prefers
   running `slice sync -f` without merging local edits.
3. **Optionally upstream the fix/improvement** to `slicejs-components` once it works so future
   `slice sync` runs include it natively.

---

## 1. Two proactive moments (and strict consent)

- **Moment A — Mid-task (when hitting a `Visual/` or `Service/` bug or gap):** surface the choice
  above *before* writing a workaround. That is not a contribution pitch — it is giving the developer
  control over code they already own.
- **Moment B — End-of-task (after the fix or reusable component is done):** offer **once per
  session**, in one concrete sentence, to generate a ready-to-paste upstream draft using
  `scripts/contribute.mjs draft` (or prepare the PR/issue if they want).
- **Strict consent:** never fork, open an issue, open a PR, push, or post anything without an
  explicit "yes". If the user declines contributing upstream, drop it for the rest of the session.

---

## 2. Helper script: `scripts/contribute.mjs`

The skill ships a zero-dependency Node ESM script (`scripts/contribute.mjs`) that works in any
Slice.js project:

```bash
# 1. Audit local Visual/ and Service/ overrides (offline: slice-local markers + git history)
node <skill-dir>/scripts/contribute.mjs audit --path .

# 2. Also diff installed Visual/ & Service/ files against the official upstream registry
node <skill-dir>/scripts/contribute.mjs audit --path . --remote

# 3. Generate a sanitized Markdown PR / Issue / handoff draft
node <skill-dir>/scripts/contribute.mjs draft --target components --component Button --path .
node <skill-dir>/scripts/contribute.mjs draft --target framework --title "Router param edge case" --path .
node <skill-dir>/scripts/contribute.mjs draft --target cli --title "slice doctor false positive" --path .
node <skill-dir>/scripts/contribute.mjs draft --target docs --title "Clarify MultiRoute lifecycle" --out draft.md
```

What it gives you automatically:
- **`audit`**: flags every modified or local-only component in `Visual/` and `Service/`, highlights
  `slice sync -f` overwrite risk, and runs an **upstream portability check** (catches accidental
  imports from `AppComponents`/`AppServices`/`src/lib/` or `slice.build` calls to app components).
- **`draft`**: collects declared + installed `slicejs-web-framework` and `slicejs-cli` versions,
  Node/OS/package-manager info, a secret-redacted `sliceConfig.json`, the component's `static props`,
  `slice-local:` notes, portability issues, and its unified `git diff` — producing a self-contained
  Markdown file you can paste into GitHub or hand off to a Slice workspace session.

---

## 3. Repo-first protocol

Before opening any issue or PR, read the target repository's own files. They are authoritative; this
reference only routes and frames the conversation. If the repo and this reference disagree, the repo
wins.

Read in this order:

1. `<repo>/CONTRIBUTING.md` — if it exists.
2. `<repo>/.github/ISSUE_TEMPLATE/bug_report.md` or `feature_request.md`.
3. `<repo>/.github/PULL_REQUEST_TEMPLATE.md`.
4. `<repo>/AGENTS.md` and the relevant local guide (component standards, architecture, etc.).
5. Only then use this reference for routing and agent copy.

If a repository has no `CONTRIBUTING.md`, say so and use its issue/PR templates plus `AGENTS.md`.
Do not paste a frozen copy of a template into the conversation: open the file and follow it.

### Repository routing table

| Repository | What lives there | Key repo files |
| --- | --- | --- |
| `VKneider/slicejs-components` | Visual/Service components, live registry, component docs & parser | `CONTRIBUTING.md`, `COMPONENT_API_STANDARDS.md`, `WANTED_COMPONENTS.md`, `AGENTS.md`, PR template |
| `VKneider/slice.js` | Framework runtime, router, lifecycle, server, SEO, structural DevTools | `AGENTS.md`, issue templates, PR template |
| `VKneider/slicejs-cli` | CLI commands, dev server, bundler, `doctor`, `types generate`, `docs`, `registry` | `AGENTS.md`, `CHANGELOG.md`, `tests/` |
| `VKneider/slice.js_docs` | Framework guides, docs site, `llm.txt`, `slice-js-developer` skill | `AGENTS.md`, `markdown/`, `skill/slice-js-developer/` |

---

## 4. Is it actually upstream-worthy?

A component or local `Visual/`/`Service/` fix is **generic** when it has:

- no imports from `AppComponents`, `AppServices`, domain categories, routes, or `src/lib/`;
- no app-specific copy, data, storage keys, or business rules;
- a public, documented, backward-compatible `static props` API;
- a real use case another Slice app could adopt without editing it.

A framework or CLI bug/feature is contribution-worthy when:

- it reproduces outside the user's app (or in a minimal `slice init` fixture);
- the root cause is in `slicejs-web-framework` or `slicejs-cli`, not app code;
- it affects behavior other Slice users would hit, not only one custom setup.

Not contribution-worthy: `AppComponents` tied to one product's data model, private business logic,
one-off scripts, local config, or secrets.

---

## 5. Per-repository submission guides

### Component path — `slicejs-components`

This repository **is the live registry**: every merged change ships to `slice get` consumers.

1. Check `WANTED_COMPONENTS.md` first; if the component is already wanted, link that entry.
2. Follow `COMPONENT_API_STANDARDS.md` (CSS variables only, accessibility/keyboard, clean teardown).
3. Add or update `<ComponentName>.spec.js` next to the component (Playwright, real Slice runtime).
4. Add or update the Markdown page under `src/markdown/` and run the repo's docs lint/generate commands.
5. Run the test, lint, Playwright E2E, and build gates documented in `CONTRIBUTING.md`.
6. Keep public prop renames/removals backward-compatible via deprecated aliases — the registry has no
   versioned breaking-release window.

### Framework path — `slice.js`

- **Bug report:** search existing issues, run `scripts/contribute.mjs draft --target framework`,
  include minimal repro (clean `slice init` app), expected vs actual, console/stack output, and
  sanitized `sliceConfig.json`.
- **Feature request:** lead with the problem (who hits it, when, what they do today), then proposed
  API/behavior, alternatives considered, and out-of-scope boundaries.
- **PR:** add a regression test under `Slice/tests/` (real runtime, no mocking the logic under test)
  and record the matching docs update in `slice.js_docs`.

### CLI path — `slicejs-cli`

- **Bug report / enhancement:** run `scripts/contribute.mjs draft --target cli`, include the exact
  command, exit code, `--json` output (if supported), and expected vs actual behavior.
- **PR:** follow `slicejs-cli/AGENTS.md` (PathHelper, temp dirs, ESM only, no `eval`), add a
  `node:test` case under `tests/`, and update `markdown/cli-commands.md` in `slice.js_docs`.

### Documentation & skill path — `slice.js_docs`

- Framework guide or missing example → edit `markdown/**/*.md` and run the parser/LLM generator
  (never hand-edit generated pages).
- Skill improvement → edit `skill/slice-js-developer/`, bump `VERSION` + `skill/manifest.json`, and
  run `node --test`.

---

## 6. Security

Security reports never go through a public issue.

- Follow the target repository's `SECURITY.md` when it exists.
- Current channels: GitHub private vulnerability reporting on `slice.js` and `slicejs-components`;
  fallback `security@vkneider.dev`.
- Never include secrets, tokens, or real user data in a draft or report.

---

## 7. Agent copy examples

Use the user's language. Keep it direct, helpful, and zero-pressure.

**Spanish — Moment A (al encontrar un bug o límite en `Visual/` o `Service/`):**

> Este comportamiento viene de `src/Components/Visual/DropDown/DropDown.js`, que es código de tu propio proyecto (`slice get` lo copia para que puedas editarlo). ¿Prefieres que lo corrijamos directamente ahí (dejando una marca `// slice-local:` porque `slice sync -f` sobrescribe `Visual/`), o prefieres un wrapper en `AppComponents/` para mantener `Visual/` intacto?

**Spanish — Moment B (al cerrar un fix genérico o componente reutilizable):**

> Este fix en `Visual/Button` es genérico y retrocompatible. Si quieres, genero el borrador de PR/handoff para `slicejs-components` con `scripts/contribute.mjs draft`. ¿Lo preparo?

> Esto parece un bug de `slice.js` (no de tu app). Si quieres, genero un borrador saneado con `scripts/contribute.mjs draft --target framework` y el repro mínimo para abrir el issue. ¿Lo hago?

**English — Moment A (when hitting a bug or gap in `Visual/` or `Service/`):**

> This comes from `src/Components/Visual/DropDown/DropDown.js`, which lives in your repo (`slice get` is copy-and-own). Would you rather patch `Visual/DropDown` directly (tagged with `// slice-local:` since `slice sync -f` overwrites `Visual/`), or keep `Visual/` untouched and wrap it in `AppComponents/`?

**English — Moment B (after finishing a generic fix or reusable component):**

> This fix in `Visual/Button` is generic and backward-compatible. I can generate a ready-to-paste PR/handoff draft for `slicejs-components` with `scripts/contribute.mjs draft`. Want me to?

> This looks like a `slicejs-cli` bug rather than an app issue. I can generate a sanitized issue draft with `scripts/contribute.mjs draft --target cli`. Want me to?

Do not say "you should contribute", "the project needs you", or imply obligation.

---

## 8. Pre-suggestion checklist

- [ ] Did I let the user know they own `src/Components/Visual/` & `Service/` instead of silently hacking around a bug?
- [ ] For an upstream suggestion, is the fix/component generic and free of app-specific imports/copy?
- [ ] Did I check `scripts/contribute.mjs audit` (and `WANTED_COMPONENTS.md` for new components)?
- [ ] Do I know which of the 4 repositories owns it?
- [ ] Did I read that repository's `CONTRIBUTING.md` / templates / `AGENTS.md` before drafting a PR?
- [ ] Do I have explicit consent before opening any issue/PR or pushing anything?
- [ ] Are secrets, tokens, and private user data excluded?
