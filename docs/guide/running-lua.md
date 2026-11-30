---
title: Running Lua Code
description: Execute Lua strings, call functions, mount virtual files, load modules, and await promises inside Lua callbacks.
---

# Running Lua Code

WebLuaBridge offers several execution methods depending on whether you need async lock safety, reusable function calls, virtual files, or one-shot scripts.

| Method | Lock-safe | When to use |
|---|---|---|
| `execute()` | Yes (async) | Run an inline Lua chunk with optional varargs |
| `call()` | Yes (async) | Invoke a named global Lua function directly |
| `executeFile()` | Yes (async) | Execute a file mounted in the virtual filesystem |
| `loadModule()` | Yes (async) | Pre-register a module in `package.loaded` for `require()` |
| `runLuaCode()` | Isolated | One-shot execution that creates and closes its own bridge |
| `executeRaw()` / `executeFileRaw()` | No (sync) | Synchronous fallback when async is not possible |

## Execute an inline string

```ts
const result = await bridge.execute<number>("return 40 + 2");
console.log(result); // 42
```

### Passing arguments (`...`)

Any arguments after the Lua source string are passed to the chunk as Lua varargs (`...`):

```ts
const [a, b, c] = await bridge.execute<[number, number, number]>(
  "return ...",
  10,
  20,
  30,
);
```

### Multi-return values

When Lua returns multiple values, they arrive as an array. A single return value is returned directly, and returning nothing yields `undefined`:

```ts
const pair = await bridge.execute<[string, number]>("return 'level', 5");
// ["level", 5]
```

## Call a Lua function

`call()` invokes a named global function directly without string concatenation or parsing overhead on every call:

```ts
await bridge.execute(`
  function add(a, b)
    return a + b
  end

  function stats()
    return 1, 2, 3
  end
`);

const sum = await bridge.call<number>("add", 20, 22); // 42
const [x, y, z] = await bridge.call<[number, number, number]>("stats"); // [1, 2, 3]
```

## Execution lock and `AbortSignal`

All async bridge operations pass through a serial promise queue (`withExecutionLock()`). If multiple callers invoke `execute()`, `call()`, or dotted `Get()`/`Set()` concurrently, they execute one at a time in FIFO order without corrupting Lua stack state.

You can pass an `AbortSignal` to `withExecutionLock()` to cancel an operation if it is aborted before starting:

```ts
import { BridgeError, ErrorCodes } from "./mod.ts";

const controller = new AbortController();
controller.abort();

try {
  await bridge.withExecutionLock(
    () => bridge.call("add", 20, 22),
    controller.signal,
  );
} catch (err) {
  if (err instanceof BridgeError && err.code === ErrorCodes.CANCELLED) {
    console.log("Cancelled before execution");
  }
}
```

::: info Lock reentrancy
With `AsyncLocalStorage`, nested calls reuse the lock across awaits. In browsers without async context storage, only synchronous reentry is detected. If the callback awaits and then awaits `bridge.execute()`, that call queues behind its own callback and can deadlock. Run the work in a single bridge operation or release the lock before making the next call.
:::

## Awaiting Promises inside Lua callbacks (`async()`)

Lua code can await JavaScript Promises directly using `:await()`. However, when JavaScript invokes a Lua callback asynchronously later (such as a timer callback), Lua cannot yield across the JS boundary on its own.

For this example, create the bridge with `{ bindings: [timersBindings] }` and inject a global `fetchValue` function that returns a Promise. Wrap the timer callback with the built-in `async()` trampoline:

```lua
timers.setTimeout(async(function()
  local value = fetchValue():await()
  print("received", value)
end), 1000)
```

`async()` runs the callback inside a Lua coroutine and returns a Promise to JavaScript. It is installed globally on every bridge by default — you do not need to call `loadCommon()`.

## Mount and execute virtual files

Because WASM runs without direct host filesystem access, WebLuaBridge includes an in-memory virtual filesystem (`VfsRegistry`).

### Mount and run a file

```ts
await bridge.mountFile("greet.lua", `
  return "Hello from a file"
`);

const message = await bridge.executeFile<string>("greet.lua");
// "Hello from a file"
```

Arguments passed to `executeFile()` are exposed via the `args` global inside the file:

```ts
await bridge.mountFile("echo.lua", `
  return "You said: " .. args[1]
`);

const result = await bridge.executeFile<string>("echo.lua", "hello");
// "You said: hello"
```

### Pre-mount files at creation

Supply `files` in `LuaBridgeOptions` so scripts and modules are ready immediately after `createLuaBridge()` resolves:

```ts
const bridge = await createLuaBridge({}, {
  files: {
    "lib/utils.lua": "local M = {}\nfunction M.add(a, b) return a + b end\nreturn M",
    "config.lua": "return { debug = true }",
  },
});
```

## Load modules for `require()`

`loadModule()` evaluates a Lua module chunk and stores its return value in `package.loaded[name]`:

```ts
await bridge.loadModule("mymod", `
  local M = {}
  function M.hello()
    return "hi"
  end
  return M
`);

const result = await bridge.execute<string>("return require('mymod').hello()");
// "hi"
```

## One-shot execution

For short scripts where you do not want to manage bridge lifecycle:

```ts
import { runLuaCode } from "./mod.ts";

const result = await runLuaCode<number>("return 1 + 2 + 3"); // 6
const withArgs = await runLuaCode<number>("return ... + 10", 32); // 42
```

## Raw synchronous execution

When an API cannot be `async`, `executeRaw()` and `executeFileRaw()` call Wasmoon synchronously:

```ts
const result = bridge.executeRaw<number>("return 40 + 2");
```

::: warning Bypasses the execution lock
`executeRaw()` and `executeFileRaw()` bypass `withExecutionLock()`. Only call them in strictly single-threaded flows where no async bridge operations are in flight.
:::

## Structured error handling

Check `err.code` against [`ErrorCodes`](/reference/error-codes) rather than parsing error message strings:

```ts
import { BridgeError, ErrorCodes } from "./mod.ts";

try {
  await bridge.execute(userScript);
} catch (err) {
  if (err instanceof BridgeError) {
    switch (err.code) {
      case ErrorCodes.SYNTAX:
        // Parse failure in userScript
        break;
      case ErrorCodes.EXECUTION:
        // Runtime Lua error (err.cause holds the underlying error)
        break;
    }
  }
}
```

## Related

- [Sharing Data & Functions](/guide/sharing-data) — read/write globals and wrap functions
- [Scoped Execution](/guide/scoped-execution) — run scripts in isolated environments
- [Error Codes Reference](/reference/error-codes) — all `BridgeError` codes
