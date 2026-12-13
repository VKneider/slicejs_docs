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
Logger collects logs and routes them to configured outputs (e.g. console). It supports filtering
by level and basic querying over the in-memory log list.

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

The panel shows a live, scrollable feed of all logs with level/component filtering, a search input, selectable text/stack traces, and separate minimize/close buttons. It is built with the same `--si-*` tokens as the other debugger panels, is dev-only (skipped automatically when `slice.isProduction()` is true), and only subscribes to live logs while open (rAF-batched while preserving expanded error stacks and reading scroll position).

## API Reference
| Method | Signature | Notes |
| --- | --- | --- |
| `error` | `(sliceId, message, error?)` | Log an error (+ optional error object). |
| `warn` | `(sliceId, message, error?)` | Log a warning. |
| `info` | `(sliceId, message, error?)` | Log info. |
| `debug` | `(sliceId, message, error?)` | Log debug detail. |
| `getLogs` | `()` | Returns all log entries. |
| `clearLogs` | `()` | Clears stored logs. |
| `getLogsByLogType` | `(type)` | Filter by type: `error`, `warn`, `info`, `debug`. |
| `getLogsByComponentCategory` | `(category)` | Filter by component category. |
| `getLogsByComponent` | `(sliceId)` | Filter by component sliceId. |
| `onLog` / `offLog` | `(callback)` | Subscribe / unsubscribe to logs in real time. |

The names `logError` / `logWarning` / `logInfo` still work but are **deprecated** — prefer
`error` / `warn` / `info`.

## Usage
```javascript title="Log from a component"
export default class Navbar extends HTMLElement {
  async init() {
    slice.logger.info('Navbar', 'Navbar initialized');
  }
}
```

```javascript title="Log with error"
try {
  await doWork();
} catch (error) {
  slice.logger.error('MyService', 'Work failed', error);
}
```

## Notes
- Logging is disabled when `logger.enabled` is false.
- Log outputs depend on `logger.showLogs` configuration (`console.warning` and `console.warn` are both accepted).
- The in-memory buffer is capped at 1,000 entries (oldest dropped first), and `clearLogs()` notifies active `LogViewer` listeners immediately.
