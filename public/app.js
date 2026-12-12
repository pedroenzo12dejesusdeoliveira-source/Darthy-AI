const $ = (selector) => document.querySelector(selector);
const state = { chats: [], active: null, recording: false, recorder: null, chunks: [], sending: false, chatController: null, voices: [], weatherSummary: '', recognition: null, webSearch: false, currentAudio: null, currentAudioUrl: null, ttsNoticeShown: false, backendOnline: false, internetOnline: false, ttsConfigured: false, connectionCheckedAt: 0, connectionCheckPromise: null };
const STORE = 'darthy.simple.v1';
const IS_NATIVE_APP = Boolean(window.Capacitor?.isNativePlatform?.() || location.hostname === 'localhost');
// Use sempre o endpoint configurado no pacote. O indicador isNativePlatform/hostname
// pode variar entre versões do WebView e não deve desviar a API para localhost.
const API_BASE = document.querySelector('meta[name="darthy-api-base"]')?.content || '';
const apiUrl = (path) => API_BASE + path;


function updateVoiceStatus() {
  const label = $('#voiceStatus');
  if (!label) return;
  label.textContent = state.ttsConfigured && state.backendOnline
    ? 'Voz neural do D.A.R.T.H.Y. disponível online. Se falhar, o app usa a voz instalada no Android.'
    : 'Usando o mecanismo de voz do Android em Português (Brasil). Para a melhor naturalidade, escolha Speech Services by Google e instale os dados de voz de alta qualidade.';
}

async function probeInternet() {
  const endpoints = [
    'https://connectivitycheck.gstatic.com/generate_204',
    'https://www.google.com/generate_204'
  ];
  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      // no-cors permite usar a resposta opaca apenas como sinal de conectividade.
      await fetch(endpoint, { mode: 'no-cors', cache: 'no-store', signal: controller.signal });
      clearTimeout(timeout);
      return true;
    } catch {
      clearTimeout(timeout);
    }
  }
  return false;
}

function renderConnectionStatus() {
  const status = $('#connectionStatus');
  if (!status) return;
  status.textContent = state.internetOnline ? 'INTERNET' : 'SEM INTERNET';
  status.parentElement.classList.toggle('offline', !state.internetOnline);
  status.parentElement.classList.toggle('online', state.internetOnline);
  status.title = state.internetOnline
    ? (state.backendOnline
      ? 'Internet conectada e núcleo online disponível.'
      : 'Internet conectada. O servidor da IA não respondeu; as conversas usarão o núcleo local até ele voltar.')
    : 'Sem acesso à internet. O D.A.R.T.H.Y. continuará no núcleo local e verificará a conexão novamente.';
}

async function checkConnection(force = false) {
  if (!force && Date.now() - state.connectionCheckedAt < 12000) return state.backendOnline;
  if (state.connectionCheckPromise) return state.connectionCheckPromise;
  state.connectionCheckPromise = (async () => {
    state.internetOnline = await probeInternet();
    if (!state.internetOnline) {
      state.backendOnline = false;
      state.ttsConfigured = false;
      renderConnectionStatus();
      return false;
    }

    // O indicador já fica verde quando a internet funciona, mesmo se o Render estiver dormindo.
    renderConnectionStatus();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 75000);
    try {
      const response = await fetch(apiUrl('/api/health'), { cache: 'no-store', signal: controller.signal });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok !== true) throw new Error('server_unavailable');
      state.backendOnline = data.aiConfigured !== false;
      state.ttsConfigured = data.ttsConfigured === true;
    } catch {
      state.backendOnline = false;
      state.ttsConfigured = false;
    } finally {
      clearTimeout(timeout);
      state.connectionCheckedAt = Date.now();
      renderConnectionStatus();
      updateVoiceStatus();
    }
    return state.backendOnline;
  })();
  try { return await state.connectionCheckPromise; }
  finally { state.connectionCheckPromise = null; }
}

window.addEventListener('online', () => {
  state.connectionCheckedAt = 0;
  void checkConnection(true);
});
window.addEventListener('offline', () => {
  // O evento do WebView pode ser impreciso: confirme com uma requisição real.
  state.connectionCheckedAt = 0;
  void checkConnection(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    state.connectionCheckedAt = 0;
    void checkConnection(true);
  }
});

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE) || '{}');
    state.chats = Array.isArray(data.chats) ? data.chats : [];
    state.active = data.active || null;
  } catch { state.chats = []; state.active = null; }
}
function save() {
  localStorage.setItem(STORE, JSON.stringify({ chats: state.chats, active: state.active, name: localStorage.getItem('darthy.name') || '' }));
}
function active() { return state.chats.find((chat) => chat.id === state.active); }
function fresh() {
  const chat = { id: crypto.randomUUID(), title: 'Nova conversa', messages: [] };
  state.chats.unshift(chat); state.active = chat.id; save(); render(); $('#messageInput').focus(); closeSide();
}
function closeSide() { $('#sidebar').classList.remove('open'); $('#overlay').classList.remove('show'); }

function render() {
  const list = $('#chatList'); list.replaceChildren();
  for (const chat of state.chats) {
    const item = document.createElement('button');
    item.className = 'chat-item' + (chat.id === state.active ? ' active' : '');
    const title = document.createElement('span'); title.textContent = '◌  ' + chat.title; item.append(title);
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '⋯'; remove.title = 'Excluir conversa';
    remove.onclick = (event) => {
      event.stopPropagation();
      if (!confirm('Excluir esta conversa?')) return;
      state.chats = state.chats.filter((entry) => entry.id !== chat.id);
      if (state.active === chat.id) state.active = state.chats[0]?.id || null;
      save(); render();
    };
    item.append(remove);
    item.onclick = () => { state.active = chat.id; save(); render(); closeSide(); };
    list.append(item);
  }

  const chat = active(); const messages = $('#messages'); messages.replaceChildren();
  $('#welcome').style.display = chat && chat.messages.length ? 'none' : 'block';
  if (!chat) return;
  chat.messages.forEach((message, index) => {
    const row = document.createElement('div');
    row.className = 'message ' + (message.role === 'user' ? 'user' : message.role === 'notice' ? 'notice' : 'assistant');
    if (message.role !== 'user') {
      const avatar = document.createElement('div'); avatar.className = 'avatar'; avatar.textContent = message.role === 'notice' ? '!' : 'D'; row.append(avatar);
    }
    const bubble = document.createElement('div'); bubble.className = 'bubble'; bubble.textContent = message.content; row.append(bubble);
    const wrap = document.createElement('div'); wrap.append(row);
    if (message.role === 'user' && Array.isArray(message.attachments) && message.attachments.length) {
      const attachmentList = document.createElement('div'); attachmentList.className = 'sent-attachments';
      for (const attachment of message.attachments.slice(0, 5)) {
        const chip = document.createElement('span'); chip.className = 'sent-attachment';
        const symbol = attachment.kind === 'image' ? '▧' : attachment.kind === 'video' ? '▶' : attachment.kind === 'document' ? 'PDF' : '▤';
        chip.textContent = symbol + ' ' + String(attachment.name || 'Arquivo').slice(0, 80);
        attachmentList.append(chip);
      }
      wrap.append(attachmentList);
    }
    if (message.role === 'assistant') {
      const speakButton = document.createElement('button'); speakButton.type = 'button'; speakButton.className = 'speak-btn';
      speakButton.textContent = '🔊 Ouvir'; speakButton.setAttribute('aria-label', 'Ouvir resposta do D.A.R.T.H.Y.');
      speakButton.onclick = () => speak(message.content); wrap.append(speakButton);
    }
    if (message.role === 'assistant' && Array.isArray(message.sources) && message.sources.length) {
      const sourceBox = document.createElement('div'); sourceBox.className = 'sources';
      const heading = document.createElement('span'); heading.textContent = 'Fontes auxiliares'; sourceBox.append(heading);
      for (const source of message.sources.slice(0, 5)) {
        try {
          const url = new URL(source.url);
          if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
          const link = document.createElement('a'); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer';
          link.textContent = source.title || url.hostname; sourceBox.append(link);
        } catch { /* URL inválida, ignorada. */ }
      }
      if (sourceBox.querySelector('a')) wrap.append(sourceBox);
    }
    if (message.role === 'user') {
      const tools = document.createElement('div'); tools.className = 'msg-tools';
      const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = '✎ Editar'; edit.onclick = () => editMessage(index);
      tools.append(edit); wrap.append(tools);
    }
    if (message.mode === 'offline') {
      const modeTag = document.createElement('span'); modeTag.className = 'mode-tag'; modeTag.textContent = 'MODO LOCAL · OFFLINE'; wrap.append(modeTag);
    }
    messages.append(wrap);
  });
  messages.scrollTop = messages.scrollHeight;
}

function toast(message) {
  const element = $('#toast'); element.textContent = message; element.classList.add('show');
  setTimeout(() => element.classList.remove('show'), 2400);
}

const WEATHER_LABELS = {"0":"Céu limpo","1":"Predominantemente limpo","2":"Parcialmente nublado","3":"Nublado","45":"Nevoeiro","48":"Nevoeiro com geada","51":"Garoa fraca","53":"Garoa moderada","55":"Garoa intensa","56":"Garoa congelante fraca","57":"Garoa congelante intensa","61":"Chuva fraca","63":"Chuva moderada","65":"Chuva forte","66":"Chuva congelante fraca","67":"Chuva congelante forte","71":"Neve fraca","73":"Neve moderada","75":"Neve forte","77":"Grãos de neve","80":"Pancadas fracas","81":"Pancadas moderadas","82":"Pancadas fortes","85":"Pancadas de neve fracas","86":"Pancadas de neve fortes","95":"Trovoada","96":"Trovoada com granizo fraco","99":"Trovoada com granizo forte"};
function weatherDescription(code) { return WEATHER_LABELS[code] || 'Condição não informada'; }
function showWeather(html) { $('#weatherContent').innerHTML = html; }
function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Este navegador não oferece acesso à localização.'));
    navigator.geolocation.getCurrentPosition(
      (position) => resolve(position.coords),
      (error) => reject(new Error(error.code === 1 ? 'Permissão de localização negada. Você pode permitir nas configurações do navegador.' : error.code === 2 ? 'Não consegui determinar sua localização.' : 'A localização demorou demais. Tente novamente.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });
}
async function loadWeather() {
  const panel = $('#weatherPanel');
  panel.hidden = false;
  showWeather('<p>Solicitando sua localização…</p>');
  try {
    const coords = await getLocation();
    showWeather('<p>Consultando as condições do tempo…</p>');
    const params = new URLSearchParams({
      latitude: String(coords.latitude), longitude: String(coords.longitude), timezone: 'auto',
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
      hourly: 'precipitation_probability',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum',
      forecast_days: '2'
    });
    const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params.toString());
    if (!response.ok) throw new Error('O serviço de previsão do tempo está indisponível no momento.');
    const data = await response.json();
    const current = data.current || {}, daily = data.daily || {};
    const timezone = data.timezone || 'America/Sao_Paulo';
    const localTime = new Intl.DateTimeFormat('pt-BR', { timeZone: timezone, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).format(new Date());
    const tomorrow = daily.time?.[1] ? new Date(daily.time[1] + 'T12:00:00') : null;
    const tomorrowLabel = tomorrow ? new Intl.DateTimeFormat('pt-BR', { timeZone: timezone, weekday: 'long', day: '2-digit', month: '2-digit' }).format(tomorrow) : 'Amanhã';
    const currentHour = String(current.time || '').slice(0, 13) + ':00';
    const hourIndex = (data.hourly?.time || []).indexOf(currentHour);
    const currentRain = hourIndex >= 0 ? data.hourly.precipitation_probability?.[hourIndex] : null;
    const rainNow = currentRain == null ? 'Não informada' : currentRain + '%';
    const rainTomorrow = daily.precipitation_probability_max?.[1] == null ? 'Não informada' : daily.precipitation_probability_max[1] + '%';
    const safe = (value) => Number.isFinite(Number(value)) ? Math.round(Number(value)) : '—';
    state.weatherSummary = 'Dados do clima na sua localização autorizada: hora local ' + localTime + '; agora ' + safe(current.temperature_2m) + '°C, ' + weatherDescription(current.weather_code) + ', sensação térmica ' + safe(current.apparent_temperature) + '°C, umidade ' + safe(current.relative_humidity_2m) + '%, chance de chuva ' + rainNow + ', vento ' + safe(current.wind_speed_10m) + ' km/h. Amanhã (' + tomorrowLabel + '): ' + weatherDescription(daily.weather_code?.[1]) + ', mínima ' + safe(daily.temperature_2m_min?.[1]) + '°C, máxima ' + safe(daily.temperature_2m_max?.[1]) + '°C, chance máxima de chuva ' + rainTomorrow + ', precipitação prevista ' + safe(daily.precipitation_sum?.[1]) + ' mm.';
    showWeather(
      '<div class="weather-time">Hora local · ' + localTime + '</div>' +
      '<div class="weather-now"><strong>' + safe(current.temperature_2m) + '°C</strong><span>' + weatherDescription(current.weather_code) + '</span></div>' +
      '<p>Sensação térmica: ' + safe(current.apparent_temperature) + '°C · Umidade: ' + safe(current.relative_humidity_2m) + '%</p>' +
      '<p>Chance de chuva agora: ' + rainNow + ' · Vento: ' + safe(current.wind_speed_10m) + ' km/h</p>' +
      '<div class="weather-divider"></div><strong>' + tomorrowLabel + '</strong>' +
      '<p>' + weatherDescription(daily.weather_code?.[1]) + '</p>' +
      '<p>Temperatura: ' + safe(daily.temperature_2m_min?.[1]) + '°C a ' + safe(daily.temperature_2m_max?.[1]) + '°C</p>' +
      '<p>Chance de chuva: ' + rainTomorrow + ' · Chuva prevista: ' + safe(daily.precipitation_sum?.[1]) + ' mm</p>' +
      '<small>Previsão fornecida pelo Open-Meteo. A localização só foi usada após sua autorização.</small>' +
      '<button id="askWeather" type="button">Perguntar ao D.A.R.T.H.Y.</button>'
    );
    $('#askWeather').onclick = () => {
      $('#messageInput').value = 'Analise estas informações do clima e me diga o que devo esperar: ' + state.weatherSummary;
      resize(); $('#weatherPanel').hidden = true; send();
    };
  } catch (error) {
    showWeather('<p>' + String(error.message || 'Não foi possível consultar o clima.') + '</p><small>Você pode tentar novamente ou informar sua cidade na conversa.</small>');
  }
}
$('#weatherClose').onclick = () => { $('#weatherPanel').hidden = true; };
$('#weatherButton').onclick = () => {
  if (!$('#weatherPanel').hidden) { $('#weatherPanel').hidden = true; return; }
  loadWeather();
};
function editMessage(index) {
  const chat = active(); const original = chat?.messages[index];
  if (!original || original.role !== 'user') return;
  const edited = prompt('Edite sua mensagem:', original.content);
  if (edited === null || !edited.trim()) return;
  chat.messages = chat.messages.slice(0, index); chat.messages.push({ role: 'user', content: edited.trim() });
  save(); render(); send(true);
}

async function send(retry = false) {
  if (state.sending) return;
  const input = $('#messageInput'); const content = retry ? active()?.messages.at(-1)?.content : input.value.trim();
  if (!content && !window.DarthyAttachments?.hasAttachments()) return;
  const messageContent = content || 'Analise os anexos que enviei.';
  if (!active()) fresh();
  const chat = active();
  if (!retry) {
    const attachmentSummaries = window.DarthyAttachments?.getSummaries?.() || [];
    chat.messages.push({ role: 'user', content: messageContent, attachments: attachmentSummaries });
    if (chat.title === 'Nova conversa') chat.title = messageContent.slice(0, 32) + (messageContent.length > 32 ? '…' : '');
    input.value = ''; resize();
  }
  save(); render();
  const typing = document.createElement('div'); typing.className = 'typing'; typing.textContent = 'D.A.R.T.H.Y. está pensando…'; $('#messages').append(typing);
  state.sending = true; $('#sendBtn').disabled = true;
  let history = [];
  try {
    history = chat.messages.filter((message) => message.role === 'user' || message.role === 'assistant')
      .map((message) => ({ role: message.role, content: message.content }));
    const requestedSearch = state.webSearch;
    state.webSearch = false;
    const searchButton = $('#webSearchToggle');
    if (searchButton) { searchButton.classList.remove('active'); searchButton.setAttribute('aria-pressed', 'false'); }
    if (!state.backendOnline) await checkConnection(true);
    if (!state.backendOnline) throw new Error('Servidor online indisponível. Mudando para a IA local.');
    const chatController = new AbortController();
    state.chatController = chatController;
    // A primeira requisição também pode acordar o serviço gratuito; dê tempo para a resposta da IA.
    const chatTimeout = setTimeout(() => chatController.abort(), 60000);
    let response;
    try {
      response = await fetch(apiUrl('/api/chat'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, search: requestedSearch }), signal: chatController.signal
      });
    } finally {
      clearTimeout(chatTimeout);
      if (state.chatController === chatController) state.chatController = null;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || ('Falha ao conversar (HTTP ' + response.status + ').'));
    if (typeof data.message !== 'string' || !data.message.trim()) throw new Error('O servidor não retornou uma resposta. Vou tentar o núcleo local.');
    const sources = Array.isArray(data.sources) ? data.sources.filter((source) => {
      try { const url = new URL(source.url); return url.protocol === 'http:' || url.protocol === 'https:'; }
      catch { return false; }
    }).slice(0, 5) : [];
    chat.messages.push({ role: 'assistant', content: String(data.message || ''), sources });
    if ($('#voiceEnabled')?.checked) speak(String(data.message || ''));
  } catch (error) {
    if (error?.name === 'AbortError' && navigator.onLine !== false) {
      state.backendOnline = false;
      state.connectionCheckedAt = 0;
      void checkConnection(true);
    }
    let localReply = '';
    const hasAttachments = Boolean(chat.messages.at(-1)?.attachments?.length || window.DarthyAttachments?.hasAttachments?.());
    const lastUserText = String(history.at(-1)?.content || '').trim();
    const isLocalNoteCommand = /^(?:lembre-se que|lembre que|guarde que|anote que|o que voce lembra|minhas memorias|o que eu pedi para lembrar|esqueca|apague da memoria|remova da memoria)/i.test(lastUserText.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    if (isLocalNoteCommand || hasAttachments) {
      localReply = window.DarthyOffline?.reply(history, { hasAttachments }) || '';
    } else if (window.DarthyLocalLLM && (window.DarthyLocalLLM.isPrepared?.() || navigator.onLine === false)) {
      try { localReply = await window.DarthyLocalLLM.reply(history); } catch { /* Usa o núcleo local leve como fallback. */ }
    }
    if (!localReply) localReply = window.DarthyOffline?.reply(history, { hasAttachments }) || '';
    if (localReply) {
      chat.messages.push({ role: 'assistant', content: localReply, mode: 'offline' });
      if ($('#voiceEnabled')?.checked) speak(localReply);
    } else chat.messages.push({ role: 'notice', content: error.message || 'O núcleo online está indisponível. Sua mensagem continua salva.' });
  } finally {
    state.chatController = null;
    state.sending = false; $('#sendBtn').disabled = false; save(); render();
  }
}

function speechText(value) {
  return String(value || '')
    .replace(/\x60{3}[\s\S]*?\x60{3}/g, ' trecho de código omitido ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/[^\s)]+/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(^|[\s(])[*_~]+/g, '$1')
    .replace(/^\s*(?:[-*+]\s+|\d+[.)]\s+)/gm, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function voiceGender(voice) {
  const id = String(voice?.voiceURI || '') + ' ' + String(voice?.name || '');
  if (/female|femin|woman|\bmulher\b/i.test(id)) return 'female';
  if (/male|masc|man|\bhomem\b/i.test(id)) return 'male';
  return 'unknown';
}

async function speak(text) {
  if (!text) return;
  const content = speechText(text).slice(0, 4000);
  if (state.currentAudio) { state.currentAudio.pause(); state.currentAudio = null; }
  if (state.currentAudioUrl) {
    URL.revokeObjectURL(state.currentAudioUrl);
    state.currentAudioUrl = null;
  }
  const speed = Number($('#voiceSpeed')?.value || 0.96);
  const gender = $('#voiceGender')?.value || 'male';

  // A voz neural só é chamada quando o health check confirma que está configurada.
  // A chave da ElevenLabs permanece exclusivamente no backend.
  if (state.ttsConfigured && state.backendOnline && state.internetOnline) {
    let audio = null;
    let audioUrl = null;
    let fallbackStarted = false;
    const release = () => {
      if (state.currentAudio === audio) state.currentAudio = null;
      if (state.currentAudioUrl === audioUrl) state.currentAudioUrl = null;
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
    try {
      const response = await fetch(apiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: content, speed })
      });
      if (!response.ok) {
        const details = await response.json().catch(() => ({}));
        throw new Error(details.error || 'A voz neural está indisponível.');
      }
      const blob = await response.blob();
      if (!blob || !blob.size) throw new Error('A voz neural retornou um áudio vazio.');
      audioUrl = URL.createObjectURL(blob);
      audio = new Audio(audioUrl);
      state.currentAudio = audio;
      state.currentAudioUrl = audioUrl;
      audio.onended = release;
      audio.onerror = () => {
        release();
        if (!fallbackStarted) {
          fallbackStarted = true;
          toast('A voz neural falhou. Vou usar a voz disponível no Android.');
          void speakWithDeviceTTS(content, speed, gender);
        }
      };
      await audio.play();
      return;
    } catch (error) {
      release();
      console.warn('ElevenLabs TTS failed; using Android fallback.', error);
      if (fallbackStarted) return;
      fallbackStarted = true;
      toast('A voz neural está indisponível. Vou usar a voz disponível no Android.');
    }
  }

  await speakWithDeviceTTS(content, speed, gender);
}

async function speakWithDeviceTTS(content, speed, gender) {
  const nativeTTS = window.Capacitor?.Plugins?.TextToSpeech;
  if (nativeTTS?.speak) {
    try {
      const available = state.voices || [];
      const preferred = available.find((item) => voiceGender(item.voice) === gender);
      const selected = preferred || available.find((item) => String(item.index) === $('#voiceSelect')?.value);
      const options = {
        text: content, lang: 'pt-BR', rate: speed,
        pitch: preferred ? 1 : (gender === 'female' ? 1.06 : 0.94),
        volume: 1, queueStrategy: 0
      };
      if (selected) options.voice = selected.index;
      await nativeTTS.speak(options);
      return;
    } catch (error) {
      console.warn('Android TTS failed; trying browser fallback.', error);
      toast('A voz do Android não iniciou. Confira se o mecanismo Google e os dados de Português (Brasil) estão instalados.');
    }
  }
  if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
    try {
      window.speechSynthesis.cancel();
      const choices = window.speechSynthesis.getVoices().filter((voice) => /^pt[-_]br$/i.test(voice.lang));
      const preferred = choices.find((voice) => voiceGender({ name: voice.name, voiceURI: voice.voiceURI }) === gender);
      const selectedName = $('#voiceSelect')?.value;
      const voice = preferred || choices.find((item) => item.name === selectedName) || choices[0];
      if (!voice) throw new Error('Nenhuma voz pt-BR está instalada.');
      const utterance = new SpeechSynthesisUtterance(content);
      utterance.lang = 'pt-BR';
      utterance.rate = speed;
      utterance.pitch = preferred ? 1 : (gender === 'female' ? 1.06 : 0.94);
      utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
      return;
    } catch (error) { console.warn('Browser TTS failed.', error); }
  }
  toast('Não encontrei uma voz em Português (Brasil). Instale os dados de voz do Google nas configurações do Android.');
}
async function loadVoices() {
  const select = $('#voiceSelect');
  if (!select) return;
  const previous = localStorage.getItem('darthy.voice.name') || select.value;
  const nativeTTS = window.Capacitor?.Plugins?.TextToSpeech;
  select.replaceChildren();

  if (nativeTTS?.getSupportedVoices) {
    try {
      const result = await nativeTTS.getSupportedVoices();
      const voices = Array.isArray(result?.voices) ? result.voices : [];
      const choices = voices
        .map((voice, index) => ({ voice, index }))
        .filter(({ voice }) => /^pt[-_]br$/i.test(String(voice.lang || '')));
      state.voices = choices;
      for (const { voice, index } of choices) {
        const gender = voiceGender(voice);
        const genderLabel = gender === 'female' ? ' · feminina' : gender === 'male' ? ' · masculina' : '';
        const id = String(voice.voiceURI || voice.name || ('voz-' + index));
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = (genderLabel ? (gender === 'female' ? 'Feminina' : 'Masculina') : 'Voz Google') +
          ' · ' + (voice.localService ? 'offline' : 'online') + ' · ' + id.slice(0, 44);
        select.append(option);
      }
      if (choices.some(({ index }) => String(index) === previous)) select.value = previous;
    } catch (error) {
      console.warn('Could not enumerate pt-BR Android TTS voices.', error);
      state.voices = [];
    }
  } else if ('speechSynthesis' in window) {
    const choices = window.speechSynthesis.getVoices().filter((voice) => /^pt[-_]br$/i.test(voice.lang));
    state.voices = choices.map((voice, index) => ({ voice, index: voice.name }));
    for (const voice of choices) {
      const option = document.createElement('option');
      option.value = voice.name;
      option.textContent = voice.name;
      select.append(option);
    }
    if (choices.some((voice) => voice.name === previous)) select.value = previous;
  }

  if (!select.options.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Nenhuma voz pt-BR instalada';
    select.append(option);
  }
  const genderSelect = $('#voiceGender');
  if (genderSelect) {
    genderSelect.value = localStorage.getItem('darthy.voice.gender') || 'male';
    genderSelect.onchange = () => localStorage.setItem('darthy.voice.gender', genderSelect.value);
  }
}
void loadVoices();
if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = () => { if (!window.Capacitor?.Plugins?.TextToSpeech) void loadVoices(); };

const voiceSettingsButton = $('#voiceSettings');
const voicePanel = $('#voicePanel');
if (voiceSettingsButton && voicePanel) {
  voiceSettingsButton.setAttribute('aria-expanded', 'false');
  voiceSettingsButton.addEventListener('click', async () => {
    voicePanel.hidden = !voicePanel.hidden;
    voiceSettingsButton.setAttribute('aria-expanded', String(!voicePanel.hidden));
    if (!voicePanel.hidden) {
      await loadVoices();
      if (navigator.onLine !== false) await checkConnection(true);
      updateVoiceStatus();
    }
  });
}
const voiceSpeed = $('#voiceSpeed');
const voiceSpeedValue = $('#voiceSpeedValue');
if (voiceSpeed && voiceSpeedValue) {
  const updateSpeedLabel = () => { voiceSpeedValue.textContent = Number(voiceSpeed.value).toFixed(2) + '×'; };
  voiceSpeed.addEventListener('input', updateSpeedLabel);
  updateSpeedLabel();
}
const voiceEnabled = $('#voiceEnabled');
if (voiceEnabled) {
  voiceEnabled.checked = localStorage.getItem('darthy.voice.enabled') !== 'false';
  voiceEnabled.addEventListener('change', () => localStorage.setItem('darthy.voice.enabled', String(voiceEnabled.checked)));
}
$('#voiceSelect')?.addEventListener('change', () => localStorage.setItem('darthy.voice.name', $('#voiceSelect').value));
$('#voiceGender')?.addEventListener('change', () => localStorage.setItem('darthy.voice.gender', $('#voiceGender').value));
$('#testVoice').onclick = async () => {
  await loadVoices();
  await speak('Olá. Eu sou o D.A.R.T.H.Y. Minha voz está funcionando. Como posso ajudar?');
};
$('#installVoice').onclick = async () => {
  const nativeTTS = window.Capacitor?.Plugins?.TextToSpeech;
  if (nativeTTS?.openInstall) {
    try {
      await nativeTTS.openInstall();
      await loadVoices();
      toast('Confira se o mecanismo selecionado é Speech Services by Google e instale Português (Brasil) em alta qualidade. Depois, volte e teste.');
    } catch (error) {
      console.warn('Could not open Android TTS installation settings.', error);
      toast('Não consegui abrir as configurações de voz do Android.');
    }
  } else {
    toast('Android: Configurações → Gerenciamento geral → Texto para fala. Escolha Speech Services by Google e instale Português (Brasil) em alta qualidade.');
  }
};
$('#offlineAiButton').onclick = () => {
  const panel = $('#offlineAiPanel');
  panel.hidden = !panel.hidden;
};
$('#prepareOfflineAI').onclick = async () => {
  if (!window.DarthyLocalLLM) { toast('O módulo de IA local não foi carregado.'); return; }
  const alreadyPrepared = window.DarthyLocalLLM.isPrepared?.();
  const alreadyDownloaded = window.DarthyLocalLLM.isDownloaded?.();
  const question = alreadyPrepared
    ? 'Carregar e verificar o modelo local que já está armazenado neste aparelho?'
    : alreadyDownloaded
      ? 'Os arquivos do modelo já foram baixados. Continuar a preparação sem baixar tudo novamente?'
      : 'Baixar e preparar a IA local? O perfil Q4F16 baixa cerca de 483 MB de pesos. Reserve espaço extra para cache e inicialização do motor.';
  if (!confirm(question)) return;
  const button = $('#prepareOfflineAI');
  const progress = $('#offlineAiProgress');
  const status = $('#offlineAiStatus');
  button.disabled = true;
  button.classList.remove('downloaded');
  button.textContent = alreadyDownloaded || alreadyPrepared ? 'Preparando…' : 'Baixando…';
  progress.value = Math.max(0, progress.value);
  status.textContent = alreadyPrepared ? 'Carregando os arquivos armazenados e inicializando o motor…'
    : alreadyDownloaded ? 'Arquivos baixados. Retomando a inicialização do modelo…'
    : 'Baixando os arquivos do modelo…';
  try {
    await window.DarthyLocalLLM.prepare((info) => {
      progress.value = Math.min(98, info.percent || 0);
      if (info.status === 'initializing') {
        status.textContent = 'Download concluído. Inicializando o motor de IA com uso reduzido de memória…';
      } else if (info.status === 'verifying') {
        status.textContent = 'Motor iniciado. Testando uma resposta curta antes de confirmar que está pronto…';
      } else if (info.status === 'ready') {
        status.textContent = 'Motor iniciado e verificado.';
      } else if (info.status === 'progress_total' && info.percent >= 94) {
        status.textContent = 'Arquivos baixados. Preparando o motor no aparelho…';
      } else {
        status.textContent = (info.file ? info.file + ' · ' : '') + (info.percent || 0) + '% baixado';
      }
    });
    progress.value = 100;
    status.textContent = 'IA local baixada, preparada e pronta para uso offline.';
    button.textContent = '✓ Baixado';
    button.classList.add('downloaded');
    toast('IA local baixada e pronta neste aparelho.');
  } catch (error) {
    status.textContent = window.DarthyLocalLLM.isDownloaded?.()
      ? 'Arquivos baixados. A inicialização não terminou. Toque em “Baixado” para tentar novamente.'
      : String(error.message || 'Não foi possível preparar o modelo local.');
    if (window.DarthyLocalLLM.isDownloaded?.()) {
      button.textContent = '✓ Baixado';
      button.classList.add('downloaded');
    } else {
      button.textContent = 'Tentar novamente';
    }
    toast('A preparação foi interrompida. Os arquivos baixados foram preservados quando possível.');
    console.error('Falha ao preparar a IA local:', error);
  } finally {
    button.disabled = false;
  }
};
if (window.DarthyLocalLLM?.isDownloaded?.() || window.DarthyLocalLLM?.isPrepared?.()) {
  const prepared = window.DarthyLocalLLM.isPrepared?.();
  $('#offlineAiProgress').value = prepared ? 100 : 94;
  $('#offlineAiStatus').textContent = prepared
    ? '✓ O modelo já foi baixado e preparado neste aparelho.'
    : '✓ Arquivos do modelo baixados. A inicialização ainda precisa ser concluída.';
  $('#prepareOfflineAI').textContent = '✓ Baixado';
  $('#prepareOfflineAI').classList.add('downloaded');
}

function resize() {
  const textarea = $('#messageInput'); textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 140) + 'px';
}
$('#webSearchToggle').onclick = () => {
  state.webSearch = !state.webSearch;
  $('#webSearchToggle').classList.toggle('active', state.webSearch);
  $('#webSearchToggle').setAttribute('aria-pressed', String(state.webSearch));
  toast(state.webSearch ? 'Pesquisa na web ativada para a próxima mensagem.' : 'Pesquisa na web desativada.');
};
$('#sendBtn').onclick = () => send();
$('#messageInput').addEventListener('input', resize);
$('#messageInput').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); }
});
$('#newChat').onclick = $('#newChatSide').onclick = fresh;
$('#menuToggle').onclick = () => { $('#sidebar').classList.add('open'); $('#overlay').classList.add('show'); };
$('#overlay').onclick = closeSide;
document.querySelectorAll('.suggestion').forEach((button) => {
  button.onclick = () => { $('#messageInput').value = button.dataset.prompt; send(); };
});

$('#voiceInput').onclick = async () => {
  if (state.recognition) { state.recognition.stop(); return; }
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { toast('Ditado por voz não disponível neste navegador. Tente usar o Chrome atualizado.'); return; }
  let permissionStream;
  try {
    if (navigator.mediaDevices?.getUserMedia) {
      permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      permissionStream.getTracks().forEach((track) => track.stop());
    }
    const recognition = new SpeechRecognition();
    state.recognition = recognition;
    recognition.lang = 'pt-BR'; recognition.interimResults = true; recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0]?.transcript || '').join(' ').trim();
      $('#messageInput').value = transcript; resize();
    };
    recognition.onerror = (event) => {
      toast(event.error === 'not-allowed' ? 'Acesso ao microfone negado. Permita nas configurações do navegador.' : 'Não consegui reconhecer sua voz.');
    };
    recognition.onend = () => { state.recognition = null; $('#voiceInput').classList.remove('recording'); };
    recognition.start(); $('#voiceInput').classList.add('recording'); toast('Pode falar. Toque no microfone novamente para encerrar.');
  } catch (error) {
    permissionStream?.getTracks().forEach((track) => track.stop());
    state.recognition = null;
    toast(error.name === 'NotAllowedError' ? 'Permita o acesso ao microfone para usar o ditado.' : 'Não consegui iniciar o microfone neste aparelho.');
  }
};

$('#recordAudio').onclick = async () => {
  if (state.recording) { state.recorder.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Gravação de áudio não disponível neste aparelho.'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); state.chunks = []; state.recorder = new MediaRecorder(stream);
    state.recorder.ondataavailable = (event) => { if (event.data.size) state.chunks.push(event.data); };
    state.recorder.onstop = () => {
      const blob = new Blob(state.chunks, { type: state.recorder.mimeType }); const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = 'audio-darthy.webm'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500); stream.getTracks().forEach((track) => track.stop());
      toast('Áudio gravado no seu aparelho. Para transcrever, use o botão de ditado.');
      state.recording = false; $('#recordAudio').classList.remove('recording');
    };
    state.recorder.start(); state.recording = true; $('#recordAudio').classList.add('recording'); toast('Gravando… toque novamente para finalizar.');
  } catch { toast('Permita o acesso ao microfone para gravar.'); }
};

const savedName = localStorage.getItem('darthy.name');
if (savedName) $('#helloName').textContent = ', ' + savedName;
else if ($('#nameDialog').showModal) $('#nameDialog').showModal();
$('#saveName').onclick = () => {
  const name = $('#nameInput').value.trim();
  if (name) { localStorage.setItem('darthy.name', name); $('#helloName').textContent = ', ' + name; }
  else { localStorage.removeItem('darthy.name'); $('#helloName').textContent = ''; }
  save();
};
load();
void checkConnection(true);
setInterval(() => { if (document.visibilityState === 'visible') void checkConnection(true); }, 20000);
if (!state.chats.length) fresh();
else { if (!state.chats.some((chat) => chat.id === state.active)) state.active = state.chats[0].id; render(); }

