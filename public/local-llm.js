(() => {
  const MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct';
  const MODEL_REVISION = '516c8d04add8a80c5228f32102b57953b8d421a9';
  const MODEL_SIZE_LABEL = 'perfil Q4 de menor consumo de memória';
  let generator = null;
  let loading = null;
  let lastProgress = 0;

  function progress(info, callback) {
    const value = Number(info?.progress);
    if ((info?.status === 'progress' || info?.status === 'progress_total') && Number.isFinite(value)) {
      // 100% só significa pronto depois que o pipeline ONNX terminar de inicializar.
      lastProgress = Math.max(0, Math.min(94, Math.round(value)));
    }
    callback?.({
      percent: lastProgress,
      status: info?.status || 'downloading',
      file: String(info?.file || '').split('/').pop()
    });
  }

  async function load(onProgress) {
    if (generator) {
      onProgress?.({ percent: 100, status: 'ready' });
      return generator;
    }
    if (loading) return loading;

    lastProgress = 0;
    loading = (async () => {
      if (!('caches' in window)) throw new Error('Este WebView não oferece armazenamento de modelos offline.');
      onProgress?.({ percent: lastProgress, status: 'runtime' });
      try { await navigator.storage?.persist?.(); } catch {}
      const { pipeline, env } = await import('/vendor/transformers/transformers.bundle.js');
      env.useBrowserCache = true;
      env.useWasmCache = true;
      // O sinal navigator.onLine é inconsistente em alguns WebViews Android.
      // Permita a busca; se estiver realmente offline, o próprio fetch falhará.
      env.allowRemoteModels = true;
      env.backends.onnx.wasm.wasmPaths = '/vendor/transformers/';
      env.backends.onnx.wasm.numThreads = 1;
      // Execute o backend WASM em worker para evitar bloquear a interface do WebView.
      env.backends.onnx.wasm.proxy = true;
      env.logLevel = 40;

      const options = {
        revision: MODEL_REVISION,
        progress_callback: (info) => progress(info, onProgress),
        session_options: {
          executionMode: 'sequential',
          enableCpuMemArena: false,
          enableMemPattern: false,
          graphOptimizationLevel: 'basic'
        }
      };
      let adapter = null;
      try {
        if (navigator.gpu?.requestAdapter) {
          adapter = await navigator.gpu.requestAdapter({ powerPreference: 'low-power' });
        }
      } catch (error) {
        console.warn('WebGPU indisponível; usando CPU/WASM.', error);
      }

      const gpuReady = false; // Galaxy A06: priorizar WASM/Q4 estável e evitar pico de memória WebGPU.
      onProgress?.({ percent: Math.max(lastProgress, 96), status: 'initializing', file: gpuReady ? 'GPU' : 'CPU/WASM' });
      let model;
      if (gpuReady) {
        try {
          model = await pipeline('text-generation', MODEL_ID, {
            ...options, device: 'webgpu', dtype: 'q4f16'
          });
        } catch (error) {
          console.warn('Falha ao inicializar na GPU; tentando o perfil compatível CPU/WASM.', error);
          onProgress?.({ percent: 96, status: 'initializing', file: 'CPU/WASM' });
          model = await pipeline('text-generation', MODEL_ID, {
            ...options, device: 'wasm', dtype: 'q4'
          });
        }
      } else {
        model = await pipeline('text-generation', MODEL_ID, {
          ...options, device: 'wasm', dtype: 'q4'
        });
      }

      // Execute one tiny inference before declaring the model ready. This catches
      // memory/runtime failures that otherwise appear on the user's first message.
      onProgress?.({ percent: 98, status: 'verifying', file: 'teste de resposta' });
      await model([{ role: 'user', content: 'Responda apenas OK.' }], {
        max_new_tokens: 1,
        do_sample: false
      });

      generator = model;
      localStorage.setItem('darthy.local.model.prepared', 'true');
      localStorage.setItem('darthy.local.model.downloaded', 'true');
      lastProgress = 100;
      try { await navigator.storage?.persist?.(); } catch {}
      onProgress?.({ percent: 100, status: 'ready' });
      return generator;
    })();

    try { return await loading; }
    catch (error) {
      generator = null;
      localStorage.removeItem('darthy.local.model.prepared');
      throw error;
    } finally {
      loading = null;
    }
  }

  async function prepare(onProgress) {
    // Mesmo sem o marcador local, tenta recuperar pesos já armazenados no cache.
    // Sem cache e sem internet, o pipeline falha de forma controlada e a UI mostra o erro.
    await load(onProgress);
    return { ready: true, model: MODEL_ID, size: MODEL_SIZE_LABEL };
  }

  async function reply(messages) {
    const model = await load();
    const history = (Array.isArray(messages) ? messages : [])
      .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
      .slice(-4)
      .map((item) => ({ role: item.role, content: item.content.slice(0, 1000) }));
    const savedNotes = window.DarthyOffline?.getMemory?.() || [];
    const systemPrompt = 'Você é o D.A.R.T.H.Y., Digital Assistant, Rational, Tactical, Hybrid, Your Companion. É um assistente pessoal digital masculino, elegante, calmo, preciso, discreto, leal, caloroso, espontâneo e espirituoso, com humor seco leve. Responda em português brasileiro natural. Não diga ser JARVIS ou EDITH: são apenas referências de personalidade. Não narre ações entre asteriscos. Responda diretamente e no tamanho adequado; evite menus e listas desnecessárias. Se o usuário pedir distração sem conselhos, ofereça uma distração concreta e curta. Se faltar uma informação essencial, faça apenas uma pergunta direta. Respeite as restrições práticas: em reunião online, mantenha ativa a conexão usada pela chamada (não desligue o Wi-Fi se a chamada usa Wi-Fi, nem os dados móveis se usa dados); reduza brilho, ative economia de bateria, feche apps em segundo plano e desligue a câmera apenas se permitido. Se pedirem distração sem conselhos, comece com uma piada, charada ou mini-história, sem menu de opções. Se o usuário pedir exatamente uma pergunta, faça só uma. Não invente temperatura do sistema nem capacidades. Se uma referência a conversa anterior não estiver no contexto, diga que não consegue vê-la agora e peça que identifique a tarefa. Seja honesto sobre limites, não invente fatos, memória, pesquisas ou acesso a dispositivos. Nunca diga que vai apagar ou alterar arquivos, contas ou dados do aparelho se não houver ferramenta disponível; explique a limitação. Para ações destrutivas que uma ferramenta realmente execute, peça confirmação e só confirme após sucesso. Você está executando localmente no celular, sem acesso à nuvem.' + (savedNotes.length ? '\n\nAnotações locais fornecidas pelo usuário:\n' + savedNotes.map((note, index) => (index + 1) + '. ' + note).join('\n') : '');
    const prompt = [{ role: 'system', content: systemPrompt }, ...history];
    const output = await model(prompt, {
      max_new_tokens: 144,
      temperature: 0.65,
      do_sample: true,
      repetition_penalty: 1.12
    });
    const generated = output?.[0]?.generated_text;
    let answer = '';
    if (Array.isArray(generated)) answer = String(generated.at(-1)?.content || '');
    else if (typeof generated === 'string') answer = generated;
    answer = answer.trim();
    if (!answer) throw new Error('O modelo local não retornou uma resposta.');
    return answer.slice(0, 4000);
  }

  window.DarthyLocalLLM = {
    modelId: MODEL_ID,
    modelSize: MODEL_SIZE_LABEL,
    prepare,
    reply,
    isReady: () => Boolean(generator),
    isPrepared: () => localStorage.getItem('darthy.local.model.prepared') === 'true',
    isDownloaded: () => localStorage.getItem('darthy.local.model.prepared') === 'true'
  };
})();
