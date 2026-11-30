---
title: Introduction
description: Overview of WebLuaBridge architecture, capabilities, and ground rules.
---

# Introduction

**WebLuaBridge** embeds a Lua 5.4 runtime directly into TypeScript and JavaScript applications using WebAssembly via [wasmoon](https://github.com/ceifa/wasmoon). There are no native C toolchains or external binaries to install — your host application creates and controls the runtime in-process across **Deno**, **Node.js 18+**, **Bun**, and **modern browsers**.

## The 30-second version

```ts
import { createLuaBridge } from "webluabridge";

const bridge = await createLuaBridge({ version: "1.0.0" });
try {
  const result = await bridge.execute("return 'Running v' .. version");
  console.log(result); // "Running v1.0.0"
} finally {
  bridge.close();
}
```

```mermaid
flowchart LR
  Host["TypeScript / JS Host"] <-->|"execute / call / Get / Set"| Bridge["LuaBridge"]
  Host <-->|"on / emit"| Bus["BridgeEventBus"]
  Bridge <-->|"VFS + Scopes + Bindings"| Lua["Lua 5.4 WASM Engine"]
  Bus <-->|"Events:On / Events:Emit"| Lua
```

## Why WebLuaBridge?

| Need | How WebLuaBridge solves it |
|---|---|
| Run user scripts without `eval()` | Sandboxed Lua 5.4 WASM runtime with configurable `functionTimeout` and `setMemoryMax()` |
| Build a plugin or modding system | `useEnvironment()` isolates per-plugin reads/writes behind JS-backed proxy tables |
| Drive a simulation or game loop | `start()` / `shutdown()` runs `init.lua` and dispatches `OnInit()`, `Update(dt)`, and `OnShutdown()` |
| Communicate across JS and Lua | Shared `BridgeEventBus` with typed `TEvents` maps on JS and `Events:On` / `Events:Emit` in Lua |
| Expose host APIs cleanly | `@LuaBinder` / `@LuaBinding` decorators with lifecycle hooks and metadata, or the fluent `LuaClass` builder |
| Deploy anywhere | Native TypeScript (`mod.ts`) for Deno/Bun, plus self-contained ESM bundles with inlined WASM for browsers and Node |

## Ground rules

- **Serialized execution lock.** Async operations (`execute`, `call`, `executeFile`, dotted `Get`/`Set`, scoped execution) serialize through `withExecutionLock()` so concurrent callers do not interleave Lua stack state. Reentrant calls inside the same async context are allowed safely.
- **Resilient to Lua errors.** Syntax and runtime errors reject with a structured [`BridgeError`](/reference/error-codes) and leave the bridge healthy for subsequent calls.
- **State isolation vs. security sandbox.** `useEnvironment()` prevents plugins from clobbering each other's variables or `_G`, but Lua code inside a scope can still read `_G` and standard libraries unless you set `openStandardLibs: false` or restrict globals explicitly.
- **90% memory guard.** When `traceAllocations: true` and `setMemoryMax()` are active, `withExecutionLock()` refuses new operations once heap usage exceeds 90% of the cap (throwing `LUA_MEMORY_ERROR`).
- **Always close when finished.** Call `bridge.close()` (or `await bridge.shutdown()` when using lifecycle mode) to stop active loops, cancel tracked timers, and free the WASM runtime.

## Where to go next

| Goal | Read |
|---|---|
| Install WebLuaBridge and run your first script | [Getting Started](/guide/getting-started) |
| Execute strings, files, modules, and async Lua callbacks | [Running Lua Code](/guide/running-lua) |
| Share globals, nested tables, and function handles | [Sharing Data & Functions](/guide/sharing-data) |
| Isolate plugins with `useEnvironment()` | [Scoped Execution](/guide/scoped-execution) |
| Send events between JS and Lua | [Event System](/guide/event-system) |
| Set up `OnInit`, `Update(dt)`, and `OnShutdown` | [Lifecycle Loop](/guide/lifecycle) |
| Expose JS APIs with `LuaClass` and `@LuaBinder` | [Exposing JS APIs](/guide/exposing-js-apis) |
| Bundle and deploy for browsers or Node.js | [Browser & Node Bundles](/guide/browser) |
| Browse every method, option, and error code | [API Reference](/reference/api) |
