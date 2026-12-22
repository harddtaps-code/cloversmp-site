// Rankings ao vivo: plugin CloverSite no servidor, passando pelo Cloudflare.
const AO_VIVO = 'https://api.cloversmp.com/rankings.json';
// Cópia guardada no site, usada quando o servidor não responde.
const RESERVA = 'dados.json';

const br = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const kdr = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tempo = m => m >= 60 ? `${br.format(Math.floor(m / 60))}h ${Math.floor(m % 60)}min` : `${m}min`;

const CATEGORIAS = [
  ['dinheiro', 'Dinheiro', v => '$ ' + br.format(v)],
  ['kills', 'Kills', br.format],
  ['mortes', 'Mortes', br.format],
  ['tempo', 'Tempo de jogo', tempo],
  ['trevos', 'Trevos', br.format],
  ['quebrados', 'Blocos quebrados', br.format],
  ['colocados', 'Blocos colocados', br.format],
  ['clans', 'Clans por KDR', kdr.format],
];

const $ = s => document.querySelector(s);
const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};

let dados = null, aoVivo = false, atual = 'dinheiro';

/* Abas: #conexao, #rankings e #rankings/<ranking> */
function abrirAba() {
  const [aba, cat] = location.hash.slice(1).split('/');
  const rank = aba === 'rankings';
  if (rank && CATEGORIAS.some(c => c[0] === cat)) atual = cat;
  $('#aba-conexao').hidden = rank;
  $('#aba-rankings').hidden = !rank;
  document.querySelectorAll('[data-aba]').forEach(a => {
    if ((a.dataset.aba === 'rankings') === rank) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = rank ? 'Rankings | CloverSMP' : 'CloverSMP';
  if (rank) { desenhar(); buscar(); }
}

async function ler(url, ms) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(r.status);
  const j = await r.json();
  if (!j.rankings || !Object.keys(j.rankings).length) throw new Error('vazio');
  return j;
}

let buscando = false;
async function buscar() {
  if (buscando) return;
  buscando = true;
  try {
    dados = await ler(AO_VIVO, 8000);
    aoVivo = true;
  } catch {
    aoVivo = false;
    if (!dados) try { dados = await ler(RESERVA, 8000); } catch { /* mostra o aviso */ }
  }
  buscando = false;
  desenhar();
}

function haQuanto(ms) {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 2) return 'agora há pouco';
  if (m < 60) return `há ${m} minutos`;
  if (m < 120) return 'há 1 hora';
  if (m < 2880) return `há ${Math.floor(m / 60)} horas`;
  return `há ${Math.floor(m / 1440)} dias`;
}

function desenhar() {
  const cx = $('#categorias');
  if (!cx.children.length) for (const [id, nome] of CATEGORIAS) {
    const b = el('button', '', nome);
    b.type = 'button';
    b.dataset.id = id;
    b.onclick = () => { atual = id; history.replaceState(null, '', '#rankings/' + id); desenhar(); };
    cx.append(b);
  }
  for (const b of cx.children) b.setAttribute('aria-pressed', b.dataset.id === atual);

  const lista = $('#lista');
  if (!dados) {
    if (!buscando) {
      $('#quando').textContent = 'Não deu para carregar os rankings.';
      lista.replaceChildren(el('p', 'vazio', 'O servidor não respondeu. Ele pode estar reiniciando: volte em alguns minutos.'));
    }
    return;
  }
  $('#quando').textContent = `Atualizado ${haQuanto(dados.atualizado)}.` +
    (aoVivo ? '' : ' O servidor não respondeu agora, então estes são os últimos dados salvos.');

  const [, , formato] = CATEGORIAS.find(c => c[0] === atual);
  const linhas = dados.rankings[atual] || [];
  if (!linhas.length) {
    lista.replaceChildren(el('p', 'vazio', 'Este ranking ainda não tem dados. Volte daqui a pouco.'));
    return;
  }
  const ol = el('ol', 'linhas');
  linhas.forEach((x, i) => {
    const li = el('li', i < 3 ? 'top' + (i + 1) : '');
    li.append(el('span', 'pos', i + 1));
    if (atual === 'clans') {
      li.append(el('span', 'tag', (x.tag || x.nome).slice(0, 4)));
    } else {
      const img = el('img');
      img.alt = ''; img.loading = 'lazy'; img.width = img.height = 40;
      // Contas Bedrock (com ponto) e nicks escondidos usam a cabeça padrão.
      const nick = x.escondido || !/^\w{1,16}$/.test(x.nome) ? 'MHF_Steve' : x.nome;
      img.src = `https://mc-heads.net/avatar/${nick}/40`;
      li.append(img);
    }
    const q = el('span', 'quem', x.nome);
    if (atual === 'clans') q.append(el('small', '', `${br.format(x.kills)} kills, ${br.format(x.mortes)} mortes, ${x.membros} ${x.membros === 1 ? 'membro' : 'membros'}`));
    li.append(q, el('span', 'valor', formato(x.valor)));
    ol.append(li);
  });
  lista.replaceChildren(ol);
}

let some;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copiar]');
  if (!b) return;
  let msg = 'Copiado: ' + b.dataset.copiar;
  try { await navigator.clipboard.writeText(b.dataset.copiar); }
  catch { msg = 'Não deu para copiar. Selecione o texto e copie.'; }
  const a = $('#aviso');
  a.textContent = msg;
  a.classList.add('ver');
  clearTimeout(some);
  some = setTimeout(() => a.classList.remove('ver'), 2200);
});

addEventListener('hashchange', abrirAba);
setInterval(() => { if (!document.hidden && !$('#aba-rankings').hidden) buscar(); }, 60000);
abrirAba();