---
title: Lifecycle Loop
description: Run managed init.lua scripts with OnInit(), Update(dt), and OnShutdown() hooks.
---

# Lifecycle Loop

WebLuaBridge's lifecycle mode provides a managed loop (`start()` / `shutdown()`) for game scripting, simulations, and long-running services that tick on a regular interval.

```mermaid
flowchart LR
  Start["bridge.start()"] --> Init["bridge.init()"]
  Init --> RunInitLua["Execute init.lua\n(if mounted)"]
  RunInitLua --> OnInit["Call OnInit()\n(if defined)"]
  OnInit --> Loop["Interval Loop\nUpdate(dt)"]
  Loop -->|"dt = seconds"| Loop
  Loop -->|"bridge.shutdown()"| Stop["Stop Loop"]
  Stop --> OnShutdown["Call OnShutdown()\n(if defined)"]
  OnShutdown --> Close["bridge.close()"]
```

## Lifecycle hooks

Define any combination of these global functions in `init.lua` (or in `_G` before calling `start()`):

| Hook | When called | Purpose |
|---|---|---|
| `OnInit()` | Once during `start()` after `init.lua` runs | Allocate initial Lua state and register handlers |
| `Update(dt)` | Every tick while the loop is active | Per-frame/per-tick update (`dt` is elapsed seconds) |
| `OnShutdown()` | Once during `shutdown()` after the loop stops | Save state and clean up resources before `close()` |

All three hooks are optional — define only the ones your script uses.

## Basic example

```ts
import { createLuaBridge } from "./mod.ts";

const bridge = await createLuaBridge();

await bridge.mountFile("init.lua", `
  local ticks = 0

  function OnInit()
    print("Booted!")
  end

  function Update(dt)
    ticks = ticks + 1
    print(string.format("Tick %d (dt=%.3fs)", ticks, dt))
  end

  function OnShutdown()
    print("Shutting down after " .. ticks .. " ticks")
  end
`);

await bridge.start({ intervalMs: 50 });
await new Promise((r) => setTimeout(r, 200));
await bridge.shutdown();
```

## Configuration and state inspection

Configure the tick interval either via `mainLoopIntervalMs` in `createLuaBridge()` options or `intervalMs` in `start()` (both default to `16` ms, roughly 60 FPS):

```ts
await bridge.start({ intervalMs: 100 });

console.log(bridge.isStarted());        // true after start(), false after shutdown()
console.log(bridge.isMainLoopActive()); // true while the Update(dt) loop is running
```

`start()` is idempotent while started or while startup is already in flight. Note that `shutdown()` stops the loop, runs `OnShutdown()`, and calls `bridge.close()`, so you do not need an extra `bridge.close()` afterward.

## Manual loop control

If you want the `Update(dt)` interval loop without executing `init.lua` or `OnInit()` / `OnShutdown()`, control the loop directly after `init()`:

```ts
bridge.startMainLoop(50); // returns true if started, false if already running
bridge.stopMainLoop();    // returns true if active before stopping
```

If a previous tick is still running when the next timer fires, the tick is skipped rather than overlapping.

## Error handling in `Update(dt)`

If `Update(dt)` throws an error, the bridge catches it, emits `mainloop:error`, and keeps the loop running:

```ts
bridge.on("mainloop:error", (error) => {
  console.error("Update error:", error);
});
```

## Game scripting example

```ts
const bridge = await createLuaBridge({
  world: { time: 0, entities: [] },
});

await bridge.mountFile("init.lua", `
  function OnInit()
    world.entities = {
      { name = "Player", hp = 100 },
      { name = "Goblin", hp = 30 },
    }
    print("World initialized with " .. #world.entities .. " entities")
  end

  function Update(dt)
    world.time = world.time + dt
    for _, e in ipairs(world.entities) do
      if e.hp < 100 then
        e.hp = math.min(100, e.hp + dt * 5)
      end
    end
  end

  function OnShutdown()
    print("Simulated for " .. math.floor(world.time) .. " seconds")
  end
`);

await bridge.start({ intervalMs: 100 });
await new Promise((r) => setTimeout(r, 500));
await bridge.shutdown();
```

For a fuller simulation with damage events and custom JS bindings, see the [Game Scripting with Lua](/tutorials/game-scripting) tutorial.

## Related

- [Event System](/guide/event-system) — listening for `mainloop:error`
- [Exposing JS APIs](/guide/exposing-js-apis) — adding host APIs for lifecycle scripts
- [Game Scripting Tutorial](/tutorials/game-scripting) — end-to-end simulation example
