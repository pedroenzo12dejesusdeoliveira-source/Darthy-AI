const $ = (selector) => document.querySelector(selector);
const state = { chats: [], active: null, recording: false, recorder: null, chunks: [], sending: false, searchNext: false, voices: [], weatherSummary: '', recognition: null };
const STORE = 'darthy.simple.v1';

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
    if (message.role === 'assistant') {
      const speakButton = document.createElement('button'); speakButton.type = 'button'; speakButton.className = 'speak-btn';
      speakButton.textContent = '🔊 Ouvir'; speakButton.setAttribute('aria-label', 'Ouvir resposta do D.A.R.T.H.Y.');
      speakButton.onclick = () => speak(message.content); wrap.append(speakButton);
    }
    if (message.role === 'assistant' && message.research && message.research.status !== 'not_requested') {
      const statusLabels = { ok: 'Pesquisa concluída', partial: 'Pesquisa parcial', unavailable: 'Pesquisa indisponível' };
      const limitationLabels = {
        busca_geral_na_web_nao_configurada: 'Busca geral da web não configurada',
        busca_social_publica_nao_configurada: 'Busca social pública não configurada',
        busca_social_sem_resultados_indexados: 'Nenhuma publicação social indexada encontrada',
        busca_geral_sem_resultados: 'Sem resultados gerais da web',
        nenhuma_fonte_recuperada: 'Nenhuma fonte recuperada',
        termo_sem_evidencia_relevante: 'Termo sem evidência relevante',
        cobertura_limitada_a_fontes_disponiveis: 'Cobertura limitada',
        wikipedia_indisponivel: 'Wikipédia indisponível',
        busca_geral_na_web_falhou: 'Busca geral falhou',
        busca_social_publica_falhou: 'Busca social falhou'
      };
      const meta = document.createElement('div'); meta.className = 'research-meta';
      const checkedAt = message.research.retrievedAt ? new Date(message.research.retrievedAt) : null;
      const dateLabel = checkedAt && !Number.isNaN(checkedAt.getTime()) ? checkedAt.toLocaleString('pt-BR') : '';
      const limits = (Array.isArray(message.research.limitations) ? message.research.limitations : [])
        .map((item) => limitationLabels[item]).filter(Boolean).slice(0, 2);
      meta.textContent = [statusLabels[message.research.status] || 'Status da pesquisa', dateLabel, ...limits].filter(Boolean).join(' · ');
      wrap.append(meta);
    }
    if (message.role === 'assistant' && Array.isArray(message.sources) && message.sources.length) {
      const sourceBox = document.createElement('div'); sourceBox.className = 'sources';
      const heading = document.createElement('span'); heading.textContent = 'Resultados de pesquisa'; sourceBox.append(heading);
      for (const source of message.sources.slice(0, 5)) {
        try {
          const url = new URL(source.url);
          if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
          const item = document.createElement('div'); item.className = 'source-item';
          const link = document.createElement('a'); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer';
          link.textContent = source.title || url.hostname; link.title = [source.provider, source.type, source.published].filter(Boolean).join(' · ');
          item.append(link);
          const details = document.createElement('small');
          details.textContent = [source.type, source.provider, source.published].filter(Boolean).join(' · ');
          item.append(details); sourceBox.append(item);
        } catch { /* URL inválida, ignorada. */ }
      }
      if (sourceBox.querySelector('a')) wrap.append(sourceBox);
    }
    if (message.role === 'user') {
      const tools = document.createElement('div'); tools.className = 'msg-tools';
      const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = '✎ Editar'; edit.onclick = () => editMessage(index);
      tools.append(edit); wrap.append(tools);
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
  if (!content) return;
  if (!active()) fresh();
  const chat = active();
  if (!retry) {
    chat.messages.push({ role: 'user', content });
    if (chat.title === 'Nova conversa') chat.title = content.slice(0, 32) + (content.length > 32 ? '…' : '');
    input.value = ''; resize();
  }
  save(); render();
  const typing = document.createElement('div'); typing.className = 'typing'; typing.textContent = 'D.A.R.T.H.Y. está pensando…'; $('#messages').append(typing);
  state.sending = true; $('#sendBtn').disabled = true;
  try {
    const history = chat.messages.filter((message) => message.role === 'user' || message.role === 'assistant')
      .map((message) => ({ role: message.role, content: message.content }));
    const response = await fetch('/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history, search: state.searchNext })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || ('Falha ao conversar (HTTP ' + response.status + ').'));
    const sources = Array.isArray(data.sources) ? data.sources.filter((source) => {
      try { const url = new URL(source.url); return url.protocol === 'http:' || url.protocol === 'https:'; }
      catch { return false; }
    }).slice(0, 5) : [];
    chat.messages.push({ role: 'assistant', content: String(data.message || ''), sources, research: data.research && typeof data.research === 'object' ? data.research : null });
    if ($('#voiceEnabled')?.checked) speak(String(data.message || ''));
  } catch (error) {
    chat.messages.push({ role: 'notice', content: error.message || 'Não consegui conectar ao núcleo de IA. Sua mensagem continua salva.' });
  } finally {
    state.sending = false; state.searchNext = false; $('#webSearch')?.classList.remove('active'); $('#sendBtn').disabled = false; save(); render();
  }
}

function speak(text) {
  if (!('speechSynthesis' in window) || !text) { toast('A leitura por voz não está disponível neste navegador.'); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(text).slice(0, 4000));
  utterance.lang = 'pt-BR';
  utterance.rate = Number($('#voiceSpeed')?.value || 0.92);
  utterance.pitch = 0.78;
  const selected = $('#voiceSelect')?.value;
  const voice = state.voices.find((item) => item.name === selected);
  if (voice) utterance.voice = voice;
  utterance.onerror = () => toast('Não consegui reproduzir a voz neste dispositivo.');
  window.speechSynthesis.speak(utterance);
}
function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  state.voices = window.speechSynthesis.getVoices();
  const select = $('#voiceSelect'); if (!select) return;
  const previous = localStorage.getItem('darthy.voice.name') || select.value;
  select.replaceChildren();
  const available = state.voices.filter((voice) => voice.lang.toLowerCase().startsWith('pt'));
  const choices = available.length ? available : state.voices;
  for (const voice of choices) {
    const option = document.createElement('option'); option.value = voice.name;
    option.textContent = voice.name + ' · ' + voice.lang; select.append(option);
  }
  if (choices.some((voice) => voice.name === previous)) select.value = previous;
  else {
    const likelyMale = choices.find((voice) => /male|mascul|daniel|jorge|antonio|antônio|ricardo|carlos/i.test(voice.name));
    if (likelyMale) select.value = likelyMale.name;
  }
}
if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}
$('#voiceSettings').onclick = () => {
  const panel = $('#voicePanel'); panel.hidden = !panel.hidden;
};
$('#voiceEnabled').checked = localStorage.getItem('darthy.voice.enabled') === 'true';
$('#voiceEnabled').onchange = (event) => {
  localStorage.setItem('darthy.voice.enabled', String(event.target.checked));
  if (!event.target.checked && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  toast(event.target.checked ? 'Leitura automática ativada.' : 'Leitura automática desativada.');
};
$('#voiceSelect').onchange = (event) => localStorage.setItem('darthy.voice.name', event.target.value);
$('#voiceSpeed').value = localStorage.getItem('darthy.voice.speed') || '0.92';
$('#voiceSpeed').oninput = (event) => localStorage.setItem('darthy.voice.speed', event.target.value);
$('#testVoice').onclick = () => speak('Boa noite. Sistemas operacionais. Estou à sua disposição. Como posso ajudar?');

function resize() {
  const textarea = $('#messageInput'); textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 140) + 'px';
}
$('#sendBtn').onclick = () => send();
$('#webSearch').onclick = () => {
  state.searchNext = !state.searchNext;
  $('#webSearch').classList.toggle('active', state.searchNext);
  toast(state.searchNext ? 'Pesquisa na web ativada para a próxima mensagem.' : 'Pesquisa na web desativada.');
};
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
if (!state.chats.length) fresh();
else { if (!state.chats.some((chat) => chat.id === state.active)) state.active = state.chats[0].id; render(); }
