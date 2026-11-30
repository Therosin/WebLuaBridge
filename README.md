# WebLuaBridge

Embed a Lua 5.4 runtime in your TypeScript or JavaScript application — run user scripts, build plugin systems, or add modding support.

Powered by [wasmoon](https://github.com/ceifa/wasmoon) (Lua 5.4 compiled to WebAssembly). Works in Deno, Node.js 18+, Bun, and modern browsers.

**[Documentation Site](https://theros.dev/WebLuaBridge/)** · **[Getting Started](https://theros.dev/WebLuaBridge/guide/getting-started)** · **[API Reference](https://theros.dev/WebLuaBridge/reference/api)**

---

## Features

- **Execute Lua** — run inline scripts or mounted `.lua` files, pass arguments, get typed results
- **Call Lua functions** — invoke named Lua functions from JS with full multi-return support
- **Scoped environments** — isolate script execution to a JS-backed object (plugins, sandboxes)
- **Event bus** — bidirectional JS↔Lua events (`bridge.on/emit`, Lua `Events:On/Emit`)
- **Lifecycle loop** — `start()`/`shutdown()` with `OnInit` / `Update(dt)` / `OnShutdown` hooks
- **Decorator-based bindings** — `@LuaBinder` / `@LuaBinding` TypeScript decorators to expose JS APIs to Lua
- **LuaClass** — builder API for read-only, callable, or custom-indexed Lua tables
- **Print capture** — redirect Lua `print()` output to your own logger
- **Common Lua helpers** — bundled `Detour`, `OnlyRunOnce`, `ReadOnly`, `Class` utilities
- **Browser & Node-ready** — self-contained ESM bundle with inlined WASM

---

## Quick start

For the Deno remote import below, add the bridge’s Wasmoon dependency to your project’s `deno.json`:

```json
{ "imports": { "wasmoon": "npm:wasmoon@1.16.0" } }
```

```ts
import { createLuaBridge } from "https://raw.githubusercontent.com/Therosin/WebLuaBridge/main/mod.ts";

const bridge = await createLuaBridge();
try {
  const result = await bridge.execute("return 40 + 2");
  console.log(result); // 42
} finally {
  bridge.close();
}
```

---

## Documentation

Full documentation is hosted at **[theros.dev/WebLuaBridge](https://theros.dev/WebLuaBridge/)** and authored in [`docs/`](./docs/):

| Topic | Source |
|---|---|
| Guide overview & setup | [`docs/guide/`](./docs/guide/index.md) |
| Getting started | [`docs/guide/getting-started.md`](./docs/guide/getting-started.md) |
| Running Lua code | [`docs/guide/running-lua.md`](./docs/guide/running-lua.md) |
| Sharing data & functions | [`docs/guide/sharing-data.md`](./docs/guide/sharing-data.md) |
| Scoped execution | [`docs/guide/scoped-execution.md`](./docs/guide/scoped-execution.md) |
| Event system | [`docs/guide/event-system.md`](./docs/guide/event-system.md) |
| Lifecycle loop | [`docs/guide/lifecycle.md`](./docs/guide/lifecycle.md) |
| Exposing JS APIs | [`docs/guide/exposing-js-apis.md`](./docs/guide/exposing-js-apis.md) |
| Browser & Node bundles | [`docs/guide/browser.md`](./docs/guide/browser.md) |
| Troubleshooting | [`docs/guide/troubleshooting.md`](./docs/guide/troubleshooting.md) |
| Tutorials | [`docs/tutorials/`](./docs/tutorials/index.md) |
| API & options reference | [`docs/reference/`](./docs/reference/index.md) |
| Architecture & contributing | [`docs/development/`](./docs/development/index.md) |

---

## Examples

Runnable examples live in [`examples/`](./examples/):

- `basic-run.ts` — create bridge, execute Lua, mount and run a file
- `environment-plugin.ts` — plugin-style scoped execution
- `events-bridge.ts` — bidirectional JS↔Lua events
- `lifecycle-mainloop.ts` — start/shutdown with update loop

Run any example with Deno:

```sh
deno run -A examples/basic-run.ts
```

---

## Development

```sh
deno task check    # type-check
deno task test     # run test suite
deno task build    # check + test + bundle + Node smoke test
```

Vendor bundles are output to `dist/`:

- `dist/webluabridge.bundle.js`
- `dist/webluabridge.bundle.min.js`

Pushes to `main` publish the stable `main-latest` release; pushes to `develop`
publish the `testing-latest` prerelease. Both include the ESM bundles and their
source maps.

---

## License

[GPL-3.0](./LICENSE)
