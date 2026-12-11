# Reconstrução Android do D.A.R.T.H.Y.

## Objetivo

Manter o APK independente do site remoto na inicialização, mas usar o mesmo backend online quando houver conexão. A interface é empacotada dentro do APK para permitir abertura offline.

## APK original

- Nome exibido: `Darthy IA`
- Versão identificada: `1.0.1`
- Application ID original: `com.webapp.darthyia.d8sj`
- Wrapper identificado: WebView/WebToAPK.
- O projeto-fonte original e a chave privada de assinatura anterior não estão disponíveis.

O APK original permanece preservado e não será sobrescrito.

## Nova base Android

- Nome: `D.A.R.T.H.Y.`
- Application ID: `com.pedroenzo.darthy`
- Capacitor: 8.0.0
- ABI: `arm64-v8a`
- minSdk: 24
- compileSdk / targetSdk: 36
- Interface: `public/`, empacotada no APK.
- Backend online do APK de teste: `https://darthy-ai-preview.onrender.com`.

O identificador novo permite instalar o aplicativo de teste ao lado do APK antigo. Sem a chave antiga, não é possível atualizar o pacote anterior in-place.

## Build automatizado

Última build de teste ARM64: [APK ARM64 (artefato GitHub Actions)](https://api.github.com/repos/pedroenzo12dejesusdeoliveira-source/Darthy-AI/actions/artifacts/16545358008/zip) · [execução e detalhes da build](https://github.com/pedroenzo12dejesusdeoliveira-source/Darthy-AI/actions/runs/48828185644). A build passou pelas etapas de compilação e verificação de pacote, SDK e assinatura. O artefato expira em 10/01/2027.


O workflow `.github/workflows/android.yml` instala Node.js 24, Java 21, Android SDK e Capacitor, copia o runtime local de Transformers.js, gera o projeto Android, aplica permissões, sincroniza os arquivos e compila um APK debug. O APK e o SHA-256 são publicados como artefatos do GitHub Actions por 30 dias.

O projeto Android é gerado de forma reproduzível pelo workflow. Ainda não há um APK release assinado nem publicação automática em uma loja.

## Arquitetura híbrida

- A tela e os arquivos essenciais são locais no APK, portanto o app pode abrir sem acessar o Render.
- Com internet e Cloudflare configurado, o app chama o backend de preview por HTTPS.
- Se a API falhar, o chat tenta o modelo local previamente baixado e depois o núcleo local leve.
- Alterações da interface exigem nova compilação do APK. O backend continua atualizável no Render sem reinstalar o app.
- O site hospedado continua sendo servido pelo Render e usa o mesmo código-fonte.

## Voz

- O fallback gratuito usa síntese de fala disponível no Android.
- A voz dinâmica David da biblioteca ElevenLabs permanece condicionada à API e às permissões de plano dessa voz.
- Nenhuma chave de API deve ser embutida no APK ou no frontend.

## Segurança e publicação

- Nunca versionar API keys, keystores ou senhas.
- A assinatura release futura pode usar uma chave nova, guardada como GitHub Actions secrets.
- Não remover nem substituir o APK original.
- Não alterar o antigo site Netlify.
- O PR continua em rascunho e não foi integrado à produção.
