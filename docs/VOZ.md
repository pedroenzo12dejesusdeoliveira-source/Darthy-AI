# Voz do D.A.R.T.H.Y.

## Implementação inicial

A interface oferece:
- Leitura individual das respostas pelo botão **Ouvir**.
- Opção de leitura automática de novas respostas.
- Seleção entre as vozes instaladas no Android/navegador.
- Controle de velocidade.
- Preferências guardadas localmente no dispositivo.

A síntese usa primeiro a API SpeechSynthesis do próprio navegador/dispositivo. Assim, a leitura funciona tanto online quanto offline, desde que o Android tenha uma voz pt-BR instalada e disponível sem rede. O timbre, a disponibilidade de vozes masculinas em português e a qualidade variam conforme o mecanismo de voz instalado. O app guarda a escolha e a velocidade localmente. O fallback remoto só é tentado se o aparelho não oferecer síntese local.

## Evolução para voz neural

A voz David da biblioteca ElevenLabs não está habilitada pela API gratuita usada neste projeto. Portanto, não afirmamos que essa voz está ativa. A voz do Android é a opção gratuita principal. Para ditado por voz, o navegador usa o serviço de reconhecimento de fala disponível no Android; para ditado sem internet, o usuário precisa baixar o idioma português no mecanismo de reconhecimento do aparelho, se ele oferecer essa opção. A disponibilidade varia por versão do Android e pelo provedor de voz instalado.
