# D.A.R.T.H.Y. 1.1.1 - OpenAI + Netlify

Esta versão mantém a interface do protótipo, separa os arquivos públicos do servidor e adiciona validações, limites básicos e testes automatizados.

## Estrutura
- `public/`: somente arquivos entregues ao navegador.
- `lib/assistant.mjs`: integração com a OpenAI Responses API.
- `netlify/functions/`: endpoints `chat` e `health`.
- `server.mjs`: servidor local simples para testes sem Netlify.
- `test/`: testes automatizados com o test runner nativo do Node.js.

## Configuração segura
1. Crie uma chave de API na OpenAI Platform.
2. No Netlify, abra **Site configuration → Environment variables**.
3. Cadastre `OPENAI_API_KEY` com a chave secreta. Não coloque a chave em `public/`, no APK, no GitHub ou em mensagens.
4. Opcionalmente, cadastre `OPENAI_MODEL`. O padrão é `gpt-6.2-astra`; use um modelo habilitado no seu projeto e confira os custos na plataforma.
5. Faça um deploy de teste, sem substituir o site antigo.

A função `/.netlify/functions/health` informa `aiConfigured: true` quando a variável existe, mas nunca revela seu valor.

## Teste local
Requisitos: Node.js 20 ou superior.

```bash
npm test
npm start
```

O servidor local abre em `http://localhost:3000`. Para testar o ambiente Netlify localmente, configure `OPENAI_API_KEY` no ambiente e execute:

```bash
npx netlify-cli dev
```

## Proteções e limites conhecidos
- A chave da OpenAI fica somente no ambiente do servidor.
- O histórico é salvo no armazenamento local do navegador e enviado à API quando uma mensagem é enviada.
- Erros de envio são exibidos como avisos e não entram no histórico enviado ao modelo.
- As funções aplicam limite básico de 20 requisições por minuto por IP por instância. Como funções serverless podem escalar para várias instâncias, isso é uma proteção inicial, não um sistema completo contra abuso. Antes de divulgar publicamente, adicione autenticação e proteção persistente/na borda.
- A pesquisa auxiliar usa a API Instant Answer do DuckDuckGo e pode retornar poucos resultados ou nenhum. As fontes, quando encontradas, aparecem como links auxiliares, não como garantia de cobertura completa.
- Ditado depende do suporte do navegador. A gravação de áudio baixa um arquivo local e não faz transcrição automática.
- Conversas não são sincronizadas entre aparelhos.

## Publicação
Conecte este repositório a um **novo site** no Netlify ou use um deploy de preview. Teste a página inicial, `/.netlify/functions/health` e uma conversa. Só depois de validar, decida se deseja apontar um domínio. O site antigo não é alterado por este pacote.
