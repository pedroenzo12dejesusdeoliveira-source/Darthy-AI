# Voz do D.A.R.T.H.Y.

## Implementação inicial

A interface oferece:
- Leitura individual das respostas pelo botão **Ouvir**.
- Opção de leitura automática de novas respostas.
- Seleção entre as vozes instaladas no Android/navegador.
- Controle de velocidade.
- Preferências guardadas localmente no dispositivo.

A síntese usa a API SpeechSynthesis do próprio navegador/dispositivo. O timbre, a disponibilidade de vozes masculinas em português e a qualidade variam conforme o mecanismo de voz instalado. O tom é configurado mais grave e a velocidade é ligeiramente reduzida, mas não há garantia de uma voz masculina grave em todos os aparelhos.

## Evolução para voz neural

A API antiga de Speech da OpenAI está marcada como obsoleta com desligamento em 6 de janeiro de 2027. Para uma integração neural nova, avaliar a Realtime API com credenciais efêmeras emitidas pelo servidor. Nunca expor a chave principal da OpenAI no navegador. A seleção final de voz deve ser testada em português brasileiro e divulgada como voz gerada por IA.
