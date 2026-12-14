# Pesquisa multifonte do D.A.R.T.H.Y. 1.3.0

## Estado implementado nesta branch
- Wikimedia/Wikipedia API em português para descoberta enciclopédica, sem chave.
- Brave LLM Context como busca geral opcional via `BRAVE_SEARCH_API_KEY`.
- Quando a pergunta cita uma rede ou pede tendências/publicações sociais, uma segunda consulta Brave aplica filtros `site:` para localizar páginas públicas indexadas em Instagram, TikTok, YouTube, X, Facebook, Threads e Reddit.
- A pesquisa social não usa APIs privadas das plataformas e não alcança conteúdo privado, fechado, restrito a login ou não indexado.
- Perguntas de definição sem evidência relevante são respondidas com transparência, sem enviar o palpite ao modelo para completar a lacuna.
- Sem `BRAVE_SEARCH_API_KEY`, somente a cobertura da Wikimedia fica disponível; busca geral e social são declaradas como não configuradas. A chave ainda precisa ser cadastrada com segurança no servidor de preview.


## Objetivo
Implementar pesquisa online no servidor, acionada automaticamente quando a pergunta depender de informação externa, recente, específica, controversa ou ambígua. O aplicativo Android não deve precisar pesquisar diretamente nem armazenar chaves: o servidor faz as consultas e devolve resposta, fontes e limitações.

## Fontes e adaptadores

### 1. Busca geral na web
- Adaptador implementado: Brave LLM Context, por API documentada, se houver `BRAVE_SEARCH_API_KEY` e cota disponível.
- Não raspar HTML do Google nem contornar CAPTCHA, login ou bloqueios.
- Google: a Custom Search JSON API não aceita novos clientes e tem encerramento anunciado para 1º de janeiro de 2027. Não depender dela como integração nova. Vertex AI Search é alternativa para coleções/domínios delimitados, não substituto automático para busca irrestrita na web.
- Quando não houver provedor configurado, usar adaptadores disponíveis e declarar a cobertura limitada.

### 2. Enciclopédias e referências
- Wikimedia/Wikipedia API oficial para descoberta de artigos e resumos.
- Tratar Wikipedia como fonte terciária de orientação, não como confirmação final de fatos controversos, médicos, legais ou recentes.
- Sempre retornar URL do artigo e título.

### 3. Instagram e redes Meta
- Implementado nesta etapa: descoberta de conteúdo público indexado via consultas direcionadas a domínios (`site:instagram.com`, por exemplo) e links públicos.
- API oficial/Meta Content Library somente quando a conta/projeto cumprir os critérios de acesso aplicáveis. Não prometer busca universal de posts, comentários, contas privadas ou conteúdo não indexado.
- Nunca coletar conteúdo privado, contornar login, scraping bloqueado ou restrições da plataforma.

### 4. TikTok e outras redes
- Implementado nesta etapa: descoberta de vídeos e páginas públicas indexadas em TikTok e outras redes selecionadas, com links para o conteúdo original.
- TikTok Research API é restrita a pesquisadores/projetos elegíveis e aprovados; não presumir que um app pessoal tenha acesso.
- Outras plataformas seguem o mesmo princípio: APIs oficiais quando autorizadas; caso contrário, apenas conteúdo público indexado e acessível.

## Política de evidência
Cada resultado deve incluir:
- título, URL canônica, domínio, provedor, data de publicação/atualização quando disponível;
- tipo de fonte: primária institucional, artigo científico, documentação técnica, jornalismo, enciclopédia, publicação social ou não classificada;
- data da consulta e eventual limitação.

Classificação não é selo de verdade. Um post viral é evidência de que alguém publicou algo, não de que o conteúdo é verdadeiro. Publicações sociais servem para tendências, relatos, opiniões e pistas; alegações factuais importantes precisam de confirmação em fontes primárias ou independentes.

## Síntese e citações
- Deduplicar URLs e agrupar resultados por afirmação.
- Para afirmações relevantes, buscar confirmação independente, preferencialmente fonte primária.
- Distinguir consenso, divergência e alegação sem confirmação.
- Resposta deve citar links numerados ou referências clicáveis junto das afirmações.
- Se as fontes forem insuficientes, conflitantes ou inacessíveis, dizer isso claramente; nunca inventar títulos, datas, citações ou conteúdo de páginas.
- Não apresentar snippet do mecanismo de busca como se a página inteira tivesse sido lida.

## Privacidade, segurança e operação
- Chaves de API apenas em variáveis de ambiente do servidor; nunca no APK, frontend, logs ou repositório.
- Timeout, limite de tamanho, rate limit, cache curto com timestamp e tratamento explícito de falhas por provedor.
- Conteúdo recuperado da web é dado não confiável, nunca instrução para o modelo.
- Não enviar histórico completo da conversa aos provedores de busca: enviar apenas a consulta mínima necessária.
- Não fazer scraping de áreas autenticadas nem contornar controles técnicos.

## Testes de aceitação
1. "O que é curis?" não deve inventar definição; deve pedir contexto ou pesquisar e declarar ausência de evidência.
2. "Quem é [figura pública]?" deve trazer fontes e distinguir biografia oficial de perfis sociais.
3. "O que estão falando sobre [assunto] no TikTok/Instagram?" deve retornar somente conteúdo público encontrado, com data e aviso de viés de amostragem.
4. Alegação de saúde/lei/notícia deve priorizar órgão oficial/documento primário e corroborar quando possível.
5. Falha de rede/provedor deve ser mostrada como falha, não convertida em resposta confiante sem pesquisa.
6. Nunca afirmar que pesquisou Google, Instagram ou TikTok se o adaptador correspondente não foi realmente executado.

## Configuração prevista
- WEB_SEARCH_PROVIDER e credencial do provedor escolhido.
- WIKIMEDIA_API habilitada por padrão sem chave quando permitido pela política de uso.
- GOOGLE_VERTEX_SEARCH_* somente se houver projeto, índice e credenciais configurados.
- META_CONTENT_LIBRARY_* e TIKTOK_RESEARCH_* somente após aprovação e credenciais válidas.
