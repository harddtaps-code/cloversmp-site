// Aba Denúncias. Quem denunciou ou votou nunca vem do servidor: as denúncias são anônimas.
let denuncias = null, temMais = false, meu = { votos: {}, minhas: [], bloqueadas: [] }, provas = [];

const fd = $('#denuncia'), fdErro = m => { const p = $('#d-erro'); p.textContent = m || ''; p.hidden = !m; };
let someAviso;
function avisar(msg) {
  const a = $('#aviso');
  a.textContent = msg;
  a.classList.add('ver');
  clearTimeout(someAviso);
  someAviso = setTimeout(() => a.classList.remove('ver'), 3500);
}

/* ------------------------------------------------------------------ login
   Depois de entrar, a pessoa volta para cá. */
function pedirLogin() {
  try { sessionStorage.setItem('voltar', 'denuncias'); } catch { /* sem armazenamento */ }
  location.href = CONTA + '/entrar';
}
function desenharTopo() {
  $('#d-entrar').hidden = !!eu?.logado;
  $('#d-abrir').hidden = !eu?.logado || !fd.hidden;
  if (!eu?.logado) fd.hidden = true;
}

/* ------------------------------------------------------------------ dados */
async function carregarDenuncias(antes) {
  const b = $('#d-mais');
  b.disabled = true;
  try {
    const r = await pedir('/denuncias' + (antes ? '?antes=' + antes : ''), { credentials: 'omit' });
    denuncias = antes ? [...denuncias, ...r.denuncias.filter(x => !denuncias.some(y => y.id === x.id))] : r.denuncias;
    temMais = r.mais;
    desenharDenuncias();
  } catch (e) {
    if (denuncias) avisar(e.message);
    else $('#denuncias').replaceChildren(el('p', 'cartao', 'Não deu para carregar as denúncias. ' + e.message));
  }
  b.disabled = false;
}
async function carregarMinhas() {
  if (!eu?.logado) meu = { votos: {}, minhas: [], bloqueadas: [] };
  else try { meu = await pedir('/denuncias/minhas'); } catch { /* os votos aparecem sem marcação */ }
  desenharDenuncias();
}

/* ------------------------------------------------------------------ clipe
   O vídeo só carrega depois do clique. O Medal não toca fora do site dele, então abre em outra aba. */
function clipe(url, nick) {
  const u = new URL(url), nome = { 'www.youtube.com': 'YouTube', 'streamable.com': 'Streamable', 'clips.twitch.tv': 'Twitch', 'medal.tv': 'Medal' }[u.hostname];
  if (!nome) return el('span');
  const id = u.pathname.slice(1);
  const src = {
    YouTube: () => `https://www.youtube-nocookie.com/embed/${u.searchParams.get('v')}?autoplay=1&start=${parseInt(u.searchParams.get('t')) || 0}`,
    Streamable: () => `https://streamable.com/e/${id}?autoplay=1`,
    Twitch: () => `https://clips.twitch.tv/embed?clip=${id}&parent=${location.hostname}`,
  }[nome];
  const caixa = el('div', 'clipe'), abrir = el('a', src ? 'por-fora' : 'botao', src ? 'Abrir no ' + nome : 'Ver clipe no Medal');
  abrir.href = url; abrir.target = '_blank'; abrir.rel = 'noopener noreferrer';
  if (src) {
    const b = el('button', 'botao', 'Ver clipe');
    b.type = 'button';
    b.onclick = () => {
      const f = el('iframe');
      f.src = src(); f.title = 'Clipe da denúncia contra ' + nick;
      f.allow = 'autoplay; fullscreen; encrypted-media'; f.allowFullscreen = true;
      b.replaceWith(f);
    };
    caixa.append(b);
  }
  caixa.append(abrir);
  return caixa;
}

/* ------------------------------------------------------------------ lista */
function placar(d) {
  const total = d.cheat + d.legit, p = total ? Math.round(d.cheat / total * 100) : 0;
  const c = el('div', 'placar'), barra = el('div', 'medidor' + (total ? '' : ' zero')), parte = el('span');
  parte.style.width = p + '%';
  barra.append(parte);
  c.append(barra, el('p', 'nota', !total ? 'Ninguém votou ainda.' : `${p}% acham que é cheat (${br.format(total)} ${total === 1 ? 'voto' : 'votos'})`));
  return c;
}

function cartao(d) {
  const c = el('article', 'cartao denuncia');
  const topo = el('div', 'eu'), nomes = el('div'), j = porNick.get(d.nick.toLowerCase());
  const h = el('h2');
  if (j) { const a = el('a', '', j.n); a.href = '#jogador/' + encodeURIComponent(j.n); h.append(a); } else h.textContent = d.nick;
  nomes.append(h, el('p', '', quando.format(d.criado)));
  topo.append(skin('cabeca', d.nick, j?.s, 'rosto'), nomes);
  c.append(topo);

  const t = el('div', 'texto');
  for (const p of d.texto.split(/\n{2,}/)) t.append(el('p', 'linhas-livres', p));
  c.append(t);
  if (d.clipe) c.append(clipe(d.clipe, d.nick));
  if (d.imagens.length) {
    const g = el('div', 'fotos' + (d.imagens.length > 1 ? ' varias' : ''));
    d.imagens.forEach((id, i) => {
      const l = el('a'), m = el('img');
      l.href = m.src = `${CONTA}/imagem/${id}`;
      l.target = '_blank'; l.rel = 'noopener';
      m.loading = 'lazy'; m.alt = `Print ${i + 1} da denúncia contra ${d.nick}`;
      l.append(m); g.append(l);
    });
    c.append(g);
  }

  let pl = placar(d);
  const bs = el('div', 'julgar');
  const pintar = () => { for (const b of bs.children) { b.setAttribute('aria-pressed', meu.votos[d.id] === b.dataset.voto); b.lastChild.textContent = br.format(d[b.dataset.voto]); } };
  for (const v of ['cheat', 'legit']) {
    const b = el('button', 'botao ' + v);
    b.type = 'button'; b.dataset.voto = v;
    b.append(el('span', '', v.toUpperCase()), el('b'));
    b.onclick = async () => {
      if (!eu?.logado) return pedirLogin();
      const novo = meu.votos[d.id] === v ? 'nenhum' : v;
      for (const x of bs.children) x.disabled = true;
      try {
        const r = await pedir(`/denuncias/${d.id}/voto`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voto: novo }) });
        d.cheat = r.cheat; d.legit = r.legit;
        if (novo === 'nenhum') delete meu.votos[d.id]; else meu.votos[d.id] = v;
        const n = placar(d); pl.replaceWith(n); pl = n;
        pintar();
      } catch (e) { avisar(e.message); }
      for (const x of bs.children) x.disabled = false;
      b.focus({ preventScroll: true });
    };
    bs.append(b);
  }
  pintar();
  c.append(bs, pl);

  const minha = meu.minhas.includes(d.id);
  if (minha || eu?.admin) {
    const a = el('div', 'acoes'), x = el('button', 'botao cinza', minha ? 'Apagar minha denúncia' : 'Apagar');
    x.type = 'button';
    const texto = x.textContent;
    x.onclick = async () => {
      if (!x.dataset.certeza) { x.dataset.certeza = '1'; x.textContent = 'Apagar de vez?'; x.classList.remove('cinza'); setTimeout(() => { delete x.dataset.certeza; x.textContent = texto; x.classList.add('cinza'); }, 4000); return; }
      x.disabled = true;
      try { await pedir('/denuncias/' + d.id, { method: 'DELETE' }); denuncias = denuncias.filter(y => y.id !== d.id); desenharDenuncias(); avisar('Denúncia apagada.'); }
      catch (e) { avisar(e.message); x.disabled = false; }
    };
    a.append(x);
    if (eu?.admin && !minha) {
      const preso = meu.bloqueadas.includes(d.id), k = el('button', 'botao cinza', preso ? 'Desbloquear autor' : 'Bloquear autor por 30 dias');
      k.type = 'button';
      k.onclick = async () => {
        k.disabled = true;
        try { await pedir(`/admin/denuncias/${d.id}/bloqueio`, { method: preso ? 'DELETE' : 'PUT' }); await carregarMinhas(); avisar(preso ? 'Autor desbloqueado.' : 'Autor bloqueado nas denúncias.'); }
        catch (e) { avisar(e.message); k.disabled = false; }
      };
      a.append(k);
    }
    c.append(a);
  }
  return c;
}

function desenharDenuncias() {
  desenharTopo();
  if (!denuncias) return;
  $('#denuncias').replaceChildren(...(denuncias.length ? denuncias.map(cartao) : [el('p', 'cartao', 'Nenhuma denúncia por enquanto.')]));
  $('#d-mais').hidden = !temMais;
}
$('#d-mais').onclick = () => carregarDenuncias(denuncias.at(-1).id);

/* ------------------------------------------------------------------ formulário */
function desenharProvas() {
  $('#d-fotos').replaceChildren(...provas.map((x, i) => {
    const d = el('div', 'mini'), m = el('img'), b = el('button', 'fechar', 'X');
    m.src = x.ver; m.alt = `Print ${i + 1}`;
    b.type = 'button'; b.setAttribute('aria-label', `Tirar o print ${i + 1}`);
    b.onclick = () => { provas.splice(i, 1); desenharProvas(); };
    d.append(m, b);
    return d;
  }));
}
function fecharForm() { fd.reset(); provas = []; desenharProvas(); fdErro(''); fd.hidden = true; desenharTopo(); }

$('#d-entrar').onclick = pedirLogin;
$('#d-abrir').onclick = () => { fd.hidden = false; desenharTopo(); fd.nick.focus(); };
$('#d-cancelar').onclick = fecharForm;
$('#d-arquivos').addEventListener('change', async e => {
  const fs = [...e.target.files];
  e.target.value = '';
  fdErro('');
  for (const f of fs) {
    if (provas.length >= 3) { fdErro('Cada denúncia aceita até 3 prints.'); break; }
    try {
      if (f.type === 'image/gif') throw new Error('GIF não entra aqui. Use um print ou o link de um clipe.');
      const p = await preparar(f);
      if (p.blob.size > 2 * 1024 * 1024) throw new Error(`"${f.name}" passou de 2 MB.`);
      provas.push(p);
    } catch (er) { fdErro(er.message); }
  }
  desenharProvas();
});
fd.addEventListener('submit', async e => {
  e.preventDefault();
  const clipe = fd.clipe.value.trim(), b = $('#d-enviar');
  if (!clipe && !provas.length) { fdErro('Coloque uma prova: um clipe ou pelo menos um print.'); return; }
  const f = new FormData();
  f.set('nick', fd.nick.value.trim()); f.set('texto', fd.texto.value); f.set('clipe', clipe);
  // Nome fixo: o nome original do arquivo poderia mostrar quem enviou.
  for (const p of provas) f.append('prints', p.blob, 'print');
  b.disabled = true; b.textContent = 'Enviando…'; fdErro('');
  try {
    const r = await pedir('/denuncias', { method: 'POST', body: f, signal: AbortSignal.timeout(90000) });
    denuncias = [r.denuncia, ...(denuncias || [])];
    meu.minhas.push(r.denuncia.id);
    fecharForm();
    desenharDenuncias();
    avisar('Denúncia publicada, sem o seu nome.');
  } catch (er) { fdErro(er.message); }
  b.disabled = false; b.textContent = 'Publicar denúncia';
});

/* ------------------------------------------------------------------ entrada na aba */
async function abaDenuncias() {
  if (location.hash.slice(1).split('/')[0] !== 'denuncias') return;
  desenharTopo();
  if (!eu && lembrado()) verificar(); else if (eu?.logado) carregarMinhas();
  carregarDenuncias();
  if (!todos) {
    await buscar();
    $('#d-nicks').replaceChildren(...(todos?.jogadores || []).map(x => { const o = el('option'); o.value = x.n; return o; }));
    desenharDenuncias();
  }
}
function contaPronta() {
  let v;
  try { v = sessionStorage.getItem('voltar'); sessionStorage.removeItem('voltar'); } catch { /* sem armazenamento */ }
  if (v === 'denuncias' && eu.logado && location.hash.startsWith('#conta')) { location.hash = '#denuncias'; return; }
  desenharTopo();
  if (location.hash === '#denuncias') carregarMinhas();
}
addEventListener('conta', contaPronta);
addEventListener('hashchange', abaDenuncias);
abaDenuncias();
if (eu) contaPronta(); // o login pode ter respondido antes deste arquivo carregar
