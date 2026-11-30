---
title: Built-in Bindings
description: Reference for the built-in global, json, regex, and timers binding modules exported by WebLuaBridge.
---

# Built-in Bindings

WebLuaBridge exports four ready-made binding factories (and their underlying classes) from `mod.ts`.

## Registering

```ts
import {
  createLuaBridge,
  globalBindings,
  jsonBindings,
  regexBindings,
  timersBindings,
} from "./mod.ts";

const bridge = await createLuaBridge({}, {
  bindings: [globalBindings, jsonBindings, regexBindings, timersBindings],
});
```

`jsonBindings`, `regexBindings`, and `timersBindings` install read-only namespaces so Lua scripts cannot overwrite or remove their functions. `globalBindings` installs directly into `_G` (which cannot be made read-only in Lua).

---

## Global helpers (`globalBindings` / `GlobalBindings`)

**Namespace:** `_G`

| Lua function | Description | Example |
|---|---|---|
| `js_type(value)` | Returns JS type (`"array"`, `"map"`, `"set"`, `"number"`, `"string"`, `"boolean"`, `"object"`, etc.) | `js_type({1, 2, 3})` → `"array"` |
| `js_len(value)` | Length of a string, array, or object key count | `js_len("hello")` → `5` |
| `js_true()` | Returns JavaScript `true` | `js_true()` → `true` |
| `js_null(value)` | Returns `true` only when `value` is JavaScript `null` | `js_null(nil)` → `true` |

---

## `json` (`jsonBindings` / `JsonBindings`)

**Namespace:** `json` (read-only)

| Lua function | Description | Example |
|---|---|---|
| `json.stringify(value)` | Serialize Lua value to JSON (`"null"` for `undefined`/functions) | `json.stringify({ name = "Ada" })` |
| `json.parse(str)` | Parse a JSON string into a Lua table or primitive | `json.parse('{"name":"Ada"}')` |
| `json.encode(value)` | Alias for `json.stringify(value)` | `json.encode({ a = 1 })` |
| `json.decode(str)` | Alias for `json.parse(str)` | `json.decode('[1,2,3]')` |

---

## `regex` (`regexBindings` / `RegexBindings`)

**Namespace:** `regex` (read-only)

All `regex` functions take the **subject string first** and the **pattern second**, matching Lua's `string.find(str, pattern)` and JavaScript's `str.match(pattern)`:

| Lua function | Description | Example |
|---|---|---|
| `regex.match(str, pattern)` | First match array (including capture groups) or `nil` | `regex.match("a@b", "(\\w+)@(\\w+)")` → `{"a@b", "a", "b"}` |
| `regex.test(str, pattern)` | `true` if `pattern` matches anywhere in `str` | `regex.test("hello world", "^hello")` → `true` |
| `regex.replace(str, pattern, replacement)` | Replace the first match | `regex.replace("hello world", "world", "Lua")` |
| `regex.replaceAll(str, pattern, replacement)` | Replace all matches (`g` flag added automatically) | `regex.replaceAll("a-b-c", "-", "/")` → `"a/b/c"` |
| `regex.split(str, pattern)` | Split `str` by `pattern` | `regex.split("a,b,c", ",")` → `{"a", "b", "c"}` |

---

## `timers` (`timersBindings` / `TimerBindings`)

**Namespace:** `timers` (read-only)

Tracked, cancellable timers that clean up automatically when `bridge.close()` is called:

| Lua function | Description |
|---|---|
| `timers.setTimeout(fn, delayMs)` | Schedule `fn` once after `delayMs` ms; returns numeric timer ID |
| `timers.setInterval(fn, intervalMs)` | Schedule `fn` repeatedly every `intervalMs` ms; returns numeric timer ID |
| `timers.clearTimeout(id)` | Cancel a pending timeout (no-op if unknown or already fired) |
| `timers.clearInterval(id)` | Cancel an active interval (no-op if unknown or already cleared) |
| `timers.clearAll()` | Cancel all pending timeouts and intervals |
| `timers.activeCount()` | Number of currently active timers |

### Async callbacks and error handling

- Wrap timer callbacks that call `:await()` with the built-in global `async()`:
  ```lua
  timers.setTimeout(async(function()
    local val = fetchValue():await()
    print(val)
  end), 500)
  ```
- Exceptions or rejected Promises inside timer callbacks are emitted on the bridge as `timer:error` events (`bridge.on("timer:error", ...)`). Throwing intervals are automatically stopped to prevent error loops.
- `bridge.close()` cancels all active timers via `TimerBindings.close()`.
