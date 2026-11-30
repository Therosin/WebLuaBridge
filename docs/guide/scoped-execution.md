---
title: Scoped Execution
description: Isolate Lua script state and namespaces per plugin or module using useEnvironment().
---

# Scoped Execution

`bridge.useEnvironment(env, options?)` creates a `LuaExecutionContext` backed by a JavaScript object. Lua code executed inside the scope reads from `env` first and falls back to `_G`, while every global write stays inside `env`.

```mermaid
flowchart LR
  Read["Lua Read (x)"] --> Check{"In env?"}
  Check -->|Yes| Env["scope.environment (env)"]
  Check -->|No| Global["_G (shared fallback)"]
  Write["Lua Write (x = 10)"] --> Env
```

::: warning State isolation, not a security sandbox
`useEnvironment()` isolates **state and namespaces** so plugins do not overwrite `_G` or each other's globals. Because missing reads still fall back to `_G`, code inside a scope can read global standard libraries and shared globals unless you restrict `_G` separately (for example with `openStandardLibs: false`).
:::

## Basic usage

```ts
const bridge = await createLuaBridge();
const scope = await bridge.useEnvironment({
  userName: "Ada",
  score: 10,
});

await scope.execute(`
  score = score + 5
  greeting = "Hi, " .. userName
`);

console.log(scope.environment.score);    // 15
console.log(scope.environment.greeting); // "Hi, Ada"
```

Because `scope.environment` is the same JavaScript object you passed in, mutations from Lua and TypeScript stay in sync immediately.

## How scope resolution works

- **Reads (`env` → `_G`):** Lookups check the environment object first and fall back to `_G` for functions such as `print`, `math`, or host-provided globals:

```ts
await bridge.execute("function double(x) return x * 2 end");

const scope = await bridge.useEnvironment({ value: 21 });
const result = await scope.execute<number>("return double(value)"); // 42
```

- **Writes (always `env`):** Assigning a global inside a scope writes to `scope.environment` and never mutates `_G`:

```ts
const scope = await bridge.useEnvironment({ x: 1 });
await scope.execute("x = 10; createdInScope = true");

console.log(await bridge.Get("createdInScope")); // undefined
```

## Environment management helpers

Every `LuaExecutionContext` exposes synchronous helpers for managing its backing object from TypeScript:

```ts
scope.Set("level", 5);
const level = scope.Get<number>("level"); // 5

if (scope.has("userName")) {
  scope.delete("userName");
}

console.log(scope.keys()); // ["score", "greeting", "level"]
scope.assign({ active: true, retries: 3 });
scope.clear();
```

::: info Flat keys in scopes
Unlike `bridge.Get()` and `bridge.Set()`, `scope.Get()` and `scope.Set()` operate on **flat keys** of `scope.environment`. A key like `"a.b"` is stored as the literal property `"a.b"` rather than traversing nested objects.
:::

## `eval()` and `call()` inside a scope

- `scope.eval(expression)` is shorthand for `scope.execute("return " + expression)`.
- `scope.call(name, ...args)` resolves a function from the scope environment (falling back to `_G`, including dotted paths such as `"math.max"`) and invokes it:

```ts
await scope.execute(`
  function greet(name)
    return "Hello, " .. name
  end
`);

const greeting = await scope.eval<string>('"Hello, " .. userName');
const msg = await scope.call<string>("greet", "World");
```

## Mounting files for a scope

You can pass `files` to `useEnvironment(env, { files })` or call `scope.mountFile(path, content)` later, then run them inside the scope with `scope.executeFile(path, ...args)`:

```ts
const scope = await bridge.useEnvironment({}, {
  files: {
    "plugins/alpha/main.lua": `
      local helper = require("plugins/alpha/helpers")
      return helper.normalize("HELLO")
    `,
    "plugins/alpha/helpers.lua": `
      local M = {}
      function M.normalize(s) return s:lower() end
      return M
    `,
  },
});

const out = await scope.executeFile<string>("plugins/alpha/main.lua"); // "hello"
```

::: info Virtual filesystem sharing
`mountFile` writes into the bridge's shared Wasmoon virtual filesystem, while `scope.executeFile()` runs the file chunk inside that scope's isolated environment. When hosting multiple plugins on one bridge, prefix each plugin's file paths (such as `plugins/<id>/...`) so filenames and `require()` module keys do not collide.
:::

## Minimal plugin host example

```ts
interface PluginEnv extends Record<string, unknown> {
  name: string;
  api: { log: (msg: string) => void };
  state: Record<string, unknown>;
}

const bridge = await createLuaBridge();

async function loadPlugin(name: string, code: string) {
  const scope = await bridge.useEnvironment<PluginEnv>({
    name,
    api: { log: (msg) => console.log(`[${name}] ${msg}`) },
    state: {},
  });

  await scope.execute(code);
  const ok = await scope.call<boolean>("init");
  return { scope, ok };
}

const logger = await loadPlugin("logger", `
  function init()
    api.log("starting up")
    state.counter = 0
    return true
  end
`);

const scorer = await loadPlugin("scorekeeper", `
  function init()
    state.scores = { player1 = 100 }
    return true
  end
`);
```

For a complete host implementation with error events and lifecycle management, see the [Building a Plugin System](/tutorials/plugin-system) tutorial.

## Related

- [Sharing Data & Functions](/guide/sharing-data) — global `Get()` / `Set()` on `_G`
- [Event System](/guide/event-system) — communicating between scopes and the host
- [Exposing JS APIs](/guide/exposing-js-apis) — providing structured APIs to plugins
