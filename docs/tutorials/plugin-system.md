---
title: Building a Plugin System
description: Create a Lua modding host where plugins run in isolated scoped environments with controlled APIs and events.
---

# Building a Plugin System

This tutorial walks through building a plugin host that loads Lua scripts as isolated plugins. Each plugin gets:

- Its own `useEnvironment()` scope so globals do not leak between plugins
- A controlled host API exposed on its environment
- Event-based communication with the host

## Step 1: Define the plugin contract

Start with the TypeScript interfaces for the API and environment passed into each plugin scope:

```ts
// plugin_host.ts
import {
  createLuaBridge,
  type default as LuaBridge,
  type LuaExecutionContext,
} from "./mod.ts";

interface PluginAPI {
  log: (message: string) => void;
  getData: (key: string) => unknown;
  setData: (key: string, value: unknown) => void;
}

interface PluginEnv extends Record<string, unknown> {
  api: PluginAPI;
  config: Record<string, unknown>;
}
```

## Step 2: Create the plugin host

Because `createLuaBridge()` is asynchronous, expose a `static async create()` factory rather than calling `await` in a class field initializer:

```ts
class PluginHost {
  private scopes = new Map<string, LuaExecutionContext<PluginEnv>>();
  private data = new Map<string, unknown>();

  private constructor(readonly bridge: LuaBridge) {}

  static async create(): Promise<PluginHost> {
    const bridge = await createLuaBridge();
    return new PluginHost(bridge);
  }

  async call<T = unknown>(name: string, fn: string, ...args: unknown[]): Promise<T> {
    const scope = this.scopes.get(name);
    if (!scope) throw new Error(`Plugin not found: ${name}`);
    return await scope.call<T>(fn, ...args);
  }

  async loadPlugin(
    name: string,
    code: string,
    config: Record<string, unknown> = {},
  ): Promise<boolean> {
    const env: PluginEnv = {
      api: {
        log: (msg) => console.log(`[${name}] ${msg}`),
        getData: (key) => this.data.get(key),
        setData: (key, value) => this.data.set(key, value),
      },
      config,
    };

    const scope = await this.bridge.useEnvironment(env);

    try {
      await scope.execute(code);
      const ok = await scope.call<boolean>("init");
      if (ok) {
        this.scopes.set(name, scope);
        this.bridge.emit("plugin:loaded", name);
      }
      return ok;
    } catch (err) {
      this.bridge.emit("plugin:error", name, String(err));
      return false;
    }
  }
}
```

## Step 3: Write isolated Lua plugins

Each plugin defines an `init()` entry point and its own functions inside its scope:

```lua
-- plugins/greeter.lua
function init()
  api.log("Greeter plugin starting up...")
  api.setData("greeting", "Hello from Lua!")
  return true
end

function greet(name)
  local base = api.getData("greeting")
  return base .. " " .. name
end
```

```lua
-- plugins/scorer.lua
function init()
  api.log("Scorekeeper ready")
  scores = {}
  return true
end

function recordScore(player, points)
  if not scores[player] then
    scores[player] = 0
  end
  scores[player] = scores[player] + points
  api.log(player .. " now has " .. scores[player])
end
```

Notice `scores` in `scorer.lua` is written to `scorer`'s environment object — `greeter.lua` cannot accidentally overwrite it.

## Step 4: Load plugins and invoke scoped functions

```ts
const host = await PluginHost.create();

host.bridge.on("plugin:loaded", (name: string) => {
  console.log(`Plugin loaded: ${name}`);
});

await host.loadPlugin(
  "greeter",
  `
  function init()
    api.log("Greeter started!")
    api.setData("greeting", "Hello,")
    return true
  end

  function greet(name)
    return api.getData("greeting") .. " " .. name
  end
  `,
  { language: "en" },
);

const result = await host.call<string>("greeter", "greet", "World");
console.log(result); // "Hello, World"
```

## Complete runnable example

```ts
import {
  createLuaBridge,
  type default as LuaBridge,
  type LuaExecutionContext,
} from "./mod.ts";

type PluginID = string;

interface PluginAPI {
  log: (msg: string) => void;
  getData: (key: string) => unknown;
  setData: (key: string, value: unknown) => void;
}

interface PluginEnv extends Record<string, unknown> {
  api: PluginAPI;
  config: Record<string, unknown>;
}

class PluginSystem {
  private scopes = new Map<PluginID, LuaExecutionContext<PluginEnv>>();
  private data = new Map<string, unknown>();

  private constructor(readonly bridge: LuaBridge) {}

  static async create(): Promise<PluginSystem> {
    const bridge = await createLuaBridge();
    return new PluginSystem(bridge);
  }

  async register(
    id: PluginID,
    code: string,
    config: Record<string, unknown> = {},
  ): Promise<boolean> {
    const env: PluginEnv = {
      api: {
        log: (msg) => console.log(`[${id}] ${msg}`),
        getData: (key) => this.data.get(key),
        setData: (key, value) => this.data.set(key, value),
      },
      config,
    };

    const scope = await this.bridge.useEnvironment(env);
    await scope.execute(code);

    const ok = await scope.call<boolean>("init");
    if (ok) {
      this.scopes.set(id, scope);
      this.bridge.emit("plugin:loaded", id);
    }
    return ok;
  }

  async call<T = unknown>(id: PluginID, fn: string, ...args: unknown[]): Promise<T> {
    const scope = this.scopes.get(id);
    if (!scope) throw new Error(`Plugin not found: ${id}`);
    return await scope.call<T>(fn, ...args);
  }

  async unload(id: PluginID): Promise<void> {
    const scope = this.scopes.get(id);
    if (!scope) return;
    if (scope.has("shutdown")) {
      await scope.call("shutdown");
    }
    this.scopes.delete(id);
    this.bridge.emit("plugin:unloaded", id);
  }

  close(): void {
    this.bridge.close();
  }
}

const system = await PluginSystem.create();
try {
  await system.register("printer", `
    function init()
      api.log("ready")
      return true
    end
    function show(msg)
      api.log(msg)
    end
  `);

  await system.call("printer", "show", "Hello from plugin!");

  await system.register("counter", `
    local count = 0
    function init()
      api.log("counter started at " .. count)
      return true
    end
    function tick()
      count = count + 1
      return count
    end
  `);

  console.log(await system.call<number>("counter", "tick")); // 1
  console.log(await system.call<number>("counter", "tick")); // 2
} finally {
  system.close();
}
```

## Key takeaways

- **Factory initialization:** Wrap `createLuaBridge()` in `static async create()` so the class is always constructed with a live bridge.
- **State isolation:** `useEnvironment()` keeps each plugin's variables and functions separated without touching `_G`.
- **Shared bus:** Plugins and the host communicate through `bridge.on` / `bridge.emit` and Lua `Events:On` / `Events:Emit`.
