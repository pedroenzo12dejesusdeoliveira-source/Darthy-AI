import test from 'node:test';
import assert from 'node:assert/strict';
import {
  researchWeb,
  looksLikeResearchRequest,
  definitionTerm,
  hasDefinitionEvidence,
} from '../lib/research.mjs';

test('research uses Wikipedia as an encyclopedia fallback when general web search is not configured', async () => {
  const previousKey = process.env.BRAVE_SEARCH_API_KEY;
  delete process.env.BRAVE_SEARCH_API_KEY;
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /pt\.wikipedia\.org\/w\/api\.php/);
    return new Response(JSON.stringify({
      query: { search: [{ title: 'Curiosidade', snippet: 'Interesse em saber mais.' }] },
    }), { status: 200 });
  };
  try {
    const result = await researchWeb('curiosidade');
    assert.equal(result.status, 'partial');
    assert.ok(Number.isFinite(Date.parse(result.retrievedAt)));
    assert.equal(result.sources.length, 1);
    assert.equal(result.sources[0].type, 'enciclopedia');
    assert.equal(result.providers.find((item) => item.provider === 'brave_llm_context_web').status, 'not_configured');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.BRAVE_SEARCH_API_KEY;
    else process.env.BRAVE_SEARCH_API_KEY = previousKey;
  }
});

test('research performs a platform-filtered public social search when a network is named', async () => {
  const previousKey = process.env.BRAVE_SEARCH_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.BRAVE_SEARCH_API_KEY = 'test-key';
  const requestedQueries = [];
  globalThis.fetch = async (url, options) => {
    if (String(url).includes('api.search.brave.com/res/v1/llm/context')) {
      assert.equal(options.headers['X-Subscription-Token'], 'test-key');
      const parsed = new URL(String(url));
      requestedQueries.push(parsed.searchParams.get('q'));
      const socialQuery = parsed.searchParams.get('q').includes('site:tiktok.com');
      const videoUrl = 'https://www.tiktok.com/@publico/video/1';
      return new Response(JSON.stringify(socialQuery ? {
        grounding: { generic: [{ title: 'Vídeo público', url: videoUrl, snippets: ['Descrição pública'] }] },
        sources: { [videoUrl]: { title: 'Vídeo público', hostname: 'www.tiktok.com' } },
      } : { grounding: { generic: [] }, sources: {} }), { status: 200 });
    }
    return new Response(JSON.stringify({ query: { search: [] } }), { status: 200 });
  };
  try {
    const result = await researchWeb('assunto no TikTok');
    assert.equal(result.status, 'ok');
    assert.equal(result.sources[0].type, 'publicacao_social');
    assert.match(result.sources[0].provider, /busca social pública/);
    assert.equal(requestedQueries.length, 2);
    assert.ok(requestedQueries.some((query) => query.includes('site:tiktok.com')));
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.BRAVE_SEARCH_API_KEY;
    else process.env.BRAVE_SEARCH_API_KEY = previousKey;
  }
});

test('research reports when public social search is unavailable without an API key', async () => {
  const previousKey = process.env.BRAVE_SEARCH_API_KEY;
  const previousFetch = globalThis.fetch;
  delete process.env.BRAVE_SEARCH_API_KEY;
  globalThis.fetch = async () => new Response(JSON.stringify({ query: { search: [] } }), { status: 200 });
  try {
    const result = await researchWeb('o que estão falando no Instagram');
    assert.ok(result.limitations.includes('busca_social_publica_nao_configurada'));
    assert.equal(result.providers.find((item) => item.provider === 'brave_llm_context_social').status, 'not_configured');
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

test('research trigger recognizes factual definitions and social trend questions without triggering on casual conversation', () => {
  assert.equal(looksLikeResearchRequest('O que é curis?'), true);
  assert.equal(looksLikeResearchRequest('O que estão falando sobre isso no TikTok?'), true);
  assert.equal(looksLikeResearchRequest('O que vamos fazer?'), false);
  assert.equal(looksLikeResearchRequest('Oi, tudo bem?'), false);
});

test('definition evidence rejects unrelated lookalike words', () => {
  assert.equal(definitionTerm('O que é curis?'), 'curis');
  assert.equal(hasDefinitionEvidence('curis', [
    { title: 'Curiosidade', snippet: 'Interesse em saber mais.', type: 'enciclopedia' },
  ]), false);
  assert.equal(hasDefinitionEvidence('inteligência artificial', [
    { title: 'Inteligência artificial', snippet: 'Área da ciência da computação.', type: 'enciclopedia' },
  ]), true);
  assert.equal(hasDefinitionEvidence('IA', [
    { title: 'Inteligência artificial', snippet: 'Também conhecida pela sigla IA.', type: 'enciclopedia' },
  ]), true);
  assert.equal(hasDefinitionEvidence('curis', [
    { title: 'Curis está em alta', snippet: 'Uma publicação menciona Curis nas redes sociais.', type: 'jornalismo' },
  ]), false);
  assert.equal(hasDefinitionEvidence('curis', [
    { title: 'Termos de tecnologia', snippet: 'Curis significa uma ferramenta usada para organizar dados.', type: 'web_nao_classificada' },
  ]), true);
});
