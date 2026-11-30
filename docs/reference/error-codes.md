---
title: Error Codes
description: Structured BridgeError class and all 14 ErrorCodes constants.
---

# Error Codes

Every failing bridge operation throws a `BridgeError` with a machine-readable `.code` property from `ErrorCodes` so callers never have to parse error strings.

```ts
import { BridgeError, ErrorCodes } from "./mod.ts";

try {
  await bridge.execute(badCode);
} catch (err) {
  if (err instanceof BridgeError) {
    switch (err.code) {
      case ErrorCodes.SYNTAX:
        showSyntaxHelp(err.message);
        break;
      case ErrorCodes.EXECUTION:
        showLuaTraceback(err.cause);
        break;
      case ErrorCodes.CANCELLED:
        // Aborted before execution started
        break;
      default:
        console.error(`[${err.code}]`, err.message);
    }
  }
}
```

## Execution & module errors

| Constant | Code string | Cause |
|---|---|---|
| `ErrorCodes.EXECUTION` | `"LUA_EXECUTION_ERROR"` | Lua runtime error (`error()`, nil index, timeout) or execution failure |
| `ErrorCodes.SYNTAX` | `"LUA_SYNTAX_ERROR"` | Lua parse / syntax error |
| `ErrorCodes.CALL` | `"LUA_CALL_ERROR"` | `bridge.call()` or `GetMethod()` failure (missing function or invalid path) |
| `ErrorCodes.FILE` | `"LUA_FILE_ERROR"` | `mountFile()` or `executeFile()` / `executeFileRaw()` failure |
| `ErrorCodes.MODULE` | `"LUA_MODULE_ERROR"` | `loadModule()` failure |

## Globals & environments

| Constant | Code string | Cause |
|---|---|---|
| `ErrorCodes.SET_GLOBAL` | `"LUA_SET_GLOBAL_ERROR"` | `Set()` (or deprecated setter) failed, including forbidden path segments or dotted `LuaClass` paths |
| `ErrorCodes.GET_GLOBAL` | `"LUA_GET_GLOBAL_ERROR"` | `Get()` (or deprecated getter) failed |
| `ErrorCodes.ENVIRONMENT` | `"LUA_ENVIRONMENT_ERROR"` | `useEnvironment()` or scoped context operation failed |

## Memory, lifecycle & cancellation

| Constant | Code string | Cause |
|---|---|---|
| `ErrorCodes.MEMORY` | `"LUA_MEMORY_ERROR"` | Memory limit/usage inspection failed, or heap usage exceeded the 90% pre-execution guard |
| `ErrorCodes.NOT_INITIALIZED` | `"BRIDGE_NOT_INITIALIZED"` | Operation called before `init()`, or `init()` failed |
| `ErrorCodes.START` | `"BRIDGE_START_ERROR"` | `start()` failed |
| `ErrorCodes.SHUTDOWN` | `"BRIDGE_SHUTDOWN_ERROR"` | `shutdown()` failed |
| `ErrorCodes.CLOSE` | `"BRIDGE_CLOSE_ERROR"` | `close()` failed |
| `ErrorCodes.CANCELLED` | `"OPERATION_CANCELLED"` | Operation cancelled via `AbortSignal` passed to `withExecutionLock()` |
