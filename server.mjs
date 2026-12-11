import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerChat } from './lib/assistant.mjs';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const publicRoot = path.join(projectRoot, 'public');
const publicPrefix = `${publicRoot}${path.sep}`;
const port = Number(process.env.PORT || 3000);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.mjs': 'text/javascript; charset=utf-8' };
const buckets = new Map();
const allowedAppOrigins = new Set(['https://localhost', 'http://localhost', 'capacitor://localhost']);

function applyAppCors(request, response) {
  const origin = request.headers.origin;
  if (origin && allowedAppOrigins.has(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    response.setHeader('Access-Control-Max-Age', '86400');
  }
}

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
    if (Buffer.byteLength(raw, 'utf8') > 12 * 1024 * 1024) { const error = new Error('Mensagem e anexos ultrapassam o limite total de 12 MB.'); error.statusCode = 413; throw error; }
  }
  try { return JSON.parse(raw || '{}'); }
  catch { const error = new Error('O corpo da requisição precisa ser um JSON válido.'); error.statusCode = 400; throw error; }
}

async function handleChat(request, response) {
  try {
    const body = await readJsonBody(request);
    if (!Array.isArray(body.messages)) return json(response, 400, { ok: false, error: 'Envie o histórico de mensagens no campo messages.' });
    const result = await answerChat(body.messages, { search: body.search === true, attachments: body.attachments || [] });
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

async function handleSpeech(request, response) {
  try {
    const body = await readJsonBody(request);
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 4000) return json(response, 400, { ok: false, error: 'O texto para leitura deve ter entre 1 e 4.000 caracteres.' });
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) return json(response, 503, { ok: false, error: 'A voz personalizada ainda não foi configurada no servidor.' });
    const voiceId = process.env.ELEVENLABS_VOICE_ID || 'HqIWCdUxvd9O75OiTzWa';
    const modelId = process.env.ELEVENLABS_MODEL_ID || 'eleven_v4';
    const speed = Number.isFinite(Number(body.speed)) ? Math.min(1.2, Math.max(0.7, Number(body.speed))) : 0.92;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const upstream = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(voiceId) + '?output_format=mp3_22050_32', {
        method: 'POST',
        headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text, model_id: modelId, language_code: 'pt',
          // Eleven v4 does not accept the legacy speed voice setting.
          ...(modelId === 'eleven_v4' ? {} : { voice_settings: { speed } }),
          apply_text_normalization: 'auto'
        }),
        signal: controller.signal
      });
      if (!upstream.ok) {
        const status = upstream.status === 429 ? 429 : upstream.status === 401 || upstream.status === 403 ? 503 : 502;
        return json(response, status, { ok: false, error: upstream.status === 429
          ? 'O limite de geração de voz foi atingido. Tente novamente mais tarde.'
          : upstream.status === 401 || upstream.status === 403
            ? 'A ElevenLabs recusou a chave de API ou não autorizou esta voz.'
            : 'A ElevenLabs não conseguiu gerar o áudio agora.' });
      }
      const audio = Buffer.from(await upstream.arrayBuffer());
      if (!audio.length || audio.length > 8 * 1024 * 1024) return json(response, 502, { ok: false, error: 'O serviço de voz retornou um áudio inválido.' });
      response.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': audio.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      response.end(audio);
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    const status = error.name === 'AbortError' ? 504 : error.statusCode || 502;
    return json(response, status, { ok: false, error: status === 504 ? 'A geração da voz demorou demais. Tente novamente.' : 'Não consegui gerar a voz personalizada.' });
  }
}

const server = http.createServer(async (request, response) => {
  applyAppCors(request, response);
  if (request.method === 'OPTIONS') {
    response.writeHead(204);
    response.end();
    return;
  }
  let requestPath;
  try { requestPath = decodeURIComponent((request.url || '/').split('?')[0]); }
  catch { return json(response, 400, { ok: false, error: 'URL inválida.' }); }

  if (requestPath === '/api/health' || requestPath === '/.netlify/functions/health') {
    if (request.method !== 'GET') return json(response, 405, { ok: false, error: 'Método não permitido.' });
    const configured = Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
    return json(response, 200, { ok: true, service: 'darthy', provider: 'cloudflare-workers-ai', aiConfigured: configured, ttsConfigured: Boolean(process.env.ELEVENLABS_API_KEY), webSearchConfigured: true, webSearchProvider: process.env.TAVILY_API_KEY ? 'tavily' : 'duckduckgo-html', model: process.env.CLOUDFLARE_AI_MODEL || '@cf/zai-org/glm-4.7-flash' });
  }
  if (requestPath === '/api/tts') {
    if (request.method !== 'POST') return json(response, 405, { ok: false, error: 'Método não permitido.' });
    const ip = request.socket.remoteAddress || 'unknown';
    if (rateLimited(ip)) return json(response, 429, { ok: false, error: 'Muitas solicitações em pouco tempo. Aguarde um minuto.' });
    return handleSpeech(request, response);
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
