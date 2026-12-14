export const handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Método não permitido.' }) };
  }
  const aiConfigured = Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
  const researchConfigured = Boolean(process.env.BRAVE_SEARCH_API_KEY);
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify({
      ok: true,
      service: 'darthy',
      provider: 'cloudflare-workers-ai',
      aiConfigured,
      researchConfigured,
      researchProviders: researchConfigured ? ['brave-llm-context', 'wikimedia'] : ['wikimedia'],
      model: process.env.CLOUDFLARE_AI_MODEL || '@cf/zai-org/glm-4.7-flash',
    }),
  };
};
