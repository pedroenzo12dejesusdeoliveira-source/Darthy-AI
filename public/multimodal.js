(() => {
  const $ = (selector) => document.querySelector(selector);
  const queue = [];
  const maxFiles = 5;
  const maxBytes = 8 * 1024 * 1024;
  const maxImageBytes = 4 * 1024 * 1024;
  const originalFetch = window.fetch.bind(window);
  let stream = null;
  let facing = 'environment';

  const area = document.querySelector('.composer-actions');
  if (!area) return;
  const attach = document.createElement('button');
  attach.className = 'tool-btn multimodal-btn';
  attach.type = 'button';
  attach.title = 'Anexar imagens, vídeos e arquivos';
  attach.setAttribute('aria-label', attach.title);
  attach.textContent = '＋';
  const camera = document.createElement('button');
  camera.className = 'tool-btn multimodal-btn';
  camera.type = 'button';
  camera.title = 'Abrir câmera ao vivo';
  camera.setAttribute('aria-label', camera.title);
  camera.textContent = '📷';
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.hidden = true;
  picker.multiple = true;
  picker.accept = 'image/*,video/*,.pdf,.txt,.md,.csv,.json,.doc,.docx';
  area.insertBefore(camera, area.firstChild);
  area.insertBefore(attach, camera);
  area.append(picker);

  const preview = document.createElement('div');
  preview.className = 'attachment-preview';
  preview.hidden = true;
  document.querySelector('.composer').before(preview);

  const dialog = document.createElement('dialog');
  dialog.className = 'camera-dialog';
  dialog.innerHTML = '<div class="camera-head"><strong>Câmera do D.A.R.T.H.Y.</strong><button type="button" class="camera-close" aria-label="Fechar câmera">✕</button></div><video playsinline autoplay muted></video><div class="camera-controls"><button type="button" class="camera-switch">↻ Alternar câmera</button><button type="button" class="camera-capture">● Capturar foto</button></div><p class="camera-status">A câmera só fica ativa enquanto esta janela estiver aberta.</p>';
  document.body.append(dialog);
  const video = dialog.querySelector('video');

  function stopCamera() {
    if (stream) stream.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
  }
  async function startCamera() {
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este navegador não oferece câmera ao vivo.');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = stream;
    await video.play();
  }
  function drawPreview() {
    preview.replaceChildren();
    preview.hidden = queue.length === 0;
    for (const item of queue) {
      const chip = document.createElement('div');
      chip.className = 'attachment-chip';
      if (item.preview) {
        const image = document.createElement('img');
        image.src = item.preview;
        image.alt = '';
        chip.append(image);
      } else {
        const glyph = document.createElement('span');
        glyph.className = 'attachment-glyph';
        glyph.textContent = item.kind === 'video' ? '▶' : '▤';
        chip.append(glyph);
      }
      const meta = document.createElement('span');
      meta.className = 'attachment-meta';
      meta.textContent = item.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.title = 'Remover ' + item.name;
      remove.onclick = () => { queue.splice(queue.indexOf(item), 1); drawPreview(); };
      chip.append(meta, remove);
      preview.append(chip);
    }
  }
  function readDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Não consegui ler ' + file.name));
      reader.readAsDataURL(file);
    });
  }
  function videoFrames(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const media = document.createElement('video');
      media.preload = 'metadata';
      media.muted = true;
      media.onloadedmetadata = async () => {
        if (!Number.isFinite(media.duration) || media.duration <= 0) {
          URL.revokeObjectURL(url); reject(new Error('Não consegui ler a duração deste vídeo.')); return;
        }
        if (media.duration > 180) { URL.revokeObjectURL(url); reject(new Error('Por enquanto, aceito vídeos de até 3 minutos.')); return; }
        const times = [...new Set([Math.min(.1, media.duration / 2), media.duration * .25, media.duration * .5, media.duration * .75].map((n) => Math.min(Math.max(0, n), Math.max(0, media.duration - .05))))];
        const frames = [];
        try {
          for (const time of times) {
            await new Promise((done, fail) => {
              if (media.readyState >= 2 && Math.abs(media.currentTime - time) < .01) { done(); return; }
              media.onseeked = done;
              media.onerror = () => fail(new Error('Falha ao processar um quadro do vídeo.'));
              media.currentTime = time;
            });
            const canvas = document.createElement('canvas');
            const scale = Math.min(1, 960 / Math.max(media.videoWidth, media.videoHeight));
            canvas.width = Math.max(1, Math.round(media.videoWidth * scale));
            canvas.height = Math.max(1, Math.round(media.videoHeight * scale));
            canvas.getContext('2d').drawImage(media, 0, 0, canvas.width, canvas.height);
            frames.push(canvas.toDataURL('image/jpeg', .78));
          }
          URL.revokeObjectURL(url); resolve({ frames, duration: media.duration });
        } catch (error) { URL.revokeObjectURL(url); reject(error); }
      };
      media.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Formato de vídeo não compatível.')); };
      media.src = url;
    });
  }
  async function addFile(file) {
    if (queue.length >= maxFiles) throw new Error('Você pode anexar até ' + maxFiles + ' arquivos por mensagem.');
    if (file.size > maxBytes) throw new Error(file.name + ' ultrapassa o limite de 8 MB.');
    if ((file.type || '').startsWith('image/') && file.size > maxImageBytes) throw new Error(file.name + ' ultrapassa o limite de 4 MB para imagens.');
    const type = file.type || '';
    const ext = file.name.split('.').pop().toLowerCase();
    const item = { name: file.name, size: file.size, mime: type, kind: 'file' };
    if (type.startsWith('image/')) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) throw new Error('Formato de imagem não suportado. Use JPEG, PNG ou WebP.');
      item.kind = 'image';
      item.data = await readDataUrl(file);
      item.preview = item.data;
    } else if (type.startsWith('video/')) {
      item.kind = 'video';
      const result = await videoFrames(file);
      item.frames = result.frames;
      item.duration = result.duration;
    } else if (['txt','md','csv','json'].includes(ext) || type.startsWith('text/')) {
      item.kind = 'text';
      item.text = (await file.text()).slice(0, 50000);
    } else if (ext === 'pdf' || ext === 'docx') {
      item.kind = 'document';
      item.data = await readDataUrl(file);
    } else {
      throw new Error('Formato não suportado: ' + file.name + '. Use imagens JPEG/PNG/WebP, vídeos, PDF, DOCX ou arquivos de texto.');
    }
    queue.push(item);
    drawPreview();
  }

  attach.onclick = () => picker.click();
  picker.onchange = async () => {
    for (const file of Array.from(picker.files || [])) {
      try { await addFile(file); }
      catch (error) { window.alert(error.message || 'Não consegui anexar o arquivo.'); }
    }
    picker.value = '';
  };
  camera.onclick = async () => {
    try {
      facing = 'environment';
      await startCamera();
      dialog.showModal();
    } catch (error) {
      stopCamera();
      window.alert(error.name === 'NotAllowedError' ? 'Permita o acesso à câmera nas configurações do navegador.' : (error.message || 'Não consegui abrir a câmera.'));
    }
  };
  dialog.querySelector('.camera-close').onclick = () => { stopCamera(); dialog.close(); };
  dialog.querySelector('.camera-switch').onclick = async () => {
    facing = facing === 'environment' ? 'user' : 'environment';
    try { await startCamera(); }
    catch (error) { facing = facing === 'environment' ? 'user' : 'environment'; window.alert(error.message || 'Não consegui alternar a câmera.'); }
  };
  dialog.querySelector('.camera-capture').onclick = () => {
    if (!video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', .88);
    if (Math.round(data.length * .75) > maxImageBytes) { window.alert('A foto capturada ficou maior que 4 MB. Tente novamente com menor resolução.'); stopCamera(); dialog.close(); return; }
    if (queue.length >= maxFiles) { window.alert('Você pode anexar até ' + maxFiles + ' arquivos por mensagem.'); stopCamera(); dialog.close(); return; }
    queue.push({ name: 'Foto da câmera.jpg', size: Math.round(data.length * .75), mime: 'image/jpeg', kind: 'image', data, preview: data });
    drawPreview();
    stopCamera();
    dialog.close();
  };
  dialog.addEventListener('cancel', stopCamera);
  dialog.addEventListener('close', stopCamera);

  window.DarthyAttachments = {
    hasAttachments: () => queue.length > 0,
    getSummaries: () => queue.map((item) => ({ name: item.name, kind: item.kind, size: item.size }))
  };

  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.endsWith('/api/chat') && queue.length && init.body) {
      const payload = JSON.parse(init.body);
      payload.attachments = queue.map(({ name, size, mime, kind, data, text, frames, duration }) => ({ name, size, mime, kind, data, text, frames, duration }));
      init = { ...init, body: JSON.stringify(payload) };
      const response = await originalFetch(input, init);
      if (response.ok) { queue.splice(0, queue.length); drawPreview(); }
      return response;
    }
    return originalFetch(input, init);
  };
})();
