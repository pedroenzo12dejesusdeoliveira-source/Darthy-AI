const USER_AGENT = 'D.A.R.T.H.Y.-Research/1.3.0 (public web discovery; contact: repository owner)';
const SOCIAL_HOSTS = new Set(['instagram.com','www.instagram.com','tiktok.com','www.tiktok.com','youtube.com','www.youtube.com','youtu.be','x.com','twitter.com','www.facebook.com','facebook.com','threads.net','www.threads.net','reddit.com','www.reddit.com']);
const PRIMARY_HOST_HINTS = ['.gov.br','.gov','.edu','.ac.','who.int','un.org','europa.eu','nih.gov','nature.com','scielo.br','pubmed.ncbi.nlm.nih.gov'];

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

function sourceKind(url) {
  const host = new URL(url).hostname.toLowerCase();
  if (SOCIAL_HOSTS.has(host) || [...SOCIAL_HOSTS].some((domain) => host.endsWith('.' + domain.replace(/^www\./, '')))) return 'publicacao_social';
  if (host === 'pt.wikipedia.org' || host === 'en.wikipedia.org') return 'enciclopedia';
  if (PRIMARY_HOST_HINTS.some((hint) => host.includes(hint))) return 'institucional_ou_cientifica';
  return 'web_nao_classificada';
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

async function searchBrave(query) {
  const key = process.env.BRAVE_SEARCH_API_KEY;
  if (!key) return { provider: 'brave_llm_context', status: 'not_configured', sources: [] };
  try {
    const params = new URLSearchParams({ q: query });
    const data = await fetchJson('https://api.search.brave.com/res/v1/llm/context?' + params, {
      headers: { 'X-Subscription-Token': key },
      timeoutMs: 12000,
    });
    const sources = (data.grounding?.generic || []).map((item) => {
      const url = safeUrl(item.url);
      if (!url) return null;
      const metadata = data.sources?.[item.url] || {};
      return {
        title: String(item.title || metadata.title || new URL(url).hostname).slice(0, 240),
        url,
        snippet: (Array.isArray(item.snippets) ? item.snippets : []).map((part) => String(part).replace(/<[^>]*>/g, '')).join(' ').slice(0, 1800),
        published: metadata.published || metadata.page_age || null,
        provider: 'Brave LLM Context',
        type: sourceKind(url),
      };
    }).filter(Boolean);
    return { provider: 'brave_llm_context', status: 'ok', sources };
  } catch (error) {
    return { provider: 'brave_llm_context', status: 'error', error: error.name === 'AbortError' ? 'tempo_esgotado' : String(error.message || 'falha').slice(0, 160), sources: [] };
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
    return { provider: 'wikipedia', status: 'error', error: error.name === 'AbortError' ? 'tempo_esgotado' : String(error.message || 'falha').slice(0, 160), sources: [] };
  }
}

export async function researchWeb(query) {
  const normalized = String(query || '').trim().replace(/\s+/g, ' ').slice(0, 300);
  if (!normalized) return { status: 'unavailable', query: '', sources: [], providers: [], limitations: ['consulta_vazia'] };

  const results = await Promise.all([searchBrave(normalized), searchWikipedia(normalized)]);
  const sources = [];
  const seen = new Set();
  for (const result of results) for (const source of result.sources) {
    if (seen.has(source.url)) continue;
    seen.add(source.url);
    sources.push(source);
  }
  const web = results.find((item) => item.provider === 'brave_llm_context');
  const wiki = results.find((item) => item.provider === 'wikipedia');
  const providers = results.map(({ provider, status, error }) => ({ provider, status, ...(error ? { error } : {}) }));
  const limitations = [];
  if (web.status === 'not_configured') limitations.push('busca_geral_na_web_nao_configurada');
  if (web.status === 'error') limitations.push('busca_geral_na_web_falhou');
  if (web.status === 'ok' && web.sources.length === 0) limitations.push('busca_geral_sem_resultados');
  if (wiki.status === 'error') limitations.push('wikipedia_indisponivel');
  if (web.status !== 'ok' && sources.length) limitations.push('cobertura_limitada_a_enciclopedia');
  if (!sources.length) limitations.push('nenhuma_fonte_recuperada');
  return {
    status: web.status === 'ok' && web.sources.length ? 'ok' : sources.length ? 'partial' : 'unavailable',
    query: normalized,
    providers,
    sources: sources.slice(0, 10),
    limitations,
    note: 'Resultados e trechos de busca não equivalem à leitura integral das páginas. Conteúdo social público é relato ou opinião, não confirmação automática de fatos.',
  };
}

export function looksLikeResearchRequest(text) {
  const value = String(text || '').toLocaleLowerCase('pt-BR');
  return /\b(pesquis\w*|fontes?|not[ií]cias?|atual(?:mente)?|hoje|recent\w*|[uú]ltim\w*|mercado|cota[cç][aã]o|pre[cç]o|quem [ée]|o que|oque|significado|origem de|quando aconteceu|onde aconteceu|por que aconteceu|compare|comparar|est[aá]o falando sobre)\b/.test(value);
}
