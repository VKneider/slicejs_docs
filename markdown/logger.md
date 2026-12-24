---
title: Logger
route: /Documentation/Structural/Logger
navLabel: Logger
section: Tooling
group: ''
order: 60
description: Structured logging and filters for Slice.js.
component: LoggerDocumentation
tags: [logger, diagnostics, debugging]
---

# Logger

## Overview
Logger collects structured logs and routes them to configured outputs (console, custom transports, and the optional `LogViewer` panel). It supports structured `meta` payloads, component-scoped loggers (`scope`/`child`), timing helpers (`time`/`timeEnd`), pluggable transports (`addTransport`), and redacted JSON/text log exports (`exportLogs`).

## Enable
```json title="sliceConfig.json"
{
  "logger": {
    "enabled": true,
    "showLogs": {
      "console": { "error": true, "warning": true, "info": true }
    }
  }
}
```

## Logger UI (Optional)
You can enable the LogViewer debug panel with a keyboard shortcut.

```json title="sliceConfig.json"
{
  "logger": {
    "enabled": true,
    "ui": {
      "enabled": true,
      "shortcut": "alt+shift+l"
    }
  }
}
```

The panel shows a live, scrollable feed of all logs with level/component filtering, a search input (matching message, component, route, and `meta`), expandable structured `meta` JSON blocks, selectable text/stack traces, a **Copy JSON** button (calling `slice.logger.exportLogs({ format: 'json' })` with automatic secret redaction), and separate minimize/close buttons. It is built with the same `--si-*` tokens as the other debugger panels, is dev-only (skipped automatically when `slice.isProduction()` is true), and only subscribes to live logs while open (rAF-batched while preserving expanded error stacks and reading scroll position).

## API Reference
| Method | Signature | Notes |
| --- | --- | --- |
| `error` | `(sliceId, message, errorOrMeta?, meta?)` | Log an error with optional `Error`, structured `meta`, or both. |
| `warn` | `(sliceId, message, errorOrMeta?, meta?)` | Log a warning with optional `Error` and/or structured `meta`. |
| `info` | `(sliceId, message, errorOrMeta?, meta?)` | Log info with optional structured `meta`. |
| `debug` | `(sliceId, message, errorOrMeta?, meta?)` | Log debug detail with optional structured `meta`. |
| `scope` / `child` | `(componentOrId)` | Returns a bound logger (`error`, `warn`, `info`, `debug`, `time`, `timeEnd`) that fills in `sliceId` automatically. |
| `time` / `timeEnd` | `(sliceId, label)` / `(sliceId, label, meta?)` | Measures elapsed time in ms (`time()` also returns an `end(meta?)` closure) and logs `durationMs` at `debug` level. |
| `addTransport` | `(fn \| { name?, minLevel?, write })` | Register a custom log sink (e.g. Sentry, remote collector, test sink). Returns an unsubscribe function. Transport errors are isolated. |
| `removeTransport` | `(name)` | Remove a registered transport by name. |
| `exportLogs` | `({ format?, level?, component?, category?, limit? })` | Export buffered logs as `'json'` (default) or `'text'`. Automatically redacts sensitive keys (`token`, `password`, `secret`, `apiKey`, `authorization`, `cookie`, etc.). |
| `getLogs` | `()` | Returns all log entries (each includes `timestamp`, `logType`, `componentCategory`, `componentSliceId`, `message`, `error`, `meta`, `route`). |
| `clearLogs` | `()` | Clears stored logs. |
| `getLogsByLogType` | `(type)` | Filter by type: `error`, `warn`, `info`, `debug`. |
| `getLogsByComponentCategory` | `(category)` | Filter by component category (`Structural`, `Visual`, `Service`, `AppComponents`, etc.). |
| `getLogsByComponent` | `(sliceId)` | Filter by component `sliceId`. |
| `onLog` / `offLog` | `(callback)` | Subscribe / unsubscribe to logs in real time. |

The names `logError` / `logWarning` / `logInfo` still work but are **deprecated** — prefer
`error` / `warn` / `info`.

## Usage
```javascript title="Scoped logger, structured meta & timing"
export default class CheckoutPage extends HTMLElement {
  async init() {
    const log = slice.logger.scope(this);
    const end = log.time('load-cart');
    log.info('Cart loaded', { items: 3, currency: 'USD' });
    end({ cacheHit: true });
  }
}
```

```javascript title="Log with Error + structured meta"
try {
  await doWork();
} catch (error) {
  slice.logger.error('MyService', 'Work failed', error, { retryAttempt: 2 });
}
```

```javascript title="Custom transport & redacted export"
const stopTransport = slice.logger.addTransport({
  name: 'telemetry',
  minLevel: 'warn',
  write: (entry) => sendToTelemetry(entry),
});

const redactedJson = slice.logger.exportLogs({ format: 'json', level: ['warn', 'error'] });
```

## Notes
- Logging is disabled when `logger.enabled` is false.
- Log outputs depend on `logger.showLogs` configuration (`console.warning` and `console.warn` are both accepted).
- Every log entry captures the current `route` (`slice.path`) and classifies framework managers (`Router`, `ContextManager`, `EventManager`, `ThemeManager`, etc.) under the `Structural` category.
- The in-memory buffer is capped at 1,000 entries (oldest dropped first), and `clearLogs()` notifies active `LogViewer` listeners immediately.
