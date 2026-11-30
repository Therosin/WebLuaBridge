---
title: API Reference
description: Complete reference for all WebLuaBridge exports, LuaBridge methods, LuaClass, decorators, and TypeScript types.
---

# API Reference

## Exports (`mod.ts`)

```ts
import {
  // Factory & one-shot helpers
  createLuaBridge,
  runLuaCode,

  // Classes & errors
  LuaBridge,
  LuaBindings,
  LuaClass,
  BridgeError,
  ErrorCodes,

  // Decorators & metadata
  LuaBinder,
  LuaBinding,
  LuaCall,
  LuaIndex,
  LuaNewIndex,
  bindingDocs,

  // Built-in binding factories & classes
  globalBindings,
  GlobalBindings,
  jsonBindings,
  JsonBindings,
  regexBindings,
  RegexBindings,
  timersBindings,
  TimerBindings,
} from "./mod.ts";
```

Type exports include `BindingContext`, `ErrorCode`, `EventHandler`, `LuaBinderOptions`, `LuaBindingClass`, `LuaBindingDocs`, `LuaBindingFactory`, `LuaBindingMethodDocs`, `LuaBindingOptions`, `LuaBindingRole`, `LuaBridgeEventApi`, `LuaBridgeEventMap`, `LuaBridgeGlobals`, `LuaBridgeOptions`, `LuaEngineLike`, `LuaExecutionContext`, `LuaRuntimeOptions`, and `RuntimeStartOptions`.

---

## `createLuaBridge()`

Create and initialize a new `LuaBridge`.

```ts
function createLuaBridge<
  TGlobals extends LuaBridgeGlobals = LuaBridgeGlobals,
  TEvents extends LuaBridgeEventMap = LuaBridgeEventMap,
>(
  globals?: TGlobals,
  options?: LuaBridgeOptions,
): Promise<LuaBridge<TGlobals, TEvents>>
```

- `TGlobals` — shape of injected globals for typed `Get` (default: `Record<string, unknown>`)
- `TEvents` — typed event payload map for `on` / `off` / `emit` (default: `Record<string, unknown[]>`)

```ts
const bridge = await createLuaBridge(
  { appName: "MyApp" },
  { functionTimeout: 2000 },
);
```

---

## `runLuaCode()`

Execute Lua source in a temporary bridge that closes automatically before the returned promise settles.

```ts
function runLuaCode<T = unknown>(code: string, ...args: unknown[]): Promise<T>
```

```ts
const sum = await runLuaCode<number>("return 1 + 2 + 3"); // 6
const greet = await runLuaCode<string>("return 'Hello, ' .. ...", "World"); // "Hello, World"
```

---

## `LuaBridge`

### Constructor

```ts
new LuaBridge<TGlobals, TEvents>(globals?: TGlobals, options?: LuaBridgeOptions)
```

Prefer `createLuaBridge()` unless you need to construct the instance before calling `await bridge.init()`.

### Initialization & lifecycle

#### `init()`

Initialize the Lua runtime, inject `Events`, globals, the `async()` helper, pending `files`, and `bindings`. Safe to call concurrently or multiple times.

```ts
async init(): Promise<void>
```

#### `close()`

Stop the update loop, call `close()` on active bindings, and close the Lua runtime. Safe to call when already closed or uninitialized.

```ts
close(): void
```

#### `reopen()`

Reset a `'closed'` bridge back to `'new'` so `init()` or `start()` can be called again. Mounted files, event listeners, binding factories, and cached globals (including dotted writes via `Set()`) are preserved.

```ts
reopen(): boolean
```

#### `start()`

Initialize (if needed), run mounted `init.lua` (if present), call `_G.OnInit()` (if defined), and start the `Update(dt)` loop.

```ts
async start(options?: RuntimeStartOptions): Promise<void>
```

#### `shutdown()`

Stop the update loop, call `_G.OnShutdown()` (if defined), and close the runtime.

```ts
async shutdown(): Promise<void>
```

#### `startMainLoop()` / `stopMainLoop()`

Start or stop the `Update(dt)` interval loop independently of `start()` / `shutdown()`.

```ts
startMainLoop(intervalMs?: number): boolean
stopMainLoop(): boolean
```

#### `isStarted()` / `isMainLoopActive()`

```ts
isStarted(): boolean
isMainLoopActive(): boolean
```

---

### Execution & concurrency

#### `withExecutionLock()`

Execute an async operation under the bridge's serial execution lock. Rejects with `BridgeError` (`ErrorCodes.CANCELLED`) if `signal` is aborted before execution starts, or `ErrorCodes.MEMORY` if `traceAllocations` + `setMemoryMax()` are active and heap usage exceeds 90%.

Reentrant calls inside the same async execution context or synchronous invocation bypass queueing to avoid deadlocks.

```ts
async withExecutionLock<T>(
  operation: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T>
```

#### `execute()`

Execute a Lua string asynchronously under the execution lock. Additional arguments become Lua varargs (`...`).

```ts
async execute<T = unknown>(code: string, ...args: unknown[]): Promise<T>
```

#### `executeRaw()`

Execute Lua source synchronously, bypassing `withExecutionLock()`.

```ts
executeRaw<T = unknown>(code: string): T
```

#### `call()`

Call a named global Lua function directly under the execution lock.

```ts
async call<T = unknown>(name: string, ...args: unknown[]): Promise<T>
```

#### `executeFile()` / `executeFileRaw()`

Execute a file mounted in the virtual filesystem. `executeFile()` accepts optional arguments exposed as the `args` global.

```ts
async executeFile<T = unknown>(file: string, ...args: unknown[]): Promise<T>
executeFileRaw<T = unknown>(file: string): T
```

#### `mountFile()`

Mount source text into Wasmoon's in-memory Lua filesystem.

```ts
async mountFile(file: string, content: string): Promise<void>
```

#### `loadModule()`

Evaluate Lua module code and register its return value in `package.loaded[name]` for `require(name)`.

```ts
async loadModule(name: string, code: string): Promise<void>
```

#### `loadCommon()`

Load the bundled `common.lua` library as the `"common"` module. Pass `true` to also inject `Detour`, `OnlyRunOnce`, `ReadOnly`, and `Class` into `_G`.

```ts
async loadCommon(injectGlobals?: boolean): Promise<void>
```

---

### Globals & function handles

#### `Get()`

Read a flat global or dot-delimited table path from `_G`. `null` values from Wasmoon are normalized to `undefined`.

```ts
Get<K extends keyof TGlobals & string>(path: K): Promise<TGlobals[K]>
Get<T = unknown>(path: string, defaultValue?: T): Promise<T | undefined>
```

#### `Set()`

Write a flat global or dot-delimited table path into `_G` (creating intermediate tables automatically). `LuaClass` instances are auto-installed on flat paths. Rejects `__proto__`, `constructor`, and `prototype` path segments.

```ts
async Set(path: string, value: unknown): Promise<void>
```

#### `GetFunction()`

Create a fresh wrapper that resolves and calls a global Lua function by name on each invocation.

```ts
GetFunction<T extends (...args: any[]) => unknown>(name: string): T
```

#### `GetMethod()`

Create a callable handle that resolves the parent table on each call and passes it as `self` (matching `obj:method(...)`).

```ts
GetMethod<T extends (...args: any[]) => unknown>(path: string): T
```

#### `SetFunction()` / `SetMethod()`

Async convenience wrappers over `Set()` for binding JS functions to globals or nested tables.

```ts
async SetFunction<T extends (...args: any[]) => unknown>(name: string, fn: T): Promise<void>
async SetMethod<T extends (...args: any[]) => unknown>(path: string, fn: T): Promise<void>
```

#### Deprecated global methods

`getGlobal()`, `setGlobal()`, `setGlobals()`, `getDeep()`, `setDeep()`, and `setField()` are deprecated; use `Get()` and `Set()`.

---

### Events

#### `on()` / `off()` / `emit()`

```ts
on<K extends keyof TEvents & string>(event: K, handler: EventHandler<TEvents[K]>): () => boolean
on(event: string, handler: EventHandler<any[]>): () => boolean

off<K extends keyof TEvents & string>(event: K, handler: EventHandler<TEvents[K]>): boolean
off(event: string, handler: EventHandler<any[]>): boolean

emit<K extends keyof TEvents & string>(event: K, ...args: TEvents[K]): number
emit(event: string, ...args: unknown[]): number
```

---

### Scoped execution

#### `useEnvironment()`

Create an isolated `LuaExecutionContext` backed by `env`. Reads check `env` first then `_G`; writes always go to `env`.

```ts
async useEnvironment<TEnv extends Record<string, unknown>>(
  env: TEnv,
  options?: { files?: Record<string, string> },
): Promise<LuaExecutionContext<TEnv>>
```

---

### Diagnostics & memory

#### `onPrint()`

Capture Lua `print()` output (arguments joined with `\t`) or pass `null` to restore default output.

```ts
onPrint(callback: ((message: string) => void) | null): void
```

#### `getMemoryUsed()` / `getMemoryMax()` / `setMemoryMax()`

Inspect or cap Lua heap usage in bytes (`traceAllocations: true` required for accurate tracking).

```ts
getMemoryUsed(): number
getMemoryMax(): number | undefined
setMemoryMax(max: number | undefined): void
```

#### `dumpStack()`

Print the current Lua stack via `console.log` or a custom logger.

```ts
dumpStack(log?: (...data: unknown[]) => void): void
```

---

## Built-in Lua `async()` helper

Every bridge runtime installs a global Lua `async(callback)` helper (no `loadCommon()` required). Wrap Lua callbacks passed to JavaScript APIs (such as `timers.setTimeout`) whenever the callback uses `:await()`:

```lua
timers.setTimeout(async(function()
  local value = fetchValue():await()
  print(value)
end), 1000)
```

---

## `LuaClass`

Fluent builder for Lua tables with custom metatables:

```ts
class LuaClass {
  constructor(options?: { name?: string });

  method(name: string, fn: (...args: any[]) => unknown): this;
  value(key: string, val: unknown): this;
  readonly(v?: boolean): this;
  callable(v?: boolean): this;
  call<TArgs extends unknown[]>(handler: (...args: TArgs) => unknown): this;
  index(handler: (self: any, key: string) => any): this;
  newIndex(handler: (self: any, key: string, value: any) => void): this;

  install(lua: LuaEngineLike, name: string): Promise<void>;
  installSync(lua: LuaEngineLike, name: string): void;
}
```

---

## `LuaBindings` & decorators

```ts
class LuaBindings {
  constructor(ctx: BindingContext);
  readonly ctx: BindingContext;
  install(engine: LuaEngineLike): Promise<void>;
  close(): void;
}

function LuaBinder(options: LuaBinderOptions): <T extends BindingConstructor>(constructor: T) => void;
function LuaBinding(options?: LuaBindingOptions): LuaMethodDecorator;
function LuaCall(options?: LuaBindingOptions): LuaMethodDecorator;
function LuaIndex(options?: LuaBindingOptions): LuaMethodDecorator;
function LuaNewIndex(options?: LuaBindingOptions): LuaMethodDecorator;
function bindingDocs(bindingClass: LuaBindingClass): LuaBindingDocs;
```

See [Configuration](/reference/configuration#luabinderoptions) for `LuaBinderOptions` and `LuaBindingOptions`.

---

## `BridgeError` & `ErrorCodes`

```ts
class BridgeError extends Error {
  override readonly name = "BridgeError";
  readonly code: ErrorCode;
  override readonly cause?: unknown;
  constructor(message: string, code: ErrorCode, cause?: unknown);
}
```

See [Error Codes](/reference/error-codes) for the full list of constants.

---

## `LuaExecutionContext`

```ts
interface LuaExecutionContext<TEnv extends Record<string, unknown> = Record<string, unknown>> {
  readonly environment: TEnv;
  execute<T = unknown>(code: string, ...args: unknown[]): Promise<T>;
  executeFile<T = unknown>(file: string, ...args: unknown[]): Promise<T>;
  mountFile(path: string, content: string): Promise<void>;
  eval<T = unknown>(expression: string): Promise<T>;
  call<T = unknown>(name: string, ...args: unknown[]): Promise<T>;

  Get<T = unknown>(key: string): T;
  Set(key: string, value: unknown): void;
  has(key: string): boolean;
  delete(key: string): boolean;
  keys(): string[];
  assign(pairs: Record<string, unknown>): void;
  clear(): void;
}
```
