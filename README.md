# D.A.R.T.H.Y.

Assistente pessoal web com interface estática, backend Node.js e Cloudflare Workers AI.

## Site e aplicativo Android

- **Site de prévia:** https://darthy-ai-preview.onrender.com
- **APK Android ARM64 (debug):** [Baixar o artefato APK ARM64](https://api.github.com/repos/pedroenzo12dejesusdeoliveira-source/Darthy-AI/actions/artifacts/16545358008/zip)
- **Detalhes da compilação:** https://github.com/pedroenzo12dejesusdeoliveira-source/Darthy-AI/actions/runs/48828185644

O APK passou pela compilação e verificação de pacote, SDK e assinatura. O download do GitHub Actions é um ZIP que contém o APK e expira em 10/01/2027. Esta é uma versão debug para testes.

## Recursos

- Conversa com o núcleo de IA Cloudflare Workers AI.
- Histórico de conversas salvo localmente no navegador.
- Leitura das respostas em voz alta e ditado por voz, conforme suporte do navegador.
- Consulta opcional de clima, hora local e previsão para amanhã com permissão de localização.
- Localização e microfone só são solicitados após uma ação do usuário.

## Desenvolvimento

- Requisitos: Node.js 20+
- Testes: `npm test`
- Servidor local: `npm start` (http://localhost:3000)

## Configuração no Render

Configure no ambiente do serviço, nunca no GitHub:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_AI_MODEL` (opcional; padrão `@cf/zai-org/glm-4.7-flash`)

Consulte [IA gratuita](docs/IA-GRATUITA.md) e [voz](docs/VOZ.md).

## Clima e privacidade

O clima usa Open-Meteo. A localização do navegador é solicitada somente quando a pessoa toca no botão de clima. A consulta inclui condições atuais e previsão diária, e a hora é formatada com o fuso horário retornado pela API. As coordenadas não são enviadas ao modelo de IA: o usuário pode escolher compartilhar apenas o resumo meteorológico com o D.A.R.T.H.Y.

O ditado depende da API de reconhecimento de voz do navegador. A leitura em voz alta usa a síntese de voz instalada no dispositivo. O acesso ao microfone é solicitado após tocar no botão de ditado ou gravação.

## Segurança

Nunca coloque tokens, senhas ou arquivos `.env` no repositório. Cadastre segredos apenas nas variáveis de ambiente do serviço de hospedagem. Antes de disponibilizar publicamente, revise o histórico Git e remova qualquer segredo que tenha sido commitado anteriormente.

## Aplicativo Android

O repositório agora contém a configuração inicial de reconstrução Android via Capacitor. Consulte [Reconstrução Android](docs/ANDROID-REBUILD.md). O workflow `.github/workflows/android.yml` gera um APK de teste como artefato do GitHub Actions. O APK original permanece independente e não é substituído.

O aplicativo Android usa o mesmo servidor Render do site; atualizações web publicadas nesse servidor aparecem no app sem uma nova instalação. Alterações nativas exigem uma nova compilação.
