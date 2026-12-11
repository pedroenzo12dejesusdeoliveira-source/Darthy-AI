import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

function createEngine() {
  const store = new Map();
  const window = {};
  const context = {
    window,
    localStorage: {
      getItem: (key) => store.has(key) ? store.get(key) : null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key)
    },
    Date, Intl, Number, String, Array, JSON, Math
  };
  vm.runInNewContext(awaitableSource, context);
  return { api: window.DarthyOffline, store };
}
const awaitableSource = await readFile(new URL('../public/offline-engine.js', import.meta.url), 'utf8');

test('núcleo local responde a saudações e mantém memória', () => {
  const { api } = createEngine();
  const hello = api.reply([{ role: 'user', content: 'Olá' }]);
  assert.match(hello, /núcleo local/i);
  const saved = api.reply([{ role: 'user', content: 'Lembre-se que meu projeto se chama Darthy' }]);
  assert.match(saved, /Anotado/i);
  const memory = api.reply([{ role: 'user', content: 'O que você lembra?' }]);
  assert.match(memory, /Darthy/);
  api.reply([{ role: 'user', content: 'Esqueça Darthy' }]);
  const afterForget = api.reply([{ role: 'user', content: 'O que você lembra?' }]);
  assert.doesNotMatch(afterForget, /Darthy/);
});

test('calculadora local respeita precedência e rejeita entrada perigosa', () => {
  const { api } = createEngine();
  assert.equal(api.calculate('2 + 3 * 4'), 14);
  assert.equal(api.calculate('(10 - 4) / 2'), 3);
  assert.equal(api.calculate('alert(1)'), null);
  assert.equal(api.calculate('8 / 0'), null);
});

test('resposta local não inventa capacidade de pesquisa online', () => {
  const { api } = createEngine();
  const answer = api.reply([{ role: 'user', content: 'Pesquise as notícias de hoje' }]);
  assert.match(answer, /não vou inventar|preciso reconectar/i);
});