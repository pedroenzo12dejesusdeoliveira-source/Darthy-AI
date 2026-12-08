const $ = (selector) => document.querySelector(selector);
const state = { chats: [], active: null, recording: false, recorder: null, chunks: [], sending: false };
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
    messages.append(wrap);
  });
  messages.scrollTop = messages.scrollHeight;
}

function toast(message) {
  const element = $('#toast'); element.textContent = message; element.classList.add('show');
  setTimeout(() => element.classList.remove('show'), 2400);
}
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
    const response = await fetch('/.netlify/functions/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || ('Falha ao conversar (HTTP ' + response.status + ').'));
    const sources = Array.isArray(data.sources) ? data.sources.filter((source) => {
      try { const url = new URL(source.url); return url.protocol === 'http:' || url.protocol === 'https:'; }
      catch { return false; }
    }).slice(0, 5) : [];
    chat.messages.push({ role: 'assistant', content: String(data.message || ''), sources });
  } catch (error) {
    chat.messages.push({ role: 'notice', content: error.message || 'Não consegui conectar ao núcleo de IA. Sua mensagem continua salva.' });
  } finally {
    state.sending = false; $('#sendBtn').disabled = false; save(); render();
  }
}

function resize() {
  const textarea = $('#messageInput'); textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 140) + 'px';
}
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

$('#voiceInput').onclick = () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { toast('Ditado por voz não disponível neste navegador.'); return; }
  const recognition = new SpeechRecognition(); recognition.lang = 'pt-BR'; recognition.interimResults = false;
  recognition.onresult = (event) => { $('#messageInput').value += ($('#messageInput').value ? ' ' : '') + event.results[0][0].transcript; resize(); };
  recognition.onerror = () => toast('Não consegui reconhecer sua voz.');
  recognition.start(); toast('Pode falar. Estou ouvindo…');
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
