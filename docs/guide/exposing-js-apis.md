---
title: Exposing JS APIs
description: Expose JavaScript functions and objects to Lua with the LuaClass builder and @LuaBinder / @LuaBinding decorators.
---

# Exposing JS APIs to Lua

WebLuaBridge provides two complementary ways to expose structured JavaScript APIs to Lua:

1. **`LuaClass`** — a fluent builder for individual Lua tables with custom metamethods (`__call`, `__index`, `__newindex`, read-only protection).
2. **Decorator bindings (`@LuaBinder` / `@LuaBinding`)** — class-based API modules with optional invocation hooks, documentation metadata, and lifecycle cleanup.

## `LuaClass`

`LuaClass` builds a Lua table backed by JavaScript functions and values, then installs it with a protected metatable (`__metatable = false`).

### Methods and values

```ts
import { createLuaBridge, LuaClass } from "./mod.ts";

const bridge = await createLuaBridge();

const cls = new LuaClass({ name: "MyLib" })
  .method("greet", (name: string) => `Hello ${name}!`)
  .method("add", (a: number, b: number) => a + b)
  .value("VERSION", "1.0.0");

await bridge.Set("MyLib", cls);
```

In Lua:

```lua
print(MyLib.greet("World")) -- "Hello World!"
print(MyLib.add(20, 22))    -- 42
print(MyLib.VERSION)        -- "1.0.0"
```

### Read-only tables

`.readonly()` installs an empty proxy table backed by a hidden data store, so every write — including setting an existing key to `nil` — triggers `__newindex` and throws:

```ts
const config = new LuaClass({ name: "Config" })
  .value("debug", true)
  .value("maxRetries", 3)
  .readonly();

await bridge.Set("Config", config);
```

```lua
print(Config.debug)  -- true
Config.debug = false -- error: Cannot modify read-only table 'Config'
Config.debug = nil   -- error: Cannot modify read-only table 'Config'
```

### Callable tables

Make the table itself callable like a function using `.call(handler)`:

```ts
const counter = new LuaClass({ name: "Counter" })
  .call((n: number) => n + 1);

await bridge.Set("Counter", counter);
```

```lua
local result = Counter(41) -- 42
```

The handler receives only the Lua arguments (no synthetic table argument).

### Custom `__index` and `__newindex`

Intercept missing-key reads with `.index()` and writes with `.newIndex()`:

```ts
const dynamic = new LuaClass({ name: "Dynamic" })
  .index((_self, key: string) => {
    if (key === "random") return Math.random();
    return `Unknown key: ${key}`;
  });

await bridge.Set("Dynamic", dynamic);
```

```ts
const validator = new LuaClass({ name: "Validator" })
  .newIndex((_self, key: string, value: unknown) => {
    if (typeof value !== "number") {
      throw new Error(`Key '${key}' must be a number`);
    }
    // Valid writes are accepted and discarded; this handler stores no value.
  });

await bridge.Set("Validator", validator);
```

::: info Combining `.readonly()` with `.index()`
If you combine `.readonly()` and `.index()`, existing values are served from the hidden store first and missing keys fall back to your `.index()` handler, while writes remain rejected instead of reaching `.newIndex()`.
:::

### Manual installation

`bridge.Set("Name", cls)` installs a `LuaClass` automatically on flat paths. If you are working with an underlying engine directly, you can also call `await cls.install(engine, "Name")` or `cls.installSync(engine, "Name")`.

---

## Decorator bindings

For larger APIs, subclass `LuaBindings` and decorate the class with `@LuaBinder` and its static methods with `@LuaBinding` (plus `@LuaCall`, `@LuaIndex`, and `@LuaNewIndex` for metamethods).

::: info Legacy & TC39 stage-3 decorators supported
`@LuaBinding` and the metamethod decorators work with both legacy TypeScript decorators (`experimentalDecorators: true`) and TC39 stage-3 decorators (TypeScript's default for modern targets and esbuild). A `@LuaBinder` class that collects zero binding methods throws at install time instead of silently registering nothing.
:::

### Defining and registering a binding module

```ts
import {
  type BindingContext,
  createLuaBridge,
  LuaBinder,
  LuaBinding,
  LuaBindings,
} from "./mod.ts";

@LuaBinder({ namespace: "utils" })
class UtilsBindings extends LuaBindings {
  @LuaBinding({ name: "hello" })
  static hello(name: string): string {
    return `Hi ${name}!`;
  }

  @LuaBinding({ name: "double" })
  static double(n: number): number {
    return n * 2;
  }
}

const utilsBindings = (ctx: BindingContext) => new UtilsBindings(ctx);

const bridge = await createLuaBridge({}, {
  bindings: [utilsBindings],
});
```

In Lua:

```lua
print(utils.hello("World")) -- "Hi World!"
print(utils.double(21))     -- 42
```

### Global-scope bindings (no namespace)

Omit `namespace` to register functions directly into `_G`:

```ts
@LuaBinder({})
class GlobalUtils extends LuaBindings {
  @LuaBinding({ name: "js_type" })
  static jsType(value: unknown): string {
    return typeof value;
  }
}
```

::: warning `readonly` requires a `namespace`
`readonly: true` is **not** supported when `namespace` is omitted, because Lua cannot intercept writes to existing `_G` keys. Configuring `readonly: true` without a `namespace` throws at install time.
:::

### Read-only and callable namespaces

```ts
@LuaBinder({ namespace: "mathx", readonly: true, callable: true })
class MathBindings extends LuaBindings {
  @LuaCall()
  static create(a: number, b: number): number {
    return a + b;
  }

  @LuaBinding({ name: "square" })
  static square(n: number): number {
    return n * n;
  }
}
```

```lua
print(mathx(6, 7))      -- 13
print(mathx.square(5))  -- 25
mathx.square = nil      -- error: Cannot modify read-only table 'mathx'
```

Use `@LuaIndex()` and `@LuaNewIndex()` to designate custom `__index` and `__newindex` handlers without naming methods literally `__index` or `__newindex`.

### Accessing the bridge and cleanup

Inside binding methods, `this` refers to the `LuaBindings` instance, which gives access to `this.ctx.bridge`:

```ts
@LuaBinder({ namespace: "state" })
class StateBindings extends LuaBindings {
  @LuaBinding({ name: "get_global", isAsync: true })
  static async getGlobal(name: string): Promise<unknown> {
    return await (this as unknown as StateBindings).ctx.bridge.Get(name);
  }

  override close(): void {
    // Optional cleanup invoked automatically during bridge.close()
  }
}
```

### Invocation hooks

`@LuaBinder` supports `before`, `after`, and `error` hooks around every binding call. Async hooks are awaited; `after` receives the settled result; if `error` throws, the original binding or hook error is preserved:

```ts
@LuaBinder({
  namespace: "analytics",
  hooks: {
    before: (methodName, args) => {
      console.log(`Before ${methodName}`, args);
    },
    after: (methodName, args, result) => {
      console.log(`After ${methodName}`, args, result);
    },
    error: (methodName, args, error) => {
      console.error(`Failed ${methodName}`, args, error);
    },
  },
})
class AnalyticsBindings extends LuaBindings {
  @LuaBinding({ name: "track" })
  static track(event: string): void {
    // ...
  }
}
```

### Extracting documentation metadata (`bindingDocs()`)

Inspect decorator metadata without instantiating the class or starting Lua:

```ts
import { bindingDocs } from "./mod.ts";

const docs = bindingDocs(MathBindings);
// { className, namespace, readonly, callable, methods: [...] }
```

Each method entry includes `name`, `sourceName`, `role` (`"method" | "call" | "index" | "newIndex"`), and any supplied `description`, `args`, `returnType`, `isMethod`, and `isAsync`.

---

## Choosing between `LuaClass` and decorators

| Scenario | Recommended approach |
|---|---|
| Small ad-hoc utility or runtime-constructed table | `LuaClass` |
| Structured API module with many functions | `@LuaBinder` + `@LuaBinding` |
| Need `before` / `after` / `error` call hooks | `@LuaBinder` `hooks` |
| Need cleanup on `bridge.close()` | `LuaBindings` subclass with `override close()` |
| Need generated API metadata | `bindingDocs()` on `@LuaBinder` classes |

## Built-in binding modules

WebLuaBridge exports four ready-to-use binding modules from `mod.ts`:

| Export | Namespace | Highlights |
|---|---|---|
| `globalBindings` | `_G` | `js_type()`, `js_len()`, `js_true()`, `js_null()` |
| `jsonBindings` | `json` (read-only) | `stringify()`, `parse()`, `encode()`, `decode()` |
| `regexBindings` | `regex` (read-only) | `match()`, `test()`, `replace()`, `replaceAll()`, `split()` |
| `timersBindings` | `timers` (read-only) | `setTimeout()`, `setInterval()`, `clearTimeout()`, `clearInterval()`, `clearAll()`, `activeCount()` |

See [Built-in Bindings](/reference/built-in-bindings) for full details and examples.
