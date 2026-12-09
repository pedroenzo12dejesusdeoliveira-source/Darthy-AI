# Nota de migração: OpenAI e Netlify

Este documento descrevia a configuração antiga do protótipo D.A.R.T.H.Y. com OpenAI e Netlify Functions.

A implantação atual utiliza **Node.js no Render** e **Cloudflare Workers AI**. Não siga as instruções antigas deste documento para configurar a versão atual.

Consulte:
- [README](README.md) para iniciar o projeto.
- [Configuração do núcleo gratuito](docs/IA-GRATUITA.md) para as variáveis do Cloudflare no Render.
- [Documentação de voz](docs/VOZ.md) para leitura em voz alta e ditado.

As chaves de API devem permanecer exclusivamente nas variáveis de ambiente do servidor. Nunca publique tokens ou senhas no GitHub.