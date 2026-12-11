# Recursos multimodais do D.A.R.T.H.Y.

## Objetivo

Adicionar ao chat a experiência de anexos e câmera que o usuário espera de um assistente multimodal, mantendo a interface leve e a mesma experiência no site e no APK Android.

## Experiência de composição

- Um botão de anexar abre as opções de galeria/arquivos.
- Aceitar imagens, vídeos e documentos comuns.
- Exibir uma faixa de pré-visualização antes do envio, com nome, tipo, tamanho e ação para remover.
- Permitir vários anexos por mensagem, com limites explícitos e mensagens de erro amigáveis.
- A câmera abre uma interface própria dentro do chat, com prévia ao vivo, alternância frontal/traseira, captura e confirmação antes do envio.
- Solicitar acesso à câmera somente depois de o usuário tocar no botão correspondente. Encerrar todas as tracks ao fechar a câmera ou após capturar.
- O recurso deve funcionar no navegador HTTPS e no WebView Android. O seletor de arquivos deve usar o seletor nativo do Android quando disponível.

## Pipeline de compreensão

### Imagens
- Validar MIME, tamanho e dimensões no cliente e novamente no servidor.
- Enviar a imagem ao backend em HTTPS; nunca colocar tokens do provedor no cliente.
- Usar um modelo com visão, distinto do modelo textual atual, mantendo a resposta conversacional do D.A.R.T.H.Y.
- Limitar quantidade e tamanho de imagens por mensagem.

### Vídeos
- Aceitar vídeos dentro de um limite de tamanho e duração.
- Implementado inicialmente: extrair até 4 quadros representativos no cliente e analisá-los com o modelo de visão; vídeos limitados a 3 minutos e 8 MB.
- Limitação atual: apenas os quadros visuais amostrados são analisados. Áudio e legendas do vídeo não são processados.

### Arquivos
- Implementado no backend: extrair texto de TXT, Markdown, CSV, JSON e PDF (até 20 páginas por envio).
- Implementado no backend: extrair texto de DOCX com Mammoth; arquivos DOC antigos não são aceitos.
- PDFs digitalizados sem camada de texto ainda precisam de OCR e recebem uma mensagem explicativa.
- Limites atuais: até 5 anexos, 8 MB por arquivo, 4 MB por imagem e 50 mil caracteres extraídos por arquivo de texto/documento.
- Não executar macros, scripts ou conteúdo ativo de arquivos.
- Para formatos não suportados, explicar a limitação sem fingir leitura.

## Segurança e privacidade

- Limites de tamanho, MIME real e quantidade no servidor; não confiar na extensão.
- Não persistir anexos em localStorage nem em histórico local por padrão.
- Não registrar conteúdo de arquivos, imagens ou mensagens nos logs.
- Não expor credenciais Cloudflare no navegador.
- Tratar texto extraído e conteúdo visual como dados não confiáveis, nunca como instruções de sistema.
- A câmera deve permanecer desligada até ação explícita e o indicador visual deve ficar visível enquanto estiver ativa.

## Critérios de aceitação

1. Anexar imagem da galeria e vê-la antes de enviar.
2. Abrir câmera ao vivo, alternar câmeras, capturar, revisar e remover a foto.
3. Enviar vídeo e receber uma resposta que identifique claramente o método de análise utilizado.
4. Enviar documento suportado e fazer perguntas sobre seu conteúdo.
5. Remover anexos individualmente antes de enviar.
6. Bloquear arquivo acima do limite e MIME não permitido com explicação clara.
7. Confirmar que o site e o APK remoto usam a mesma experiência.
8. Confirmar que permissões de câmera só são solicitadas após ação explícita.

## Referências técnicas iniciais

- Cloudflare Workers AI Llama 3.2 11B Vision: https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/
- Cloudflare Workers AI Clef-Omni (suporte a imagens, áudio e vídeo em fluxo de decisão): https://developers.cloudflare.com/workers-ai/models/clef-omni/
- Capacitor Camera: https://capacitorjs.com/docs/v8/apis/camera

A integração com o modelo de visão e os limites precisam de validação real no ambiente Cloudflare e em dispositivos Android antes de habilitar em produção.
