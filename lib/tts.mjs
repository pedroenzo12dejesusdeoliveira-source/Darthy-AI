const DEFAULT_VOICE_ID = 'cCYjmrGZaI86GUJ7F2Nn';
const MODEL_ID = 'eleven_multilingual_v2';
const MAX_TEXT_CODE_POINTS = 2_000;
const MAX_BODY_BYTES = 16_384;
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 25_000;
const API_URL = 'https://api.elevenlabs.io/v1/text-to-speech';

export class TtsError extends Error {
  constructor(statusCode, publicMessage, code = 'tts_error') {
    super(publicMessage);
    this.name = 'TtsError';
    this.statusCode = statusCode;
    this.publicMessage = publicMessage;
    this.code = code;
  }
}

export function parseTtsBody(rawBody) {
  const raw = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  if (raw.byteLength > MAX_BODY_BYTES) {
    throw new TtsError(413, 'A solicitação de voz é grande demais.', 'body_too_large');
  }
  let payload;
  try {
    payload = JSON.parse(raw.toString('utf8') || '{}');
  } catch {
    throw new TtsError(400, 'Envie um JSON válido com o texto no campo text.', 'invalid_json');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new TtsError(400, 'Envie um JSON válido com o texto no campo text.', 'invalid_payload');
  }
  if (typeof payload.text !== 'string' || !payload.text.trim()) {
    throw new TtsError(400, 'O campo text precisa conter texto.', 'invalid_text');
  }
  if ([...payload.text].length > MAX_TEXT_CODE_POINTS) {
    throw new TtsError(413, `O texto pode ter no máximo ${MAX_TEXT_CODE_POINTS} caracteres.`, 'text_too_long');
  }
  return payload.text.trim();
}

function configuration(env) {
  if (env.ELEVENLABS_ENABLED !== 'true') {
    throw new TtsError(503, 'A voz neural está desativada neste servidor.', 'tts_disabled');
  }
  const apiKey = typeof env.ELEVENLABS_API_KEY === 'string' ? env.ELEVENLABS_API_KEY.trim() : '';
  if (!apiKey) {
    throw new TtsError(503, 'A voz neural não está configurada neste servidor.', 'tts_unconfigured');
  }
  const voiceId = typeof env.ELEVENLABS_VOICE_ID === 'string' && env.ELEVENLABS_VOICE_ID.trim()
    ? env.ELEVENLABS_VOICE_ID.trim()
    : DEFAULT_VOICE_ID;
  // Voice IDs are path components, not arbitrary URL fragments.
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(voiceId)) {
    throw new TtsError(503, 'A configuração da voz neural é inválida.', 'invalid_voice_configuration');
  }
  return { apiKey, voiceId };
}

async function readBoundedAudio(response, maxBytes) {
  if (!response.body) throw new TtsError(502, 'O serviço de voz não retornou áudio.', 'empty_audio');
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of response.body) {
    const bytes = Buffer.from(chunk);
    totalBytes += bytes.byteLength;
    if (totalBytes > maxBytes) {
      throw new TtsError(502, 'O áudio retornado ultrapassou o limite permitido.', 'audio_too_large');
    }
    chunks.push(bytes);
  }
  if (!totalBytes) throw new TtsError(502, 'O serviço de voz não retornou áudio.', 'empty_audio');
  return Buffer.concat(chunks, totalBytes);
}

export async function synthesizeSpeech(text, {
  env = process.env,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxAudioBytes = MAX_AUDIO_BYTES,
} = {}) {
  const { apiKey, voiceId } = configuration(env);
  if (typeof fetchImpl !== 'function') throw new TtsError(503, 'O serviço de voz não está disponível.', 'fetch_unavailable');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  try {
    const response = await fetchImpl(`${API_URL}/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: MODEL_ID }),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 429) throw new TtsError(429, 'O serviço de voz está temporariamente limitado. Tente novamente mais tarde.', 'tts_upstream_rate_limited');
      if (response.status === 401 || response.status === 403) throw new TtsError(502, 'A autenticação do serviço de voz falhou no servidor.', 'tts_upstream_auth');
      throw new TtsError(502, 'O serviço de voz não conseguiu gerar o áudio.', 'tts_upstream_error');
    }
    const contentType = response.headers?.get?.('content-type') || '';
    if (contentType && !contentType.toLowerCase().startsWith('audio/')) {
      throw new TtsError(502, 'O serviço de voz retornou um formato inesperado.', 'invalid_audio_type');
    }
    const audio = await readBoundedAudio(response, maxAudioBytes);
    return { audio, contentType: 'audio/mpeg', voiceId, modelId: MODEL_ID };
  } catch (error) {
    if (error instanceof TtsError) throw error;
    if (controller.signal.aborted || error?.name === 'AbortError') {
      throw new TtsError(504, 'A geração de voz demorou demais. Tente novamente.', 'tts_timeout');
    }
    throw new TtsError(502, 'Não consegui conectar ao serviço de voz.', 'tts_upstream_unavailable');
  } finally {
    clearTimeout(timer);
  }
}

export async function handleTtsRequest({ method, rawBody, env = process.env, fetchImpl = globalThis.fetch } = {}) {
  if (method !== 'POST') {
    return { statusCode: 405, error: 'Método não permitido.', code: 'method_not_allowed' };
  }
  try {
    const text = parseTtsBody(rawBody);
    const result = await synthesizeSpeech(text, { env, fetchImpl });
    return { statusCode: 200, ...result };
  } catch (error) {
    if (error instanceof TtsError) {
      return { statusCode: error.statusCode, error: error.publicMessage, code: error.code };
    }
    return { statusCode: 502, error: 'Não consegui concluir a geração de voz.', code: 'tts_internal_error' };
  }
}

export const ttsLimits = Object.freeze({ maxTextCodePoints: MAX_TEXT_CODE_POINTS, maxBodyBytes: MAX_BODY_BYTES, maxAudioBytes: MAX_AUDIO_BYTES, timeoutMs: DEFAULT_TIMEOUT_MS });
