---
title: Game Scripting with Lua
description: Build a lifecycle-driven game simulation with Lua-scripted entities, events, and custom bindings.
---

# Game Scripting with Lua

This tutorial builds a small simulation where Lua scripts drive entity behavior through the [Lifecycle Loop](/guide/lifecycle), emit events to the TypeScript host, and call custom `@LuaBinder` host abilities.

## Step 1: Define the world state and bridge

```ts
// game.ts
import {
  createLuaBridge,
  LuaBinder,
  LuaBinding,
  LuaBindings,
} from "./mod.ts";

interface Entity {
  name: string;
  hp: number;
  maxHp: number;
}

interface GameGlobals extends Record<string, unknown> {
  game: {
    time: number;
    entities: Entity[];
    eventLog: string[];
  };
}
```

## Step 2: Add custom host bindings

Expose a read-only `fx` namespace so Lua scripts can apply clamped damage cleanly:

```ts
@LuaBinder({ namespace: "fx", readonly: true })
class FxBindings extends LuaBindings {
  @LuaBinding({ name: "damage" })
  static damage(target: Entity, amount: number): number {
    const dealt = Math.min(target.hp, amount);
    target.hp -= dealt;
    return dealt;
  }
}
```

## Step 3: Write the `init.lua` lifecycle script

Define `OnInit()`, `Update(dt)`, and `OnShutdown()` to manage entities across ticks:

```lua
function OnInit()
  game.entities = {
    { name = "Hero", hp = 100, maxHp = 100 },
    { name = "Goblin", hp = 30, maxHp = 30 },
    { name = "Slime", hp = 20, maxHp = 20 },
  }
  table.insert(game.eventLog, "World initialized with " .. #game.entities .. " entities")
end

function Update(dt)
  game.time = game.time + dt

  local hero = game.entities[1]
  for i = 2, #game.entities do
    local enemy = game.entities[i]
    if enemy.hp > 0 and hero.hp > 0 then
      local dealt = fx.damage(hero, dt * 5)
      if hero.hp <= 0 then
        Events:Emit("hero:defeated", game.time)
      end
    end
  end

  if hero.hp > 0 and hero.hp < hero.maxHp then
    hero.hp = math.min(hero.maxHp, hero.hp + dt * 2)
  end
end

function OnShutdown()
  print(string.format("Elapsed: %.2fs, Hero HP: %.1f", game.time, game.entities[1].hp))
end
```

## Full runnable example

```ts
import {
  createLuaBridge,
  LuaBinder,
  LuaBinding,
  LuaBindings,
} from "./mod.ts";

interface Entity {
  name: string;
  hp: number;
  maxHp: number;
}

@LuaBinder({ namespace: "fx", readonly: true })
class FxBindings extends LuaBindings {
  @LuaBinding({ name: "damage" })
  static damage(target: Entity, amount: number): number {
    const dealt = Math.min(target.hp, amount);
    target.hp -= dealt;
    return dealt;
  }
}

const bridge = await createLuaBridge(
  {
    game: { time: 0, entities: [] as Entity[], eventLog: [] as string[] },
  },
  {
    bindings: [(ctx) => new FxBindings(ctx)],
  },
);

bridge.on("hero:defeated", (time: number) => {
  console.log(`Hero was defeated at ${time.toFixed(2)}s!`);
});

bridge.on("mainloop:error", (err: unknown) => {
  console.error("Simulation tick failed:", err);
});

await bridge.mountFile("init.lua", `
  function OnInit()
    game.entities = {
      { name = "Hero", hp = 100, maxHp = 100 },
      { name = "Goblin", hp = 30, maxHp = 30 },
      { name = "Slime", hp = 20, maxHp = 20 },
    }
    table.insert(game.eventLog, "Game started!")
  end

  function Update(dt)
    game.time = game.time + dt
    local hero = game.entities[1]
    for i = 2, #game.entities do
      local monster = game.entities[i]
      if monster.hp > 0 and hero.hp > 0 then
        fx.damage(hero, dt * 3)
        if hero.hp <= 0 then
          Events:Emit("hero:defeated", game.time)
        end
      end
    end
  end

  function OnShutdown()
    print("Hero HP: " .. math.floor(game.entities[1].hp))
    print("Events: " .. table.concat(game.eventLog, ", "))
  end
`);

await bridge.start({ intervalMs: 50 });
await new Promise((r) => setTimeout(r, 1000));

const entities = await bridge.Get<Entity[]>("game.entities");
console.log("Final entities:", entities);

// shutdown() stops the loop, calls OnShutdown(), and closes the bridge
await bridge.shutdown();
```

## Key takeaways

- **Lifecycle hooks** (`OnInit` → `Update(dt)` → `OnShutdown`) structure continuous simulations cleanly.
- **`shutdown()` closes the bridge** after calling `OnShutdown()`, so no extra `bridge.close()` call is required.
- **Custom bindings + events** let Lua drive simulation ticks while the TypeScript host owns clamped state mutations and reactions.
