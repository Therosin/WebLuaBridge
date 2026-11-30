---
layout: home
title: WebLuaBridge
description: Embed a Lua 5.4 runtime in your TypeScript or JavaScript application — Deno, Node.js, Bun, and browsers.

hero:
  name: WebLuaBridge
  text: Lua 5.4 Scripting for TypeScript & JS
  tagline: Run user scripts, build isolated plugin systems, expose decorator-based JS APIs, and drive game loops in-process via WebAssembly — across Deno, Node.js, Bun, and browsers.
  image:
    src: /logo.svg
    alt: WebLuaBridge
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: API Reference
      link: /reference/api
    - theme: alt
      text: Tutorials
      link: /tutorials/

features:
  - title: Execute & Call Lua
    details: Run inline Lua strings, mounted virtual files, or requireable modules with varargs, multi-return arrays, and async Promise bridging.
    link: /guide/running-lua
    linkText: Run Lua code
  - title: Scoped Environments
    details: Isolate plugin and mod state behind JS-backed proxy tables where reads fall back to _G and writes stay contained.
    link: /guide/scoped-execution
    linkText: Explore scopes
  - title: Bindings & LuaClass
    details: Expose JS APIs with @LuaBinder / @LuaBinding decorators (with hooks & docs metadata) or the fluent LuaClass metatable builder.
    link: /guide/exposing-js-apis
    linkText: Expose APIs
  - title: Bidirectional Events
    details: Emit and subscribe across the JS ↔ Lua boundary with strongly typed TypeScript event maps and Lua's Events:On / Events:Emit API.
    link: /guide/event-system
    linkText: Send events
  - title: Managed Lifecycle Loop
    details: Drive OnInit(), Update(dt), and OnShutdown() hooks from init.lua with automatic interval ticks and error resilience.
    link: /guide/lifecycle
    linkText: Build a loop
  - title: Self-Contained ESM Bundles
    details: Ship a single ESM bundle with wasmoon's Lua 5.4 WASM runtime inlined for browsers and Node.js 18+, or use native TypeScript in Deno & Bun.
    link: /guide/browser
    linkText: Bundle & deploy
---

## At a glance

WebLuaBridge wraps [wasmoon](https://github.com/ceifa/wasmoon) (Lua 5.4 compiled to WebAssembly) in a service-oriented TypeScript bridge with a serial execution lock, virtual filesystem, scoped environments, and structured `BridgeError` codes.

```ts
import { createLuaBridge } from "webluabridge";

const bridge = await createLuaBridge({ appName: "MyApp" });
try {
  await bridge.execute(`
    function greet(target)
      return appName .. ": Hello, " .. target .. "!"
    end
  `);

  const message = await bridge.call<string>("greet", "Lua");
  console.log(message); // "MyApp: Hello, Lua!"
} finally {
  bridge.close();
}
```

## Documentation map

| Section | Focus | Start here |
|---|---|---|
| **Guide** | Setup, running Lua, globals, scoped plugins, events, lifecycle, bindings, bundling, troubleshooting | [Introduction](/guide/) |
| **Tutorials** | End-to-end walkthroughs for a multi-plugin host and a lifecycle game loop | [Tutorials](/tutorials/) |
| **Reference** | Full `LuaBridge` API, options, `ErrorCodes`, built-in bindings, and `common.lua` helpers | [Reference](/reference/) |
| **Development** | Service architecture, esbuild bundle pipeline, Deno test suite, and CI/CD workflows | [Development](/development/) |
