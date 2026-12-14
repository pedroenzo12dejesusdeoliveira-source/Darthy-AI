# D.A.R.T.H.Y.

Assistente pessoal digital com interface web, backend Node.js e Cloudflare Workers AI.

## Acessos e downloads

- **Android:** [Baixar o APK universal na última Release](https://github.com/pedroenzo12dejesusdeoliveira-source/Darthy-AI/releases/latest)
- **iPhone:** abra o [D.A.R.T.H.Y. no Safari](https://darthy-ai-preview.onrender.com), toque em Compartilhar e escolha **Adicionar à Tela de Início**. A versão iPhone é uma PWA instalável, não um APK nem um IPA nativo.
- **Qualquer navegador:** [Abrir D.A.R.T.H.Y.](https://darthy-ai-preview.onrender.com)

A Release deve conter o APK Android universal assinado e seu SHA-256. O link de iPhone aponta para a versão web instalável. Builds de teste do GitHub Actions não são downloads permanentes e não devem ser anunciados como versões estáveis.

## Recursos

- Conversa com o núcleo de IA Cloudflare Workers AI.
- Histórico de conversas salvo localmente no navegador.
- Leitura de respostas em voz alta e ditado, conforme suporte do dispositivo.
- Consulta opcional de clima e hora local com permissão de localização.
- Pesquisa multifonte em preparação: contexto web extraído para IA (Brave LLM Context, quando configurado) e Wikipédia via API Wikimedia.
- Fontes apresentadas com título, URL, provedor e classificação aproximada do tipo de fonte.

## Pesquisa e confiabilidade

A pesquisa geral usa `BRAVE_SEARCH_API_KEY` no servidor. A Wikipédia é consultada pela API pública da Wikimedia. Sem a chave do Brave, o sistema informa que a cobertura é limitada e não finge ter pesquisado toda a web.

Instagram, TikTok, YouTube, Reddit, X e outras redes podem aparecer nos resultados públicos indexados pelo mecanismo de busca. Isso não equivale a acesso universal às plataformas. APIs de pesquisa de Meta e TikTok exigem elegibilidade, aprovação e credenciais próprias. O D.A.R.T.H.Y. não deve acessar contas privadas, contornar login ou tratar uma publicação viral como prova de uma alegação.

Trechos de resultados não são leitura integral de páginas. Para fatos importantes, priorize documentos primários e confirmação independente. Quando a busca falhar ou não trouxer evidência suficiente, o assistente deve admitir a limitação.

## Desenvolvimento

- Requisitos: Node.js 20+
- Testes: `npm test`
- Servidor local: `npm start` (http://localhost:3000)

## Configuração no Render

Configure no ambiente do serviço, nunca no frontend nem no repositório:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_AI_MODEL` (opcional; padrão `@cf/zai-org/glm-4.7-flash`)
- `BRAVE_SEARCH_API_KEY` (opcional, recomendado para busca geral e descoberta social pública)

Consulte [IA gratuita](docs/IA-GRATUITA.md), [voz](docs/VOZ.md), [pesquisa multifonte](docs/PESQUISA-MULTIFONTE-1.3.0.md) e [distribuição móvel](docs/DISTRIBUICAO-MOBILE-1.3.0.md).

## PWA e privacidade

A PWA armazena apenas a interface estática em cache. A conversa com a IA e a pesquisa exigem conexão com o servidor. Localização e microfone só são solicitados após uma ação explícita do usuário.

## Segurança

Nunca coloque tokens, senhas ou arquivos de assinatura no repositório. Chaves de pesquisa e IA devem ficar em variáveis de ambiente do servidor. A chave de assinatura Android deve ser armazenada como segredo do GitHub Actions e nunca publicada no APK, nos logs ou no código-fonte.
