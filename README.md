# D.A.R.T.H.Y.

Assistente pessoal web com interface estática, backend Node.js e Cloudflare Workers AI.

## Acessos da versão de prévia

- **Site de prévia:** https://darthy-ai-preview.onrender.com
- **APK Android ARM64 (debug):** [Abrir a compilação e baixar o artefato APK](https://github.com/pedroenzo12dejesusdeoliveira-source/Darthy-AI/actions/workflows/android.yml)
- **Página da compilação e artefatos:** https://github.com/pedroenzo12dejesusdeoliveira-source/Darthy-AI/actions/workflows/android.yml

O APK é uma compilação debug ARM64. Como este repositório é privado, entre no GitHub com acesso ao repositório, abra a execução mais recente com resultado verde e baixe o artefato `darthy-android-arm64-v8a-debug` na seção Artifacts. O artefato expira em 10/01/2027. É uma build de testes, não uma versão release de loja.

## Recursos

- Conversa com o núcleo de IA Cloudflare Workers AI.
- Núcleo local leve para funções básicas sem internet.
- Modelo generativo local opcional Qwen2.5-0.5B-Instruct, baixado sob demanda no aparelho.
- Runtime Transformers.js empacotado com ONNX Runtime WebAssembly para evitar imports de dependências ausentes no WebView Android.
- Histórico de conversas salvo localmente no navegador.
- Voz neural personalizada **Voz do Darthy** via ElevenLabs quando a chave de API estiver configurada; Text-to-Speech nativo do Android como alternativa offline; ditado conforme o serviço de reconhecimento do Android/navegador.
- Consulta opcional de clima, hora local e previsão para amanhã com permissão de localização.
- Anexos de imagens, vídeos e documentos no modo online.

## Desenvolvimento

- Requisitos: Node.js 20+
- Testes: `npm test`
- Servidor local: `npm start` (http://localhost:3000)

## Configuração no Render

Configure no ambiente do serviço, nunca no GitHub:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_AI_MODEL` (modelo de texto; padrão `@cf/zai-org/glm-4.7-flash`)
- `CLOUDFLARE_VISION_MODEL` (modelo de visão; padrão `@cf/meta/llama-3.2-11b-vision-instruct`)
- `ELEVENLABS_API_KEY` (chave secreta da API de voz)
- `ELEVENLABS_VOICE_ID` (padrão: `HqIWCdUxvd9O75OiTzWa`, Voz do Darthy)
- `ELEVENLABS_MODEL_ID` (padrão: `eleven_v4`)

Na prévia, `CLOUDFLARE_API_TOKEN` já está cadastrado. Para ativar a voz neural personalizada, falta cadastrar `ELEVENLABS_API_KEY` diretamente nas variáveis do Render. Nunca publique segredos no repositório, no APK ou no chat.

Consulte [IA gratuita](docs/IA-GRATUITA.md), [modo híbrido online/offline](docs/OFFLINE-MODE.md) e [voz](docs/VOZ.md).

## Clima e privacidade

O clima usa Open-Meteo. A localização do navegador é solicitada somente quando a pessoa toca no botão de clima. A consulta inclui condições atuais e previsão diária, e a hora é formatada com o fuso horário retornado pela API. As coordenadas não são enviadas ao modelo de IA: o usuário pode escolher compartilhar apenas o resumo meteorológico com o D.A.R.T.H.Y.

O ditado depende da API de reconhecimento de voz do navegador/Android e pode exigir pacote de reconhecimento offline instalado no sistema. A leitura em voz alta prioriza a voz neural personalizada Voz do Darthy quando a API ElevenLabs está configurada e disponível; em caso contrário, usa a síntese local do dispositivo. O acesso ao microfone é solicitado após tocar no botão de ditado ou gravação.

## Segurança

Nunca coloque tokens, senhas ou arquivos `.env` no repositório. Cadastre segredos apenas nas variáveis de ambiente do serviço de hospedagem. Antes de disponibilizar publicamente, revise o histórico Git e remova qualquer segredo que tenha sido commitado anteriormente.

## Aplicativo Android

O aplicativo Android usa uma interface empacotada no APK para abrir sem depender do Render. Quando há internet, ele chama o backend da prévia; quando a API falha ou não há conexão, tenta o modelo local previamente baixado e depois o núcleo local leve. Alterações da interface exigem nova compilação do APK. Consulte [Reconstrução Android](docs/ANDROID-REBUILD.md).

O identificador Android novo é `com.pedroenzo.darthy`, permitindo instalar a build de teste ao lado do APK antigo. O APK antigo não é sobrescrito. A compilação atual é debug e usa assinatura de teste; uma atualização estável futura exige uma chave de release persistente.
