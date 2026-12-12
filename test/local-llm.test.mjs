import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/local-llm.js', import.meta.url), 'utf8');

function createHarness({ online = true, prepared = false, fail = false, failGpu = false, failWarmup = false, gpu = false } = {}) {
  const store = new Map();
  if (prepared) store.set('darthy.local.model.prepared', 'true');
  const stats = { pipelineCalls: [], dtypes: [], allowRemote: null, wasmProxy: null, fail, failGpu, failWarmup };
  const replacement = `const { pipeline, env } = await Promise.resolve({
    pipeline: async (_task, _model, options) => {
      stats.pipelineCalls.push(options.device || 'default');
      stats.dtypes.push(options.dtype || null);
      stats.allowRemote = env.allowRemoteModels;
      stats.wasmProxy = env.backends.onnx.wasm.proxy;
      options.progress_callback?.({ status: 'progress', progress: 100, file: 'model.onnx' });
      if (stats.fail || (stats.failGpu && options.device === 'webgpu')) {
        throw new Error('simulated ONNX initialization failure');
      }
      return async (messages) => {
        if (stats.failWarmup && messages?.[0]?.content === 'Responda apenas OK.') {
          throw new Error('simulated first inference failure');
        }
        return [{ generated_text: [...messages, { role: 'assistant', content: 'Resposta local simulada.' }] }];
      };
    },
    env: { backends: { onnx: { wasm: {} } }, logLevel: 0 }
  });`;
  const importLine = "const { pipeline, env } = await import('/vendor/transformers/transformers.bundle.js');";
  assert.ok(source.includes(importLine), 'Transformers runtime import should remain identifiable');
  const code = source.replace(importLine, replacement);
  const context = {
    console,
    stats,
    window: { caches: {} },
    navigator: {
      onLine: online,
      gpu: gpu ? { requestAdapter: async () => ({ features: { has: () => true } }) } : null,
      storage: { persist: async () => true }
    },
    localStorage: {
      getItem: (key) => store.has(key) ? store.get(key) : null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key)
    },
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(code, context);
  return { api: context.window.DarthyLocalLLM, store, stats };
}

test('offline model only reports 100% after initialization and warmup inference', async () => {
  const { api, store } = createHarness();
  const progress = [];
  await api.prepare((item) => progress.push(item));
  assert.equal(api.isReady(), true);
  assert.equal(api.isPrepared(), true);
  assert.equal(api.isDownloaded(), true);
  assert.equal(store.get('darthy.local.model.prepared'), 'true');
  assert.equal(progress.at(-1).percent, 100);
  assert.equal(progress.at(-1).status, 'ready');
});

test('CPU/WASM uses the smaller Q4F16 low-memory profile', async () => {
  const { api, stats } = createHarness();
  await api.prepare();
  assert.deepEqual(stats.pipelineCalls, ['wasm']);
  assert.deepEqual(stats.dtypes, ['q4f16']);
});

test('offline model returns generated assistant text', async () => {
  const { api } = createHarness();
  const answer = await api.reply([{ role: 'user', content: 'Olá, Darthy.' }]);
  assert.equal(answer, 'Resposta local simulada.');
});

test('offline model reuses an initialized runtime', async () => {
  const { api, stats } = createHarness();
  await api.prepare();
  await api.prepare();
  assert.equal(stats.pipelineCalls.length, 1);
  assert.deepEqual(stats.dtypes, ['q4f16']);
});

test('offline model attempts recovery from cache without the prepared marker', async () => {
  const { api, stats } = createHarness({ online: false, prepared: false });
  await api.prepare();
  assert.equal(api.isReady(), true);
  assert.equal(stats.allowRemote, true);
  assert.equal(stats.wasmProxy, true);
  assert.deepEqual(stats.pipelineCalls, ['wasm']);
});

test('failed model initialization does not leave a false prepared marker', async () => {
  const { api, store } = createHarness({ fail: true });
  await assert.rejects(() => api.prepare(), /simulated ONNX initialization failure/);
  assert.equal(api.isReady(), false);
  assert.equal(api.isPrepared(), false);
  assert.equal(store.has('darthy.local.model.prepared'), false);
});

test('failed warmup inference does not leave a false prepared marker', async () => {
  const { api, store } = createHarness({ failWarmup: true });
  await assert.rejects(() => api.prepare(), /simulated first inference failure/);
  assert.equal(api.isReady(), false);
  assert.equal(api.isPrepared(), false);
  assert.equal(store.has('darthy.local.model.prepared'), false);
});

test('low-memory Android profile skips WebGPU and uses CPU/WASM Q4F16', async () => {
  const { api, stats } = createHarness({ gpu: true, failGpu: true });
  await api.prepare();
  assert.deepEqual(stats.pipelineCalls, ['wasm']);
  assert.deepEqual(stats.dtypes, ['q4f16']);
  assert.equal(api.isReady(), true);
});
