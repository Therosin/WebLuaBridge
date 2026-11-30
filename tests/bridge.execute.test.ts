import { assertEquals, assertRejects } from '@std/assert';
import LuaBridge, { createLuaBridge, runLuaCode } from '../mod.ts';

Deno.test('bridge: execute, mountFile/executeFile, and loadModule', async () => {
    const bridge = await createLuaBridge({ appName: 'DenoE2E' });
    try {
        const sum = await bridge.execute('return 40 + 2');
        assertEquals(sum, 42);

        await bridge.mountFile('hello.lua', 'return appName');
        const fileResult = await bridge.executeFile('hello.lua');
        assertEquals(fileResult, 'DenoE2E');

        await bridge.loadModule('mod_math', 'return { value = 99 }');
        const moduleValue = await bridge.execute('return require("mod_math").value');
        assertEquals(moduleValue, 99);
    } finally {
        bridge.close();
    }
});

Deno.test('bridge: validates loadModule input and not-initialized access', async () => {
    const bridge = await createLuaBridge();
    await assertRejects(
        () => bridge.loadModule('', 'return {}'),
        Error,
        'Module name must be a non-empty string',
    );
    bridge.close();

    const notInit = new (await import('../mod.ts')).default();
    await assertRejects(
        () => notInit.execute('return 1'),
        Error,
        'LuaBridge not initialized',
    );
});

Deno.test('bridge: runLuaCode one-shot helper works', async () => {
    const result = await runLuaCode('return 7 * 6');
    assertEquals(result, 42);
});

Deno.test('bridge: constructor preserves globals named runtime and globals', async () => {
    const bridge = new LuaBridge({
        runtime: 42,
        globals: 'kept',
    });

    try {
        await bridge.init();
        const runtimeValue = await bridge.execute('return runtime');
        const globalsValue = await bridge.execute('return globals');
        assertEquals(runtimeValue, 42);
        assertEquals(globalsValue, 'kept');
    } finally {
        bridge.close();
    }
});

Deno.test('close invalidates pending init without closing a replacement engine', async () => {
    const bridge = new LuaBridge();
    const pending = bridge.init();
    bridge.close();
    bridge.reopen();
    const replacement = bridge.init();
    try {
        await assertRejects(() => pending);
        await replacement;
        assertEquals(await bridge.execute('return 42'), 42);
    } finally {
        bridge.close();
    }
});
