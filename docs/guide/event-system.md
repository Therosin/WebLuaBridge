---
title: Event System
description: Communicate between TypeScript and Lua with a shared, typed bidirectional event bus.
---

# Event System

WebLuaBridge includes a shared event bus (`BridgeEventBus`) exposed as `bridge.on` / `bridge.off` / `bridge.emit` in TypeScript and as the global `Events` object in Lua. Neither side needs to poll for updates.

```mermaid
flowchart LR
  JS["TypeScript Host\nbridge.on / off / emit"] <-->|"EventsPayload"| Bus["BridgeEventBus"]
  Bus <-->|"Events:On / Off / Emit"| Lua["Lua Runtime (_G.Events)"]
```

## JavaScript side

### `on()` — listen for events

`on()` registers a listener and returns an unsubscribe function:

```ts
const unsubscribe = bridge.on("player:joined", (playerId: string) => {
  console.log("Player joined:", playerId);
});

// Later:
unsubscribe();
```

### `off()` — remove a listener

```ts
function onGreet(name: string) {
  console.log(name);
}

bridge.on("greet", onGreet);
bridge.off("greet", onGreet);
```

### `emit()` — emit an event

`emit()` invokes all registered JS and Lua handlers synchronously and returns the number of handlers invoked:

```ts
const handlerCount = bridge.emit("player:data", { name: "Ada", score: 100 });
```

## Lua side

Lua accesses the same bus via the `_G.Events` global using PascalCase method names and Lua's `:` method syntax:

### `Events:On()`

```lua
local unsubscribe = Events:On("player:data", function(payload)
  print("Received:", payload.name)
end)

-- Later:
unsubscribe()
```

::: tip Always use colon syntax (`:`)
Call `Events:On(...)`, `Events:Off(...)`, and `Events:Emit(...)` with `:`. Calling `Events.On(...)` with a dot works too because the bridge strips `self` automatically, but consistent `:` syntax matches Lua conventions and avoids confusion.
:::

### `Events:Off()`

```lua
local function handler(payload)
  print(payload)
end

Events:On("msg", handler)
Events:Off("msg", handler)
```

### `Events:Emit()`

```lua
Events:Emit("player:joined", "Ada", 42)
```

## Bidirectional example

```ts
const bridge = await createLuaBridge();

// JS listens for Lua events
bridge.on("from-lua", (msg: string) => {
  console.log("JS received:", msg);
});

// Lua listens for JS events
await bridge.execute(`
  Events:On("from-js", function(msg)
    print("[Lua] received: " .. msg)
  end)
`);

// Lua -> JS
await bridge.execute('Events:Emit("from-lua", "hello from Lua")');

// JS -> Lua
bridge.emit("from-js", "hello from JS");
```

## Typed events in TypeScript

Pass an event map as the second generic parameter to `createLuaBridge<TGlobals, TEvents>()` to get typed event names and argument tuples. The dynamic overload `emit(event: string, ...args: unknown[])` also accepts calls with unknown names or mismatched arguments:

```ts
type MyEvents = {
  "player:join": [playerId: string, timestamp: number];
  "data:update": [payload: Record<string, unknown>];
};

const bridge = await createLuaBridge<Record<string, unknown>, MyEvents>();

bridge.on("player:join", (playerId, timestamp) => {
  // playerId: string, timestamp: number
});

bridge.emit("player:join", "user-1", Date.now());
```

## Built-in bridge events

| Event | Payload | When emitted |
|---|---|---|
| `mainloop:error` | `[error: unknown]` | An `Update(dt)` tick throws during the lifecycle loop |
| `timer:error` | `[message: string]` | A `timers` binding callback throws or rejects (when `timersBindings` is registered) |
| `timer:debug` | `[message: string]` | Timer creation, cancellation, or `clearAll()` activity (when `timersBindings` is registered) |

```ts
bridge.on("mainloop:error", (error) => {
  console.error("Update loop error:", error);
});
```

## Event patterns

### Shared across scoped environments

Because `_G.Events` is shared across the bridge, scoped plugins can emit events directly to the host (and to other scopes listening on the bus):

```ts
const scope = await bridge.useEnvironment({ pluginId: "alpha" });

bridge.on("plugin:ready", (id: string) => {
  console.log("Plugin ready:", id); // "alpha"
});

await scope.execute('Events:Emit("plugin:ready", pluginId)');
```

Listeners registered on the bridge also survive `bridge.close()` followed by `bridge.reopen()` and `bridge.init()`.

## Related

- [Lifecycle Loop](/guide/lifecycle) — handling `mainloop:error`
- [Scoped Execution](/guide/scoped-execution) — communicating between isolated scopes
- [Built-in Bindings](/reference/built-in-bindings) — `timers` error and debug events
