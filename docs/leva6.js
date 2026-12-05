/* Minhas Milhas — leva 6: indicador de "ocupado" com o logo dançando (barras de áudio). */
(function () {
  'use strict';
  var APP = window.MMApp, S = window.MMStore, H = APP.H;

  var CORES = ['#D6336C', '#F76707', '#FFFFFF', '#0CA678', '#1C7ED6'];
  var ALTURAS = [0.62, 0.46, 0.86, 0.4, 0.58];
  /* O logo do app (fundo roxo + 5 barras) com as barras subindo e descendo. */
  function logoDancando(t) {
    t = t || 34;
    var w = Math.max(2, Math.round(t * 0.11)), gap = Math.max(1, Math.round(t * 0.045));
    return '<span class="logo-danca" style="width:' + t + 'px;height:' + t + 'px;border-radius:' + Math.round(t * 0.28) + 'px;gap:' + gap + 'px;padding-bottom:' + Math.round(t * 0.2) + 'px" aria-hidden="true">' +
      CORES.map(function (c, i) { return '<i style="width:' + w + 'px;height:' + Math.round(t * ALTURAS[i]) + 'px;background:' + c + ';animation-delay:' + (i * 0.11 - 0.5).toFixed(2) + 's;animation-duration:' + (0.72 + (i % 3) * 0.13).toFixed(2) + 's"></i>'; }).join('') + '</span>';
  }
  H.logoDancando = logoDancando;

  var css = '.logo-danca{display:inline-flex;align-items:flex-end;justify-content:center;background:#5F3DC4;box-sizing:border-box;flex:none}' +
    '.logo-danca i{display:block;border-radius:99px;transform-origin:50% 100%;animation:mm-eq .8s ease-in-out infinite alternate}' +
    '@keyframes mm-eq{0%{transform:scaleY(.28)}35%{transform:scaleY(1)}65%{transform:scaleY(.55)}100%{transform:scaleY(.9)}}' +
    '#ocupado{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translate(-50%,-140%);z-index:60;display:flex;align-items:center;gap:10px;background:#fff;border-radius:99px;padding:6px 16px 6px 6px;box-shadow:0 8px 28px rgba(35,20,90,.18);font:600 13px/1.2 Manrope,system-ui,sans-serif;color:#17151F;transition:transform .28s cubic-bezier(.2,.9,.3,1.2),opacity .2s;opacity:0;pointer-events:none}' +
    '#ocupado.on{transform:translate(-50%,0);opacity:1}' +
    '@media (prefers-reduced-motion:reduce){.logo-danca i{animation-duration:2.4s!important}#ocupado{transition:none}}' +
    '@media print{#ocupado{display:none!important}}';
  var est = document.createElement('style'); est.textContent = css; document.head.appendChild(est);

  var caixa = document.createElement('div');
  caixa.id = 'ocupado'; caixa.setAttribute('role', 'status'); caixa.setAttribute('aria-live', 'polite');
  caixa.innerHTML = logoDancando(30) + '<span id="ocupadoTxt">Trabalhando…</span>';
  document.body.appendChild(caixa);

  /* Contador de tarefas em andamento: IA, anexos e sincronização. Só aparece se passar de 300 ms. */
  var tarefas = {}, seq = 0, timer = null;
  function atualizar() {
    var ks = Object.keys(tarefas);
    if (S.status === 'sincronizando' && S.meta.modo !== 'local') ks.push('sync');
    var txt = ks.length ? (tarefas[ks[ks.length - 1]] || 'Sincronizando…') : '';
    document.getElementById('ocupadoTxt').textContent = txt;
    if (ks.length) {
      if (!caixa.classList.contains('on') && !timer) timer = setTimeout(function () { timer = null; if (ocupado()) caixa.classList.add('on'); }, 300);
    } else { clearTimeout(timer); timer = null; caixa.classList.remove('on'); }
  }
  function ocupado() { return Object.keys(tarefas).length > 0 || (S.status === 'sincronizando' && S.meta.modo !== 'local'); }
  function acompanhar(texto, promessa) {
    var id = ++seq; tarefas[id] = texto; atualizar();
    var fim = function () { delete tarefas[id]; atualizar(); };
    promessa.then(fim, fim);
    return promessa;
  }
  H.ocupado = acompanhar;
  var NOMES = { ia_ler: 'Lendo com IA…', ia_gmail: 'Procurando no Gmail…', ia_logos: 'Buscando logos…', cotacoes: 'Buscando cotação…', ia_promocoes: 'Procurando promoções…', ia_viagem: 'Pesquisando passagens com milhas…', ia_loja: 'Lendo o regulamento da loja…' };
  var iaOrig = S.ia;
  S.ia = function (acao) { var p = iaOrig.apply(S, arguments); return acompanhar(NOMES[acao] || 'Falando com a IA…', p); };
  var upOrig = S.upload;
  S.upload = function () { return acompanhar('Enviando para o Drive…', upOrig.apply(S, arguments)); };
  // sincronização: acompanha a mudança de status
  setInterval(atualizar, 250);

  var E = window.MMEngine, st = APP.st, A = APP.A, F = APP.FOLHAS;
  var esc = H.esc, ic = H.ic, hoje = H.hoje;
  function porId(t, id) { return (S.db[t] || []).find(function (x) { return x.id === id; }); }
  function cfgJSON(id) { var r = porId('config', id); if (!r || !E.vivo(r)) return null; try { return JSON.parse(r.valor); } catch (e) { return null; } }
  function prontoParaMexer() { return (S.status === 'ok' || S.meta.modo === 'local') && (S.meta.ultimaSync || S.meta.modo === 'local') && S.db && Array.isArray(S.db.config); }

  // ==================================================================== RESERVAS ANTIGAS PAGAS COM PONTOS
  /* Uma vez só: reservas cadastradas antes desta versão não descontam pontos (o saldo informado já estava sem eles). */
  function migrarResgates() {
    if (cfgJSON('mig_l6_resgate')) return true;
    var n = 0;
    (S.db.reservas || []).filter(E.vivo).forEach(function (r) {
      if (!r.mov_resgate) return;
      var m = porId('movimentos', r.mov_resgate);
      if (m && E.vivo(m) && m.origem === 'resgate') { S.excluir('movimentos', m.id); n++; }
      S.salvar('reservas', Object.assign({}, r, { mov_resgate: '', descontar: false }));
    });
    S.salvar('config', { id: 'mig_l6_resgate', valor: JSON.stringify({ data: hoje(), desfeitos: n }) });
    if (n) H.toast(n + ' reserva(s) antiga(s) paga(s) com pontos não descontam mais do saldo');
    return true;
  }

  // ==================================================================== COTAÇÃO DAS MOEDAS
  /* Busca euro, dólar, dólar canadense e libra em reais uma vez por dia (AwesomeAPI). Sem internet, usa a última. */
  function cotacoes() { return cfgJSON('cotacoes') || {}; }
  function taxa(moeda) { if (moeda === 'BRL') return 1; var c = cotacoes(); return Number(c[moeda]) > 0 ? Number(c[moeda]) : null; }
  /* Quanto 1 unidade de "de" vale em "para" (ex.: 1 EUR = 6,31 BRL). */
  function cotacao(de, para) { var a = taxa(de), b = taxa(para); return a && b ? Math.round(a / b * 10000) / 10000 : null; }
  H.cotacao = cotacao; H.migrarResgates = migrarResgates;
  var buscandoCot = false;
  function atualizarCotacoes(forcar) {
    var c = cotacoes();
    if (buscandoCot || (!forcar && c.data === hoje()) || !navigator.onLine) return Promise.resolve(c);
    buscandoCot = true;
    var direto = fetch('https://economia.awesomeapi.com.br/json/last/EUR-BRL,USD-BRL,CAD-BRL,GBP-BRL').then(function (r) { if (!r.ok) throw new Error('cotação'); return r.json(); }).then(function (j) {
      var out = { data: hoje(), fonte: 'AwesomeAPI' };
      ['EUR', 'USD', 'CAD', 'GBP'].forEach(function (m) { var x = j[m + 'BRL']; if (x && Number(x.bid) > 0) out[m] = Number(x.bid); });
      if (!out.EUR) throw new Error('cotação');
      return out;
    });
    return direto.catch(function () { return S.ia('cotacoes', {}).then(function (r) { return r.cotacoes; }); }).then(function (out) {
      buscandoCot = false;
      if (out && out.EUR) { S.salvar('config', { id: 'cotacoes', valor: JSON.stringify(out) }); if (st.folha === 'reserva' || st.folha === 'voo') APP.render(); }
      return out;
    }).catch(function () { buscandoCot = false; return c; });
  }
  H.atualizarCotacoes = atualizarCotacoes;
  function preencherCambio(f, de, para) {
    if (!de || !para || de === para) return '';
    var v = cotacao(de, para);
    if (f._cambioAuto === undefined) f._cambioAuto = !f.id;
    if (v && (!E.num(f.cambio) || f._cambioAuto)) { f.cambio = String(v); f._cambioAuto = true; }
    var c = cotacoes();
    return f._cambioAuto && v ? '<span style="font-size:11.5px;color:var(--cinza)">Cotação de ' + E.dataBR(c.data) + ' (' + esc(c.fonte || 'AwesomeAPI') + ') — pode alterar</span>' : (!v ? '<span style="font-size:11.5px;color:var(--cinza)">Sem cotação guardada ainda — digite ou conecte à internet</span>' : '');
  }
  function comNota(html, id, nota) { if (!nota) return html; return html.replace(new RegExp('(<input id="' + id + '"[^>]*>)'), '$1' + nota); }
  var folhaReserva = F.reserva;
  F.reserva = function () {
    var f = st.f, p = H.programa(f.programa_id), moedaProg = (p && p.ganho_moeda) || 'EUR';
    var nota = (f.moeda || 'BRL') !== moedaProg ? preencherCambio(f, moedaProg, f.moeda || 'BRL') : '';
    return comNota(folhaReserva(), 'rx', nota);
  };
  var folhaVoo = F.voo;
  F.voo = function () {
    var f = st.f, v = E.vinculosAtivos(S.db.vinculos, f.membro_id, f.programa_id, f.checkin || hoje())[0], mv = (v && v.moeda) || 'USD';
    var nota = v && (f.moeda || 'BRL') !== mv ? preencherCambio(f, mv, f.moeda || 'BRL') : '';
    return comNota(folhaVoo(), 'vqx', nota);
  };
  document.getElementById('app').addEventListener('input', function (e) { if ((e.target.id === 'rx' || e.target.id === 'vqx') && st.f) st.f._cambioAuto = false; }, true);

  // ==================================================================== LOGO PRÓPRIO DO PROGRAMA
  /* Quando nenhum site traz o logo certo (ex.: Azul), cole a imagem do logo no programa. */
  function logoPequeno(url) {
    return new Promise(function (ok) {
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, 128 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL('image/png'); if (out.length > 24000) { var g = c.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', 0.85); }
        ok(out);
      };
      img.onerror = function () { ok(''); };
      img.src = url;
    });
  }
  function receberLogo(file) {
    if (!file || !/^image\//.test(file.type)) { H.toast('Use uma imagem (PNG, JPG, SVG)'); return; }
    var alvo = st.f;
    H.lerArquivo(file).then(logoPequeno).then(function (u) { if (!u) { H.toast('Não consegui ler a imagem'); return; } alvo.logo = u; APP.render(); H.toast('Logo pronto — toque em Salvar'); });
  }
  var folhaPrograma = F.programa;
  F.programa = function () {
    var f = st.f, h = folhaPrograma();
    var bloco = '<div class="campo"><span class="lbl">Logo</span><div style="display:flex;gap:12px;align-items:center">' +
      (f.logo ? '<div class="tile" style="width:52px;height:52px;background:#fff;border:1px solid #EEECF3;position:relative;overflow:hidden;flex:none"><img src="' + f.logo + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:12%;box-sizing:border-box"></div>' : '') +
      '<label style="position:relative;flex:1;display:flex;align-items:center;gap:8px;border:1.5px dashed var(--roxo-borda);background:#F7F4FF;border-radius:14px;padding:10px 12px;cursor:pointer;font-size:13px">' + ic('anexo', 18, '#5F3DC4') + '<span>' + (f.logo ? 'Trocar: cole (Ctrl+V) ou escolha' : '<b>Logo errado ou faltando?</b> Cole a imagem (Ctrl+V) ou escolha') + '</span><input type="file" accept="image/*" data-logo="1" style="position:absolute;width:1px;height:1px;opacity:0" aria-label="Logo do programa"></label>' +
      (f.logo ? '<button class="btn sec peq" data-a="logoTirar">Tirar</button>' : '') + '</div></div>';
    var alvo = '<button class="btn lin" data-a="salvarPrograma"';
    return h.indexOf(alvo) >= 0 ? h.replace(alvo, bloco + alvo) : h + bloco;
  };
  A.logoTirar = function () { st.f.logo = ''; APP.render(); };
  document.getElementById('app').addEventListener('change', function (e) { if (e.target.dataset && e.target.dataset.logo && e.target.files && e.target.files[0]) { e.stopImmediatePropagation(); receberLogo(e.target.files[0]); e.target.value = ''; } }, true);
  document.addEventListener('paste', function (e) {
    if (st.folha !== 'programa') return;
    var it = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < it.length; i++) if (it[i].kind === 'file') { e.preventDefault(); receberLogo(it[i].getAsFile()); return; }
  });
  var salvarPrograma = A.salvarPrograma;
  A.salvarPrograma = function () {
    var f = st.f, logo = f.logo || '', id = f.id, nome = String(f.nome || '').trim(), antes = S.db.programas.length;
    salvarPrograma.apply(this, arguments);
    var p = id ? porId('programas', id) : (S.db.programas.length > antes ? S.db.programas[S.db.programas.length - 1] : S.db.programas.filter(function (x) { return x.nome === nome; }).pop());
    if (p && String(p.logo || '') !== logo) S.salvar('programas', Object.assign({}, p, { logo: logo }));
  };


  // ==================================================================== PROMOÇÕES DE TRANSFERÊNCIA (IA pesquisa na internet)
  var T = APP.TELAS;
  function promoGuardadas() { return cfgJSON('promocoes_ia') || { itens: [], fontes: [] }; }
  function nomeRota(r) { var o = H.programa(r.origem_id), d = H.programa(r.destino_id); return o && d ? o.nome + ' → ' + d.nome : ''; }
  function analisar() { var g = promoGuardadas(); return E.promocoesParaRotas(g.itens || [], S.db.rotas, H.programas(), hoje()); }
  /* Aplica nos caminhos: bônus atual/validade das promoções em vigor e o melhor bônus dos últimos 12 meses. */
  function aplicarPromocoes() {
    var a = analisar(), n = 0;
    a.atualizacoes.forEach(function (u) { S.salvar('rotas', Object.assign({}, porId('rotas', u.rota.id), u.mudancas)); n++; });
    return n;
  }
  function buscarPromocoes(silencioso) {
    var rotas = (S.db.rotas || []).filter(E.vivo).map(nomeRota).filter(Boolean);
    st.promoBuscando = true; if (!silencioso) APP.render();
    return S.ia('ia_promocoes', { hoje: hoje(), rotas: rotas, programas: H.programas().map(function (p) { return p.nome; }) }).then(function (r) {
      st.promoBuscando = false;
      S.salvar('config', { id: 'promocoes_ia', valor: JSON.stringify({ data: hoje(), itens: r.promocoes || [], fontes: r.fontes || [] }) });
      var n = aplicarPromocoes(), vig = analisar().vigentes.length;
      APP.render();
      if (!silencioso || vig) H.toast(vig ? vig + ' promoção(ões) em vigor · ' + n + ' caminho(s) atualizados no Potencial' : 'Nenhuma promoção em vigor agora');
    }).catch(function (e) { st.promoBuscando = false; APP.render(); if (!silencioso) H.toast(e.message || 'Falha ao buscar promoções'); });
  }
  A.promoBuscar = function () { buscarPromocoes(false); };
  A.promoCriarRota = function (d) {
    var g = promoGuardadas(), p = (g.itens || [])[Number(d.i)]; if (!p) return;
    var o = E.casarPrograma(p.origem, H.programas()), de = E.casarPrograma(p.destino, H.programas()); if (!o || !de) return;
    S.salvar('rotas', { id: S.novoId('r'), origem_id: o.id, destino_id: de.id, proporcao: 1, bonus_atual: 0, bonus_max: 0, obs: 'Criado pela promoção encontrada pela IA' });
    var n = aplicarPromocoes(); APP.render(); H.toast('Caminho criado (proporção 1:1 — confira)' + (n ? ' · bônus aplicado' : ''));
  };
  function cartaoPromo(x, tipo) {
    var p = x.promo, g = promoGuardadas(), chave = JSON.stringify(p), i = (g.itens || []).findIndex(function (k) { return JSON.stringify(k) === chave; });
    var cor = tipo === 'vig' ? '#F59F00' : tipo === 'prox' ? '#1C7ED6' : '#ADB5BD';
    var per = (p.inicio ? E.dataBR(p.inicio) : '?') + ' a ' + (p.fim ? E.dataBR(p.fim) : '?');
    var tiles = (x.origem ? H.tile(x.origem, 30, 9) : '') + ic('seta', 14, '#ADB5BD') + (x.destino ? H.tile(x.destino, 30, 9) : '');
    return '<section class="cartao" style="gap:6px"><div style="display:flex;align-items:center;gap:8px">' + tiles + '<span style="flex:1;font-size:14px;font-weight:800">' + esc((x.origem || {}).nome || p.origem) + ' → ' + esc((x.destino || {}).nome || p.destino) + '</span><span class="badge num" style="background:' + cor + ';color:' + (tipo === 'ant' ? '#fff' : '#17151F') + '">+' + p.bonus_pct + '%</span></div>' +
      '<div style="font-size:12px;color:var(--suave)">' + per + (p.condicao ? ' · ' + esc(p.condicao) : '') + '</div>' +
      '<div class="chips" style="align-items:center">' + (p.fonte ? '<a class="badge" style="background:var(--fundo2);color:var(--texto);text-decoration:none" href="' + esc(p.fonte) + '" target="_blank" rel="noopener">' + ic('abrir', 12) + ' fonte</a>' : '') +
      (!x.rota && x.origem && x.destino && tipo !== 'ant' ? '<button class="btn sec peq" data-a="promoCriarRota" data-i="' + i + '">Criar este caminho</button>' : '') +
      (!x.origem || !x.destino ? '<span style="font-size:11.5px;color:var(--cinza)">programa não cadastrado</span>' : '') + '</div></section>';
  }
  T.promocoes = function () {
    var g = promoGuardadas(), a = analisar();
    var h = '<main class="tela">' + '<div class="topo"><h1>Promoções</h1><button class="btn peq" data-a="promoBuscar"' + (st.promoBuscando ? ' disabled' : '') + '>' + ic('ia', 16, '#fff') + (st.promoBuscando ? ' Buscando…' : ' Buscar agora') + '</button></div>';
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">A IA pesquisa na internet as transferências bonificadas entre os seus programas (em vigor, anunciadas e as dos últimos 12 meses). As que estão em vigor entram sozinhas no bônus dos caminhos — e o <b>Potencial</b> já calcula com elas.' + (g.data ? ' Última busca: ' + E.dataBR(g.data) + '.' : '') + '</p>';
    if (!g.data) return h + '<div class="vazio">' + ic('ia', 40, '#B9A8F5', 1.5) + '<span>Toque em “Buscar agora”. Depois o app busca sozinho uma vez por dia.</span></div></main>';
    var bloco = function (tit, l, tipo) { return l.length ? '<h2 style="margin:8px 0 0;font-size:16px">' + tit + ' <span style="color:var(--cinza);font-weight:600">(' + l.length + ')</span></h2>' + l.map(function (x) { return cartaoPromo(x, tipo); }).join('') : ''; };
    h += bloco('Em vigor', a.vigentes, 'vig') + bloco('Anunciadas', a.proximas, 'prox') + bloco('Últimos 12 meses', a.anteriores, 'ant');
    if (!a.vigentes.length && !a.proximas.length && !a.anteriores.length) h += '<div class="vazio"><span>A IA não encontrou promoções para os seus caminhos.</span></div>';
    if ((g.fontes || []).length) h += '<p style="margin:4px 0 0;font-size:11.5px;color:var(--cinza);line-height:1.6">Pesquisado em: ' + g.fontes.slice(0, 8).map(function (f) { return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(f.titulo || 'fonte') + '</a>'; }).join(' · ') + '</p>';
    return h + '</main>';
  };
  function faixaPromos() {
    var a = analisar(); if (!a.vigentes.length) return '';
    var top = a.vigentes[0].promo;
    return '<button class="aviso ambar" data-a="ir" data-t="promocoes"><span class="tile" style="width:40px;height:40px;background:#F59F00;color:#17151F">' + ic('ia', 20) + '</span><span style="flex:1"><b>' + a.vigentes.length + ' promoção(ões) de transferência em vigor</b><br>' + esc(top.origem) + ' → ' + esc(top.destino) + ' +' + top.bonus_pct + '%' + (top.fim ? ' até ' + E.dataBR(top.fim) : '') + '</span></button>';
  }
  var telaPot = T.potencial;
  T.potencial = function () { var h = telaPot(), f = faixaPromos(); if (!f) return h; var i = h.indexOf('</p>'); return i > 0 ? h.slice(0, i + 4) + f + h.slice(i + 4) : h + f; };
  var telaRotas = T.rotas;
  T.rotas = function () {
    var h = telaRotas(), f = faixaPromos() || '<button class="aviso azul" data-a="ir" data-t="promocoes"><span class="tag" style="background:#5F3DC4">' + ic('ia', 14, '#fff', 2) + '</span><span>Buscar promoções de transferência com IA</span></button>';
    return h.replace('<div class="lista">', f + '<div class="lista">');
  };
  APP.gancho('mais', function () {
    return '<button class="linha" data-a="ir" data-t="promocoes"><div class="tile" style="width:40px;height:40px;background:var(--ambar-claro);color:var(--ambar)">' + ic('ia', 20) + '</div><span class="meio"><span class="n">Promoções (IA)</span><span class="s">transferências bonificadas em vigor e passadas</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>';
  });
  H.buscarPromocoes = buscarPromocoes;


  // ==================================================================== PLANEJAR VIAGEM COM MILHAS (IA)
  var CLASSES = [['economica', 'Econômica'], ['premium', 'Premium Economy'], ['executiva', 'Executiva'], ['primeira', 'Primeira classe']];
  function nomeClasse(c) { var x = CLASSES.find(function (k) { return k[0] === c; }); return x ? x[1] : c; }
  function vg() { if (!st.vg) st.vg = { pedido: '', origem: 'São Paulo (GRU)', quando: '', pessoas: '1', classes: { economica: true, executiva: true } }; return st.vg; }
  function planos() { return cfgJSON('viagens_ia') || []; }
  function pts(n) { return H.pts(n); }
  function carteiraParaIA(filtro) {
    var res = E.resumo(S.db, hoje()), pot = E.potencial(res, (S.db.rotas || []).filter(E.vivo), 'atual', filtro), out = {};
    res.contas.forEach(function (x) { if (filtro && x.membro.id !== filtro) return; var k = x.programa.id; out[k] = out[k] || { programa: x.programa.nome, saldo: 0, potencial: 0 }; out[k].saldo += x.calc.saldo; });
    pot.forEach(function (p) { var pr = H.programa(p.programa_id); if (!pr) return; out[p.programa_id] = out[p.programa_id] || { programa: pr.nome, saldo: 0, potencial: 0 }; out[p.programa_id].potencial = p.total; });
    return Object.keys(out).map(function (k) { return out[k]; }).filter(function (x) { return x.saldo > 0 || x.potencial > 0; });
  }
  function rotasParaIA() {
    return (S.db.rotas || []).filter(E.vivo).map(function (r) { var n = nomeRota(r); if (!n) return ''; var b = E.bonusRota(r, 'atual', hoje()); return n + ' ' + (E.num(r.proporcao) || 1) + ':1' + (b ? ' +' + b + '% até ' + E.dataBR(r.bonus_ate) : ''); }).filter(Boolean);
  }
  T.viagens = function () {
    var v = vg(), l = planos(), sel = l.find(function (p) { return p.id === st.vgSel; }) || l[0];
    var h = '<main class="tela"><div class="topo"><h1>Planejar viagem</h1>' + H.indicadorSync() + '</div>';
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Descreva a viagem (destino, paradas, época). A IA pesquisa quantas milhas cada programa pede por classe e o app mostra se dá para emitir com o que você tem — ou quanto falta, contando as transferências e os bônus em vigor.</p>';
    h += '<section class="cartao" style="gap:10px">' +
      '<div class="campo"><label class="lbl" for="vgP">Para onde você quer ir?</label><textarea id="vgP" data-vg="pedido" rows="3" maxlength="800" style="width:100%;box-sizing:border-box;border:1.5px solid #E4E0EC;border-radius:14px;padding:12px;font:inherit;font-size:14px;resize:vertical" placeholder="ex.: China em outubro de 2027, com parada de alguns dias em Doha ou Dubai, volta por Tóquio">' + esc(v.pedido) + '</textarea></div>' +
      '<div class="lado"><div class="campo"><label class="lbl" for="vgO">Saindo de</label><input id="vgO" data-vg="origem" value="' + esc(v.origem) + '"></div><div class="campo"><label class="lbl" for="vgQ">Quando</label><input id="vgQ" data-vg="quando" value="' + esc(v.quando) + '" placeholder="ex.: 10/2027, 15 dias"></div></div>' +
      '<div class="lado"><div class="campo"><label class="lbl" for="vgN">Pessoas</label><input id="vgN" data-vg="pessoas" inputmode="numeric" maxlength="2" value="' + esc(v.pessoas) + '"></div><div></div></div>' +
      '<div class="campo"><span class="lbl">Classes</span><div class="chips">' + CLASSES.map(function (c) { return '<button class="chip ' + (v.classes[c[0]] ? 'on' : '') + '" data-a="vgClasse" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div></div>' +
      '<button class="btn lin" data-a="vgBuscar"' + (st.vgBuscando ? ' disabled' : '') + '>' + (st.vgBuscando ? 'Pesquisando…' : ic('ia', 17, '#fff') + ' Pesquisar com IA') + '</button></section>';
    if (l.length > 1) h += '<div class="chips">' + l.map(function (p) { return '<button class="chip ' + (sel && sel.id === p.id ? 'on' : '') + '" data-a="vgVer" data-id="' + esc(p.id) + '">' + esc(String(p.pedido).slice(0, 26)) + (String(p.pedido).length > 26 ? '…' : '') + '</button>'; }).join('') + '</div>';
    if (sel) h += resultadoViagem(sel);
    return h + '</main>';
  };
  function resultadoViagem(p) {
    var r = p.resultado || {}, pessoas = Math.max(1, Number(p.pessoas) || 1), f = filtroAtualVg(), res = E.resumo(S.db, hoje()), rotas = (S.db.rotas || []).filter(E.vivo);
    var classe = st.vgFiltroClasse || '', alts = (r.alternativas || []).filter(function (a) { return !classe || a.classe === classe; });
    var com = alts.map(function (a) {
      var prog = E.casarPrograma(a.programa, H.programas()), tot = a.milhas_por_pessoa * pessoas;
      return { a: a, prog: prog, total: tot, viab: prog ? E.viabilidadeEmissao(tot, prog.id, res, rotas, f) : null };
    }).sort(function (x, y) { var fx = x.viab ? x.viab.falta : 1e12, fy = y.viab ? y.viab.falta : 1e12; return fx - fy || x.total - y.total; });
    var h = '<section class="cartao" style="gap:8px;background:linear-gradient(120deg,#F3EEFF,#E7F5FF)"><div style="display:flex;gap:8px;align-items:center">' + ic('ia', 18, '#5F3DC4') + '<b style="font-size:14px">' + esc(p.pedido) + '</b></div>' +
      '<div style="font-size:12px;color:var(--suave)">' + esc(p.origem) + (p.quando ? ' · ' + esc(p.quando) : '') + ' · ' + pessoas + ' pessoa(s) · pesquisado em ' + E.dataBR(p.data) + '</div>' +
      (r.resumo ? '<p style="margin:0;font-size:13.5px;line-height:1.55">' + esc(r.resumo) + '</p>' : '') + '</section>';
    var cls = {}; (r.alternativas || []).forEach(function (a) { cls[a.classe] = 1; });
    if (Object.keys(cls).length > 1) h += '<div class="chips"><button class="chip ' + (!classe ? 'on' : '') + '" data-a="vgFiltro" data-v="">Todas</button>' + CLASSES.filter(function (c) { return cls[c[0]]; }).map(function (c) { return '<button class="chip ' + (classe === c[0] ? 'on' : '') + '" data-a="vgFiltro" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>';
    if (!com.length) h += '<div class="vazio"><span>A IA não trouxe alternativas. Tente descrever de outro jeito.</span></div>';
    com.forEach(function (x, i) {
      var a = x.a, v = x.viab, cor = !v ? '#ADB5BD' : v.daSoComSaldo ? '#2B8A3E' : v.da ? '#F59F00' : '#C92A2A';
      var pct = v ? Math.min(100, Math.round(v.comTransferencias / Math.max(1, x.total) * 100)) : 0;
      h += '<section class="cartao" style="gap:8px;border-left:4px solid ' + cor + '"><div style="display:flex;gap:10px;align-items:flex-start">' + (x.prog ? H.tile(x.prog, 38, 10) : '') + '<div style="flex:1;min-width:0"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="font-size:15px">' + esc(a.titulo || a.programa) + '</b>' + (i === 0 && v && v.da ? '<span class="badge" style="background:#2B8A3E;color:#fff">melhor para você</span>' : '') + '</div>' +
        '<div style="font-size:12px;color:var(--suave)">' + esc(nomeClasse(a.classe)) + ' · emitir em <b>' + esc(a.programa) + '</b>' + (a.companhias ? ' · ' + esc(a.companhias) : '') + '</div></div>' +
        '<div style="text-align:right"><div class="num" style="font-size:18px;font-weight:800">' + pts(x.total) + '</div><div style="font-size:11px;color:var(--cinza)">' + pts(a.milhas_por_pessoa) + '/pessoa · ' + esc(a.trecho) + '</div></div></div>';
      if (a.itinerario && a.itinerario.length) h += '<div class="chips">' + a.itinerario.map(function (t) { return '<span class="badge" style="background:var(--fundo2);color:var(--texto)">' + ic('aviao', 12) + ' ' + esc(t) + '</span>'; }).join('') + '</div>';
      if (a.paradas) h += '<div style="font-size:12.5px">Paradas: ' + esc(a.paradas) + '</div>';
      if (a.por_que) h += '<div style="font-size:12.5px;color:var(--suave)">' + esc(a.por_que) + '</div>';
      h += '<div style="font-size:12px;color:var(--cinza)">' + [a.taxas ? 'Taxas: ' + esc(a.taxas) : '', a.disponibilidade ? esc(a.disponibilidade) : ''].filter(Boolean).join(' · ') + '</div>';
      if (v) {
        h += '<div style="height:7px;border-radius:4px;background:#F0EEF5;overflow:hidden"><i style="display:block;height:100%;width:' + pct + '%;background:' + cor + '"></i></div>';
        h += '<div style="font-size:12.5px">' + (v.daSoComSaldo ? '<b style="color:#2B8A3E">Dá para emitir</b> com o saldo de ' + esc(x.prog.nome) + ' (' + pts(v.proprio) + ').' :
          v.da ? '<b style="color:#B26B00">Dá com transferências</b>: você tem ' + pts(v.proprio) + ' em ' + esc(x.prog.nome) + ' e chega a ' + pts(v.comTransferencias) + ' transferindo' + (v.origens.length ? ' de ' + v.origens.map(function (o) { var op = H.programa(o.origem_id); return esc(op ? op.nome : '') + (o.bonusPct ? ' (+' + o.bonusPct + '%)' : ''); }).filter(function (t, j, arr) { return arr.indexOf(t) === j; }).join(', ') : '') + '.' :
          '<b style="color:#C92A2A">Faltam ' + pts(v.falta) + '</b> — você chega a ' + pts(v.comTransferencias) + ' em ' + esc(x.prog.nome) + ' contando transferências.') + '</div>';
      } else h += '<div style="font-size:12px;color:var(--cinza)">' + esc(a.programa) + ' não está cadastrado — cadastre em Programas para ver se dá.</div>';
      if (a.fonte) h += '<a href="' + esc(a.fonte) + '" target="_blank" rel="noopener" style="font-size:12px;color:var(--roxo)">' + ic('abrir', 12) + ' fonte</a>';
      h += '</section>';
    });
    if ((r.dicas || []).length) h += '<div class="aviso azul" style="padding:10px 12px;align-items:flex-start"><span>' + r.dicas.map(esc).join('<br>') + '</span></div>';
    h += '<p style="margin:0;font-size:11.5px;color:var(--cinza);line-height:1.5">Milhas e taxas são estimativas pesquisadas pela IA nas tabelas e notícias; confirme no site do programa antes de transferir pontos — transferência não volta.</p>';
    h += '<button class="btn perigo peq" data-a="vgExcluir" data-id="' + esc(p.id) + '">' + (st.confirmar === p.id ? 'Toque de novo para apagar' : 'Apagar esta pesquisa') + '</button>';
    return h;
  }
  function filtroAtualVg() { return st.filtro && H.membro(st.filtro) ? st.filtro : ''; }
  document.getElementById('app').addEventListener('input', function (e) { var k = e.target.dataset && e.target.dataset.vg; if (k) { e.stopImmediatePropagation(); vg()[k] = e.target.value; } }, true);
  document.getElementById('app').addEventListener('change', function (e) { if (e.target.dataset && e.target.dataset.vg) e.stopImmediatePropagation(); }, true);
  A.vgClasse = function (d) { var v = vg(); v.classes[d.v] = !v.classes[d.v]; APP.render(); };
  A.vgFiltro = function (d) { st.vgFiltroClasse = d.v; APP.render(); };
  A.vgVer = function (d) { st.vgSel = d.id; st.vgFiltroClasse = ''; APP.render(); };
  A.vgExcluir = function (d) { if (st.confirmar !== d.id) { st.confirmar = d.id; APP.render(); return; } st.confirmar = null; S.salvar('config', { id: 'viagens_ia', valor: JSON.stringify(planos().filter(function (p) { return p.id !== d.id; })) }); st.vgSel = null; APP.render(); };
  A.vgBuscar = function () {
    var v = vg(); if (!String(v.pedido || '').trim()) { H.toast('Descreva a viagem'); return; }
    var classes = CLASSES.map(function (c) { return c[0]; }).filter(function (c) { return v.classes[c]; });
    var f = filtroAtualVg();
    st.vgBuscando = true; APP.render();
    S.ia('ia_viagem', { pedido: v.pedido, origem: v.origem, quando: v.quando, pessoas: Number(v.pessoas) || 1, classes: classes, carteira: carteiraParaIA(f), rotas: rotasParaIA() }).then(function (r) {
      st.vgBuscando = false;
      var item = { id: S.novoId('vg'), data: hoje(), pedido: String(v.pedido).trim(), origem: v.origem, quando: v.quando, pessoas: Number(v.pessoas) || 1, classes: classes, resultado: r };
      S.salvar('config', { id: 'viagens_ia', valor: JSON.stringify([item].concat(planos()).slice(0, 10)) });
      st.vgSel = item.id; st.vgFiltroClasse = ''; APP.render();
      H.toast((r.alternativas || []).length + ' alternativa(s) encontradas');
    }).catch(function (e) { st.vgBuscando = false; APP.render(); H.toast(e.message || 'Falha na pesquisa'); });
  };
  APP.gancho('mais', function () {
    return '<button class="linha" data-a="ir" data-t="viagens"><div class="tile" style="width:40px;height:40px;background:var(--azul-claro);color:var(--azul)">' + ic('aviao', 20) + '</div><span class="meio"><span class="n">Planejar viagem (IA)</span><span class="s">quantas milhas por classe e se dá para emitir</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>';
  });
  // na tela de voos, atalho para o planejamento
  var telaVoos = T.voos;
  T.voos = function () { var h = telaVoos(), i = h.indexOf('</p>'); var b = '<button class="aviso azul" data-a="ir" data-t="viagens"><span class="tag" style="background:#5F3DC4">' + ic('ia', 14, '#fff', 2) + '</span><span>Ainda vai comprar? <b>Planejar viagem com IA</b> — milhas por classe e se dá para emitir.</span></button>'; return i > 0 ? h.slice(0, i + 4) + b + h.slice(i + 4) : h + b; };


  // ==================================================================== COMPRA: IA busca o prazo da loja no site do programa
  var folhaCompra = F.compra;
  F.compra = function () {
    var f = st.f, h = folhaCompra(), p = H.programa(f.programa_id), info = f._lojaIA;
    if (!String(f.loja || '').trim() || !p) return h;
    var b = info ? '<div class="aviso ' + (info.dias_credito ? 'verde' : 'ambar') + '" style="padding:8px 12px;align-items:flex-start"><span style="flex:1">' +
        (info.dias_credito ? 'Regra do ' + esc(p.nome) + ' para ' + esc(info.loja) + ': pontos em até <b>' + info.dias_credito + ' dias após a ' + (info.base === 'compra' ? 'compra' : 'entrega') + '</b>' + (info.pts_por_real ? ' · ' + String(info.pts_por_real).replace('.', ',') + ' pts/R$ hoje' : '') + '.' : 'A IA não achou o prazo dessa loja no ' + esc(p.nome) + '. Preencha à mão.') +
        (info.condicoes ? '<br><span style="font-size:12px">' + esc(info.condicoes) + '</span>' : '') + (info.fonte ? ' <a href="' + esc(info.fonte) + '" target="_blank" rel="noopener" style="font-size:12px;color:inherit">fonte</a>' : '') + '</span></div>'
      : '<button class="btn sec lin" data-a="compraLojaIA">' + ic('ia', 17) + ' Buscar prazo e pontos da ' + esc(String(f.loja).trim()) + ' no ' + esc(p.nome) + '</button>';
    var alvo = '<div class="lado"><div class="campo"><label class="lbl" for="cv">';
    return h.indexOf(alvo) >= 0 ? h.replace(alvo, b + alvo) : h;
  };
  A.compraLojaIA = function () {
    var f = st.f, p = H.programa(f.programa_id); if (!p || !String(f.loja || '').trim()) return;
    S.ia('ia_loja', { loja: String(f.loja).trim(), programa: p.nome }).then(function (r) {
      var g = r.regra || {}; if (st.f !== f) return;
      f._lojaIA = g;
      if (g.dias_credito) {
        if (g.base === 'compra') { f.modo = 'fixo'; f.prazo = E.addDias(E.valida(f.data) ? f.data : hoje(), g.dias_credito); }
        else { f.modo = 'entrega'; f.dias_credito = String(g.dias_credito); }
      }
      if (g.pts_por_real && !E.num(f.pts_por_real)) f.pts_por_real = String(g.pts_por_real);
      APP.render();
    }).catch(function (e) { H.toast(e.message || 'Falha ao buscar'); });
  };

  // ==================================================================== VOUCHERS: usos fracionados (vale-compras)
  function fmtVoucher(v, n) { if (v.tipo === 'pontos') return pts(n) + ' pts'; try { return Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: v.moeda || 'BRL' }); } catch (e) { return (v.moeda || '') + ' ' + n; } }
  var telaVouchers = T.vouchers;
  T.vouchers = function () {
    var h = telaVouchers();
    (S.db.vouchers || []).filter(E.vivo).forEach(function (v) {
      var sv = E.saldoVoucher(v), b = '<button class="btn sec peq" data-a="voucherEditar" data-id="' + esc(v.id) + '">';
      var extra = (sv.usos.length ? '<span class="badge" style="background:var(--verde-claro);color:var(--verde)">saldo ' + fmtVoucher(v, sv.saldo) + ' · ' + sv.usos.length + ' uso(s)</span>' : '') +
        (v.situacao !== 'usado' && E.num(v.valor) > 0 ? '<button class="btn peq" data-a="voucherUso" data-id="' + esc(v.id) + '">Registrar uso</button>' : '');
      if (extra) h = h.replace(b, extra + b);
    });
    return h;
  };
  F.voucherUso = function () {
    var f = st.f, v = porId('vouchers', f.voucher_id); if (!v) return H.cab('Uso do voucher');
    var sv = E.saldoVoucher(v), novo = E.num(f.uso_valor);
    var h = H.cab('Uso do voucher');
    h += '<p style="margin:0;font-size:14px"><b>' + esc(v.emissor || 'Voucher') + '</b>' + (v.descricao ? ' · ' + esc(v.descricao) : '') + '</p>';
    h += '<section style="background:var(--fundo2);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:4px">' +
      '<div style="display:flex;justify-content:space-between;font-size:13px"><span>Valor do voucher</span><b class="num">' + fmtVoucher(v, sv.total) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:13px"><span>Já usado</span><b class="num">' + fmtVoucher(v, sv.usado) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:15px"><span>Saldo</span><b class="num" style="color:var(--verde)">' + fmtVoucher(v, sv.saldo) + '</b></div></section>';
    if (sv.usos.length) h += '<div class="campo"><span class="lbl">Usos</span><div class="lista" style="gap:0">' + sv.usos.map(function (u) {
      return '<div class="linha" style="padding:8px 4px;cursor:default"><span class="meio"><span class="n" style="font-size:13px">' + esc(u.descricao || 'Uso') + '</span><span class="s">' + E.dataBR(u.data) + '</span></span><span class="v num">−' + fmtVoucher(v, u.valor) + '</span>' +
        '<button class="icone" style="width:32px;height:32px" data-a="voucherUsoTirar" data-id="' + esc(u.id) + '" aria-label="Apagar uso">' + ic('lixo', 14) + '</button></div>';
    }).join('') + '</div></div>';
    if (sv.saldo > 0) {
      h += '<div class="lado"><div class="campo"><label class="lbl" for="vuV">Valor usado</label>' + '<input id="vuV" data-f="uso_valor" value="' + esc(f.uso_valor || '') + '" type="number" step="0.01" inputmode="decimal" data-live="1"></div><div class="campo"><label class="lbl" for="vuD">Data</label><input id="vuD" data-f="uso_data" type="date" value="' + esc(f.uso_data) + '"></div></div>';
      h += '<div class="campo"><label class="lbl" for="vuX">Em quê (opcional)</label><input id="vuX" data-f="uso_desc" maxlength="60" value="' + esc(f.uso_desc || '') + '" placeholder="ex.: tênis na loja do shopping"></div>';
      if (novo > sv.saldo + 0.001) h += '<div class="aviso ambar" style="padding:8px 12px"><span>O valor passa do saldo (' + fmtVoucher(v, sv.saldo) + ').</span></div>';
      else if (novo > 0) h += '<p style="margin:0;font-size:12.5px;color:var(--suave)">Depois deste uso o saldo fica <b>' + fmtVoucher(v, Math.round((sv.saldo - novo) * 100) / 100) + '</b>' + (Math.abs(sv.saldo - novo) < 0.005 ? ' — o voucher será marcado como usado.' : '.') + '</p>';
      h += '<button class="btn lin" data-a="voucherUsoSalvar"' + (novo > 0 && novo <= sv.saldo + 0.001 ? '' : ' disabled') + '>Registrar uso</button>';
    } else h += '<div class="aviso verde" style="padding:8px 12px"><span>Voucher todo usado.</span></div>';
    return h;
  };
  A.voucherUso = function (d) { var v = porId('vouchers', d.id); if (!v) return; H.abrirFolha('voucherUso', { voucher_id: v.id, tipo: v.tipo, uso_valor: '', uso_data: hoje(), uso_desc: '' }); };
  A.voucherUsoSalvar = function () {
    var f = st.f, v = porId('vouchers', f.voucher_id), q = E.num(f.uso_valor); if (!v || !(q > 0) || !E.valida(f.uso_data)) { H.toast('Informe valor e data'); return; }
    var sv = E.saldoVoucher(v); if (q > sv.saldo + 0.001) { H.toast('Maior que o saldo'); return; }
    var usos = E.usosVoucher(v).concat([{ id: S.novoId('u'), data: f.uso_data, valor: q, descricao: String(f.uso_desc || '').trim() }]);
    var resto = Math.round((sv.saldo - q) * 100) / 100;
    S.salvar('vouchers', Object.assign({}, v, { usos: JSON.stringify(usos), situacao: resto <= 0 ? 'usado' : (v.situacao || 'ativo') }));
    H.fecharFolha(); H.toast(resto <= 0 ? 'Voucher todo usado' : 'Uso registrado · saldo ' + fmtVoucher(v, resto));
  };
  A.voucherUsoTirar = function (d) {
    var v = porId('vouchers', st.f.voucher_id); if (!v) return;
    var usos = E.usosVoucher(v).filter(function (u) { return u.id !== d.id; });
    var nv = Object.assign({}, v, { usos: JSON.stringify(usos) }); if (nv.situacao === 'usado' && E.saldoVoucher(nv).saldo > 0) nv.situacao = 'ativo';
    S.salvar('vouchers', nv); APP.render();
  };

  // ==================================================================== quando os dados chegarem
  var tentativas = 0;
  var esperar = setInterval(function () {
    if (++tentativas > 240) { clearInterval(esperar); return; }
    if (!prontoParaMexer()) return;
    clearInterval(esperar);
    migrarResgates();
    atualizarCotacoes();
    // promoções: uma busca automática por dia (só com a nuvem ligada)
    var g = promoGuardadas();
    if (S.meta.modo !== 'local' && navigator.onLine && g.data !== hoje()) setTimeout(function () { buscarPromocoes(true); }, 4000);
  }, 500);
})();
