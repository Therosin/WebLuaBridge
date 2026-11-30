---
title: Tutorials
description: End-to-end walkthroughs building a Lua plugin host and a lifecycle-driven game simulation.
---

# Tutorials

Walk through complete, runnable examples that combine scoped environments, custom bindings, events, and lifecycle hooks.

| Tutorial | What you'll build | Concepts covered |
|---|---|---|
| [Building a Plugin System](/tutorials/plugin-system) | A Lua modding host with isolated per-plugin scopes | `useEnvironment()`, `LuaExecutionContext`, events, clean TypeScript factory pattern |
| [Game Scripting with Lua](/tutorials/game-scripting) | A simulation loop with Lua-scripted entities | `start()` / `shutdown()`, `Update(dt)`, custom `@LuaBinder` abilities, events |

::: tip Looking for targeted API docs?
If you want focused how-to explanations or exact signatures, check the [Guide](/guide/) or [Reference](/reference/) sections.
:::
