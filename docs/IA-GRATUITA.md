# Núcleo de IA gratuito do D.A.R.T.H.Y.

O backend usa Cloudflare Workers AI pela REST API. O cérebro local do Android é independente e não precisa de chave de API.

## Variáveis no Render

- `CLOUDFLARE_ACCOUNT_ID`: ID da conta Cloudflare.
- `CLOUDFLARE_API_TOKEN`: token privado com permissão **Workers AI Write** na conta correta.
- `CLOUDFLARE_AI_MODEL`: modelo de texto; padrão `@cf/zai-org/glm-4.7-flash`.
- `CLOUDFLARE_VISION_MODEL`: modelo de visão; padrão `@cf/meta/llama-3.2-11b-vision-instruct`.

Na prévia, o Account ID e os dois modelos já foram cadastrados no Render. Falta somente cadastrar o token privado em `CLOUDFLARE_API_TOKEN`. A conexão administrativa usada para preparar o projeto não tem permissão OAuth para criar tokens de API, então essa etapa precisa ser feita pelo titular no painel Cloudflare.

## Criar o token com segurança

1. Entre no painel Cloudflare da conta usada pelo D.A.R.T.H.Y.
2. Abra **My Profile → API Tokens → Create Token**.
3. Use o modelo **Workers AI** se ele estiver disponível, ou crie um token personalizado com a permissão **Account → Workers AI → Write**, limitado somente à conta do D.A.R.T.H.Y.
4. Não conceda permissões globais ou de edição de outros produtos.
5. Copie o token uma única vez e cadastre-o diretamente no Render, no serviço `darthy-ai-preview`, como `CLOUDFLARE_API_TOKEN`.
6. Não envie o token pelo chat, não o coloque no GitHub e não o embuta no APK.

O serviço de prévia já tem o Account ID e os nomes dos modelos configurados. Depois que o token for salvo no Render, será necessário aguardar o deploy terminar e conferir `/api/health` para verificar `aiConfigured: true`.

## Cota e limitações

Workers AI oferece uma cota gratuita diária de 10.000 Neurons na modalidade gratuita, compartilhada pela conta Cloudflare. A cota renova às 00:00 UTC. Ao atingir o limite, novas inferências podem falhar até a renovação. Não há garantia de uso ilimitado nem de gratuidade permanente; confira a página de cobrança da conta antes de habilitar uso além da cota gratuita.

O modelo online escolhido é `@cf/zai-org/glm-4.7-flash`. O modelo de visão é `@cf/meta/llama-3.2-11b-vision-instruct`. A pesquisa auxiliar usa DuckDuckGo sem chave e pode não retornar resultados para todas as consultas.
