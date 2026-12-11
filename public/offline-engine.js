(() => {
  const MEMORY_KEY = 'darthy.offline.memory.v1';
  const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  const getMemory = () => {
    try {
      const value = JSON.parse(localStorage.getItem(MEMORY_KEY) || '[]');
      return Array.isArray(value) ? value.filter((item) => typeof item === 'string').slice(-40) : [];
    } catch { return []; }
  };
  const setMemory = (items) => localStorage.setItem(MEMORY_KEY, JSON.stringify(items.slice(-40)));

  function calculate(expression) {
    const source = String(expression || '').replace(/,/g, '.').replace(/\s+/g, '');
    if (!source || source.length > 80 || !/^[0-9.+*/%()\-]+$/.test(source)) return null;
    let index = 0;
    function primary() {
      if (source[index] === '+') { index++; return primary(); }
      if (source[index] === '-') { index++; return -primary(); }
      if (source[index] === '(') {
        index++;
        const value = sum();
        if (source[index++] !== ')') throw new Error('parenthesis');
        return value;
      }
      const match = source.slice(index).match(/^(?:\d+\.?\d*|\.\d+)/);
      if (!match) throw new Error('number');
      index += match[0].length;
      return Number(match[0]);
    }
    function product() {
      let value = primary();
      while (['*', '/', '%'].includes(source[index])) {
        const operator = source[index++];
        const right = primary();
        if ((operator === '/' || operator === '%') && right === 0) throw new Error('zero');
        value = operator === '*' ? value * right : operator === '/' ? value / right : value % right;
      }
      return value;
    }
    function sum() {
      let value = product();
      while (source[index] === '+' || source[index] === '-') {
        const operator = source[index++];
        const right = product();
        value = operator === '+' ? value + right : value - right;
      }
      return value;
    }
    try {
      const result = sum();
      if (index !== source.length || !Number.isFinite(result)) return null;
      return Number(result.toFixed(8));
    } catch { return null; }
  }

  function localTime() {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' }).format(new Date());
  }

  function reply(messages = [], options = {}) {
    const history = Array.isArray(messages) ? messages : [];
    const latest = [...history].reverse().find((item) => item?.role === 'user')?.content || '';
    const text = String(latest).trim();
    const value = normalize(text);
    const name = localStorage.getItem('darthy.name');
    const greeting = name ? ', ' + name : '';
    const prefix = 'Estou no modo local, sem conexão com a nuvem. ';
    const remember = text.match(/^(?:lembre-se que|lembre que|guarde que|anote que)\s+(.{3,300})$/i);
    if (remember) {
      const items = getMemory();
      items.push(remember[1].trim());
      setMemory(items);
      return 'Anotado neste aparelho. Vou manter isso na memória local do D.A.R.T.H.Y. enquanto os dados do aplicativo forem preservados.';
    }
    if (/^(?:o que voce lembra|o que voce guardou|minhas memorias|o que eu pedi para lembrar)\??$/.test(value)) {
      const items = getMemory();
      return items.length ? 'Estas são as informações guardadas localmente:\n' + items.map((item, index) => (index + 1) + '. ' + item).join('\n') : 'Ainda não há informações guardadas na memória local. Você pode dizer: “Lembre-se que ...”.';
    }
    const forget = value.match(/^(?:esqueca|apague da memoria|remova da memoria)\s+(.{2,200})$/i);
    if (forget) {
      const needle = normalize(forget[1]);
      const items = getMemory().filter((item) => !normalize(item).includes(needle));
      setMemory(items);
      return 'Revisei a memória local e removi as anotações que correspondiam ao trecho informado.';
    }
    const math = value.match(/(?:quanto e|calcule|calcula|resultado de)\s*([0-9.,+*/%()\- ]{1,80})\??$/i);
    if (math) {
      const result = calculate(math[1]);
      if (result !== null) return 'Fazendo a conta localmente: ' + math[1].trim() + ' = ' + result.toLocaleString('pt-BR') + '.';
    }
    if (/^(?:que horas sao|qual a hora|data de hoje|que dia e hoje|qual a data)\??$/.test(value)) {
      return 'A data e hora deste aparelho são: ' + localTime() + '.';
    }
    if (/^(oi|ola|eai|e ai|bom dia|boa tarde|boa noite|opa|salve)[!. ]*$/.test(value)) {
      return 'Olá' + greeting + '. Estou funcionando pelo núcleo local. Posso conversar, consultar a hora do aparelho, fazer cálculos simples e acessar suas anotações salvas, mesmo sem internet. O que precisa?';
    }
    if (/(quem e voce|o que voce consegue fazer|o que voce faz|ajuda|comandos offline)/.test(value)) {
      return 'Sou o D.A.R.T.H.Y. No modo local consigo manter esta conversa no aparelho, consultar data e hora, resolver contas simples e guardar ou recuperar anotações. Para pesquisas atuais, análise avançada de imagens e respostas mais complexas, preciso reconectar ao núcleo online.';
    }
    if (/(obrigad|valeu|brigad)/.test(value)) {
      return 'Disponha' + greeting + '. Continuo por aqui, mesmo sem a nuvem.';
    }
    if (/(tchau|ate mais|falou|vou nessa)/.test(value)) {
      return 'Até mais' + greeting + '. Suas conversas continuam salvas neste aparelho.';
    }
    if (/(triste|ansioso|ansiosa|cansado|cansada|dia ruim|dia pessimo|desanimad|sozinho|sozinha)/.test(value)) {
      return 'Sinto muito que as coisas estejam pesadas agora. Não vou fingir que consigo resolver tudo com uma frase, mas posso ficar nesta conversa e ajudar você a organizar o que está acontecendo, um pedaço de cada vez. Quer me contar o que mais está pesando?';
    }
    if (/^(?:lembra|voce lembra|se lembra)/.test(value)) {
      const items = getMemory();
      if (items.length) return 'Tenho estas anotações locais disponíveis:\n' + items.map((item, index) => (index + 1) + '. ' + item).join('\n');
    }
    const lastAssistant = [...history].reverse().find((item) => item?.role === 'assistant')?.content;
    if (options.hasAttachments) {
      return prefix + 'Recebi a mensagem, mas não consigo interpretar anexos ou imagens sem o serviço online. Se você descrever o conteúdo em texto, consigo ajudar com as funções locais.';
    }
    if (value.length < 3) return prefix + 'Pode desenvolver um pouco mais? Quero entender exatamente o que você precisa.';
    return prefix + 'Consigo continuar a conversa e usar as informações já salvas neste aparelho, mas este pedido parece exigir conhecimento ou raciocínio que o pequeno núcleo local não oferece com segurança. Não vou inventar uma resposta. Quando a internet voltar, posso encaminhar a mesma pergunta ao modelo online. Se quiser, também posso ajudar com cálculos, anotações ou organizar a ideia em etapas.';
  }

  window.DarthyOffline = { reply, calculate, getMemory };
})();