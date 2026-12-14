# Reconstrução Android do D.A.R.T.H.Y.

## Objetivo

Manter a interface empacotada no APK para abrir sem depender do site remoto e usar o mesmo backend online quando houver conexão.

## Aplicativo Android

- Nome exibido: `D.A.R.T.H.Y.`
- Application ID: `com.pedroenzo.darthy`
- Capacitor: 8.0.0
- minSdk: 24 (Android 7.0 ou superior, sujeito a requisitos dos plugins)
- compileSdk / targetSdk: 36
- Interface: `public/`, empacotada no APK.
- Backend online de teste: `https://darthy-ai-preview.onrender.com`

O identificador novo permite instalar o app ao lado da versão antiga. Sem a chave de assinatura anterior, não é possível atualizar o pacote antigo in-place.

## Compatibilidade e distribuição

O workflow não aplica `abiFilters`: o Gradle gera um APK universal contendo todas as ABIs disponibilizadas pelas bibliotecas nativas incluídas. A validação confirma ao menos `arm64-v8a`; a lista real de ABIs aparece nos logs e pode variar conforme os plugins/dependências. O nome público do artefato é `Darthy-Android-Universal.apk`.

Universal significa Android, não iOS. iPhone/iPad exigem um aplicativo iOS próprio, compilado e assinado como IPA e distribuído por TestFlight/App Store. Não renomear APK para fazê-lo parecer compatível com iOS.

O APK universal tende a ser maior que um APK específico de arquitetura. A compatibilidade final depende também da versão do Android, dos recursos de hardware e das dependências nativas.

## Build automatizado

O workflow `.github/workflows/android.yml` instala Node.js 24, Java 21, Android SDK e Capacitor, executa testes, gera o projeto Android, sincroniza os arquivos, compila e verifica o APK. O artefato `Darthy-Android-Universal` é temporário no GitHub Actions e expira após 30 dias. Ele não é ainda um link público permanente de Release.

A build atual do workflow é debug, assinada com chave de debug gerada no CI. Antes de uma distribuição pública estável, será necessário configurar uma chave release persistente em GitHub Actions Secrets, compilar `assembleRelease`, validar assinatura e publicar o APK em uma GitHub Release.

## Arquitetura híbrida

- A interface local permite abrir o app sem acessar o Render.
- Com internet, o app chama o backend de prévia por HTTPS.
- Se a API falhar, o chat tenta o modelo local previamente baixado e depois o núcleo local leve.
- Alterações da interface exigem nova compilação do APK. Alterações no backend podem ser implantadas separadamente.
- O site hospedado continua sendo servido pelo Render.

## Voz e segurança

- A síntese nativa do Android é a alternativa local.
- A voz neural personalizada depende da API e das permissões de plano.
- Nenhuma chave de API deve ser embutida no APK ou frontend.
- Nunca versionar API keys, keystores ou senhas.
- Não substituir o APK antigo nem alterar produção sem autorização.

## iOS

iOS é uma entrega separada: requer projeto iOS, assinatura Apple e distribuição por TestFlight/App Store. O APK universal não instala em iPhone.
