# Voz do D.A.R.T.H.Y.

## Voz neural personalizada

A voz principal escolhida para o D.A.R.T.H.Y. é **Voz do Darthy**, salva no workspace ElevenLabs.

- Voice ID: `HqIWCdUxvd9O75OiTzWa`
- Modelo configurado: `eleven_v4`
- Uso: síntese neural online pelo endpoint protegido `/api/tts`.
- A chave da ElevenLabs fica somente nas variáveis de ambiente do Render, nunca no APK, no GitHub ou no chat.

Quando `ELEVENLABS_API_KEY` estiver configurada e houver conexão, o app usa essa voz nas respostas faladas e no botão de teste. O texto é enviado ao backend do D.A.R.T.H.Y., que chama a ElevenLabs e devolve o áudio ao aplicativo.

## Alternativa gratuita/offline

Sem internet, sem chave ou quando a API neural estiver indisponível, o aplicativo usa o mecanismo Text-to-Speech nativo do Android, por meio do plugin Capacitor Community.

A interface lista as vozes que o Android disponibiliza e permite abrir a configuração/instalação de dados de fala. Para uma voz em português funcionar offline, o pacote de voz pt-BR precisa estar instalado no aparelho.

## Controles

- Leitura individual das respostas pelo botão **Ouvir**.
- Leitura automática opcional.
- Voz neural do D.A.R.T.H.Y. como primeira opção online.
- Seleção de voz alternativa instalada no Android.
- Controle de velocidade.
- Preferências guardadas localmente no dispositivo.

## Ditado

O ditado depende do serviço de reconhecimento de fala disponível no Android/navegador. O reconhecimento offline depende de o aparelho oferecer e ter instalado o pacote correspondente.
