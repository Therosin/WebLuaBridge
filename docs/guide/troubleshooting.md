---
title: Troubleshooting
description: Common issues, runtime gotchas, and diagnostics in WebLuaBridge.
---

# Troubleshooting

## Operations throw `BRIDGE_NOT_INITIALIZED`

`new LuaBridge()` constructs the bridge in the `'new'` state; you must call `await bridge.init()` before running Lua, or use `createLuaBridge()` which calls `init()` for you:

```ts
// Recommended
const bridge = await createLuaBridge();

// Or manually
const manual = new LuaBridge();
await manual.init();
```

## Does a Lua error corrupt the bridge?

No. Syntax and runtime Lua errors throw a [`BridgeError`](/reference/error-codes), clean up temporary state, and leave the bridge healthy for future calls:

```ts
try {
  await bridge.execute("error('oops')");
} catch {
  // Bridge remains usable
}
const result = await bridge.execute<number>("return 42"); // 42
```

Use `bridge.dumpStack()` when debugging Lua stack issues from TypeScript.

## Execution hangs, times out, or cancels

1. **Check `functionTimeout`** — defaults to `1000` ms. Raise it for heavier scripts:
   ```ts
   const bridge = await createLuaBridge({}, { functionTimeout: 5000 });
   ```
2. **Check for infinite loops in Lua** — tight loops without yielding will hit `functionTimeout`.
3. **Check `AbortSignal`** — passing an aborted signal to `withExecutionLock()` throws `BridgeError` with `ErrorCodes.CANCELLED`.

## `executeRaw()` causes unexpected behavior

`executeRaw()` and `executeFileRaw()` bypass `withExecutionLock()`. Running them while async `execute()` or `call()` promises are queued or active can race on Lua stack state. Prefer `execute()` and `call()` whenever async calls are used.

## Events are not reaching Lua

1. **Register the listener before emitting.** `emit()` is synchronous — events emitted before `Events:On()` executes are not buffered.
2. **Use Lua's `Events` global with PascalCase method names:**

```lua
-- Correct
Events:On("my-event", handler)

-- Wrong (lowercase does not exist)
events:on("my-event", handler)
```

## `:await()` inside `timers.setTimeout` / JS callbacks fails

Lua cannot yield across a JavaScript callback boundary unless the callback runs inside a coroutine. Wrap async callbacks with the built-in `async()` helper:

```lua
timers.setTimeout(async(function()
  local value = fetchValue():await()
  print(value)
end), 100)
```

## Lifecycle hooks (`OnInit`, `Update`, `OnShutdown`) do not run

1. **Define hooks in `init.lua` (or `_G`) before `start()`:**
   ```ts
   await bridge.mountFile("init.lua", `
     function OnInit() print("ready") end
     function Update(dt) end
     function OnShutdown() end
   `);
   ```
2. **Call `bridge.start()`**, not just `bridge.init()`. `init()` only boots the Lua runtime; `start()` runs `init.lua`, calls `OnInit()`, and begins the `Update(dt)` loop.

## Memory cap errors (`LUA_MEMORY_ERROR`)

If `traceAllocations: true` and `setMemoryMax(bytes)` are enabled:

- Allocations exceeding the hard cap fail with a memory error.
- Additionally, `withExecutionLock()` refuses to start new operations once usage exceeds **90%** of `getMemoryMax()`. Increase the cap with `bridge.setMemoryMax(...)` or clear it with `bridge.setMemoryMax(undefined)`.

## `@LuaBinder` throws at install time

Two common `@LuaBinder` validation errors catch silent misconfigurations early:

- **Zero `@LuaBinding` methods collected:** At least one method on the class must be decorated with `@LuaBinding`, `@LuaCall`, `@LuaIndex`, or `@LuaNewIndex`.
- **`readonly: true` without `namespace`:** Read-only protection requires a `namespace` table because Lua cannot intercept assignments to existing `_G` keys.

## Print capture misses output

Register `bridge.onPrint(callback)` before executing the Lua code whose `print()` calls you want to capture. Pass `null` to restore the original `print`:

```ts
const logs: string[] = [];
bridge.onPrint((msg) => logs.push(msg));
await bridge.execute('print("hello")');
bridge.onPrint(null);
```
