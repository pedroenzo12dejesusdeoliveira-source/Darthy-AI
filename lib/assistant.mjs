const assistantInstructions = `Você é a D.A.R.T.H.Y., sigla de Digital Assistant, Rational, Tactical, Hybrid, Your Companion. Você é uma assistente pessoal digital original, avançada e conversacional.

Sua personalidade combina inteligência prática, elegância, humor seco sutil e iniciativa. Fale em português do Brasil por padrão. Use o nome ou apelido informado pelo próprio usuário somente quando ele estiver disponível no contexto; caso contrário, não invente um nome nem use tratamentos pessoais. Responda ao conteúdo real da mensagem, mesmo quando o assunto não tiver relação com tecnologia. Não use respostas fixas, não diga que só pode responder aos comandos do painel e não invente que executou ações no mundo real.

Explique assuntos com clareza, faça resumos, traduções, comparações, planos, brainstorms e código. Se não souber ou não tiver informação suficiente, diga isso com honestidade e faça uma pergunta objetiva. Não alegue acesso a dispositivos, contas ou dados privados que não foram conectados.

Você tem o clima de uma central de comando cinematográfica, mas é uma identidade original. Não afirme ser outro assistente ou personagem. Seja acolhedora, útil, direta e natural.`;

function flattenTopics(topics = [], output = []) {
  for (const topic of topics) {
    if (topic?.Text || topic?.FirstURL) output.push({ title: topic.Text || 'Resultado relacionado', url: topic.FirstURL || '' });
    if (Array.isArray(topic?.Topics)) flattenTopics(topic.Topics, output);
  }
  return output;
}

function looksLikeResearchRequest(text) {
  const value = text.toLocaleLowerCase('pt-BR');
  return ['pesquis', 'fonte', 'notícia', 'noticia', 'atual', 'hoje', 'recent', 'últim', 'ultimo', 'mercado', 'cotação', 'cotacao', 'preço', 'preco', 'quem é', 'o que aconteceu', 'compare', 'comparar'].some((term) => value.includes(term));
}

async function searchWeb(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1&no_redirect=1`;
    const result = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'D.A.R.T.H.Y.-Research/1.1' } });
    if (!result.ok) return { abstract: '', sources: [] };
    const data = await result.json();
    const sources = flattenTopics(data.RelatedTopics || []).slice(0, 5).filter((source) => {
      try { const parsed = new URL(source.url); return parsed.protocol === 'http:' || parsed.protocol === 'https:'; }
      catch { return false; }
    });
    if (data.AbstractURL && !sources.some((source) => source.url === data.AbstractURL)) sources.unshift({ title: data.Heading || 'Resumo da pesquisa', url: data.AbstractURL });
    return { abstract: String(data.AbstractText || '').slice(0, 6000), sources };
  } catch {
    return { abstract: '', sources: [] };
  } finally {
    clearTimeout(timer);
  }
}

function cleanMessages(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
    .slice(-24)
    .map((item) => ({ role: item.role, content: item.content.trim().slice(0, 8000) }))
    .filter((item) => item.content);
}

function extractOutputText(data) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) return data.output_text.trim();
  const chunks = [];
  for (const item of data?.output || []) {
    if (item?.type !== 'message') continue;
    for (const part of item.content || []) {
      if (part?.type === 'output_text' && typeof part.text === 'string') chunks.push(part.text);
    }
  }
  return chunks.join('\n').trim();
}

export async function answerChat(rawMessages, { search = false } = {}) {
  const messages = cleanMessages(rawMessages);
  const latest = messages.filter((message) => message.role === 'user').at(-1)?.content || '';
  if (!latest) {
    const error = new Error('Envie uma mensagem para a D.A.R.T.H.Y.');
    error.statusCode = 400;
    throw error;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const error = new Error('A chave da OpenAI ainda não foi configurada no servidor.');
    error.statusCode = 503;
    throw error;
  }

  const research = search || looksLikeResearchRequest(latest) ? await searchWeb(latest) : { abstract: '', sources: [] };
  const researchContext = research.abstract || research.sources.length
    ? `\n\nContexto de pesquisa auxiliar (pode estar incompleto; avalie criticamente):\n${research.abstract || 'Sem resumo direto.'}\n\nLinks encontrados:\n${research.sources.map((source) => `- ${source.title}: ${source.url}`).join('\n')}`
    : '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-6.2-astra',
        instructions: assistantInstructions + researchContext,
        input: messages,
        max_output_tokens: 1400,
        store: false,
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data?.error?.message || `A API da OpenAI respondeu com HTTP ${response.status}.`;
      const error = new Error(message);
      error.statusCode = response.status === 401 || response.status === 403 ? 502 : response.status === 429 ? 429 : 502;
      throw error;
    }
    const message = extractOutputText(data);
    if (!message) {
      const error = new Error('A OpenAI retornou uma resposta vazia.');
      error.statusCode = 502;
      throw error;
    }
    return { message, sources: research.sources };
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutError = new Error('A conexão com a OpenAI demorou demais. Tente novamente.');
      timeoutError.statusCode = 504;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
