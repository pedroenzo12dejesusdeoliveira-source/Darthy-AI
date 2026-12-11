# Modo híbrido online/offline do D.A.R.T.H.Y.

## Como funciona

- O APK carrega a interface a partir dos arquivos empacotados localmente. A inicialização não depende do Render.
- Com o backend acessível e o Cloudflare Workers AI configurado, o chat usa o modelo online.
- Se a conexão ou o backend falhar, o chat tenta primeiro o modelo local baixado no aparelho e depois o núcleo local leve.
- O histórico e as anotações locais permanecem no armazenamento do navegador/WebView do dispositivo.
- A voz alternativa usa a síntese de fala disponível no Android. A voz dinâmica David da biblioteca ElevenLabs continua condicionada ao acesso de API da conta.

## Modelo de linguagem local

- Runtime: Transformers.js 3.8.1 com ONNX Runtime Web/WASM.
- Modelo: `onnx-community/Qwen2.5-0.5B-Instruct`, variante quantizada `q4f16`.
- Tamanho do arquivo de pesos: aproximadamente 483 MB.
- O download é opcional e iniciado pelo usuário no botão de IA offline. O aplicativo pede confirmação antes de consumir dados e espaço.
- Os arquivos do modelo e o runtime são armazenados em cache local para reutilização offline.
- A primeira resposta após abrir o modelo pode demorar; a velocidade e a memória disponível dependem do aparelho.
- A execução usa um thread WASM para priorizar compatibilidade em WebView Android.

## Núcleo local leve

Mesmo sem baixar o modelo, o app mantém funções locais simples: saudações, data/hora do aparelho, cálculos aritméticos seguros e anotações que podem ser salvas e recuperadas. Esse núcleo não é um LLM e não deve fingir que pesquisa na internet ou entende anexos complexos.

## Limitações offline

Sem conexão, não há pesquisa na web, Cloudflare Workers AI, análise remota de imagens/vídeos/documentos nem geração de voz ElevenLabs. A voz do Android é a alternativa local. A análise multimodal exige o serviço online.

## Validação pendente

- Instalar o APK no Samsung Galaxy A06.
- Confirmar que a interface abre em modo avião.
- Baixar o modelo com Wi-Fi e confirmar que os arquivos ficam em cache.
- Reiniciar o app em modo avião e testar várias mensagens com o modelo local.
- Medir tempo de resposta, RAM, aquecimento e armazenamento no A06.
- Confirmar retorno automático ao Cloudflare quando a conexão for restabelecida.

O teste automatizado valida o núcleo local leve e a sintaxe dos módulos. Não substitui o teste físico do modelo ONNX no Galaxy A06.
