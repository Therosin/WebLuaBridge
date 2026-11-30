---
title: Architecture & Contributing
description: Build, test, bundle, preview docs, and contribute to WebLuaBridge.
---

# Architecture & Contributing

## Prerequisites

- [Deno](https://deno.com/) v2+
- [Node.js](https://nodejs.org/) v18+ (v22 recommended for VitePress docs and bundle smoke tests)
- Git

## Repository commands

Run from the repository root:

```sh
deno task check            # Type-check mod.ts and scripts/build_bundle.ts
deno task test             # Run the Deno test suite
deno task lint             # Lint TypeScript source
deno task fmt              # Format TypeScript source
deno task bundle           # Build full + minified ESM bundles via esbuild
deno task test:bundle:node # Run Node.js ESM smoke test against dist/
deno task build            # check + test + bundle + test:bundle:node
```

To preview or build the documentation site locally:

```sh
cd docs
npm ci
npm run dev   # Start VitePress dev server
npm run build # Build static site + check for dead links
```

## Project structure

```text
WebLuaBridge/
├── mod.ts                          # Public TypeScript entry point
├── common.lua                      # Bundled Lua utility library
├── browser/
│   ├── entry.ts                    # Browser/ESM bundle entry point
│   └── wasm_inline.ts              # Placeholder replaced at bundle time
├── src/
│   ├── async_lua_content.ts        # Embedded global async() Lua trampoline
│   ├── common_lua_content.ts       # Embedded common.lua source
│   ├── bindings/
│   │   ├── global.ts               # _G utility bindings
│   │   ├── json.ts                 # Read-only json namespace
│   │   ├── regex.ts                # Read-only regex namespace
│   │   └── timers.ts               # Read-only tracked timers namespace
│   └── lua/
│       ├── bridge.ts               # LuaBridge orchestrator
│       ├── types.ts                # Public & internal TypeScript contracts
│       ├── execution.ts            # ExecutionService (eval, call, globals, print, memory)
│       ├── environment.ts          # EnvironmentService (useEnvironment scopes)
│       ├── events.ts               # BridgeEventBus
│       ├── bindings.ts             # LuaBindings + @LuaBinder/@LuaBinding decorators
│       ├── lua_class.ts            # LuaClass fluent builder
│       ├── errors.ts               # BridgeError + ErrorCodes
│       ├── vfs.ts                  # VfsRegistry (in-memory Lua files)
│       ├── wasmoon-stack-guard.ts  # Stack safety wrapper around Wasmoon
│       └── utils.ts                # Option normalization & shared helpers
├── scripts/
│   ├── build_bundle.ts             # esbuild pipeline inlining glue.wasm
│   └── test_node_bundle.mjs        # Node ESM verification script
├── examples/                       # Runnable Deno examples
├── tests/                          # Deno unit, integration & E2E tests
└── docs/                           # VitePress documentation site
```

## Service architecture

`LuaBridge` composes focused services through explicit dependency interfaces, keeping each subsystem testable in isolation:

```mermaid
flowchart TB
  Bridge["LuaBridge (Orchestrator & Lock)"]
  Bridge --> VFS["VfsRegistry"]
  Bridge --> Exec["ExecutionService"]
  Bridge --> Env["EnvironmentService"]
  Bridge --> Bus["BridgeEventBus"]
  Bridge --> Bind["LuaBindings / @LuaBinder"]
  Bridge --> Class["LuaClass"]
```

## Test suite

Tests live in `tests/` and run with `deno task test`:

- **API tests** (`bridge.api.test.ts`) — `call`, `onPrint`, `Get`/`Set`, `GetFunction`/`GetMethod`, `reopen`, memory
- **Binding tests** (`bridge.bindings.test.ts`) — `LuaClass`, decorators, stage-3 & legacy metadata, hooks, built-ins
- **Error tests** (`bridge.errors.test.ts`) — `BridgeError`, `ErrorCodes`, recovery after Lua errors
- **Execution tests** (`bridge.execute.test.ts`) — `execute`, files, modules, varargs, `async()` callbacks
- **Lifecycle tests** (`bridge.lifecycle.test.ts`) — `start()`, `shutdown()`, idempotency, `Update(dt)`
- **Environment & events tests** (`bridge.environment-events.test.ts`) — `useEnvironment()`, scope isolation, event bus
- **Cleanup tests** (`bridge.cleanup.test.ts`) — `close()`, timer cleanup, listener survival
- **Abort tests** (`bridge.abort.test.ts`) — `AbortSignal` with `withExecutionLock()`
- **Stack guard tests** (`bridge.wasmoon-stack.test.ts`) — Wasmoon return stack guard
- **Unit tests** (`execution.test.ts`, `environment.test.ts`, `vfs.test.ts`)
- **E2E tests** (`examples.e2e.test.ts`) — executes all runnable examples

## Bundle pipeline

`scripts/build_bundle.ts` produces self-contained ESM bundles using **esbuild**:

1. Locates Wasmoon's `glue.wasm` in Deno's npm cache.
2. Base64-encodes the binary into a `data:application/octet-stream;base64,...` URI.
3. Injects the URI virtually via an esbuild plugin for `browser/wasm_inline.ts` without modifying files on disk.
4. Outputs unminified and minified ES2020 ESM bundles plus external source maps to `dist/`.

## CI/CD & release channels

GitHub Actions workflows under `.github/workflows/`:

- **CI (`ci.yml`)** — runs `deno fmt --check`, `deno task check`, `deno task lint`, `deno task test`, and `deno task bundle` on pushes and PRs to `main` and `develop`.
- **Release channels (`release-channels.yml`)** — validates and runs `deno task build`, then publishes rolling release assets (`main-latest` stable on `main`, `testing-latest` prerelease on `develop`).
- **Release assets (`release-assets.yml`)** — attaches built bundles on published GitHub releases.
- **Docs (`deploy-docs.yml`)** — builds the VitePress site from `docs/` and deploys to GitHub Pages on `main`.
