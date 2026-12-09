import test from 'node:test';
import assert from 'node:assert/strict';
import { answerChat } from '../lib/assistant.mjs';

test('answerChat sends the conversation to the Responses API without storing it', async () => {
  const oldKey = process.env.OPENAI_API_KEY;
  const oldModel = process.env.OPENAI_MODEL;
  const oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = 'test-key';
  process.env.OPENAI_MODEL = 'gpt-6.2-astra';
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({ output_text: 'Olá! Sou o D.A.R.T.H.Y.' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const result = await answerChat([{ role: 'user', content: 'Olá!' }]);
    assert.equal(result.message, 'Olá! Sou o D.A.R.T.H.Y.');
    assert.equal(request.url, 'https://api.openai.com/v1/responses');
    assert.equal(request.options.headers.Authorization, 'Bearer test-key');
    assert.equal(request.body.model, 'gpt-6.2-astra');
    assert.equal(request.body.store, false);
    assert.equal(request.body.input[0].content, 'Olá!');
    assert.match(request.body.instructions, /assistente pessoal digital masculino/);
    assert.match(request.body.instructions, /J\.A\.R\.V\.I\.S\./);
    assert.match(request.body.instructions, /E\.D\.I\.T\.H\./);
    assert.match(request.body.instructions, /humor e inteligência/i);
    assert.match(request.body.instructions, /Sempre fale de si mesmo no gênero masculino/i);
    assert.match(request.body.instructions, /Use artigos, pronomes, substantivos, adjetivos e particípios masculinos/i);
    assert.match(request.body.instructions, /nunca use formas femininas para se descrever/i);
    assert.match(request.body.instructions, /peça autorização/i);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = oldModel;
  }
});

test('answerChat rejects an empty conversation with a client error', async () => {
  const oldKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key';
  try {
    await assert.rejects(() => answerChat([]), (error) => error.statusCode === 400);
  } finally {
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
  }
});

test('answerChat distinguishes exhausted API credits from rate limiting', async () => {
  const oldKey = process.env.OPENAI_API_KEY;
  const oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = 'test-key';
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: { message: 'private provider detail', type: 'insufficient_quota', code: 'insufficient_quota' }
  }), { status: 429, headers: { 'Content-Type': 'application/json' } });
  try {
    await assert.rejects(() => answerChat([{ role: 'user', content: 'Teste' }]), (error) => {
      assert.equal(error.statusCode, 402);
      assert.equal(error.code, 'insufficient_quota');
      assert.match(error.publicMessage, /sem créditos/);
      assert.doesNotMatch(error.message, /private provider detail/);
      return true;
    });
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
  }
});

test('answerChat preserves a distinct rate-limit response', async () => {
  const oldKey = process.env.OPENAI_API_KEY;
  const oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = 'test-key';
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: { message: 'too many requests', type: 'requests', code: 'rate_limit_exceeded' }
  }), { status: 429, headers: { 'Content-Type': 'application/json' } });
  try {
    await assert.rejects(() => answerChat([{ role: 'user', content: 'Teste' }]), (error) => {
      assert.equal(error.statusCode, 429);
      assert.match(error.publicMessage, /solicitações demais/);
      return true;
    });
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
  }
});
