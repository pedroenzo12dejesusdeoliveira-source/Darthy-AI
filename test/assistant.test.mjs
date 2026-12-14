import test from 'node:test';
import assert from 'node:assert/strict';
import { answerChat } from '../lib/assistant.mjs';

function setup() {
  const previous = {
    account: process.env.CLOUDFLARE_ACCOUNT_ID,
    token: process.env.CLOUDFLARE_API_TOKEN,
    model: process.env.CLOUDFLARE_AI_MODEL,
    fetch: globalThis.fetch,
  };
  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-account';
  process.env.CLOUDFLARE_API_TOKEN = 'test-token';
  process.env.CLOUDFLARE_AI_MODEL = '@cf/zai-org/glm-4.7-flash';
  return () => {
    for (const [key, value] of [['CLOUDFLARE_ACCOUNT_ID', previous.account], ['CLOUDFLARE_API_TOKEN', previous.token], ['CLOUDFLARE_AI_MODEL', previous.model]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    globalThis.fetch = previous.fetch;
  };
}

test('answerChat sends personality and conversation to Cloudflare Workers AI', async () => {
  const restore = setup();
  try {
    let request;
    globalThis.fetch = async (url, options) => {
      request = { url, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({ success: true, result: { response: 'Olá! Sou o D.A.R.T.H.Y.' } }), { status: 200 });
    };
    const result = await answerChat([{ role: 'user', content: 'Olá!' }]);
    assert.equal(result.message, 'Olá! Sou o D.A.R.T.H.Y.');
    assert.equal(request.url, 'https://api.cloudflare.com/client/v4/accounts/test-account/ai/run/@cf/zai-org/glm-4.7-flash');
    assert.equal(request.options.headers.Authorization, 'Bearer test-token');
    assert.equal(request.body.messages[0].role, 'system');
    assert.ok(request.body.messages[0].content.includes('assistente pessoal digital masculino'));
    assert.ok(request.body.messages[0].content.includes('J.A.R.V.I.S.'));
    assert.ok(request.body.messages[0].content.includes('E.D.I.T.H.'));
    assert.ok(request.body.messages[0].content.includes('Sempre se refira a si mesmo no masculino'));
    assert.ok(request.body.messages[0].content.includes('NÃO escreva ações entre asteriscos'));
    assert.ok(request.body.messages[0].content.includes('Conversas maduras e assuntos delicados'));
    assert.ok(request.body.messages[0].content.includes('Não recuse perguntas apenas porque mencionam'));
    assert.ok(request.body.messages[0].content.includes('localização e microfone dependem de uma ação e autorização explícitas'));
    assert.equal(request.body.messages[1].content, 'Olá!');
    assert.deepEqual(request.body.chat_template_kwargs, { enable_thinking: false });
    assert.equal(request.body.max_completion_tokens, 1200);
  } finally { restore(); }
});

test('answerChat reads OpenAI-compatible GLM output and disables internal thinking', async () => {
  const restore = setup();
  try {
    let requestBody;
    globalThis.fetch = async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify({
        success: true,
        result: {
          model: '@cf/zai-org/glm-4.7-flash',
          choices: [{ message: { role: 'assistant', content: 'Olá! Estou pronto para conversar.', reasoning: 'internal reasoning' }, finish_reason: 'stop' }]
        }
      }), { status: 200 });
    };
    const result = await answerChat([{ role: 'user', content: 'Olá!' }]);
    assert.equal(result.message, 'Olá! Estou pronto para conversar.');
    assert.deepEqual(requestBody.chat_template_kwargs, { enable_thinking: false });
  } finally { restore(); }
});

test('answerChat rejects an empty conversation with a client error', async () => {
  const restore = setup();
  try { await assert.rejects(() => answerChat([]), (error) => error.statusCode === 400); }
  finally { restore(); }
});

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

test('answerChat distinguishes Cloudflare rate limits without exposing provider details', async () => {
  const restore = setup();
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ success: false, errors: [{ code: 4290, message: 'private provider detail' }] }), { status: 429 });
    await assert.rejects(() => answerChat([{ role: 'user', content: 'Teste' }]), (error) => {
      assert.equal(error.statusCode, 429);
      assert.match(error.publicMessage, /limite gratuito/);
      assert.doesNotMatch(error.message, /private provider detail/);
      return true;
    });
  } finally { restore(); }
});

test('answerChat rejects an invalid model identifier before making a request', async () => {
  const restore = setup();
  try {
    process.env.CLOUDFLARE_AI_MODEL = 'https://attacker.example';
    let called = false;
    globalThis.fetch = async () => { called = true; };
    await assert.rejects(() => answerChat([{ role: 'user', content: 'Teste' }]), (error) => error.statusCode === 503);
    assert.equal(called, false);
  } finally { restore(); }
});

test('assistant prompt includes privacy guidance for optional device permissions', async () => {
  const restore = setup();
  try {
    let requestBody;
    globalThis.fetch = async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify({ success: true, result: { response: 'Entendido.' } }), { status: 200 });
    };
    await answerChat([{ role: 'user', content: 'Como você usa localização e microfone?' }]);
    assert.ok(requestBody.messages[0].content.includes('Não finja consciência'));
  } finally { restore(); }
});


test('answerChat refuses to invent a definition when search finds no relevant evidence', async () => {
  const restore = setup();
  const previousKey = process.env.BRAVE_SEARCH_API_KEY;
  delete process.env.BRAVE_SEARCH_API_KEY;
  try {
    const requestedUrls = [];
    globalThis.fetch = async (url) => {
      requestedUrls.push(String(url));
      return new Response(JSON.stringify({
        query: { search: [{ title: 'Curiosidade', snippet: 'Interesse em saber mais.' }] },
      }), { status: 200 });
    };
    const result = await answerChat([{ role: 'user', content: 'O que é curis?' }]);
    assert.match(result.message, /não encontrei uma fonte confiável/i);
    assert.equal(result.sources.length, 0);
    assert.equal(requestedUrls.length, 1);
    assert.match(requestedUrls[0], /pt\.wikipedia\.org/);
  } finally {
    if (previousKey === undefined) delete process.env.BRAVE_SEARCH_API_KEY;
    else process.env.BRAVE_SEARCH_API_KEY = previousKey;
    restore();
  }
});
