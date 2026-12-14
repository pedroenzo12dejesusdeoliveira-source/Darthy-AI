# Distribuição móvel do D.A.R.T.H.Y. 1.3.0

## Android
A distribuição pretendida é um único APK universal. O pipeline verifica a assinatura, o identificador de pacote, a integridade ZIP e as bibliotecas nativas incluídas. Se não houver bibliotecas nativas, o APK é ABI-neutro; se houver, todas as ABIs empacotadas são listadas e a presença de ARM64 é exigida.

O pipeline de testes publica somente um artefato temporário do Actions. Uma Release estável exige assinatura de release persistente. O segredo `DARTHY_ANDROID_KEYSTORE_BASE64`, além de `DARTHY_KEYSTORE_PASSWORD`, `DARTHY_KEY_ALIAS` e `DARTHY_KEY_PASSWORD`, deve ser cadastrado em GitHub → Settings → Secrets and variables → Actions. A chave privada nunca deve ser enviada pelo chat nem commitada no repositório.

Quando um tag `v*` é enviado e os segredos estão configurados, o workflow cria uma Release em rascunho, anexando o APK universal assinado e seu SHA-256. O rascunho precisa ser revisado e publicado pelo proprietário.

## iPhone
Não existe APK para iPhone. A opção desta etapa é uma Progressive Web App (PWA), com ícone PNG de 180×180 para a Tela de Início, aberta no Safari e adicionada à Tela de Início:
1. Abra https://darthy-ai-preview.onrender.com no Safari.
2. Toque em Compartilhar.
3. Escolha Adicionar à Tela de Início.
4. Ative Abrir como App, se a opção aparecer, e confirme.

Isso instala um atalho com apresentação de aplicativo. O ícone e os metadados da PWA são preparados no projeto, mas a instalação ainda depende de o endereço público estar atualizado e servido por HTTPS. Não é um IPA nativo nem substitui uma publicação futura na App Store/TestFlight.

## Navegador
O acesso web continua disponível em https://darthy-ai-preview.onrender.com. O cache offline guarda apenas a interface; IA e pesquisa precisam de internet.

## Links na GitHub Release
Quando a chave de assinatura de produção estiver configurada e um tag de versão for criado, o workflow prepara uma Release em rascunho com o APK universal assinado e seu SHA-256. O texto da Release apresenta primeiro Android, depois a PWA para iPhone e, por último, o acesso pelo navegador. A Release permanece como rascunho até revisão e publicação manual.

## Estado do endereço público
O serviço Render de preview ainda acompanha outra branch do repositório. Portanto, o endereço de preview não deve ser divulgado como D.A.R.T.H.Y. 1.3.0 até que a branch correta seja conectada e o deploy seja autorizado. Nenhum deploy foi executado nesta etapa.
