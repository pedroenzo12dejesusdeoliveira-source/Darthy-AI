# Plano de reconstrução Android do D.A.R.T.H.Y.

## Objetivo

Transformar o APK existente na referência funcional e visual para um projeto Android/Capacitor versionado junto ao código do D.A.R.T.H.Y., mantendo o site e o aplicativo ligados ao mesmo backend.

## Estado confirmado

- O repositório web atual tem backend Node.js e frontend em `public/`.
- O site principal do app está hospedado em Render: `https://darthy-ai-5sas.onrender.com`.
- O APK enviado é o único artefato Android disponível; o projeto-fonte original não foi fornecido.
- O repositório ainda não contém `android/`, `capacitor.config.*` nem configuração de build Android.

## Estratégia

1. Preservar o APK enviado como referência e não substituir o aplicativo instalado até validar uma nova compilação.
2. Identificar no APK original o applicationId, versão, certificado de assinatura, permissões, ícone e configuração do WebView.
3. Criar o projeto Capacitor/Android no mesmo repositório, preservando o applicationId e a identidade visual quando tecnicamente possível.
4. Manter o app conectado ao backend compartilhado, evitando duplicar a lógica de IA.
5. Implementar voz ElevenLabs no backend com chave guardada apenas em variável de ambiente; o áudio de apresentação será um asset versionado no projeto e a voz dinâmica será servida por endpoint autenticado/limitado.
6. Adicionar workflow GitHub Actions para testes web, build Android e publicação de artefatos APK. A distribuição automática será habilitada somente depois de configurar assinatura Android segura (keystore e senhas como GitHub Actions secrets).
7. Validar instalação e atualização no dispositivo antes de publicar releases.

## Bloqueios antes do primeiro APK substituto

- Confirmar o applicationId e o certificado de assinatura do APK original. Sem o mesmo applicationId e a mesma chave de assinatura, o Android não permitirá atualizar o app existente por cima; será necessário instalar como outro aplicativo.
- Confirmar os recursos visuais originais que devem ser preservados.
- A integração ElevenLabs ainda depende de `ELEVENLABS_API_KEY` no Render e da incorporação do MP3 de apresentação ao repositório. O MP3 enviado ainda não foi processado nem incorporado.

## Política de publicação

- Alterações no backend/frontend: deploy automático do site/servidor via Render, que também atualiza o conteúdo carregado pelo app quando ele usa o mesmo endereço remoto.
- Alterações nativas: build Android pelo GitHub Actions e publicação de um novo APK assinado.
- Nunca incluir API keys, keystore ou senhas no Git.
- Não alterar o antigo site Netlify.
