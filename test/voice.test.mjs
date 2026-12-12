import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const start = source.indexOf('async function speak(text) {');
const end = source.indexOf('\nasync function loadVoices()', start);
assert.ok(start >= 0 && end > start, 'speak function should be present');
const voiceSource = source.slice(start, end);

function harness({ neural = false, online = true, responseOk = true } = {}) {
  const calls = { fetch: [], native: [], played: 0, revoked: [] };
  let lastAudio;
  class MockAudio {
    constructor(url) { this.url = url; lastAudio = this; }
    async play() { calls.played++; return true; }
    pause() {}
  }
  const context = {
    console,
    state: {
      currentAudio: null, currentAudioUrl: null, voices: [],
      ttsConfigured: neural, backendOnline: online, internetOnline: online
    },
    window: { Capacitor: { Plugins: { TextToSpeech: { speak: async (options) => calls.native.push(options) } } } },
    URL: { createObjectURL: () => 'blob:voice-test', revokeObjectURL: (url) => calls.revoked.push(url) },
    Audio: MockAudio,
    fetch: async (url, options) => {
      calls.fetch.push({ url, options });
      return {
        ok: responseOk,
        blob: async () => ({ size: 42 }),
        json: async () => ({ error: 'voice unavailable' })
      };
    },
    apiUrl: (path) => 'https://preview.example' + path,
    speechText: (value) => String(value),
    voiceGender: () => 'unknown',
    toast: (message) => calls.toast = message,
    $: (selector) => selector === '#voiceSpeed' ? { value: '0.96' } : selector === '#voiceGender' ? { value: 'male' } : { value: '' }
  };
  vm.runInNewContext(voiceSource + '\nglobalThis.runSpeak = speak;', context);
  return { run: context.runSpeak, calls, getAudio: () => lastAudio, state: context.state };
}

test('uses protected neural TTS endpoint when health check says it is available', async () => {
  const h = harness({ neural: true });
  await h.run('Olá, Darthy');
  assert.equal(h.calls.fetch.length, 1);
  assert.equal(h.calls.fetch[0].url, 'https://preview.example/api/tts');
  assert.equal(JSON.parse(h.calls.fetch[0].options.body).text, 'Olá, Darthy');
  assert.equal(h.calls.played, 1);
  assert.equal(h.calls.native.length, 0);
});

test('falls back to Android TTS when neural endpoint fails', async () => {
  const h = harness({ neural: true, responseOk: false });
  await h.run('Teste de fallback');
  assert.equal(h.calls.fetch.length, 1);
  assert.equal(h.calls.native.length, 1);
  assert.equal(h.calls.native[0].lang, 'pt-BR');
});

test('uses Android TTS directly while offline or when neural voice is not configured', async () => {
  const h = harness({ neural: true, online: false });
  await h.run('Modo avião');
  assert.equal(h.calls.fetch.length, 0);
  assert.equal(h.calls.native.length, 1);
});
