---
title: Configuration
description: All runtime, bridge, lifecycle, and binding decorator configuration options with defaults.
---

# Configuration

## `LuaRuntimeOptions`

Engine options forwarded to Wasmoon when creating the Lua runtime (part of `LuaBridgeOptions`):

| Option | Type | Default | Description |
|---|---|---|---|
| `openStandardLibs` | `boolean` | `true` | Open Lua standard libraries (`base`, `table`, `string`, `math`, etc.) |
| `injectObjects` | `boolean` | `true` | Inject JS objects as Lua-compatible values |
| `enableProxy` | `boolean` | `true` | Enable proxy behavior for object bridging |
| `traceAllocations` | `boolean` | `false` | Track allocation metadata for `getMemoryUsed()` and `setMemoryMax()` |
| `functionTimeout` | `number` | `1000` | Maximum execution time per Lua call in milliseconds |

---

## `LuaBridgeOptions`

Options accepted by `createLuaBridge(globals, options)` and `new LuaBridge(globals, options)`. Includes all [`LuaRuntimeOptions`](#luaruntimeoptions) plus:

| Option | Type | Default | Description |
|---|---|---|---|
| `mainLoopIntervalMs` | `number` | `16` | Default tick interval for the update loop (ms) |
| `wasmUri` | `string` | auto-detected | Custom URI for the Lua WASM binary |
| `bindings` | `LuaBindingFactory[]` | `[]` | Binding factories invoked and installed during `init()` |
| `files` | `Record<string, string>` | `{}` | Files pre-mounted into the virtual filesystem before execution |

---

## `RuntimeStartOptions`

Options passed to `bridge.start(options)`:

| Option | Type | Default | Description |
|---|---|---|---|
| `intervalMs` | `number` | `mainLoopIntervalMs` (`16`) | Tick interval for `Update(dt)` calls in milliseconds |

---

## `LuaBinderOptions`

Options passed to the `@LuaBinder(options)` class decorator:

| Option | Type | Default | Description |
|---|---|---|---|
| `namespace` | `string` | `undefined` | Global table name `_G[namespace]`; omit to install directly into `_G` |
| `readonly` | `boolean` | `false` | Reject writes to the namespace table (requires `namespace`; throws if omitted) |
| `callable` | `boolean` | `false` | Enable calling the namespace table via a method decorated with `@LuaCall()` |
| `hooks` | `{ before?, after?, error? }` | `undefined` | Invocation hooks receiving `(methodName, args)`, settled `result`, or thrown `error` |

---

## `LuaBindingOptions`

Options passed to `@LuaBinding()`, `@LuaCall()`, `@LuaIndex()`, and `@LuaNewIndex()`:

| Option | Type | Default | Description |
|---|---|---|---|
| `name` | `string` | JS method name | Name exposed to Lua |
| `description` | `string` | `undefined` | Description exported by `bindingDocs()` |
| `args` | `Array<{ name: string; type: unknown }>` | `undefined` | Argument descriptors for documentation exporters |
| `returnType` | `unknown` | `undefined` | Return type descriptor for documentation exporters |
| `isMethod` | `boolean` | `false` | Documentation metadata for Lua `:` call style |
| `isAsync` | `boolean` | `false` | Documentation metadata indicating the method returns a Promise |

---

## Defaults summary

Creating a bridge with no arguments is equivalent to:

```ts
const bridge = await createLuaBridge({}, {
  openStandardLibs: true,
  injectObjects: true,
  enableProxy: true,
  traceAllocations: false,
  functionTimeout: 1000,
  mainLoopIntervalMs: 16,
  bindings: [],
  files: {},
});
```
