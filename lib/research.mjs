const USER_AGENT = 'D.A.R.T.H.Y.-Research/1.3.0 (public web discovery; contact: repository owner)';
const SOCIAL_DOMAINS = ['instagram.com', 'tiktok.com', 'youtube.com', 'youtu.be', 'x.com', 'twitter.com', 'facebook.com', 'threads.net', 'reddit.com'];
const INSTITUTIONAL_DOMAINS = ['gov.br', 'gov', 'edu.br', 'edu', 'ac.uk', 'who.int', 'un.org', 'europa.eu'];
const SCIENTIFIC_DOMAINS = ['nature.com', 'scielo.br', 'pubmed.ncbi.nlm.nih.gov', 'arxiv.org', 'science.org', 'pnas.org', 'nejm.org', 'thelancet.com', 'bmj.com'];
const JOURNALISM_DOMAINS = ['reuters.com', 'apnews.com', 'bbc.com', 'bbc.co.uk', 'theguardian.com', 'nytimes.com', 'g1.globo.com', 'agenciabrasil.ebc.com.br', 'cnn.com', 'dw.com', 'france24.com', 'aljazeera.com', 'folha.uol.com.br', 'estadao.com.br'];

function safeUrl(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    url.hash = '';
    return url.href;
  } catch { return ''; }
}

function hostMatches(host, domain) {
  return host === domain || host.endsWith('.' + domain);
}

function sourceKind(url) {
  const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  if (SOCIAL_DOMAINS.some((domain) => hostMatches(host, domain))) return 'publicacao_social';
  if (host === 'pt.wikipedia.org' || host === 'en.wikipedia.org') return 'enciclopedia';
  if (INSTITUTIONAL_DOMAINS.some((domain) => hostMatches(host, domain))) return 'institucional';
  if (SCIENTIFIC_DOMAINS.some((domain) => hostMatches(host, domain))) return 'cientifica';
  if (JOURNALISM_DOMAINS.some((domain) => hostMatches(host, domain))) return 'jornalismo';
  return 'web_nao_classificada';
}

function requestedSocialDomains(query) {
  const value = String(query || '').toLocaleLowerCase('pt-BR');
  const requested = [];
  if (/instagram|insta\b/.test(value)) requested.push('instagram.com');
  if (/tiktok|tik tok/.test(value)) requested.push('tiktok.com');
  if (/youtube|youtu\.be/.test(value)) requested.push('youtube.com', 'youtu.be');
  if (/twitter|\bx\b/.test(value)) requested.push('x.com', 'twitter.com');
  if (/facebook|face\b/.test(value)) requested.push('facebook.com');
  if (/threads/.test(value)) requested.push('threads.net');
  if (/reddit/.test(value)) requested.push('reddit.com');
  if (!requested.length && /redes sociais|m[ií]dias sociais|publica[cç][oõ]es|posts|coment[aá]rios|viral|repercuss[aã]o|tend[eê]ncia/.test(value)) {
    return SOCIAL_DOMAINS;
  }
  return [...new Set(requested)];
}

function isSocialSearchRequested(query) {
  return requestedSocialDomains(query).length > 0;
}

async function fetchJson(url, { headers = {}, timeoutMs = 7000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...headers },
    });
    if (!response.ok) {
      const error = new Error('Provedor de pesquisa respondeu HTTP ' + response.status + '.');
      error.statusCode = response.status;
      throw error;
    }
    return await response.json();
  } finally { clearTimeout(timer); }
}

async function searchBrave(query, scope) {
  const provider = scope === 'social' ? 'brave_llm_context_social' : 'brave_llm_context_web';
  const key = process.env.BRAVE_SEARCH_API_KEY;
  if (!key) return { provider, status: 'not_configured', sources: [] };
  try {
    const params = new URLSearchParams({ q: query });
    const data = await fetchJson('https://api.search.brave.com/res/v1/llm/context?' + params, {
      headers: { 'X-Subscription-Token': key },
      timeoutMs: 12000,
    });
    const sources = (data.grounding?.generic || []).map((item) => {
      const url = safeUrl(item.url);
      if (!url) return null;
      const type = sourceKind(url);
      if (scope === 'social' && type !== 'publicacao_social') return null;
      const metadata = data.sources?.[item.url] || {};
      return {
        title: String(item.title || metadata.title || new URL(url).hostname).slice(0, 240),
        url,
        snippet: (Array.isArray(item.snippets) ? item.snippets : [])
          .map((part) => String(part).replace(/<[^>]*>/g, ''))
          .join(' ')
          .slice(0, 1800),
        published: metadata.published || metadata.page_age || null,
        provider: scope === 'social' ? 'Brave LLM Context · busca social pública' : 'Brave LLM Context · web',
        type,
      };
    }).filter(Boolean);
    return { provider, status: 'ok', sources };
  } catch (error) {
    return {
      provider,
      status: 'error',
      error: error.name === 'AbortError' ? 'tempo_esgotado' : String(error.message || 'falha').slice(0, 160),
      sources: [],
    };
  }
}

async function searchWikipedia(query) {
  try {
    const params = new URLSearchParams({
      action: 'query', list: 'search', srsearch: query, srnamespace: '0',
      srlimit: '5', format: 'json', utf8: '1',
    });
    const data = await fetchJson('https://pt.wikipedia.org/w/api.php?' + params, { timeoutMs: 8000 });
    const sources = (data.query?.search || []).map((item) => {
      const title = String(item.title || '').trim();
      if (!title) return null;
      const slug = title.replace(/ /g, '_');
      return {
        title,
        url: 'https://pt.wikipedia.org/wiki/' + encodeURIComponent(slug).replace(/%2F/gi, '/'),
        snippet: String(item.snippet || '').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, '&').slice(0, 700),
        published: null,
        provider: 'Wikimedia API',
        type: 'enciclopedia',
      };
    }).filter(Boolean);
    return { provider: 'wikipedia', status: 'ok', sources };
  } catch (error) {
    return {
      provider: 'wikipedia',
      status: 'error',
      error: error.name === 'AbortError' ? 'tempo_esgotado' : String(error.message || 'falha').slice(0, 160),
      sources: [],
    };
  }
}

export async function researchWeb(query) {
  const normalized = String(query || '').trim().replace(/\s+/g, ' ').slice(0, 300);
  if (!normalized) return { status: 'unavailable', query: '', retrievedAt: new Date().toISOString(), sources: [], providers: [], limitations: ['consulta_vazia'] };

  const socialDomains = requestedSocialDomains(normalized);
  const socialQuery = socialDomains.length
    ? normalized + ' ' + socialDomains.map((domain) => 'site:' + domain).join(' OR ')
    : '';
  const tasks = [
    searchBrave(normalized, 'web'),
    searchWikipedia(normalized),
  ];
  if (socialQuery) tasks.unshift(searchBrave(socialQuery, 'social'));

  const results = await Promise.all(tasks);
  const sources = [];
  const seen = new Set();
  for (const result of results) for (const source of result.sources) {
    if (seen.has(source.url)) continue;
    seen.add(source.url);
    sources.push(source);
  }

  const web = results.find((item) => item.provider === 'brave_llm_context_web');
  const social = results.find((item) => item.provider === 'brave_llm_context_social');
  const wiki = results.find((item) => item.provider === 'wikipedia');
  const providers = results.map(({ provider, status, error }) => ({ provider, status, ...(error ? { error } : {}) }));
  const limitations = [];

  if (web.status === 'not_configured') limitations.push('busca_geral_na_web_nao_configurada');
  if (web.status === 'error') limitations.push('busca_geral_na_web_falhou');
  if (web.status === 'ok' && web.sources.length === 0) limitations.push('busca_geral_sem_resultados');
  if (social) {
    if (social.status === 'not_configured') limitations.push('busca_social_publica_nao_configurada');
    if (social.status === 'error') limitations.push('busca_social_publica_falhou');
    if (social.status === 'ok' && social.sources.length === 0) limitations.push('busca_social_sem_resultados_indexados');
  }
  if (wiki.status === 'error') limitations.push('wikipedia_indisponivel');
  if (web.status !== 'ok' && sources.length) limitations.push('cobertura_limitada_a_fontes_disponiveis');
  if (!sources.length) limitations.push('nenhuma_fonte_recuperada');

  const hasBraveEvidence = Boolean((web?.sources.length || 0) + (social?.sources.length || 0));
  return {
    status: hasBraveEvidence ? 'ok' : sources.length ? 'partial' : 'unavailable',
    query: normalized,
    retrievedAt: new Date().toISOString(),
    providers,
    sources: sources.slice(0, 12),
    limitations,
    note: 'A busca social alcança somente páginas públicas indexadas. Não acessa perfis privados, mensagens, conteúdo restrito a login ou publicações não indexadas. Resultados e trechos não equivalem à leitura integral das páginas. Uma publicação é evidência de que alguém fez uma alegação, não de que ela seja verdadeira.',
  };
}

export function looksLikeResearchRequest(text) {
  const value = String(text || '').toLocaleLowerCase('pt-BR');
  return /pesquis|fontes?|not[ií]cias?|atual(?:mente)?|hoje|recent|[uú]ltim|mercado|cota[cç][aã]o|pre[cç]o|quem [ée]|significado|origem de|quando aconteceu|onde aconteceu|por que aconteceu|compare|comparar/i.test(value)
    || /(^|\s)(o que|oque)\s+(é|foi|significa|quer dizer|aconteceu|está acontecendo|estão falando)/i.test(value);
}
export function definitionTerm(text) {
  const match = String(text || '').trim().match(/\b(?:o que|oque)\s+(?:é|significa|quer dizer)\s+(?:(?:um|uma|o|a|os|as)\s+)?([^?!.]+)/i);
  if (!match) return '';
  const term = match[1].trim().replace(/[\s,;:]+$/g, '');
  if (!term || /^(isso|isto|aquilo|ele|ela|eles|elas)$/i.test(term)) return '';
  return term;
}

export function hasDefinitionEvidence(term, sources) {
  const ignored = new Set(['um', 'uma', 'o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'e', 'ou', 'para', 'por', 'com', 'que']);
  const tokens = String(term || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) || [];
  const keyTokens = tokens.filter((token) => token.length > 2 && !ignored.has(token));
  const shortTokens = tokens.filter((token) => token.length <= 2 && !ignored.has(token));
  if (!keyTokens.length && !shortTokens.length) return false;
  const trustedKinds = new Set(['enciclopedia', 'institucional', 'cientifica']);
  return (sources || []).some((source) => {
    if (source.type === 'publicacao_social') return false;
    const title = String(source.title || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const snippet = String(source.snippet || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const matchesTokens = (value) => keyTokens.every((token) => value.includes(token))
      && shortTokens.every((token) => new RegExp('(^|[^a-z0-9])' + token + '([^a-z0-9]|$)').test(value));
    const titleMatches = matchesTokens(title);
    const snippetMatches = matchesTokens(snippet);
    const hasDefinitionCue = /significa|significado|defini[cç][aã]o|define-se|refere-se|consiste em|means|definition|is defined as|refers to/.test(snippet)
      || snippet.includes(' é ') || snippet.startsWith('é ') || snippet.includes(' e uma ') || snippet.includes(' e um ');
    return (trustedKinds.has(source.type) && (titleMatches || snippetMatches))
      || (snippetMatches && hasDefinitionCue);
  });
}
