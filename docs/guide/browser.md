---
title: Browser & Node Bundles
description: Build and use self-contained ESM bundles with inlined Lua 5.4 WASM for browsers and Node.js 18+.
---

# Browser & Node Bundles

WebLuaBridge builds self-contained ES module bundles with wasmoon's Lua 5.4 WASM binary inlined as a data URI, so browsers and Node.js 18+ can load the runtime without extra asset files or bundler plugins.

## Building the bundles

Run the esbuild bundle task from the repository root:

```sh
deno task bundle
```

This executes `scripts/build_bundle.ts` and writes four files into `dist/`:

- `dist/webluabridge.bundle.js` — unminified ESM bundle
- `dist/webluabridge.bundle.min.js` — minified ESM bundle
- `dist/webluabridge.bundle.js.map` — source map for the full bundle
- `dist/webluabridge.bundle.min.js.map` — source map for the minified bundle

To run type-checking, the test suite, bundling, and the Node.js ESM smoke test together:

```sh
deno task build
```

## Using the bundle in HTML

```html
<script type="module">
  import { createLuaBridge } from "./dist/webluabridge.bundle.min.js";

  const bridge = await createLuaBridge();
  try {
    const result = await bridge.execute("return 'Hello from the browser!'");
    document.body.textContent = result;
  } finally {
    bridge.close();
  }
</script>
```

## Using the bundle in Node.js 18+

`package.json` maps the default ESM import to `./dist/webluabridge.bundle.js`, which works directly in Node.js 18+ using standard WebAssembly APIs:

```js
import { createLuaBridge } from "./dist/webluabridge.bundle.js";

const bridge = await createLuaBridge();
try {
  console.log(await bridge.execute("return 21 * 2")); // 42
} finally {
  bridge.close();
}
```

## Serving WASM separately (`wasmUri`)

If you prefer not to inline the WASM binary into your bundle, pass a custom `wasmUri` when using the non-inlined entry (`mod.ts`):

```ts
const wasmUrl = new URL("./glue.wasm", import.meta.url).href;

const bridge = await createLuaBridge({}, {
  wasmUri: wasmUrl,
});
```

## Browser entry point

`browser/entry.ts` re-exports the full public WebLuaBridge API and its `createLuaBridge()` always uses the embedded `WASM_URI`, even if you pass `wasmUri`. Import from `mod.ts` to supply a custom WASM asset. The esbuild pipeline targets `es2020` ESM for browsers and Node 18+.

## Environment caveats

| Constraint | Recommendation |
|---|---|
| No host filesystem access in browsers | Use `mountFile()` or `options.files` for in-memory scripts and modules |
| Long Lua chunks block the UI thread | Keep per-call work bounded and set `functionTimeout` |
| Self-contained bundle includes WASM | Serve `webluabridge.bundle.min.js` compressed (gzip/brotli), or use `mod.ts` with a separate `wasmUri` |

## Memory limits and timeouts

Protecting browser tabs and shared runtimes from runaway scripts is straightforward:

```ts
const bridge = await createLuaBridge({}, {
  traceAllocations: true,
  functionTimeout: 500, // max 500ms per Lua call
});

// Cap Lua heap at 10 MB
bridge.setMemoryMax(10 * 1024 * 1024);

console.log(`${bridge.getMemoryUsed()} bytes used`);
```

::: tip 90% pre-execution memory guard
When `traceAllocations: true` and `setMemoryMax()` are both active, `withExecutionLock()` checks heap usage before running new operations. If memory exceeds 90% of the cap, it refuses execution and throws a `BridgeError` with `ErrorCodes.MEMORY`.
:::

## Related

- [Getting Started](/guide/getting-started) — installation across Deno, Node, Bun, and browsers
- [Configuration Reference](/reference/configuration) — all runtime and bridge options
- [Development](/development/) — details of `scripts/build_bundle.ts`
