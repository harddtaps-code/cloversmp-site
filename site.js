// Dados ao vivo: plugin CloverSite no servidor, passando pelo Cloudflare.
const API = 'https://api.cloversmp.com/';
// Cópias guardadas no site, usadas quando o servidor não responde.
const RESERVA = { 'rankings.json': 'dados.json', 'jogadores.json': 'jogadores.json' };

const br = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const kdr = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tempo = m => m >= 60 ? `${br.format(Math.floor(m / 60))}h ${Math.floor(m % 60)}min` : `${Math.floor(m)}min`;

/* id, nome na aba, coluna do valor, formato */
const CATEGORIAS = [
  ['dinheiro', 'Dinheiro', 'Dinheiro', v => '$' + br.format(v)],
  ['kills', 'Kills', 'Kills', v => br.format(v)],
  ['mortes', 'Mortes', 'Mortes', v => br.format(v)],
  ['tempo', 'Tempo', 'Tempo de jogo', tempo],
  ['trevos', 'Trevos', 'Trevos', v => br.format(v)],
  ['quebrados', 'Quebrados', 'Blocos quebrados', v => br.format(v)],
  ['colocados', 'Colocados', 'Blocos colocados', v => br.format(v)],
  ['clans', 'Clans', 'KDR', v => kdr.format(v)],
];

/* ------------------------------------------------------------------ ícones */
const CORES = { k: '#190606', w: '#f3eeee', c: '#7fe0e6', y: '#ffd83d', o: '#c98a12', r: '#d8141d', R: '#ff5a5f', b: '#8a5a35', d: '#5f3b22', g: '#8f8f98' };
const DESENHOS = {
  dinheiro: '...kkkk.../.kkyyyykk./.kywwyyok./kywyooyyok/kywyooyyok/kyyyooyyok/kyyyooyyok/.kyyyyyok./.kkooookk./...kkkk...',
  kills: '........kk/.......kwk/......kwck/.....kwck./kk..kwck../kokkwck.../.koock..../.kbok...../kbkkok..../kk..kk....',
  mortes: '..kkkkkk../.kwwwwwwk./kwwwwwwwwk/kwkkwwkkwk/kwkkwwkkwk/kwwwkkwwwk/.kwwwwwwk./.kwkwwkwk./.kwkwwkwk./..kkkkkk..',
  tempo: '..kkkkkk../.kyyyyyyk./kywwwwwwok/kywwkwwwok/kywwkwwwok/kywwkkkwok/kywwwwwwok/kywwwwwwok/.kooooook./..kkkkkk..',
  trevos: '.kkk.kkk../krRrkrRrk./krrrrrrrk./.krrRrrk../krrrrrrrk./krRrkrRrk./.kkkrkkk../....krk.../.....krk../......kk..',
  quebrados: '..kkkkk.../.kccccckk./..kkkccbk./....kbbck./...kbkkck./..kbk.kck./.kbk..kck./kbk...kck./kbk....k../.k........',
  colocados: 'kkkkkkkkkk/kRrRRrRRrk/krRrrRrrRk/kbrbbrbbrk/kbbdbbbbbk/kdbbbbdbbk/kbbbdbbbbk/kbdbbbbdbk/kbbbbdbbbk/kkkkkkkkkk',
  clans: '....kk..../.kkkkkkkk./.krrrrrrk./.krwrrwrk./.krrwwrrk./.krrwwrrk./.krwrrwrk./.krrrrrrk./.krrkkrrk./..kk..kk..',
};
function icone(id) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 10 10');
  s.setAttribute('shape-rendering', 'crispEdges');
  s.setAttribute('aria-hidden', 'true');
  DESENHOS[id].split('/').forEach((l, y) => [...l].forEach((c, x) => {
    if (c === '.') return;
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    for (const [k, v] of Object.entries({ x, y, width: 1, height: 1, fill: CORES[c] })) r.setAttribute(k, v);
    s.append(r);
  }));
  return s;
}

/* ------------------------------------------------------------------ utilidades */
const $ = s => document.querySelector(s);
const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};
const medalha = p => p >= 1 && p <= 3 ? ' p' + p : '';

/* Nick sem conta oficial recebe sempre a mesma imagem do mc-heads; aí usamos o Steve,
   porque o NMSR sorteia uma skin diferente em cada desenho. */
const contas = new Map();
const tamanhoSkin = nick => fetch('https://mc-heads.net/skin/' + nick).then(r => r.blob()).then(b => b.size);
function contaExiste(nick) {
  if (!contas.has('_')) contas.set('_', tamanhoSkin('zz9nick_naoexi').catch(() => -1));
  if (!contas.has(nick)) contas.set(nick, Promise.all([contas.get('_'), tamanhoSkin(nick)]).then(([a, b]) => a !== b).catch(() => true));
  return contas.get(nick);
}

/* Skin escolhida no servidor; sem ela, a skin da conta com o mesmo nick. */
function skin(tipo, nick, textura, classe) {
  const img = el('img', classe);
  const quem = textura || (/^\w{3,16}$/.test(nick || '') ? nick : 'MHF_Steve');
  const cabeca = `https://mc-heads.net/avatar/${quem}/64`;
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  if (tipo === 'cabeca') img.src = cabeca;
  else {
    img.onerror = () => { img.onerror = null; img.classList.add('cabeca'); img.src = cabeca; };
    const por = q => { img.src = `https://nmsr.nickac.dev/${tipo}/${q}`; };
    if (textura || quem === 'MHF_Steve') por(quem);
    else contaExiste(quem).then(sim => por(sim ? quem : 'MHF_Steve'));
  }
  return img;
}

function haQuanto(ms) {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 2) return 'agora há pouco';
  if (m < 60) return `há ${m} minutos`;
  if (m < 120) return 'há 1 hora';
  if (m < 2880) return `há ${Math.floor(m / 60)} horas`;
  return `há ${Math.floor(m / 1440)} dias`;
}

/* ------------------------------------------------------------------ dados */
let dados = null, aoVivo = false, atual = 'dinheiro', buscando = false;
let todos = null, porNick = new Map();

async function ler(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(r.status);
  const j = await r.json();
  if (!(j.jogadores?.length || Object.keys(j.rankings || {}).length)) throw new Error('vazio');
  return j;
}
async function pegar(arquivo, temAntigo) {
  try { return [await ler(API + arquivo), true]; } catch { /* tenta a cópia */ }
  if (temAntigo) return [null, false];
  try { return [await ler(RESERVA[arquivo]), false]; } catch { return [null, false]; }
}
async function buscar() {
  if (buscando) return;
  buscando = true;
  const [[r, vivo], [j]] = await Promise.all([pegar('rankings.json', dados), pegar('jogadores.json', todos)]);
  aoVivo = vivo;
  if (r) dados = r;
  if (j) {
    todos = j;
    porNick = new Map(j.jogadores.map(x => [x.n.toLowerCase(), x]));
  }
  buscando = false;
  desenhar();
  sugerir();
  if (rota().perfil) abrirPerfil(rota().perfil);
}

/* ------------------------------------------------------------------ abas
   #conexao, #rankings/<ranking> e #jogador/<nick> */
function rota() {
  let [aba, x] = location.hash.slice(1).split('/');
  try { x = decodeURIComponent(x || ''); } catch { x = ''; }
  return { aba: ['anuncios', 'conta', 'denuncias'].includes(aba) ? aba : aba === 'rankings' || aba === 'jogador' ? 'rankings' : 'conexao', rank: aba === 'rankings' || aba === 'jogador', cat: aba === 'rankings' ? x : '', perfil: aba === 'jogador' ? x : '' };
}
function navegar() {
  const { aba, rank, cat, perfil } = rota();
  if (CATEGORIAS.some(c => c[0] === cat)) atual = cat;
  for (const a of ['conexao', 'anuncios', 'rankings', 'denuncias', 'conta']) $('#aba-' + a).hidden = a !== aba;
  document.querySelectorAll('[data-aba]').forEach(a => {
    if (a.dataset.aba === aba) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = perfil ? `${perfil} | CloverSMP` : { rankings: 'Rankings | CloverSMP', anuncios: 'Anúncios | CloverSMP', denuncias: 'Denúncias | CloverSMP', conta: 'Sua conta | CloverSMP' }[aba] || 'CloverSMP';
  if (perfil) abrirPerfil(perfil);
  else if ($('#perfil').open) $('#perfil').close();
  if (rank) {
    desenhar();
    if (!dados || Date.now() - dados.atualizado > 60000) buscar();
  }
}

/* ------------------------------------------------------------------ tabela */
function desenhar() {
  const cx = $('#categorias');
  if (!cx.children.length) for (const [id, nome] of CATEGORIAS) {
    const b = el('button');
    b.type = 'button';
    b.dataset.id = id;
    b.append(icone(id), el('span', '', nome));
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
    (aoVivo ? ' Clique em um jogador para ver as estatísticas.' : ' O servidor não respondeu agora, então estes são os últimos dados salvos.');

  const clans = atual === 'clans';
  const [, , coluna, formato] = CATEGORIAS.find(c => c[0] === atual);
  const linhas = dados.rankings[atual] || [];
  if (!linhas.length) {
    lista.replaceChildren(el('p', 'vazio', 'Este ranking ainda não tem dados. Volte daqui a pouco.'));
    return;
  }
  const cab = el('div', 'colunas');
  cab.setAttribute('aria-hidden', 'true');
  for (const t of ['#', '', clans ? 'Clan' : 'Jogador', clans ? '' : 'Outros rankings', coluna]) cab.append(el('span', '', t));
  cab.children[2].style.textAlign = 'left';
  cab.children[3].style.textAlign = 'center';

  const ol = el('ol', 'linhas');
  linhas.forEach((x, i) => {
    const li = el('li', i < 3 ? 'top' + (i + 1) : '');
    const j = !clans && !x.escondido ? porNick.get(x.nome.toLowerCase()) : null;
    const l = el(j ? 'button' : 'div', 'linha' + (clans ? ' clan' : ''));
    if (j) { l.type = 'button'; l.dataset.nick = x.nome; }
    const q = el('span', 'quem', x.nome);
    const outros = el('span', 'outros');
    if (clans) q.append(el('small', '', `${br.format(x.kills)} kills, ${br.format(x.mortes)} mortes, ${x.membros} ${x.membros === 1 ? 'membro' : 'membros'}`));
    if (j) {
      if (j.c) q.append(el('small', '', j.c));
      todos.campos.forEach((c, k) => {
        if (c === atual || c === 'mortes') return;
        const p = j.p[k], s = el('span', 'selo' + (medalha(p) || (p && p <= 50 ? '' : ' longe')));
        s.title = `${CATEGORIAS.find(z => z[0] === c)[2]}: ${p ? p + 'º lugar' : 'sem posição'}`;
        s.append(icone(c), el('span', '', p ? p : '-'));
        outros.append(s);
      });
    }
    l.append(el('span', 'pos', i + 1 + '.'),
      clans ? el('span', 'tag', (x.tag || x.nome).slice(0, 5)) : skin('bust', x.escondido ? '' : x.nome, x.skin, 'busto'),
      q, outros, el('span', 'valor', formato(x.valor)));
    li.append(l);
    ol.append(li);
  });
  lista.replaceChildren(cab, ol);
}

/* ------------------------------------------------------------------ perfil */
const janela = $('#perfil');
function abrirPerfil(nick) {
  const j = porNick.get(nick.toLowerCase());
  const fechar = el('button', 'fechar', 'X');
  fechar.type = 'button';
  fechar.setAttribute('aria-label', 'Fechar');
  fechar.onclick = () => janela.close();
  const d = el('div', 'dados');
  const nome = el('h2', '', j ? j.n : nick);
  nome.id = 'perfil-nick';
  d.append(nome);
  if (!j) {
    d.append(el('p', 'cla', !todos ? (buscando || !dados ? 'Carregando as estatísticas…' : 'Não deu para carregar as estatísticas agora. Tente de novo em alguns minutos.')
      : 'Não achei esse jogador. Confira se o nick está certo.'));
    janela.replaceChildren(fechar, d);
  } else {
    d.append(el('p', 'cla', j.c ? 'Clan ' + j.c : 'Sem clan'));
    const dl = el('dl', 'stats');
    const v = c => j.v[todos.campos.indexOf(c)] || 0;
    const caixa = (ic, titulo, valor, p, total) => {
      const c = el('div');
      c.append(icone(ic), el('dt', '', titulo), el('dd', '', valor));
      if (total != null) c.append(el('dd', 'lugar' + medalha(p), p ? `${br.format(p)}º de ${br.format(total)}` : 'Sem posição'));
      dl.append(c);
    };
    todos.campos.forEach((c, k) => {
      const [, , titulo, formato] = CATEGORIAS.find(z => z[0] === c);
      // O LiteEco só informa os mais ricos: fora dessa lista o saldo é desconhecido, não zero.
      if (c === 'dinheiro' && !j.p[k]) caixa(c, titulo, `Fora do top ${todos.totais[c]}`);
      else caixa(c, titulo, formato(j.v[k]), j.p[k], todos.totais[c]);
    });
    caixa('kills', 'KDR', kdr.format(v('kills') / Math.max(1, v('mortes'))));
    d.append(dl);
    const f = el('div', 'ficha'), p = el('div', 'pele');
    const img = skin('fullbody', j.n, j.s);
    img.loading = 'eager';
    img.alt = 'Skin de ' + j.n;
    p.append(img);
    f.append(p, d);
    janela.replaceChildren(fechar, f);
  }
  if (!janela.open) janela.showModal();
}
janela.addEventListener('close', () => {
  if (rota().perfil) { history.replaceState(null, '', '#rankings/' + atual); navegar(); }
});
janela.addEventListener('click', e => { if (e.target === janela) janela.close(); });
$('#lista').addEventListener('click', e => {
  const b = e.target.closest('[data-nick]');
  if (b) location.hash = '#jogador/' + encodeURIComponent(b.dataset.nick);
});

/* ------------------------------------------------------------------ busca */
const campo = $('#nick'), achados = $('#achados');
let alvo = 0;
function sugerir() {
  const q = campo.value.trim().toLowerCase();
  achados.hidden = !q || document.activeElement !== campo && !achados.contains(document.activeElement);
  if (!q) return;
  if (!todos) { achados.replaceChildren(el('p', '', buscando ? 'Carregando os jogadores…' : 'Não deu para carregar os jogadores agora.')); return; }
  const k = todos.campos.indexOf(atual === 'clans' ? 'kills' : atual);
  const nota = n => n === q ? 0 : n.startsWith(q) ? 1 : 2;
  const r = todos.jogadores.filter(x => x.n.toLowerCase().includes(q))
    .sort((a, b) => nota(a.n.toLowerCase()) - nota(b.n.toLowerCase()) || (a.p[k] || 1e9) - (b.p[k] || 1e9)).slice(0, 7);
  alvo = 0;
  achados.replaceChildren(...(r.length ? r.map((x, i) => {
    const b = el('button', i ? '' : 'alvo');
    b.type = 'button';
    b.dataset.nick = x.n;
    b.append(skin('cabeca', x.n, x.s), el('span', '', x.n), el('small', '', x.p[k] ? br.format(x.p[k]) + 'º' : ''));
    return b;
  }) : [el('p', '', 'Nenhum jogador com esse nick.')]));
}
function escolher(b) {
  if (!b) return;
  campo.value = '';
  achados.hidden = true;
  location.hash = '#jogador/' + encodeURIComponent(b.dataset.nick);
}
campo.addEventListener('input', sugerir);
campo.addEventListener('focus', sugerir);
campo.addEventListener('keydown', e => {
  const bs = achados.querySelectorAll('button');
  if (e.key === 'Escape') achados.hidden = true;
  if (!bs.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  bs[alvo].classList.remove('alvo');
  alvo = (alvo + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length;
  bs[alvo].classList.add('alvo');
  bs[alvo].scrollIntoView({ block: 'nearest' });
});
$('#busca').addEventListener('submit', e => { e.preventDefault(); escolher(achados.querySelectorAll('button')[alvo]); });
achados.addEventListener('click', e => escolher(e.target.closest('button')));
document.addEventListener('pointerdown', e => { if (!$('#busca').contains(e.target)) achados.hidden = true; });

/* ------------------------------------------------------------------ copiar IP */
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

/* ------------------------------------------------------------------ cenário
   Desenhado em pixels de 4x4 na tela; cada bloco tem 16 pixels, como no jogo. */
const B = 16, ALT = 112;
const sorte = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296);
const TERRA = ['#33191a', '#2b1414', '#3a1f1d', '#241010'];

function terra(g, x, y, r, cores = TERRA) {
  for (let i = 0; i < B; i += 2) for (let j = 0; j < B; j += 2) {
    g.fillStyle = cores[r() * cores.length | 0];
    g.fillRect(x + i, y + j, 2, 2);
  }
}
function chao() {
  const c = document.createElement('canvas'), n = 10;
  c.width = c.height = B * n;
  const g = c.getContext('2d'), r = sorte(77);
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) terra(g, x * B, y * B, r, ['#231011', '#1f0e0e', '#271313', '#1b0b0c']);
  // Alguns minérios de redstone enterrados.
  for (const [x, y] of [[1, 2], [2, 2], [7, 4], [4, 7], [8, 8], [8, 9]]) for (const [i, j] of [[3, 3], [9, 2], [6, 7], [11, 9], [3, 11]]) {
    g.fillStyle = '#6d1217'; g.fillRect(x * B + i, y * B + j, 3, 2);
    g.fillStyle = '#9b2026'; g.fillRect(x * B + i, y * B + j, 1, 1);
  }
  document.body.style.background = `#1c0c0b url(${c.toDataURL()}) 0 448px / ${B * n * 4}px`;
}
function cena() {
  const c = $('#cena'), W = Math.ceil(document.documentElement.clientWidth / 4);
  if (c.width === W && c.height === ALT) return;
  c.width = W; c.height = ALT;
  const g = c.getContext('2d'), r = sorte(2026);
  ['#1a0510', '#270713', '#380a16', '#4d0d18', '#66121b', '#84191f', '#a42623', '#bf3a29'].forEach((cor, i) => { g.fillStyle = cor; g.fillRect(0, i * 13, W, 14); });
  for (let i = 0; i < 110; i++) {
    const x = r() * 520 | 0, y = r() * 44 | 0;
    g.fillStyle = r() < .3 ? '#ffe9e0' : '#a8606a';
    g.fillRect(x, y, 1, 1);
  }
  // Lua quadrada
  const lx = W * (W > 200 ? .74 : .8) | 0, ly = W > 200 ? 22 : 2;
  g.fillStyle = 'rgba(255,200,180,.10)'; g.fillRect(lx - 5, ly - 5, 28, 28);
  g.fillStyle = '#ffe3d3'; g.fillRect(lx, ly, 18, 18);
  g.fillStyle = '#eab9a8'; for (const [x, y, w] of [[3, 3, 4], [11, 5, 3], [6, 11, 5], [13, 13, 3]]) g.fillRect(lx + x, ly + y, w, 3);
  // Nuvens
  g.fillStyle = 'rgba(255,190,180,.16)';
  for (let x = -20, i = 0; x < W; x += 62, i++) { const y = 30 + (i * 17 % 26); g.fillRect(x, y, 34, 4); g.fillRect(x + 8, y - 4, 18, 4); }
  // Montanhas ao fundo
  for (const [cor, base, amp, passo, f] of [['#5d1119', 62, 15, 8, .35], ['#3f0b12', 76, 11, 8, .5]]) {
    g.fillStyle = cor;
    for (let x = 0, i = 0; x < W; x += passo, i++) {
      const h = Math.round((Math.sin(i * f) + Math.sin(i * f * 2.3 + 1) * .6) * amp / 4) * 4;
      g.fillRect(x, base - h, passo, ALT);
    }
  }
  // Terreno em blocos inteiros: a base continua no fundo da página.
  const topo = i => 5 + (Math.sin(i * .55 + 2) > .45 ? -1 : Math.sin(i * .37) < -.75 ? 1 : 0);
  for (let i = 0; i * B < W; i++) {
    const t = topo(i);
    for (let y = t; y < 7; y++) terra(g, i * B, y * B, r);
    for (let x = 0; x < B; x++) {
      const a = 3 + (r() * 3 | 0);
      g.fillStyle = r() < .5 ? '#a3161d' : '#8a1118'; g.fillRect(i * B + x, t * B, 1, a);
      g.fillStyle = r() < .5 ? '#d3333a' : '#b81d24'; g.fillRect(i * B + x, t * B, 1, 1);
    }
    if (i % 5 === 1 && Math.abs(i * B + 8 - W / 2) > 95 && Math.abs(i * B - lx) > 24) { // árvore
      const x = i * B, y = t * B;
      g.fillStyle = '#3a1d16'; g.fillRect(x + 5, y - 26, 6, 26);
      g.fillStyle = '#552c20'; g.fillRect(x + 5, y - 26, 2, 26);
      for (const [a, b, w, h] of [[-10, -40, 36, 16], [-3, -50, 22, 12]]) for (let p = 0; p < w; p += 2) for (let q = 0; q < h; q += 2) {
        g.fillStyle = ['#5a0c13', '#690e16', '#4b0a10', '#7a131b'][r() * 4 | 0];
        g.fillRect(x + a + p, y + b + q, 2, 2);
      }
    } else if (i % 4 === 3 && Math.abs(i * B + 8 - W / 2) > 80) { // trevo de quatro folhas
      const x = i * B + 5, y = t * B;
      g.fillStyle = '#5c0c12'; g.fillRect(x + 2, y - 3, 1, 3);
      g.fillStyle = '#ff5a5f'; g.fillRect(x, y - 7, 2, 2); g.fillRect(x + 3, y - 7, 2, 2); g.fillRect(x, y - 4, 2, 2); g.fillRect(x + 3, y - 4, 2, 2);
      g.fillStyle = '#d8141d'; g.fillRect(x + 2, y - 6, 1, 3);
    }
  }
}

chao();
cena();
addEventListener('resize', cena);
addEventListener('hashchange', navegar);
setInterval(() => { if (!document.hidden && rota().rank) buscar(); }, 60000);
navegar();
