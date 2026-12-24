// Abas Anúncios e Entrar. O servidor delas é o Worker em conta.cloversmp.com.
// Quem é admin é decidido lá: esconder os botões aqui é só aparência.
const CONTA = location.hostname === 'localhost' ? 'http://localhost:8787' : 'https://conta.cloversmp.com';

let eu = null, anuncios = null, editando = null, imagens = [];

async function pedir(caminho, op = {}) {
  let r;
  try {
    r = await fetch(CONTA + caminho, {
      credentials: 'include', signal: AbortSignal.timeout(30000), ...op,
      headers: { ...(op.method ? { 'X-Clover': '1' } : {}), ...op.headers },
    });
  } catch { throw new Error('Sem resposta. Confira sua internet e tente de novo.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || (r.status === 429 ? 'Muitos pedidos seguidos. Espere um pouco.' : 'Não deu certo. Tente de novo.'));
  return j;
}

/* ------------------------------------------------------------------ texto do anúncio
   Tudo vira texto puro; só **negrito**, [nome](https://link) e links soltos ganham formato. */
function escrever(destino, texto) {
  const link = (url, nome) => {
    let u;
    try { u = new URL(url); } catch { return document.createTextNode(nome); }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return document.createTextNode(nome);
    const a = el('a', '', nome);
    a.href = u.href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  };
  for (const paragrafo of texto.split(/\n{2,}/)) {
    const p = el('p');
    paragrafo.split('\n').forEach((linha, i) => {
      if (i) p.append(el('br'));
      let fim = 0;
      for (const m of linha.matchAll(/\*\*([^*]+)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g)) {
        p.append(linha.slice(fim, m.index));
        p.append(m[1] ? el('strong', '', m[1]) : m[3] ? link(m[3], m[2]) : link(m[0], m[0]));
        fim = m.index + m[0].length;
      }
      p.append(linha.slice(fim));
    });
    destino.append(p);
  }
}

/* ------------------------------------------------------------------ conta */
const lembrar = v => { try { v ? localStorage.setItem('entrou', '1') : localStorage.removeItem('entrou'); } catch { /* sem armazenamento */ } };
const lembrado = () => { try { return !!localStorage.getItem('entrou'); } catch { return true; } };

const AVISOS = {
  cancelado: 'Você cancelou a entrada pelo Discord.',
  expirou: 'A entrada demorou demais. Tente de novo.',
  falhou: 'O Discord não confirmou sua conta. Tente de novo em alguns minutos.',
};

function foto(tam) {
  const i = el('img', 'foto');
  i.alt = ''; i.width = i.height = tam;
  i.src = eu.avatar ? `https://cdn.discordapp.com/avatars/${eu.id}/${eu.avatar}.png?size=128` : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(eu.id) >> 22n) % 6}.png`;
  return i;
}

function desenharConta(aviso) {
  const nav = $('#nav-conta');
  nav.replaceChildren(...(eu?.logado ? [foto(24), el('span', '', eu.nome)] : ['Entrar']));
  const c = $('#conta');
  const partes = [];
  if (aviso) { const p = el('p', 'erro', aviso); p.setAttribute('role', 'alert'); partes.push(p); }
  if (!eu) partes.push(el('p', '', 'Verificando sua conta…'));
  else if (!eu.logado) {
    const a = el('a', 'botao discord', 'Entrar com o Discord');
    a.href = CONTA + '/entrar';
    partes.push(el('p', '', 'Entre com a sua conta do Discord. O site só recebe seu nome, sua foto e seu ID: nunca a senha, o e-mail ou as mensagens.'), a);
  } else {
    const d = el('div', 'eu'), t = el('div');
    t.append(el('h2', '', eu.nome), el('p', '', '@' + eu.usuario + (eu.admin ? ', administração do site' : '')));
    d.append(foto(72), t);
    partes.push(d);
    const b = el('div', 'acoes');
    if (eu.admin) {
      const n = el('a', 'botao', 'Escrever anúncio');
      n.href = '#anuncios';
      b.append(n);
      if (!eu.mfa) partes.push(el('p', 'erro', 'Ative a verificação em duas etapas no seu Discord. Quem invadir sua conta consegue postar aqui.'));
    }
    const s = el('button', 'botao cinza', 'Sair');
    s.type = 'button';
    s.onclick = async () => {
      s.disabled = true;
      try { await pedir('/sair', { method: 'POST' }); eu = { logado: false }; lembrar(false); desenharConta(); mostrarEditor(); desenharAnuncios(); dispatchEvent(new Event('conta')); }
      catch (e) { desenharConta(e.message); }
    };
    b.append(s);
    partes.push(b);
  }
  c.replaceChildren(...partes);
}

let verificando = null;
function verificar(aviso) {
  verificando ||= pedir('/eu').then(r => { eu = r; lembrar(r.logado); return aviso; }, e => { eu = { logado: false }; return aviso || (lembrado() ? e.message : ''); })
    .then(a => { verificando = null; desenharConta(a); mostrarEditor(); if (eu.admin) carregarAnuncios(); dispatchEvent(new Event('conta')); });
}

/* ------------------------------------------------------------------ lista */
const quando = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

async function carregarAnuncios() {
  try { anuncios = (await (eu?.admin ? pedir('/admin/anuncios') : pedir('/anuncios', { credentials: 'omit' }))).anuncios; }
  catch (e) {
    if (!anuncios) $('#anuncios').replaceChildren(el('p', 'cartao', 'Não deu para carregar os anúncios. ' + e.message));
    return;
  }
  desenharAnuncios();
}

function desenharAnuncios() {
  if (!anuncios) return;
  if (!anuncios.length) { $('#anuncios').replaceChildren(el('p', 'cartao', 'Nenhum anúncio por enquanto. As novidades do servidor vão aparecer aqui.')); return; }
  $('#anuncios').replaceChildren(...anuncios.map(a => {
    const c = el('article', 'cartao anuncio');
    const h = el('h2', '', a.titulo);
    const info = el('p', 'info', `${quando.format(a.criado)}, por ${a.autor}${a.editado ? ' (editado)' : ''}`);
    c.append(h, info);
    if (a.texto) { const t = el('div', 'texto'); escrever(t, a.texto); c.append(t); }
    if (a.imagens.length) {
      const g = el('div', 'fotos' + (a.imagens.length > 1 ? ' varias' : ''));
      a.imagens.forEach((id, i) => {
        const l = el('a'), m = el('img');
        l.href = m.src = `${CONTA}/imagem/${id}`;
        l.target = '_blank'; l.rel = 'noopener';
        m.loading = 'lazy'; m.alt = `Imagem ${i + 1} do anúncio "${a.titulo}"`;
        l.append(m); g.append(l);
      });
      c.append(g);
    }
    if (eu?.admin) {
      const b = el('div', 'acoes'), e = el('button', 'botao cinza', 'Editar'), x = el('button', 'botao cinza', 'Apagar');
      e.type = x.type = 'button';
      e.onclick = () => editar(a);
      x.onclick = async () => {
        if (!x.dataset.certeza) { x.dataset.certeza = '1'; x.textContent = 'Apagar de vez?'; x.classList.remove('cinza'); setTimeout(() => { delete x.dataset.certeza; x.textContent = 'Apagar'; x.classList.add('cinza'); }, 4000); return; }
        x.disabled = true;
        try { await pedir('/admin/anuncios/' + a.id, { method: 'DELETE' }); if (editando === a.id) limpar(); await carregarAnuncios(); }
        catch (er) { erroEditor(er.message); x.disabled = false; }
      };
      b.append(e, x);
      c.append(b);
    }
    return c;
  }));
}

/* ------------------------------------------------------------------ editor (admin) */
const ed = $('#editor');
const erroEditor = m => { const p = $('#editor-erro'); p.textContent = m || ''; p.hidden = !m; };
function mostrarEditor() { ed.hidden = !eu?.admin; }

function desenharImagens() {
  $('#editor-fotos').replaceChildren(...imagens.map((x, i) => {
    const d = el('div', 'mini'), m = el('img'), b = el('button', 'fechar', 'X');
    m.src = x.ver; m.alt = `Imagem ${i + 1}`;
    b.type = 'button'; b.setAttribute('aria-label', `Tirar a imagem ${i + 1}`);
    b.onclick = () => { imagens.splice(i, 1); desenharImagens(); };
    d.append(m, b);
    return d;
  }));
}
function limpar() {
  editando = null; imagens = [];
  ed.reset(); erroEditor(''); desenharImagens();
  $('#editor-titulo').textContent = 'Novo anúncio';
  $('#publicar').textContent = 'Publicar';
  $('#cancelar').hidden = true;
}
function editar(a) {
  limpar();
  editando = a.id;
  ed.titulo.value = a.titulo; ed.texto.value = a.texto;
  imagens = a.imagens.map(id => ({ id, ver: `${CONTA}/imagem/${id}` }));
  desenharImagens();
  $('#editor-titulo').textContent = 'Editar anúncio';
  $('#publicar').textContent = 'Salvar';
  $('#cancelar').hidden = false;
  ed.scrollIntoView({ block: 'start' });
  ed.titulo.focus();
}

/* Diminui a foto e refaz o arquivo, o que também tira dados como o GPS. GIF vai como está. */
async function preparar(arquivo) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(arquivo.type)) throw new Error(`"${arquivo.name}" não é PNG, JPG, WEBP nem GIF.`);
  let blob = arquivo;
  if (arquivo.type !== 'image/gif') {
    const f = await createImageBitmap(arquivo).catch(() => { throw new Error(`Não consegui abrir "${arquivo.name}".`); });
    const k = Math.min(1, 1600 / Math.max(f.width, f.height)), c = el('canvas');
    c.width = Math.round(f.width * k); c.height = Math.round(f.height * k);
    c.getContext('2d').drawImage(f, 0, 0, c.width, c.height);
    blob = await new Promise(r => c.toBlob(r, 'image/webp', .88));
  }
  if (!blob || blob.size > 4 * 1024 * 1024) throw new Error(`"${arquivo.name}" passou de 4 MB.`);
  return { blob, ver: URL.createObjectURL(blob) };
}
$('#editor-arquivos').addEventListener('change', async e => {
  const fs = [...e.target.files];
  e.target.value = '';
  erroEditor('');
  for (const f of fs) {
    if (imagens.length >= 4) { erroEditor('Cada anúncio aceita até 4 imagens.'); break; }
    try { imagens.push(await preparar(f)); } catch (er) { erroEditor(er.message); }
  }
  desenharImagens();
});
$('#cancelar').onclick = limpar;
ed.addEventListener('submit', async e => {
  e.preventDefault();
  const b = $('#publicar'), nome = b.textContent;
  b.disabled = true; b.textContent = 'Enviando…'; erroEditor('');
  try {
    for (const x of imagens) if (!x.id) x.id = (await pedir('/admin/imagem', { method: 'POST', headers: { 'Content-Type': x.blob.type }, body: x.blob })).id;
    await pedir('/admin/anuncios' + (editando ? '/' + editando : ''), {
      method: editando ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titulo: ed.titulo.value, texto: ed.texto.value, imagens: imagens.map(x => x.id) }),
    });
    limpar();
    await carregarAnuncios();
  } catch (er) { erroEditor(er.message); b.textContent = nome; }
  b.disabled = false;
});

/* ------------------------------------------------------------------ abas */
function abaConta() {
  const [aba, motivo] = location.hash.slice(1).split('/');
  if (aba === 'conta') {
    if (motivo !== undefined) history.replaceState(null, '', '#conta');
    verificar(AVISOS[motivo]);
  }
  if (aba === 'anuncios') {
    if (!eu && lembrado()) verificar();
    if (!eu?.admin) carregarAnuncios();
  }
}
desenharConta();
addEventListener('hashchange', abaConta);
if (lembrado() && !['conta', 'anuncios', 'denuncias'].includes(location.hash.slice(1).split('/')[0])) verificar();
abaConta();
