import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerChat } from './lib/assistant.mjs';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const publicRoot = path.join(projectRoot, 'public');
const publicPrefix = `${publicRoot}${path.sep}`;
const port = Number(process.env.PORT || 3000);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json; charset=utf-8' };
const buckets = new Map();

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

function rateLimited(ip) {
  const now = Date.now();
  let bucket = buckets.get(ip);
  if (!bucket || now - bucket.startedAt >= 60_000) { bucket = { startedAt: now, count: 0 }; buckets.set(ip, bucket); }
  bucket.count += 1;
  if (buckets.size > 2_000) for (const [key, value] of buckets) if (now - value.startedAt >= 60_000) buckets.delete(key);
  return bucket.count > 20;
}

async function readJsonBody(request) {
  let raw = '';
  for await (const chunk of request) {
    raw += chunk;
    if (Buffer.byteLength(raw, 'utf8') > 100_000) { const error = new Error('Mensagem muito grande.'); error.statusCode = 413; throw error; }
  }
  try { return JSON.parse(raw || '{}'); }
  catch { const error = new Error('O corpo da requisição precisa ser um JSON válido.'); error.statusCode = 400; throw error; }
}

async function handleChat(request, response) {
  try {
    const body = await readJsonBody(request);
    if (!Array.isArray(body.messages)) return json(response, 400, { ok: false, error: 'Envie o histórico de mensagens no campo messages.' });
    const result = await answerChat(body.messages, { search: body.search === true });
    return json(response, 200, { ok: true, ...result });
  } catch (error) {
    // Nunca registrar mensagens brutas da API: elas podem conter identificadores ou segredos.
    console.error('D.A.R.T.H.Y. chat error:', {
      statusCode: Number.isInteger(error.statusCode) ? error.statusCode : 502,
      code: typeof error.code === 'string' ? error.code.slice(0, 80) : 'internal_error',
    });
    const status = error.statusCode || 502;
    const publicMessage = error.publicMessage
      || (status === 503 || status === 400 || status === 413 ? error.message
        : status === 429 ? 'O limite gratuito de solicitações foi atingido. Aguarde um pouco e tente novamente.'
        : status === 504 ? 'A conexão com a IA demorou demais. Tente novamente.'
        : 'Não consegui concluir a resposta. Verifique a configuração do servidor.');
    return json(response, status, { ok: false, error: publicMessage });
  }
}

const server = http.createServer(async (request, response) => {
  let requestPath;
  try { requestPath = decodeURIComponent((request.url || '/').split('?')[0]); }
  catch { return json(response, 400, { ok: false, error: 'URL inválida.' }); }

  if (requestPath === '/api/health' || requestPath === '/.netlify/functions/health') {
    if (request.method !== 'GET') return json(response, 405, { ok: false, error: 'Método não permitido.' });
    const configured = Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
    const researchConfigured = Boolean(process.env.BRAVE_SEARCH_API_KEY);
    return json(response, 200, { ok: true, service: 'darthy', provider: 'cloudflare-workers-ai', aiConfigured: configured, researchConfigured, researchProviders: researchConfigured ? ['brave-llm-context-web', 'brave-public-social-index', 'wikimedia'] : ['wikimedia'], model: process.env.CLOUDFLARE_AI_MODEL || '@cf/zai-org/glm-4.7-flash' });
  }
  if (requestPath === '/api/chat' || requestPath === '/.netlify/functions/chat') {
    if (request.method !== 'POST') return json(response, 405, { ok: false, error: 'Método não permitido.' });
    const ip = request.socket.remoteAddress || 'unknown';
    if (rateLimited(ip)) return json(response, 429, { ok: false, error: 'Muitas mensagens em pouco tempo. Aguarde um minuto e tente novamente.' });
    return handleChat(request, response);
  }
  if (requestPath.startsWith('/api/') || requestPath.startsWith('/.netlify/functions/')) return json(response, 404, { ok: false, error: 'API route not found' });

  const safePath = requestPath === '/' ? '/index.html' : requestPath;
  const filePath = path.resolve(publicRoot, `.${safePath}`);
  if (filePath !== publicRoot && !filePath.startsWith(publicPrefix)) { response.writeHead(403); response.end('Forbidden'); return; }
  try {
    const content = await readFile(filePath);
    response.writeHead(200, { 'Content-Type': types[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    response.end(content);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  }
});

server.listen(port, '0.0.0.0', () => console.log(`D.A.R.T.H.Y. listening on http://localhost:${port}`));
