---
title: Sharing Data & Functions
description: Read and write Lua globals, traverse dotted paths, bind functions and methods, and type globals and events in TypeScript.
---

# Sharing Data & Functions

Globals in `_G` are the primary data bridge between TypeScript and Lua. WebLuaBridge unifies flat and nested access behind `Get()` and `Set()`, and provides typed wrappers for Lua and JS functions.

## Writing globals with `Set()`

`Set()` accepts either a top-level global name or a dot-delimited path. Intermediate Lua tables are created automatically for dotted paths:

```ts
await bridge.Set("config", { debug: true, maxPlayers: 100 });
await bridge.Set("config.limits.max", 200);
```

In Lua:

```lua
print(config.debug)      -- true
print(config.limits.max) -- 200
```

`Set()` also detects [`LuaClass`](/guide/exposing-js-apis#luaclass) instances automatically on flat paths and installs them with their metatable behavior:

```ts
import { LuaClass } from "./mod.ts";

const cls = new LuaClass({ name: "MyLib" })
  .method("greet", (name: string) => `Hello ${name}!`);

await bridge.Set("MyLib", cls);
```

::: info Path security & `LuaClass` paths
- Dotted paths reject prototype-pollution segments (`__proto__`, `constructor`, `prototype`) with `LUA_SET_GLOBAL_ERROR`.
- `LuaClass` instances only support flat top-level names (e.g. `"MyLib"`) when passed to `Set()`.
:::

### Initial constructor globals

Globals passed to `createLuaBridge(globals)` are injected into `_G` during `init()`:

```ts
const bridge = await createLuaBridge({
  theme: "dark",
  language: "en",
  limits: { maxScore: 9999 },
});
```

## Reading globals with `Get()`

`Get()` reads a top-level global or traverses a dotted path, optionally returning a fallback value when the key is missing or `nil`:

```ts
const config = await bridge.Get<{ debug: boolean }>("config");
const max = await bridge.Get<number>("config.limits.max");
const missing = await bridge.Get("config.foo", "fallback"); // "fallback"
```

Wasmoon maps Lua `nil` to `null` in some lookups; `Get()` normalizes `null` to `undefined` so missing values behave consistently in TypeScript.

::: info Flat vs. dotted key heuristic
`Get()` and `Set()` distinguish flat keys from nested paths by checking for `.` in the key string. If you intentionally need a literal key containing a dot (such as `_G["my.key"]`), read or write it via `execute()` or `call()`.
:::

## Function and method handles

### `GetFunction()` — call a Lua global function

Creates a reusable typed JavaScript wrapper around a Lua global function. The name is resolved at call time, so replacing the function in Lua is picked up automatically:

```ts
await bridge.execute("function add(a, b) return a + b end");

const add = bridge.GetFunction<(a: number, b: number) => Promise<number>>("add");
const sum = await add(40, 2); // 42
```

### `GetMethod()` — call a Lua method with `self`

For dotted paths such as `"game.getInfo"`, `GetMethod()` resolves the parent table (`_G.game`) on each call and passes it as `self`, matching Lua's `game:getInfo(...)` convention:

```lua
game = { name = "Arena" }
function game:getInfo(id)
  return self.name .. ":" .. id
end
```

```ts
const getInfo = bridge.GetMethod<(id: number) => Promise<string>>("game.getInfo");
const result = await getInfo(42); // "Arena:42"
```

### `SetFunction()` and `SetMethod()` — expose JS functions

Async convenience wrappers over `Set()` that make intent clear when exposing functions or table methods from JavaScript:

```ts
await bridge.SetFunction("jsAdd", (a: number, b: number) => a + b);
await bridge.SetMethod("mathx.double", (n: number) => n * 2);

const sum = await bridge.execute<number>("return jsAdd(40, 2)"); // 42
const dbl = await bridge.execute<number>("return mathx.double(21)"); // 42
```

## Type safety with TypeScript generics

Parameterize `createLuaBridge<TGlobals, TEvents>()` for compile-time checking on known global keys and event payloads:

```ts
interface AppGlobals {
  appName: string;
  version: number;
  config: { debug: boolean };
}

type AppEvents = {
  "player:join": [playerId: string, timestamp: number];
  "game:over": [score: number];
};

const bridge = await createLuaBridge<AppGlobals, AppEvents>({
  appName: "MyApp",
  version: 1,
  config: { debug: true },
});

const version = await bridge.Get("version"); // inferred as number

bridge.on("player:join", (playerId, timestamp) => {
  // playerId: string, timestamp: number
});
```

## Reopening a closed bridge

After `bridge.close()`, you can call `reopen()` and `init()` to start a fresh Lua engine while retaining event listeners, virtual files, binding factories, and cached globals (including dotted writes performed via `Set()`):

```ts
const bridge = await createLuaBridge({ appName: "v1" });
await bridge.Set("config.level", 3);
bridge.close();

bridge.reopen();   // returns true if bridge was closed
await bridge.init();

console.log(await bridge.Get<number>("config.level")); // 3
```

## Deprecated methods

::: warning Deprecated global accessors
The older global methods are deprecated and will be removed in a future release. Migrate to `Get()` and `Set()`:

| Deprecated | Replacement |
|---|---|
| `getGlobal()` | `Get()` |
| `setGlobal()` | `Set()` |
| `setGlobals()` | `Set()` (per key) |
| `getDeep()` | `Get()` |
| `setDeep()` | `Set()` |
| `setField()` | `Set("table.field", value)` |
:::

## Related

- [Scoped Execution](/guide/scoped-execution) — flat-key `scope.Get()` / `scope.Set()` in isolated environments
- [Exposing JS APIs](/guide/exposing-js-apis) — `LuaClass` and `@LuaBinder` for larger APIs
- [API Reference](/reference/api) — full method signatures
