---
title: Common Lua Helpers
description: Reference for the bundled common.lua utility library — Detour, OnlyRunOnce, ReadOnly, Class, pack, unpackn, and ResolvePath.
---

# Common Lua Helpers

WebLuaBridge bundles `common.lua` with everyday Lua utilities. Load it on demand via `bridge.loadCommon()`.

::: info Built-in `async()` global
The `async(callback)` coroutine trampoline is installed automatically on every bridge runtime and does **not** require `loadCommon()`. See [Running Lua Code](/guide/running-lua#awaiting-promises-inside-lua-callbacks-async).
:::

## Loading `common.lua`

```ts
const bridge = await createLuaBridge();

// Load as require("common")
await bridge.loadCommon();

// Or load as require("common") AND inject Detour, OnlyRunOnce, ReadOnly, Class into _G
await bridge.loadCommon(true);
```

When loaded as a module without global injection:

```lua
local common = require("common")
```

## `Detour(path, spec)`

Wrap a global or nested Lua function with `precb` and `postcb` hooks, returning a `restore()` function that restores the original implementation:

```lua
local restore = Detour("print", {
  precb = function(...)
    print("[LOG] About to print:", ...)
  end,
  postcb = function(results, ...)
    -- results is a packed table of return values
  end,
  catchErrors = true,
})

print("hello")
restore()
```

### Cancelling or overriding return values

Returning `true` as the **first** return value from `precb` cancels the original call and returns any remaining values from `precb`. Likewise, returning `true` as the **first** return value from `postcb` replaces the original return values with the remaining values from `postcb`:

```lua
local restore = Detour("math.abs", {
  precb = function(n)
    if n == 0 then
      return true, 999 -- cancels math.abs(0) and returns 999
    end
  end,
})
```

## `OnlyRunOnce(fn, allowReset?)`

Wrap a function so it executes at most once. When `allowReset` is `true`, `OnlyRunOnce` returns **two** values: the wrapped function and a `reset()` function:

```lua
local init = OnlyRunOnce(function()
  print("Initializing...")
end)

init() -- "Initializing..."
init() -- no-op
```

```lua
local once, reset = OnlyRunOnce(function()
  print("Ran!")
end, true)

once()  -- "Ran!"
once()  -- no-op
reset() -- allow running again
once()  -- "Ran!"
```

## `ReadOnly(table)`

Create an empty proxy table backed by `table` with a protected `__newindex` guard so ordinary assignments throw `"Attempt to modify read-only table"`:

```lua
local data = { x = 10, y = 20 }
local ro = ReadOnly(data)

print(ro.x) -- 10
-- rawset(ro, "x", 99) bypasses the guard; subsequent ro.x reads would return 99.
ro.x = 99   -- error: Attempt to modify read-only table
```

## `Class(name, static?)`

Lightweight metatable-based class builder with optional static/inherited members and automatic `init(...)` construction:

```lua
local Player = Class("Player", {
  defaultHp = 100,
})

function Player:init(name, hp)
  self.name = name
  self.hp = hp or Player.defaultHp
end

function Player:describe()
  return self.name .. " (" .. self.hp .. " HP)"
end

local p = Player("Ada")
print(p:describe()) -- "Ada (100 HP)"
```

Static members defined in the second argument cannot be overwritten on instances (`"Cannot modify static member: ..."`).

## `pack(...)` / `unpackn(t)`

Nil-safe tuple packing and unpacking helpers using `.n` to preserve argument count:

```lua
local common = require("common")
local t = common.pack(1, nil, 3)  -- { 1, nil, 3, n = 3 }
local a, b, c = common.unpackn(t) -- 1, nil, 3
```

## `ResolvePath(path)`

Resolve a dot-delimited path starting at `_G` into `(parentTable, finalKey)`:

```lua
local common = require("common")
local obj, key = common.ResolvePath("math.sin")
-- obj == math, key == "sin"
```
