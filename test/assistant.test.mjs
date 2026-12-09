import test from 'node:test';
import assert from 'node:assert/strict';
import { answerChat } from '../lib/assistant.mjs';

function withCloudflareEnv(run) {
  const previous = {
    account: process.env.CLOUDFLARE_ACCOUNT_ID,
    token: process.env.CLOUDFLARE_API_TOKEN,
    model: process.env.CLOUDFLARE_AI_MODEL,
    fetch: globalThis.fetch,
  };
  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-account';
  process.env.CLOUDFLARE_API_TOKEN = 'test-token';
  process.env.CLOUDFLARE_AI_MODEL = '@cf/meta/llama-3.2-3b-instruct';
  return Promise.resolve().then(run).finally(() => {
    for (const [key, value] of [['CLOUDFLARE_ACCOUNT_ID', previous.account], ['CLOUDFLARE_API_TOKEN', previous.token], ['CLOUDFLARE_AI_MODEL', previous.model]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    globalThis.fetch = previous.fetch;
  });
}

test('answerChat sends the system personality and conversation to Cloudflare Workers AI', () => withCloudflareEnv(async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({ success: true, result: { response: 'Olá! Sou o D.A.R.T.H.Y.' } }), { status: 200 });
  };
  const result = await answerChat([{ role: 'user', content: 'Olá!' }]);
  assert.equal(result.message, 'Olá! Sou o D.A.R.T.H.Y.');
  assert.equal(request.url, 'https://api.cloudflare.com/client/v4/accounts/test-account/ai/run/@cf/meta/llama-3.2-3b-instruct');
  assert.equal(request.options.headers.Authorization, 'Bearer test-token');
  assert.equal(request.body.messages[0].role, 'system');
  assert.match(request.body.messages[0].content, /assistente pessoal digital masculino/);
  assert.match(request.body.messages[0].content, /J\\.A\\.R\\.V\\.I\\.S\\./);
  assert.match(request.body.messages[0].content, /E\\.D\\.I\\.T\\.H\\./);
  assert.match(request.body.messages[0].content, /Sempre fale de si mesmo no gênero masculino/i);
  assert.equal(request.body.messages[1].content, 'Olá!');
}));

test('answerChat rejects an empty conversation with a client error', () => withCloudflareEnv(async () => {
  await assert.rejects(() => answerChat([]), (error) => error.statusCode === 400);
}));

test('answerChat explains missing Cloudflare credentials without exposing secrets', async () => {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;
  try {
    await assert.rejects(() => answerChat([{ role: 'user', content: 'Teste' }]), (error) => {
      assert.equal(error.statusCode, 503);
      assert.match(error.publicMessage, /núcleo gratuito de IA/);
      return true;
    });
  } finally {
    if (account === undefined) delete process.env.CLOUDFLARE_ACCOUNT_ID; else process.env.CLOUDFLARE_ACCOUNT_ID = account;
    if (token === undefined) delete process.env.CLOUDFLARE_API_TOKEN; else process.env.CLOUDFLARE_API_TOKEN = token;
  }
});

test('answerChat distinguishes Cloudflare rate limits and does not expose provider details', () => withCloudflareEnv(async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false, errors: [{ code: 4290, message: 'private provider detail' }] }), { status: 429 });
  await assert.rejects(() => answerChat([{ role: 'user', content: 'Teste' }]), (error) => {
    assert.equal(error.statusCode, 429);
    assert.match(error.publicMessage, /limite gratuito/);
    assert.doesNotMatch(error.message, /private provider detail/);
    return true;
  });
}));

test('answerChat rejects an invalid model identifier before making a request', () => withCloudflareEnv(async () => {
  process.env.CLOUDFLARE_AI_MODEL = 'https://attacker.example';
  let called = false;
  globalThis.fetch = async () => { called = true; };
  await assert.rejects(() => answerChat([{ role: 'user', content: 'Teste' }]), (error) => error.statusCode === 503);
  assert.equal(called, false);
}));
