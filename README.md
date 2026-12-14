# D.A.R.T.H.Y.

Assistente pessoal com interface web, backend Node.js e núcleo de IA Cloudflare Workers AI.

## Acessos de prévia

- **Site de prévia:** https://darthy-ai-preview.onrender.com
- **Build Android universal (teste):** [Abrir as compilações no GitHub Actions](https://github.com/pedroenzo12dejesusdeoliveira-source/Darthy-AI/actions/workflows/android.yml)

O artefato de teste chama-se `Darthy-Android-Universal` e contém `Darthy-Android-Universal.apk` e o checksum SHA-256. Para baixar, abra a execução mais recente concluída com sucesso e selecione o artefato. O GitHub Actions mantém esse artefato por 30 dias; ele ainda não é uma Release pública permanente.

**Compatibilidade:** APK Android universal, sem filtro de ABI, incluindo as arquiteturas fornecidas pelas dependências nativas. A build verifica suporte ARM64. Android 7.0+ é o mínimo configurado, sujeito a compatibilidade dos plugins. O APK não instala em iPhone. iOS exige IPA e distribuição Apple separada.

## Recursos

- Conversa com núcleo de IA Cloudflare Workers AI.
- Núcleo local leve para funções básicas sem internet.
- Modelo generativo local opcional baixado sob demanda.
- Histórico salvo localmente.
- Voz nativa Android e integração de voz neural quando configurada.
- Clima, hora local e previsão com permissão de localização.
- Anexos multimodais conforme suporte do backend.

## Desenvolvimento

- Requisitos: Node.js 20+
- Testes: `npm test`
- Servidor local: `npm start` (http://localhost:3000)

## Android e publicação

Consulte [Reconstrução Android](docs/ANDROID-REBUILD.md). A build de CI é debug, não release. Para distribuição pública permanente será necessária assinatura release persistente e publicação do APK em GitHub Releases. Não coloque chaves privadas ou tokens no repositório.
