# Reconstrução Android do D.A.R.T.H.Y.

## Aplicativo Android

- Nome exibido: `D.A.R.T.H.Y.`
- Application ID: `com.pedroenzo.darthy`
- Capacitor: 9.1.1
- Interface web: `public/`
- Backend de prévia: verificar configuração atual do projeto/ambiente Render.

## Compatibilidade e distribuição

O workflow não aplica `abiFilters`: o Gradle empacota as ABIs fornecidas pelas bibliotecas nativas incluídas. A validação exige ao menos `arm64-v8a` e registra as demais ABIs disponíveis. O arquivo de download recebe o nome `Darthy-Android-Universal.apk`.

Universal significa Android, não iOS. iPhone/iPad precisam de um app iOS próprio, compilado e assinado como IPA e distribuído por TestFlight/App Store. Um APK não instala em iPhone.

A compatibilidade também depende da versão do Android, dos recursos do aparelho e dos plugins nativos. Um APK universal tende a ser maior que um APK de arquitetura única.

## Build automatizado

O workflow `.github/workflows/android.yml` gera o projeto Capacitor, sincroniza a interface, compila um APK debug, verifica a assinatura e o package ID, registra as ABIs e publica o artefato `Darthy-Android-Universal` por 30 dias no GitHub Actions.

Esse artefato ainda não é uma Release pública permanente. A build é debug. Para distribuição estável será necessária uma chave de assinatura release persistente guardada em GitHub Actions Secrets, uma compilação `assembleRelease`, testes em aparelhos reais e publicação em GitHub Releases.

## Segurança

- Nunca versionar tokens, keystores ou senhas.
- Não embutir chaves de API no APK ou frontend.
- Não substituir o APK antigo nem alterar produção sem autorização.

## iOS

iOS é uma entrega separada e requer projeto iOS, assinatura Apple e distribuição por TestFlight/App Store.
