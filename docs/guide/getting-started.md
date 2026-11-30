---
title: Getting Started
description: Install WebLuaBridge in Deno, Node.js, Bun, or the browser and run your first Lua script.
---

# Getting Started

WebLuaBridge ships as TypeScript source (`mod.ts`) for **Deno** and **Bun**, and as self-contained ESM bundles (`dist/webluabridge.bundle.js` and `dist/webluabridge.bundle.min.js`) with the Lua 5.4 WASM binary inlined for **browsers** and **Node.js 18+**.

## 1. Choose your runtime

### Deno

Import directly from `mod.ts` or from GitHub (pinned to a branch, commit, or release tag):

```ts
// Local checkout
import { createLuaBridge, runLuaCode } from "./mod.ts";

// From GitHub (e.g. main branch)
import { createLuaBridge } from "https://raw.githubusercontent.com/Therosin/WebLuaBridge/main/mod.ts";
```

### Node.js & Bun

Install from GitHub or use the pre-built ESM bundles published on the repository's [GitHub Releases](https://github.com/Therosin/WebLuaBridge/releases):

```bash
# Using npm / bun from GitHub
bun add github:Therosin/WebLuaBridge#main
```

In `package.json`, `exports["."]` resolves `"deno"` and `"bun"` to `./mod.ts` and `"import"` / `"default"` (such as Node.js) to `./dist/webluabridge.bundle.js`:

```ts
import { createLuaBridge } from "webluabridge";
```

::: tip Rolling release assets
Every push to `main` updates the `main-latest` release and every push to `develop` updates the `testing-latest` prerelease with `webluabridge.bundle.js`, `webluabridge.bundle.min.js`, and their `.map` source maps.
:::

### Browser

Load the self-contained minified ESM bundle directly with no external WASM fetch required:

```html
<script type="module">
  import { createLuaBridge } from "./dist/webluabridge.bundle.min.js";

  const bridge = await createLuaBridge();
  try {
    const result = await bridge.execute("return 40 + 2");
    console.log(result);
  } finally {
    bridge.close();
  }
</script>
```

See [Browser & Node Bundles](/guide/browser) for custom `wasmUri` loading and bundle size details.

## 2. Create your first bridge

`createLuaBridge()` initializes the WASM Lua engine, injects `Events` and the built-in `async()` helper, mounts any pre-configured `files`, and installs `bindings`.

```ts
import { createLuaBridge } from "./mod.ts";

const bridge = await createLuaBridge();

try {
  const result = await bridge.execute("return 40 + 2");
  console.log(result); // 42
} finally {
  bridge.close();
}
```

Always call `bridge.close()` when you are done so timers, bindings, and the underlying WASM state are released cleanly.

## 3. Pass globals to Lua

Pass an object of initial globals as the first argument to `createLuaBridge()`. Values are injected into Lua's `_G` table before your scripts run:

```ts
const bridge = await createLuaBridge({
  playerName: "Ada",
  score: 100,
  config: { theme: "dark" },
});

const result = await bridge.execute<string>(`
  return "Player: " .. playerName .. ", score: " .. score .. " (" .. config.theme .. ")"
`);
console.log(result); // "Player: Ada, score: 100 (dark)"
```

## 4. Call Lua functions from TypeScript

Define functions in Lua and invoke them directly with `call()` without wrapping expressions in `execute("return ...")`:

```ts
await bridge.execute(`
  function greet(name)
    return "Hello, " .. name .. "!"
  end
`);

const message = await bridge.call<string>("greet", "World");
console.log(message); // "Hello, World!"
```

## 5. One-shot execution

When you only need to evaluate a single script and discard the runtime immediately, use `runLuaCode()`:

```ts
import { runLuaCode } from "./mod.ts";

const sum = await runLuaCode<number>("return 1 + 2 + 3"); // 6
const answer = await runLuaCode<number>("return ... + 10", 32); // 42
```

`runLuaCode()` creates a temporary bridge, runs your code with optional varargs, and closes the runtime even if an error is thrown.

## 6. Multi-return values and error handling

When a Lua script or function returns multiple values, WebLuaBridge returns them as an array. A single return value is returned directly, and no return yields `undefined`:

```ts
const multi = await bridge.execute<[number, number, number]>("return 1, 2, 3");
console.log(multi); // [1, 2, 3]
```

Errors thrown by Lua or the bridge are wrapped in `BridgeError` with a machine-readable `.code` from `ErrorCodes`. The bridge remains healthy after a failed call:

```ts
import { BridgeError, ErrorCodes } from "./mod.ts";

try {
  await bridge.execute("error('something went wrong')");
} catch (err) {
  if (err instanceof BridgeError) {
    console.error(err.code, err.message); // "LUA_EXECUTION_ERROR", ...
  }
}

// Still usable
const ok = await bridge.execute<number>("return 42"); // 42
```

## What's next

- [Running Lua Code](/guide/running-lua) — files, modules, `async()` callbacks, `AbortSignal`, and raw sync execution
- [Sharing Data & Functions](/guide/sharing-data) — `Get()`, `Set()`, typed globals, and function/method handles
- [Scoped Execution](/guide/scoped-execution) — isolated environments for plugins and mods
- [Event System](/guide/event-system) — bidirectional JS ↔ Lua events
