# Núcleo de IA gratuito do D.A.R.T.H.Y.

O backend usa Cloudflare Workers AI pela REST API e não depende de créditos da OpenAI.

## Variáveis no Render

- `CLOUDFLARE_ACCOUNT_ID`: ID da conta Cloudflare.
- `CLOUDFLARE_API_TOKEN`: token privado com permissões Workers AI Read e Workers AI Edit.
- `CLOUDFLARE_AI_MODEL`: opcional; padrão `@cf/meta/llama-3.2-3b-instruct`.

O token deve ficar somente no Render. Não o envie por chat nem o coloque no GitHub.

## Configuração

1. Entre no painel Cloudflare e abra Workers AI.
2. Selecione Use REST API e crie um Workers AI API Token.
3. Copie o Account ID.
4. No Render, adicione as variáveis acima.
5. Não ative um plano pago ou recarga automática se quiser manter o uso sem cobrança.

## Cota e limitações

Workers AI oferece 10.000 Neurons por dia no plano gratuito. A cota renova às 00:00 UTC e é compartilhada pela conta Cloudflare. Ao atingir o limite, novas inferências falham até a renovação. Não há garantia de uso ilimitado nem de gratuidade permanente.

O modelo gratuito pode ter qualidade, velocidade e janela de contexto diferentes da API paga anterior. A pesquisa auxiliar usa DuckDuckGo Instant Answer e pode não retornar resultados para todas as consultas.
