import test from 'node:test';
import assert from 'node:assert/strict';
import { researchWeb, looksLikeResearchRequest } from '../lib/research.mjs';

test('research uses Wikipedia as a reference fallback when general web search is not configured', async () => {
  const previousKey = process.env.BRAVE_SEARCH_API_KEY;
  delete process.env.BRAVE_SEARCH_API_KEY;
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /pt\.wikipedia\.org\/w\/api\.php/);
    return new Response(JSON.stringify({ query: { search: [{ title: 'Curiosidade', snippet: 'Interesse em saber mais.' }] } }), { status: 200 });
  };
  try {
    const result = await researchWeb('curiosidade');
    assert.equal(result.status, 'partial');
    assert.equal(result.sources.length, 1);
    assert.equal(result.sources[0].type, 'enciclopedia');
    assert.equal(result.providers.find((item) => item.provider === 'brave_llm_context').status, 'not_configured');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.BRAVE_SEARCH_API_KEY;
    else process.env.BRAVE_SEARCH_API_KEY = previousKey;
  }
});

test('research includes public web and social search results when Brave is configured', async () => {
  const previousKey = process.env.BRAVE_SEARCH_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.BRAVE_SEARCH_API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    if (String(url).includes('api.search.brave.com/res/v1/llm/context')) {
      assert.equal(options.headers['X-Subscription-Token'], 'test-key');
      return new Response(JSON.stringify({ grounding: { generic: [{ title: 'Vídeo público', url: 'https://www.tiktok.com/@publico/video/1', snippets: ['Descrição pública'] }] }, sources: { 'https://www.tiktok.com/@publico/video/1': { title: 'Vídeo público', hostname: 'www.tiktok.com' } } }), { status: 200 });
    }
    return new Response(JSON.stringify({ query: { search: [] } }), { status: 200 });
  };
  try {
    const result = await researchWeb('assunto no TikTok');
    assert.equal(result.status, 'ok');
    assert.equal(result.sources[0].type, 'publicacao_social');
    assert.equal(result.sources[0].provider, 'Brave LLM Context');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.BRAVE_SEARCH_API_KEY;
    else process.env.BRAVE_SEARCH_API_KEY = previousKey;
  }
});

test('research does not invent sources when providers fail', async () => {
  const previousKey = process.env.BRAVE_SEARCH_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.BRAVE_SEARCH_API_KEY = 'test-key';
  globalThis.fetch = async () => new Response('{}', { status: 503 });
  try {
    const result = await researchWeb('consulta');
    assert.equal(result.status, 'unavailable');
    assert.equal(result.sources.length, 0);
    assert.ok(result.limitations.includes('nenhuma_fonte_recuperada'));
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.BRAVE_SEARCH_API_KEY;
    else process.env.BRAVE_SEARCH_API_KEY = previousKey;
  }
});

test('research trigger recognizes definition and social trend questions', () => {
  assert.equal(looksLikeResearchRequest('O que é curis?'), true);
  assert.equal(looksLikeResearchRequest('O que estão falando sobre isso no TikTok?'), true);
  assert.equal(looksLikeResearchRequest('Oi, tudo bem?'), false);
});
