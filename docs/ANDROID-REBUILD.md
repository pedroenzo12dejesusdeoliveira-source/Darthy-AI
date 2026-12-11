# Reconstrução Android do D.A.R.T.H.Y.

## Objetivo

Manter o APK como plataforma principal de evolução, com o site e o app compartilhando o mesmo backend e a mesma interface hospedada.

## Inspeção do APK original

O APK fornecido foi inspecionado como arquivo Android. Os metadados identificáveis no manifesto incluem:

- Nome exibido: `Darthy IA`
- Versão: `1.0.1`
- Application ID original: `com.webapp.darthyia.d8sj`
- Wrapper: classes `com.webtoapk.template`, indicando um empacotador WebView/WebToAPK, não Capacitor.
- O pacote contém recursos de launcher e uma configuração em `assets/config.json`, mas esse arquivo está codificado e não foi tratado como fonte editável do projeto.

O usuário não possui o projeto-fonte original nem a chave privada de assinatura. O APK original deve permanecer preservado e não será sobrescrito.

## Nova base Android

A nova base usa Capacitor 9.1.1 e um application ID separado:

- Nome: `D.A.R.T.H.Y.`
- Application ID novo: `com.pedroenzo.darthy`
- Origem remota: `https://darthy-ai-5sas.onrender.com`
- Fallback local: `public/offline.html`
- Permissões declaradas no manifesto gerado: internet, microfone e localização aproximada/precisa.

O identificador é intencionalmente diferente do APK original. Como a chave de assinatura anterior não está disponível, o Android não aceitará uma atualização in-place do pacote antigo. O novo APK será instalado em paralelo.

## Build automatizado

O workflow `.github/workflows/android.yml`:

1. Executa em pushes e pull requests para `main), ou manualmente.
2. Usa Node.js 24, Java 21 e Android SDK.
3. Instala Capacitor 9.1.1.
4. Gera o projeto Android com `npx cap add android`.
5. Aplica permissões nativas e sincroniza a aplicação web.
6. Compila um APK debug e publica-o como artefato da execução do GitHub Actions por 30 dias.

O projeto Android é gerado de forma reproduzível pelo workflow. Ainda não há um APK release assinado nem publicação automática em uma loja.

## Sincronização site/app

O app carrega o mesmo endereço HTTPS do Render. Assim, atualizações do frontend e do backend publicadas no Render ficam disponíveis no app sem recompilar o APK. Alterações nativas, como plugins, permissões, ícones, notificações ou código Kotlin, exigem uma nova compilação Android.

## Voz ElevenLabs

A integração de voz permanece pendente:

- A variável `ELEVENLABS_API_KEY` precisa estar configurada no Render.
- O MP3 de apresentação enviado ainda precisa ser incorporado como asset e testado.
- A voz dinâmica deve ser servida pelo backend, sem expor a chave ElevenLabs no cliente.
- O leitor nativo/browser continuará como fallback se a API de voz falhar.

## Segurança e publicação

- Nunca versionar API keys, keystores ou senhas.
- A assinatura release futura deverá usar uma chave nova, guardada como GitHub Actions secrets.
- Não remover nem substituir o APK original.
- Não alterar o antigo site Netlify.
