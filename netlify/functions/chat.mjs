import { answerChat } from '../../lib/assistant.mjs';

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const buckets = new Map();

function json(statusCode, payload) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(payload),
  };
}

function isRateLimited(ip) {
  const now = Date.now();
  const current = buckets.get(ip);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    buckets.set(ip, { startedAt: now, count: 1 });
    if (buckets.size > 2_000) {
      for (const [key, value] of buckets) if (now - value.startedAt >= WINDOW_MS) buckets.delete(key);
    }
    return false;
  }
  current.count += 1;
  return current.count > MAX_REQUESTS_PER_WINDOW;
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Método não permitido.' });

  const ip = event.headers?.['x-nf-client-connection-ip']
    || event.headers?.['X-Nf-Client-Connection-Ip']
    || event.headers?.['x-forwarded-for']?.split(',')[0]?.trim()
    || 'unknown';
  if (isRateLimited(ip)) return json(429, { ok: false, error: 'Muitas mensagens em pouco tempo. Aguarde um minuto e tente novamente.' });

  try {
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || '', 'base64').toString('utf8')
      : (event.body || '');
    if (Buffer.byteLength(rawBody, 'utf8') > 100_000) return json(413, { ok: false, error: 'Mensagem muito grande.' });

    let body;
    try { body = JSON.parse(rawBody || '{}'); }
    catch { return json(400, { ok: false, error: 'O corpo da requisição precisa ser um JSON válido.' }); }
    if (!Array.isArray(body.messages)) return json(400, { ok: false, error: 'Envie o histórico de mensagens no campo messages.' });

    const result = await answerChat(body.messages, { search: body.search === true });
    return json(200, { ok: true, ...result });
  } catch (error) {
    console.error('D.A.R.T.H.Y. Netlify function:', error.message);
    const statusCode = error.statusCode || 502;
    const safeMessage = statusCode === 503
      ? error.message
      : statusCode === 429
        ? 'A API atingiu um limite temporário. Aguarde um pouco e tente novamente.'
        : statusCode === 400
          ? error.message
          : 'Não consegui alcançar o núcleo de IA. Confira a configuração e tente novamente.';
    return json(statusCode, { ok: false, error: safeMessage });
  }
};
