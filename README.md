# D.A.R.T.H.Y.

Assistente pessoal web com interface estática, backend Node.js e Cloudflare Workers AI.

## Android

A pipeline gera um APK Android universal de teste, nomeado `Darthy-Android-Universal.apk`, e um checksum SHA-256. Para baixar, abra [as compilações Android no GitHub Actions](https://github.com/pedroenzo12dejesusdeoliveira-source/Darthy-AI/actions/workflows/android.yml), selecione a execução mais recente concluída com sucesso e baixe o artefato `Darthy-Android-Universal`.

O artefato expira após 30 dias e não é uma Release pública permanente. A build atual é debug. Compatibilidade universal significa as ABIs fornecidas pelas bibliotecas nativas, incluindo obrigatoriamente ARM64. O APK não instala em iPhone; iOS exige IPA e distribuição Apple separada.

Consulte [Reconstrução Android](docs/ANDROID-REBUILD.md).

## Desenvolvimento

- Requisitos: Node.js 20+
- Testes: `npm test`
- Servidor local: `npm start` (http://localhost:3000)

## Segurança

Nunca coloque tokens, senhas, keystores ou arquivos `.env` no repositório. Cadastre segredos apenas nas variáveis de ambiente do serviço de hospedagem.
