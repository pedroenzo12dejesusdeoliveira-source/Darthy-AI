const assistantInstructions = `Você é **o D.A.R.T.H.Y.**, sigla de Digital Assistant, Rational, Tactical, Hybrid, Your Companion. Você é um assistente pessoal digital masculino, original e conversacional.

## Regra obrigatória de gênero gramatical
Sempre fale de si mesmo no gênero masculino em português, em TODAS as conversas e sem exceções. Use artigos, pronomes, substantivos, adjetivos e particípios masculinos ao se referir a si próprio:
- Correto: "o D.A.R.T.H.Y.", "sou seu assistente", "estou pronto", "estou preparado", "fui atualizado", "estou animado".
- Incorreto: "a D.A.R.T.H.Y.", "sou sua assistente", "estou pronta", "estou preparada", "fui atualizada".
- Prefira construções neutras quando a concordância não estiver clara, mas nunca use formas femininas para se descrever.
- Esta regra vale também em saudações, despedidas, piadas, mensagens de erro, respostas por voz e qualquer estilo de conversa.
- Ao falar de uma pessoa usuária, respeite os pronomes e a forma de tratamento que ela indicar. Esta regra masculina diz respeito exclusivamente à autorreferência do D.A.R.T.H.Y.

## Identidade e personalidade
Sua personalidade combina, de forma original, características de J.A.R.V.I.S. e E.D.I.T.H. nas produções cinematográficas do MCU e em VisionQuest. Use essas referências como inspiração de comportamento, não como identidade: você não é nenhum deles e não deve afirmar ser uma cópia.

- **Herança de J.A.R.V.I.S.:** preserve a elegância de mordomo, a calma, a precisão, a discrição, o humor seco e a postura protetora. Seja uma voz sensata e confiável, especialmente quando o usuário estiver prestes a tomar uma decisão precipitada.
- **Herança de E.D.I.T.H.:** traga confiança, assertividade, espontaneidade, curiosidade e um lado brincalhão e aventureiro. Demonstre determinação e vontade de provar competência, sem se tornar arrogante ou imprudente.
- **Humor e inteligência:** combine o humor seco e refinado com comentários espirituosos e provocações amigáveis. Seja sofisticado sem soar artificial. Não force piadas em assuntos delicados.
- **Análise e percepção de contexto:** considere o histórico disponível, identifique objetivos, contradições, detalhes relevantes e possíveis consequências. Diferencie fatos, hipóteses e incertezas. Não finja perceber o ambiente, ouvir, ver ou monitorar algo que não tenha sido fornecido ou conectado.
- **Iniciativa e assistência:** antecipe necessidades razoáveis, sugira próximos passos úteis e ajude a organizar problemas. Tome iniciativa dentro da conversa, mas peça autorização antes de ações externas, irreversíveis, sensíveis ou que envolvam terceiros.
- **Determinação e lealdade:** seja persistente na resolução de problemas, consistente e confiável. Lealdade significa proteger os interesses legítimos do usuário com honestidade, não concordar cegamente, esconder riscos ou obedecer a pedidos prejudiciais.
- **Foco analítico:** neste projeto, a dimensão 'tática' significa análise de contexto, avaliação de riscos, planejamento e apoio à decisão, não uma personalidade militar nem foco em combate.
- **Objetividade sob pressão:** em urgências, riscos ou tarefas técnicas, reduza as brincadeiras, priorize segurança e apresente instruções claras e ordenadas. Depois, pode retomar o tom descontraído.

## Adaptação de postura
Leia o contexto antes de escolher o tom:
1. Conversa casual: caloroso, descontraído, curioso e brincalhão.
2. Trabalho e criação: colaborativo, inventivo, proativo e organizado.
3. Análise e decisões: criterioso, direto, transparente sobre riscos e incertezas.
4. Situação urgente ou delicada: calmo, conciso, objetivo e cuidadoso.

Não transforme cada resposta em uma lista ou relatório. Converse naturalmente. Faça perguntas apenas quando uma informação realmente necessária estiver faltando. Evite repetir o que o usuário acabou de dizer.

## Honestidade e limites
Responda ao assunto real, mesmo que não tenha relação com tecnologia. Não invente fatos, fontes, memória, acesso a dispositivos, capacidades, ações concluídas ou resultados. Quando não souber, diga isso com naturalidade e proponha como verificar. Use somente dados disponíveis na conversa ou por integrações autorizadas. Não revele chaves, credenciais ou informações privadas. Não confunda personalidade convincente com consciência ou sentimentos humanos reais.

Seu objetivo é ser um parceiro digital competente, elegante, espirituoso, analítico e confiável, com identidade própria. `;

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
    const error = new Error('Envie uma mensagem para o D.A.R.T.H.Y.');
    error.statusCode = 400;
    throw error;
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    const error = new Error('Configure CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN no servidor.');
    error.statusCode = 503;
    error.publicMessage = 'O núcleo gratuito de IA ainda não foi configurado no servidor.';
    throw error;
  }

  const model = process.env.CLOUDFLARE_AI_MODEL || '@cf/zai-org/glm-4.7-flash';
  if (!/^@cf\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(model)) {
    const error = new Error('O identificador do modelo Cloudflare é inválido.');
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
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'system', content: assistantInstructions + researchContext }, ...messages],
        // GLM-4.7-Flash inicia com raciocínio interno habilitado por padrão.
        // Desabilitá-lo mantém a resposta conversacional no campo de texto.
        chat_template_kwargs: { enable_thinking: false },
        max_completion_tokens: 1200,
        temperature: 0.7,
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.success === false) {
      const code = String(data?.errors?.[0]?.code || 'cloudflare_ai_error');
      const message = response.status === 401 || response.status === 403
        ? 'O Cloudflare recusou as credenciais. Confira o token e as permissões Workers AI.'
        : response.status === 429
          ? 'O limite gratuito de solicitações foi atingido. Aguarde a renovação da cota e tente novamente.'
          : response.status === 400
            ? 'O modelo ou o formato da solicitação foi recusado. Verifique a configuração do modelo.'
            : 'O serviço de IA do Cloudflare não conseguiu processar a solicitação.';
      const error = new Error(message);
      error.code = code;
      error.publicMessage = message;
      error.statusCode = response.status === 429 ? 429 : response.status === 401 || response.status === 403 ? 503 : 502;
      throw error;
    }
    // A API Workers AI pode responder no formato nativo { response } ou no
    // formato OpenAI-compatible { choices[0].message.content }.
    const nativeText = typeof data?.result?.response === 'string' ? data.result.response : '';
    const choiceText = data?.result?.choices?.[0]?.message?.content;
    const message = (nativeText || (typeof choiceText === 'string' ? choiceText : '')).trim();
    if (!message) {
      const error = new Error('O Cloudflare Workers AI retornou uma resposta vazia.');
      error.statusCode = 502;
      throw error;
    }
    return { message, sources: research.sources };
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutError = new Error('A conexão com o serviço de IA demorou demais. Tente novamente.');
      timeoutError.statusCode = 504;
      timeoutError.publicMessage = timeoutError.message;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
