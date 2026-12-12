/* Minhas Milhas — leva 6: indicador de "ocupado" com o logo dançando (barras de áudio). */
(function () {
  'use strict';
  var APP = window.MMApp, S = window.MMStore, H = APP.H;

  var esc = H.esc;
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

  /* Sanfona: seções das janelas que abrem e fecham (o app lembra qual você deixou aberta). */
  function sanfona(chave, titulo, resumo, conteudo, abertoPadrao) {
    var st0 = APP.st; st0.sanfonas = st0.sanfonas || {};
    var aberto = st0.sanfonas[chave] === undefined ? !!abertoPadrao : st0.sanfonas[chave];
    return '<details class="sanfona" data-sanfona="' + esc(chave) + '"' + (aberto ? ' open' : '') + '><summary><span class="sf-t">' + titulo + '</span>' + (resumo ? '<span class="sf-r">' + resumo + '</span>' : '') + '</summary><div class="sf-c">' + conteudo + '</div></details>';
  }
  H.sanfona = sanfona;
  document.getElementById('app').addEventListener('toggle', function (e) {
    var d = e.target; if (!d.dataset || !d.dataset.sanfona) return;
    APP.st.sanfonas = APP.st.sanfonas || {}; APP.st.sanfonas[d.dataset.sanfona] = d.open;
  }, true);

  var css = '.sanfona{background:var(--fundo2);border-radius:16px}.sanfona>summary{list-style:none;display:flex;align-items:center;gap:8px;padding:12px 14px;cursor:pointer;font-size:14px;font-weight:700;color:var(--tinta,#17151F)}.sanfona>summary::-webkit-details-marker{display:none}.sanfona>summary::after{content:"";margin-left:auto;width:8px;height:8px;border-right:2px solid #868E96;border-bottom:2px solid #868E96;transform:rotate(45deg);transition:transform .2s;flex:none}.sanfona[open]>summary::after{transform:rotate(-135deg)}.sanfona .sf-r{font-size:12px;font-weight:500;color:var(--cinza);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1;text-align:right}.sanfona .sf-c{padding:0 14px 14px;display:flex;flex-direction:column;gap:10px}' +
    '.sync .logo-danca{margin-right:6px;vertical-align:middle}.logo-danca{display:inline-flex;align-items:flex-end;justify-content:center;background:#5F3DC4;box-sizing:border-box;flex:none}' +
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

  /* O logo grande no topo aparece só enquanto o app abre (carregando e sincronizando a primeira vez).
     Depois disso, qualquer trabalho (sincronizar, IA, Drive) aparece discreto no indicador "Sincronizado",
     com o logo pequeno dançando no lugar da bolinha. */
  var tarefas = {}, seq = 0, abrindo = true, inicio = Date.now();
  caixa.classList.add('on'); document.getElementById('ocupadoTxt').textContent = 'Abrindo…'; window.__mmAbertura = true;
  function pronto() { return (S.meta.modo === 'local' || S.meta.ultimaSync) && S.status !== 'sincronizando'; }
  function atualizar() {
    if (abrindo) {
      var naEntrada = !!document.querySelector('.entrada');   // tela de login: nada para carregar ainda
      if ((pronto() && Date.now() - inicio > 700) || naEntrada || Date.now() - inicio > 12000) { abrindo = false; caixa.classList.remove('on'); }
      else { document.getElementById('ocupadoTxt').textContent = S.status === 'sincronizando' ? 'Sincronizando…' : 'Abrindo…'; return; }
    }
    var ks = Object.keys(tarefas);
    if (S.status === 'sincronizando' && S.meta.modo !== 'local') ks.push('sync');
    var txt = ks.length ? (tarefas[ks[ks.length - 1]] || 'Sincronizando…') : '';
    Array.prototype.forEach.call(document.querySelectorAll('.sync'), function (b) {
      if (ks.length) {
        if (b.dataset.orig === undefined) b.dataset.orig = b.innerHTML;
        if (b.dataset.cur !== txt) { b.innerHTML = logoDancando(16) + '<span>' + esc(txt) + '</span>'; b.dataset.cur = txt; }
      } else if (b.dataset.orig !== undefined) { b.innerHTML = b.dataset.orig; delete b.dataset.orig; delete b.dataset.cur; }
    });
  }
  function ocupado() { return Object.keys(tarefas).length > 0 || (S.status === 'sincronizando' && S.meta.modo !== 'local'); }
  function acompanhar(texto, promessa) {
    var id = ++seq; tarefas[id] = texto; atualizar();
    var fim = function () { delete tarefas[id]; atualizar(); };
    promessa.then(fim, fim);
    return promessa;
  }
  H.ocupado = acompanhar;
  var NOMES = { ia_ler: 'Lendo com IA…', ia_gmail: 'Procurando no Gmail…', ia_logos: 'Buscando logos…', cotacoes: 'Buscando cotação…', ia_promocoes: 'Procurando promoções…', ia_viagem: 'Pesquisando passagens com milhas…', ia_loja: 'Lendo o regulamento da loja…', ia_rotas: 'Procurando caminhos de transferência…', ia_noticias: 'Pesquisando novidades…', noticias_rss: 'Lendo os sites de milhas…' };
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
      S.salvar('reservas', Object.assign({}, r, { mov_resgate: '', descontar: false, reservado_em: '' }));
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
    if (buscandoCot || (!forcar && c.data === hoje() && c.ARS) || !navigator.onLine) return Promise.resolve(c);
    buscandoCot = true;
    var direto = fetch('https://economia.awesomeapi.com.br/json/last/EUR-BRL,USD-BRL,CAD-BRL,GBP-BRL,ARS-BRL,CLP-BRL,JPY-BRL,CNY-BRL,CHF-BRL,AUD-BRL,MXN-BRL').then(function (r) { if (!r.ok) throw new Error('cotação'); return r.json(); }).then(function (j) {
      var out = { data: hoje(), fonte: 'AwesomeAPI' };
      ['EUR', 'USD', 'CAD', 'GBP', 'ARS', 'CLP', 'JPY', 'CNY', 'CHF', 'AUD', 'MXN'].forEach(function (m) { var x = j[m + 'BRL']; if (x && Number(x.bid) > 0) out[m] = Number(x.bid); });
      if (!out.EUR) throw new Error('cotação');
      return out;
    });
    return direto.catch(function () { return S.ia('cotacoes', {}).then(function (r) { return r.cotacoes; }); }).then(function (out) {
      buscandoCot = false;
      if (out && out.EUR) { S.salvar('config', { id: 'cotacoes', valor: JSON.stringify(out) }); if (st.folha === 'reserva' || st.folha === 'voo' || st.tela === 'vouchers') APP.render(); }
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
    var bloco = '<div style="display:flex;gap:12px;align-items:center">' +
      (f.logo ? '<div class="tile" style="width:52px;height:52px;background:#fff;border:1px solid #EEECF3;position:relative;overflow:hidden;flex:none"><img src="' + f.logo + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:12%;box-sizing:border-box"></div>' : '') +
      '<label style="position:relative;flex:1;display:flex;align-items:center;gap:8px;border:1.5px dashed var(--roxo-borda);background:#F7F4FF;border-radius:14px;padding:10px 12px;cursor:pointer;font-size:13px">' + ic('anexo', 18, '#5F3DC4') + '<span>' + (f.logo ? 'Trocar: cole (Ctrl+V) ou escolha' : '<b>Logo errado ou faltando?</b> Cole a imagem (Ctrl+V) ou escolha') + '</span><input type="file" accept="image/*" data-logo="1" style="position:absolute;width:1px;height:1px;opacity:0" aria-label="Logo do programa"></label>' +
      (f.logo ? '<button class="btn sec peq" data-a="logoTirar">Tirar</button>' : '') + '</div>';
    bloco = sanfona('progLogo', 'Logo', f.logo ? 'imagem própria' : 'automático pelo site', bloco, false);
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


  // ==================================================================== PROMOÇÕES DE TRANSFERÊNCIA (IA pesquisa na internet + histórico)
  /* Cada promoção vira uma linha da aba "Promocoes" da planilha: o histórico fica guardado para sempre. */
  var T = APP.TELAS;
  function nomeProvedor(p) { return p === 'claude' ? ' (pesquisado com Claude)' : p === 'gemini' ? ' (pesquisado com Gemini, grátis)' : p === 'rss' ? ' (sites de milhas)' : ''; }
  H.nomeProvedor = nomeProvedor;
  function marcarLimite(e) { if (e && /^ia_limite/.test(e.codigo || '')) { try { localStorage.setItem('mm_ia_limite', hoje()); } catch (x) {} } }
  H.marcarLimite = marcarLimite;
  function promoGuardadas() { return cfgJSON('promocoes_ia') || { itens: [], fontes: [] }; }   // última busca (fontes)
  function nomeRota(r) { var o = H.programa(r.origem_id), d = H.programa(r.destino_id); return o && d ? o.nome + ' → ' + d.nome : ''; }
  function chaveTxt(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ''); }
  function promoId(p) {
    var o = E.casarPrograma(p.origem, H.programas()), d = E.casarPrograma(p.destino, H.programas());
    var k = (o ? o.id : chaveTxt(p.origem)) + '|' + (d ? d.id : chaveTxt(p.destino)) + '|' + (p.inicio || '') + '|' + (p.fim || '') + '|' + E.num(p.bonus_pct);
    var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0;
    return 'pm_' + (h >>> 0).toString(36);
  }
  function historico() { return (S.db.promocoes || []).filter(E.vivo); }
  function analisar() { return E.promocoesParaRotas(historico(), S.db.rotas, H.programas(), hoje()); }
  /* guarda (ou atualiza) promoções no histórico sem duplicar */
  function registrarPromos(lista, origem) {
    var n = 0;
    (lista || []).forEach(function (p) {
      if (!p || !p.origem || !p.destino || !(E.num(p.bonus_pct) > 0)) return;
      var id = promoId(p), ja = porId('promocoes', id), o = E.casarPrograma(p.origem, H.programas()), d = E.casarPrograma(p.destino, H.programas());
      var rec = { id: id, origem: o ? o.nome : p.origem, destino: d ? d.nome : p.destino, origem_id: o ? o.id : '', destino_id: d ? d.id : '', bonus_pct: E.num(p.bonus_pct), bonus_min: E.num(p.bonus_min) || '',
        condicao: p.condicao || (ja && ja.condicao) || '', inicio: E.valida(p.inicio) ? p.inicio : '',
        fim: E.valida(p.fim) ? p.fim : (ja && E.valida(ja.fim) ? ja.fim : E.fimDoTexto(p.condicao || '', E.valida(p.inicio) ? p.inicio : hoje())), fonte: p.fonte || (ja && ja.fonte) || '',
        encontrada_em: (ja && ja.encontrada_em) || hoje(), origem_registro: (ja && ja.origem_registro) || origem || 'ia', excluido: false };
      if (!ja || !E.vivo(ja) || ['condicao', 'fonte', 'bonus_min', 'origem_id', 'destino_id', 'fim'].some(function (k) { return String(ja[k] || '') !== String(rec[k] || ''); })) { S.salvar('promocoes', Object.assign({}, ja || {}, rec)); n++; }
    });
    return n;
  }
  /* Aplica nos caminhos: bônus atual/validade das promoções em vigor e o melhor bônus dos últimos 12 meses. */
  function aplicarPromocoes() {
    var a = analisar(), n = 0;
    a.atualizacoes.forEach(function (u) { S.salvar('rotas', Object.assign({}, porId('rotas', u.rota.id), u.mudancas)); n++; });
    return n;
  }
  /* Buscar agora = lê os feeds dos sites de milhas (grátis); Pesquisa ampla = IA pesquisando na internet (Claude, se tiver). */
  function buscarPromocoes(silencioso, ampla) {
    if (!ampla) { st.promoBuscando = true; if (!silencioso) APP.render(); return buscarNoticias(true, false).then(function (r) { st.promoBuscando = false; APP.render(); if (!silencioso && r) { var v = analisar().vigentes.length; H.toast(v ? v + ' promoção(ões) em vigor · Potencial atualizado' : 'Nenhuma promoção em vigor nos sites agora'); } }); }
    var rotas = (S.db.rotas || []).filter(E.vivo).map(nomeRota).filter(Boolean);
    st.promoBuscando = true; if (!silencioso) APP.render();
    return S.ia('ia_promocoes', { hoje: hoje(), rotas: rotas, programas: H.programas().map(function (p) { return p.nome; }), bancos: H.meusBancos ? H.meusBancos() : [], amplo: true }).then(function (r) {
      st.promoBuscando = false;
      S.salvar('config', { id: 'promocoes_ia', valor: JSON.stringify({ data: hoje(), fontes: r.fontes || [], provedor: r.provedor || '' }) });
      var novas = registrarPromos(r.promocoes || [], 'ia');
      var n = aplicarPromocoes(), vig = analisar().vigentes.length;
      APP.render();
      if (!silencioso || vig) H.toast((novas ? novas + ' nova(s) no histórico · ' : '') + (vig ? vig + ' em vigor · ' + n + ' caminho(s) atualizados' : 'nenhuma em vigor agora'));
    }).catch(function (e) { st.promoBuscando = false; marcarLimite(e); APP.render(); if (!silencioso) H.toast(e.message || 'Falha ao buscar promoções'); });
  }
  A.promoBuscar = function () { buscarPromocoes(false, false); };
  A.promoAmpla = function () { buscarPromocoes(false, true); };
  A.promoCriarRota = function (d) {
    var p = porId('promocoes', d.id); if (!p) return;
    var o = E.casarPrograma(p.origem, H.programas()), de = E.casarPrograma(p.destino, H.programas()); if (!o || !de) return;
    S.salvar('rotas', { id: S.novoId('r'), origem_id: o.id, destino_id: de.id, proporcao: 1, bonus_atual: 0, bonus_max: 0, obs: 'Criado pela promoção encontrada pela IA' });
    var n = aplicarPromocoes(); APP.render(); H.toast('Caminho criado (proporção 1:1 — confira)' + (n ? ' · bônus aplicado' : ''));
  };
  function cartaoPromo(x, tipo) {
    var p = x.promo;
    var cor = tipo === 'vig' ? '#F59F00' : tipo === 'prox' ? '#1C7ED6' : '#ADB5BD';
    var per = (p.inicio ? E.dataBR(p.inicio) : '?') + ' a ' + (p.fim ? E.dataBR(p.fim) : x.fimEstimado ? E.dataBR(x.fimEstimado) + ' <small>(pelo texto)</small>' : '<button class="badge" style="border:none;background:#FFF3BF;color:#7A5200;cursor:pointer;font:inherit;font-size:11px" data-a="promoEditar" data-id="' + esc(p.id) + '">informar fim</button>');
    var tiles = (x.origem ? H.tile(x.origem, 30, 9) : '') + ic('seta', 14, '#ADB5BD') + (x.destino ? H.tile(x.destino, 30, 9) : '');
    return '<section class="cartao" style="gap:6px"><div style="display:flex;align-items:center;gap:8px">' + tiles + '<span style="flex:1;font-size:14px;font-weight:800">' + esc((x.origem || {}).nome || p.origem) + ' → ' + esc((x.destino || {}).nome || p.destino) + '</span><span class="badge num" style="background:' + cor + ';color:' + (tipo === 'ant' ? '#fff' : '#17151F') + '">+' + p.bonus_pct + '%</span></div>' +
      '<div style="font-size:12px;color:var(--suave)">' + per + (p.condicao ? ' · ' + esc(p.condicao) : '') + '</div>' +
      '<div class="chips" style="align-items:center">' + (p.fonte ? '<a class="badge" style="background:var(--fundo2);color:var(--texto);text-decoration:none" href="' + esc(p.fonte) + '" target="_blank" rel="noopener">' + ic('abrir', 12) + ' fonte</a>' : '') +
      '<button class="badge" style="border:none;background:var(--fundo2);color:var(--texto);cursor:pointer;font:inherit;font-size:11px" data-a="promoEditar" data-id="' + esc(p.id) + '">' + ic('editar', 12) + ' editar</button>' +
      (!x.rota && x.origem && x.destino && tipo !== 'ant' ? '<button class="btn sec peq" data-a="promoCriarRota" data-id="' + esc(p.id) + '">Criar este caminho</button>' : '') +
      (function () {
        var b = H.bancoDaPromo ? H.bancoDaPromo(p) : '';
        if (b && (!x.origem || !x.destino)) return '<span class="badge" style="background:var(--verde-claro);color:var(--verde)">' + ic('cartao', 12) + ' você tem ' + esc(b) + '</span><span style="font-size:11.5px;color:var(--cinza)">cadastre o programa de pontos do banco para entrar no Potencial</span>';
        if (b) return '<span class="badge" style="background:var(--verde-claro);color:var(--verde)">' + ic('cartao', 12) + ' você tem ' + esc(b) + '</span>';
        return !x.origem || !x.destino ? '<span style="font-size:11.5px;color:var(--cinza)">programa não cadastrado</span>' : '';
      })() + '</div></section>';
  }
  /* Resumo por caminho: quantas promoções, melhor e média (ajuda a decidir se vale esperar a próxima). */
  function resumoCaminhos(lista) {
    var g = {};
    lista.forEach(function (p) { var k = p.origem + ' → ' + p.destino; (g[k] = g[k] || []).push(E.num(p.bonus_pct)); });
    return Object.keys(g).map(function (k) { var l = g[k]; return { nome: k, n: l.length, melhor: Math.max.apply(null, l), media: Math.round(l.reduce(function (a, b) { return a + b; }, 0) / l.length) }; })
      .sort(function (a, b) { return b.n - a.n || b.melhor - a.melhor; });
  }
  T.promocoes = function () {
    var g = promoGuardadas(), aba = st.promoAba || 'painel';
    var h = '<main class="tela">' + '<div class="topo"><h1>Promoções</h1><button class="btn peq" data-a="promoBuscar"' + (st.promoBuscando ? ' disabled' : '') + '>' + ic('ia', 16, '#fff') + (st.promoBuscando ? ' Buscando…' : ' Buscar agora') + '</button></div>';
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec peq" data-a="promoAmpla"' + (st.promoBuscando ? ' disabled' : '') + '>' + ic('ia', 14) + ' Pesquisa ampla na internet</button></div>';
    h += '<div class="chips"><button class="chip ' + (aba === 'painel' ? 'on' : '') + '" data-a="promoAba" data-v="painel">Agora</button><button class="chip ' + (aba === 'hist' ? 'on' : '') + '" data-a="promoAba" data-v="hist">Histórico (' + historico().length + ')</button></div>';
    if (aba === 'hist') return h + telaHistorico() + '</main>';
    var a = analisar();
    if (g.data) h += '<p style="margin:0;font-size:11.5px;color:var(--cinza)">Última busca: ' + E.dataBR(g.data) + nomeProvedor(g.provedor) + '</p>';
    if (!g.data && !historico().length) return h + '<div class="vazio">' + ic('ia', 40, '#B9A8F5', 1.5) + '<span>Toque em “Buscar agora”. Depois o app busca sozinho uma vez por dia.</span></div></main>';
    var bloco = function (tit, l, tipo) { return l.length ? '<h2 style="margin:8px 0 0;font-size:16px">' + tit + ' <span style="color:var(--cinza);font-weight:600">(' + l.length + ')</span></h2>' + l.map(function (x) { return cartaoPromo(x, tipo); }).join('') : ''; };
    h += bloco('Em vigor', a.vigentes, 'vig') + bloco('Anunciadas', a.proximas, 'prox') + bloco('Últimos 12 meses', a.anteriores, 'ant');
    if (!a.vigentes.length && !a.proximas.length && !a.anteriores.length) h += '<div class="vazio"><span>Nenhuma promoção para os seus caminhos nos últimos 12 meses.</span></div>';
    if ((g.fontes || []).length) h += '<p style="margin:4px 0 0;font-size:11.5px;color:var(--cinza);line-height:1.6">Pesquisado em: ' + g.fontes.slice(0, 8).map(function (f) { return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(f.titulo || 'fonte') + '</a>'; }).join(' · ') + '</p>';
    return h + '</main>';
  };
  function telaHistorico() {
    var filtro = st.promoFiltro || '', l = historico().filter(function (p) { return !filtro || p.origem_id === filtro || p.destino_id === filtro; })
      .sort(function (a, b) { return (b.inicio || b.fim || b.encontrada_em) < (a.inicio || a.fim || a.encontrada_em) ? -1 : 1; });
    var progs = {}; historico().forEach(function (p) { if (p.origem_id) progs[p.origem_id] = 1; if (p.destino_id) progs[p.destino_id] = 1; });
    var h = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div class="chips" style="flex:1"><button class="chip ' + (!filtro ? 'on' : '') + '" data-a="promoFiltro" data-id="">Todos</button>' +
      Object.keys(progs).map(function (id) { var p = H.programa(id); return p ? '<button class="chip ' + (filtro === id ? 'on' : '') + '" data-a="promoFiltro" data-id="' + esc(id) + '">' + esc(p.nome) + '</button>' : ''; }).join('') + '</div>' +
      '<button class="btn sec peq" data-a="promoEditar" data-id="">+ Anotar</button></div>';
    if (!l.length) return h + '<div class="vazio"><span>Nenhuma promoção no histórico ainda. Busque com a IA ou anote uma que você viu.</span></div>';
    var rs = resumoCaminhos(l).slice(0, 6);
    h += '<section class="cartao" style="gap:6px"><span class="lbl">Por caminho</span>' + rs.map(function (r) { return '<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>' + esc(r.nome) + ' <span style="color:var(--cinza)">· ' + r.n + 'x</span></span><span class="num">melhor <b>+' + r.melhor + '%</b> · média +' + r.media + '%</span></div>'; }).join('') + '</section>';
    h += '<div style="overflow-x:auto;background:#fff;border:1px solid #EEECF3;border-radius:16px"><table class="dx-tab" style="min-width:560px"><thead><tr><th style="padding-left:12px">Período</th><th>De → Para</th><th class="n">Bônus</th><th>Condição</th><th></th></tr></thead><tbody>' +
      l.map(function (p) {
        var vig = E.valida(p.fim) && p.fim >= hoje() && (!p.inicio || p.inicio <= hoje());
        return '<tr data-a="promoEditar" data-id="' + esc(p.id) + '" style="cursor:pointer"><td style="padding-left:12px;white-space:nowrap">' + (p.inicio ? E.dataBR(p.inicio) : '?') + ' a ' + (p.fim ? E.dataBR(p.fim) : '?') + (vig ? ' <span class="badge" style="background:#F59F00;color:#17151F">agora</span>' : '') + '</td>' +
          '<td>' + esc(p.origem) + ' → ' + esc(p.destino) + '</td><td class="n num"><b>+' + p.bonus_pct + '%</b>' + (E.num(p.bonus_min) ? '<br><small>mín. ' + p.bonus_min + '%</small>' : '') + '</td><td style="max-width:220px">' + esc(p.condicao || '') + (p.origem_registro === 'manual' ? ' <small>(anotada)</small>' : '') + '</td>' +
          '<td>' + (p.fonte ? '<a href="' + esc(p.fonte) + '" target="_blank" rel="noopener" style="color:var(--roxo)">' + ic('abrir', 13) + '</a>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return h;
  }
  A.promoAba = function (d) { st.promoAba = d.v; APP.render(); };
  A.promoFiltro = function (d) { st.promoFiltro = d.id; APP.render(); };
  F.promo = function () {
    var f = st.f, novo = !f.id, ops = H.programas().map(function (p) { return [p.id, p.nome]; });
    var sel = function (id, k) { return '<select id="' + id + '" data-f="' + k + '">' + ops.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (f[k] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    var h = H.cab(novo ? 'Anotar promoção' : 'Promoção');
    h += '<div class="lado"><div class="campo"><label class="lbl" for="pmO">De</label>' + sel('pmO', 'origem_id') + '</div><div class="campo"><label class="lbl" for="pmD">Para</label>' + sel('pmD', 'destino_id') + '</div></div>';
    h += '<div class="lado"><div class="campo"><label class="lbl" for="pmB">Bônus máximo (%)</label><input id="pmB" data-f="bonus_pct" inputmode="numeric" maxlength="3" value="' + esc(f.bonus_pct) + '"></div><div class="campo"><label class="lbl" for="pmM">Bônus mínimo (%)</label><input id="pmM" data-f="bonus_min" inputmode="numeric" maxlength="3" value="' + esc(f.bonus_min) + '" placeholder="opcional"></div></div>';
    h += '<div class="lado"><div class="campo"><label class="lbl" for="pmI">Início</label><input id="pmI" type="date" data-f="inicio" value="' + esc(f.inicio) + '"></div><div class="campo"><label class="lbl" for="pmF">Fim</label><input id="pmF" type="date" data-f="fim" value="' + esc(f.fim) + '"></div></div>';
    h += '<div class="campo"><label class="lbl" for="pmC">Condição</label><input id="pmC" data-f="condicao" maxlength="160" value="' + esc(f.condicao) + '" placeholder="ex.: 100% para Clube Smiles, 70% demais"></div>';
    h += '<div class="campo"><label class="lbl" for="pmL">Link da fonte</label><input id="pmL" data-f="fonte" type="url" value="' + esc(f.fonte) + '" placeholder="https://"></div>';
    h += '<button class="btn lin" data-a="promoSalvar">Salvar</button>';
    if (!novo) h += '<button class="btn perigo lin" data-a="promoExcluir">' + (st.confirmar === f.id ? 'Toque de novo para excluir' : 'Excluir do histórico') + '</button>';
    return h;
  };
  A.promoEditar = function (d) {
    var p = d.id ? porId('promocoes', d.id) : null, ps = H.programas();
    H.abrirFolha('promo', p ? Object.assign({}, p, { bonus_min: p.bonus_min || '' }) : { origem_id: (ps[0] || {}).id, destino_id: (ps[1] || ps[0] || {}).id, bonus_pct: '', bonus_min: '', inicio: hoje(), fim: '', condicao: '', fonte: '' });
  };
  A.promoSalvar = function () {
    var f = st.f, o = H.programa(f.origem_id), d = H.programa(f.destino_id), b = Number(H.soDigitos(f.bonus_pct));
    if (!o || !d || o.id === d.id || !(b > 0)) { H.toast('Escolha os programas e o bônus'); return; }
    var rec = { origem: o.nome, destino: d.nome, bonus_pct: b, bonus_min: Number(H.soDigitos(f.bonus_min)) || '', inicio: E.valida(f.inicio) ? f.inicio : '', fim: E.valida(f.fim) ? f.fim : '', condicao: String(f.condicao || '').trim(), fonte: /^https?:\/\//.test(String(f.fonte || '')) ? String(f.fonte).trim() : '' };
    if (f.id) S.salvar('promocoes', Object.assign({}, porId('promocoes', f.id), rec, { origem_id: o.id, destino_id: d.id }));
    else registrarPromos([rec], 'manual');
    aplicarPromocoes(); H.fecharFolha(); H.toast('Promoção guardada no histórico');
  };
  A.promoExcluir = function () { if (st.confirmar !== st.f.id) { st.confirmar = st.f.id; APP.render(); return; } st.confirmar = null; S.excluir('promocoes', st.f.id); H.fecharFolha(); };
  /* uma vez: promoções da busca anterior (guardadas só na configuração) passam para o histórico */
  function migrarPromos() { var g = cfgJSON('promocoes_ia'); if (g && g.itens && g.itens.length) { registrarPromos(g.itens, 'ia'); S.salvar('config', { id: 'promocoes_ia', valor: JSON.stringify({ data: g.data, fontes: g.fontes || [] }) }); } }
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
    return '<button class="linha" data-a="ir" data-t="promocoes"><div class="tile" style="width:40px;height:40px;background:var(--ambar-claro);color:var(--ambar)">' + ic('ia', 20) + '</div><span class="meio"><span class="n">Promoções (IA)</span><span class="s">em vigor e histórico de transferências bonificadas</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>';
  });
  H.buscarPromocoes = buscarPromocoes;

  // ==================================================================== PLANEJAR VIAGEM COM MILHAS (IA)
  var CLASSES = [['economica', 'Econômica'], ['premium', 'Premium Economy'], ['executiva', 'Executiva'], ['primeira', 'Primeira classe']];
  function nomeClasse(c) { var x = CLASSES.find(function (k) { return k[0] === c; }); return x ? x[1] : c; }
  function vg() { if (!st.vg) st.vg = { pedido: '', origem: 'São Paulo (GRU)', quando: '', pessoas: '1', classes: { economica: true, executiva: true } }; return st.vg; }
  /* Leva 9: os planos ficam na aba Planos_Viagem (o servidor grava assim que a pesquisa termina). */
  function planos() {
    return (S.db.planos || []).filter(E.vivo).map(function (p) {
      var r = p.resultado; if (typeof r === 'string') { try { r = JSON.parse(r || '{}'); } catch (e) { r = {}; } }
      return Object.assign({}, p, { resultado: r || {}, classes: String(p.classes || '').split(',').filter(Boolean) });
    }).sort(function (a, b) { return String(b.data) < String(a.data) ? -1 : String(b.data) > String(a.data) ? 1 : (String(b.atualizado_em) < String(a.atualizado_em) ? -1 : 1); });
  }
  H.planosViagem = planos;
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
    if (H.topoPlano) h = h.replace('<section class="cartao" style="gap:10px">', H.topoPlano() + '<section class="cartao" style="gap:10px">');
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
      '<div style="font-size:12px;color:var(--suave)">' + esc(p.origem) + (p.quando ? ' · ' + esc(p.quando) : '') + ' · ' + pessoas + ' pessoa(s) · pesquisado em ' + E.dataBR(p.data) + nomeProvedor(r.provedor) + '</div>' +
      (r.resumo ? '<p style="margin:0;font-size:13.5px;line-height:1.55">' + esc(r.resumo) + '</p>' : '') + '</section>';
    if (H.extraPlano) h += H.extraPlano(p);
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
      h += '<div class="chips" style="align-items:center">' + (x.prog && A.metaDaViagem ? '<button class="btn sec peq" data-a="metaDaViagem" data-p="' + esc(x.prog.id) + '" data-n="' + x.total + '" data-c="' + esc(a.classe) + '" data-t="' + esc((p.pedido || '').slice(0, 40) + ' · ' + nomeClasse(a.classe)) + '" data-q="' + pessoas + '">' + ic('estrela', 14) + ' Virar meta</button>' : '') +
        (a.fonte ? '<a href="' + esc(a.fonte) + '" target="_blank" rel="noopener" style="font-size:12px;color:var(--roxo)">' + ic('abrir', 12) + ' fonte</a>' : '') + '</div>';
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
  A.vgExcluir = function (d) { if (st.confirmar !== d.id) { st.confirmar = d.id; APP.render(); return; } st.confirmar = null; S.excluir('planos', d.id); st.vgSel = null; APP.render(); };
  A.vgBuscar = function () {
    var v = vg(); if (!String(v.pedido || '').trim()) { H.toast('Descreva a viagem'); return; }
    var pend = H.vgPendente ? H.vgPendente() : null;
    if (pend && !st.vgConfirmaDeNovo) { st.vgConfirmaDeNovo = true; APP.render(); H.toast('Já tem uma pesquisa enviada. Toque de novo para mandar outra.'); return; }
    st.vgConfirmaDeNovo = false;
    var classes = CLASSES.map(function (c) { return c[0]; }).filter(function (c) { return v.classes[c]; });
    var f = filtroAtualVg(), id = S.novoId('vg');
    st.vgBuscando = true; if (H.vgMarcarPendente) H.vgMarcarPendente(id, v.pedido); APP.render();
    S.ia('ia_viagem', { amplo: true, id: id, membro_id: f, pedido: v.pedido, origem: v.origem, quando: v.quando, pessoas: Number(v.pessoas) || 1, classes: classes, carteira: carteiraParaIA(f), rotas: rotasParaIA() }).then(function (r) {
      st.vgBuscando = false; if (H.vgMarcarPendente) H.vgMarcarPendente(null);
      var item = r.plano || { id: id, data: hoje(), pedido: String(v.pedido).trim(), origem: v.origem, quando: v.quando, pessoas: Number(v.pessoas) || 1, classes: classes.join(','), acompanhar: true };
      if (!(r.alternativas || []).length) { APP.render(); H.toast('A IA não trouxe alternativas. Tente descrever de outro jeito.'); return; }
      item.resultado = JSON.stringify({ resumo: r.resumo, alternativas: r.alternativas, dicas: r.dicas, fontes: r.fontes, provedor: r.provedor });
      S.salvar('planos', item);
      st.vgSel = item.id; st.vgFiltroClasse = ''; APP.render();
      H.toast((r.alternativas || []).length + ' alternativa(s) — plano guardado');
    }).catch(function (e) {
      st.vgBuscando = false; marcarLimite(e);
      // a resposta pode ter se perdido no caminho, mas o servidor guarda o plano: sincroniza para conferir
      Promise.resolve(S.sync && S.sync()).then(function () {
        var chegou = (S.db.planos || []).some(function (p) { return p.id === id && E.vivo(p); });
        if (chegou) { if (H.vgMarcarPendente) H.vgMarcarPendente(null); st.vgSel = id; APP.render(); H.toast('A pesquisa terminou no servidor — plano guardado'); return; }
        // erro do servidor (tem código): não foi guardado. Falha de conexão: o servidor pode ainda terminar — mantém o aviso.
        if (e.codigo && H.vgMarcarPendente) H.vgMarcarPendente(null);
        APP.render(); H.toast(e.codigo ? (e.message || 'Falha na pesquisa') : 'A conexão caiu. Se o servidor terminar, o plano aparece sozinho — não precisa pedir de novo.');
      });
    });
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
    var b = f._lojaBuscando ? '<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--suave);padding:2px 2px" role="status">' + (H.logoDancando ? H.logoDancando(18) : '') + '<span>Procurando o prazo da ' + esc(String(f.loja).trim()) + ' no regulamento do ' + esc(p.nome) + '…</span></div>'
      : info ? '<div class="aviso ' + (info.dias_credito ? 'verde' : 'ambar') + '" style="padding:8px 12px;align-items:flex-start;font-size:12.5px"><span style="flex:1">' +
        (info.dias_credito ? 'Regra do ' + esc(p.nome) + ' para ' + esc(info.loja) + ': pontos em até <b>' + info.dias_credito + ' dias após a ' + (info.base === 'compra' ? 'compra' : 'entrega') + '</b>' + (info.pts_por_real ? ' · ' + String(info.pts_por_real).replace('.', ',') + ' pts/R$ hoje' : '') + '.' : 'A IA não achou o prazo dessa loja no ' + esc(p.nome) + '. Preencha à mão.') +
        (info.condicoes ? '<br><span style="font-size:12px">' + esc(info.condicoes) + '</span>' : '') + (info.fonte ? ' <a href="' + esc(info.fonte) + '" target="_blank" rel="noopener" style="font-size:12px;color:inherit">fonte</a>' : '') + '</span></div>'
      : '<button class="btn sec peq" style="align-self:flex-start" data-a="compraLojaIA">' + ic('ia', 15) + ' Buscar prazo e pontos da ' + esc(String(f.loja).trim()) + ' no ' + esc(p.nome) + '</button>';
    return h.indexOf('<!--ia-loja-->') >= 0 ? h.replace('<!--ia-loja-->', b) : h;
  };
  A.compraLojaIA = function () {
    var f = st.f, p = H.programa(f.programa_id); if (!p || !String(f.loja || '').trim()) return;
    f._lojaBuscando = true; APP.render();
    S.ia('ia_loja', { loja: String(f.loja).trim(), programa: p.nome, amplo: true }).then(function (r) {
      f._lojaBuscando = false;
      var g = r.regra || {}; if (st.f !== f) return;
      f._lojaIA = g;
      if (g.dias_credito) {
        if (g.base === 'compra') { f.modo = 'fixo'; f.prazo = E.addDias(E.valida(f.data) ? f.data : hoje(), g.dias_credito); }
        else { f.modo = 'entrega'; f.dias_credito = String(g.dias_credito); }
      }
      if (g.pts_por_real && !E.num(f.pts_por_real)) f.pts_por_real = String(g.pts_por_real);
      APP.render();
    }).catch(function (e) { f._lojaBuscando = false; if (st.f === f) APP.render(); H.toast(e.message || 'Falha ao buscar'); });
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


  // ==================================================================== CARTÃO → SALA VIP (acessos gratuitos por ano)
  var PROGRAMAS_VIP = ['LoungeKey', 'Priority Pass', 'Visa Airport Companion', 'Mastercard Airport Experiences', 'Dragon Pass'];
  function vipDoCartao(id) { return (S.db.vip || []).filter(function (v) { return E.vivo(v) && v.cartao_id === id && !v.cartao_item; })[0] || null; }
  function mdParaBR(md) { return /^\d{2}-\d{2}$/.test(String(md || '')) ? md.slice(3, 5) + '/' + md.slice(0, 2) : '01/01'; }
  function brParaMD(br) { var m = String(br || '').match(/^(\d{1,2})\/(\d{1,2})$/); if (!m) return '01-01'; var d = Math.min(31, Math.max(1, +m[1])), mm = Math.min(12, Math.max(1, +m[2])); return (mm < 10 ? '0' : '') + mm + '-' + (d < 10 ? '0' : '') + d; }
  function prepararVipCartao(f) {
    if (f._vipPronto) return; f._vipPronto = true;
    var v = f.id ? vipDoCartao(f.id) : null;
    if (f.vip_programa === undefined || f.vip_programa === '') f.vip_programa = v ? String(v.nome || '').split(' · ')[0] : '';
    if (!f.vip_acessos && v) f.vip_acessos = v.acessos_ano === '' ? '' : String(v.acessos_ano);
    f.vip_renova_br = mdParaBR(f.vip_renova || (v && v.renova) || '01-01');
    f._vipOutro = f.vip_programa && PROGRAMAS_VIP.indexOf(f.vip_programa) < 0;
  }
  var folhaCartaoVip = F.cartao;
  F.cartao = function () {
    var f = st.f; prepararVipCartao(f);
    var h = folhaCartaoVip(), tem = !!f.vip_programa || f._vipOutro;
    var b = '<div class="chips"><button class="chip ' + (!tem ? 'on' : '') + '" data-a="cartaoVipProg" data-v="">Não tem</button>' + PROGRAMAS_VIP.slice(0, 3).map(function (n) { return '<button class="chip ' + (f.vip_programa === n ? 'on' : '') + '" data-a="cartaoVipProg" data-v="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') +
      '<button class="chip ' + (f._vipOutro ? 'on' : '') + '" data-a="cartaoVipProg" data-v="__outro">Outro</button></div>';
    if (f._vipOutro) b += '<div class="campo"><label class="lbl" for="cvo">Qual programa</label><input id="cvo" data-f="vip_programa" list="vipProgs" maxlength="40" value="' + esc(PROGRAMAS_VIP.slice(0, 3).indexOf(f.vip_programa) >= 0 ? '' : f.vip_programa) + '" placeholder="ex.: Mastercard Airport Experiences"><datalist id="vipProgs">' + PROGRAMAS_VIP.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>';
    if (tem) b += '<div class="lado"><div class="campo"><label class="lbl" for="cva">Acessos grátis por ano</label><input id="cva" data-f="vip_acessos" inputmode="numeric" maxlength="3" value="' + esc(f.vip_acessos || '') + '" placeholder="vazio = ilimitado"></div>' +
      '<div class="campo"><label class="lbl" for="cvr">Renovam todo ano em</label><input id="cvr" data-f="vip_renova_br" inputmode="numeric" maxlength="5" value="' + esc(f.vip_renova_br) + '" placeholder="dd/mm"></div></div>' +
      '<span style="font-size:12px;color:var(--cinza);line-height:1.5">Entra sozinho na Sala VIP: cada uso que você registrar lá desconta destes acessos, que voltam a ' + (f.vip_acessos ? esc(f.vip_acessos) : 'ilimitados') + ' na data da renovação. Excluir o cartão remove a sala VIP dele.</span>';
    b = sanfona('cartaoVip', 'Sala VIP do cartão', tem ? esc(f.vip_programa || 'outro') + (f.vip_acessos ? ' · ' + esc(f.vip_acessos) + '/ano' : ' · ilimitado') : 'não tem', b, false);
    var alvo = '<button class="btn lin" data-a="cartaoSalvar"';
    return h.indexOf(alvo) >= 0 ? h.replace(alvo, b + alvo) : h + b;
  };
  A.cartaoVipProg = function (d) {
    var f = st.f;
    if (d.v === '__outro') { f._vipOutro = true; if (PROGRAMAS_VIP.slice(0, 3).indexOf(f.vip_programa) >= 0) f.vip_programa = ''; }
    else { f._vipOutro = false; f.vip_programa = d.v; }
    APP.render();
  };
  var cartaoSalvarVip = A.cartaoSalvar;
  A.cartaoSalvar = function () {
    var f = st.f, id = f.id, antes = (S.db.cartoes || []).length;
    var prog = String(f.vip_programa || '').trim(), acessos = H.soDigitos(f.vip_acessos), renova = brParaMD(f.vip_renova_br);
    cartaoSalvarVip.apply(this, arguments);
    var c = id ? porId('cartoes', id) : ((S.db.cartoes || []).length > antes ? S.db.cartoes[S.db.cartoes.length - 1] : null);
    if (!c) return;
    S.salvar('cartoes', Object.assign({}, c, { vip_programa: prog, vip_acessos: acessos ? Number(acessos) : '', vip_renova: prog ? renova : '' }));
    var v = vipDoCartao(c.id);
    if (!prog) { if (v) S.excluir('vip', v.id); return; }
    S.salvar('vip', Object.assign({}, v || { id: S.novoId('v'), obs: '', convidados: 0, ordem: (S.db.vip || []).filter(E.vivo).length + 1 },
      { nome: prog + ' · ' + c.nome, membro_id: c.membro_id, cartao_id: c.id, acessos_ano: acessos ? Number(acessos) : '', renova: renova }));
  };
  var cartaoExcluirVip = A.cartaoExcluir;
  A.cartaoExcluir = function () {
    var id = st.f.id, confirmando = st.confirmar === id;
    cartaoExcluirVip.apply(this, arguments);
    if (!confirmando) return;
    var c = porId('cartoes', id);
    if (c && !E.vivo(c)) (S.db.vip || []).filter(function (v) { return E.vivo(v) && v.cartao_id === id; }).forEach(function (v) { S.excluir('vip', v.id); });
  };


  // ==================================================================== CAMINHOS DE TRANSFERÊNCIA (catálogo + IA)
  function faltando() { return E.rotasSugeridas(H.programas(), S.db.rotas).filter(function (x) { return !x.existe; }); }
  function adicionarRotas(lista, obs) {
    lista.forEach(function (x) { S.salvar('rotas', { id: S.novoId('r'), origem_id: x.origem.id, destino_id: x.destino.id, proporcao: x.proporcao, bonus_atual: 0, bonus_max: 0, obs: obs || 'Catálogo de parcerias (paridade padrão)' }); });
    if (lista.length) aplicarPromocoes();
    return lista.length;
  }
  /* uma vez: acrescenta os caminhos conhecidos entre os programas que você já tem */
  function migrarRotas() {
    if (cfgJSON('mig_rotas_catalogo')) return;
    var n = adicionarRotas(faltando());
    S.salvar('config', { id: 'mig_rotas_catalogo', valor: JSON.stringify({ data: hoje(), adicionados: n }) });
    if (n) setTimeout(function () { H.toast(n + ' caminhos de transferência adicionados (Transferências)'); }, 1500);
  }
  H.migrarRotas = migrarRotas;
  A.rotasCatalogo = function () { var n = adicionarRotas(faltando()); APP.render(); H.toast(n ? n + ' caminho(s) adicionados' : 'Nenhum caminho novo'); };
  A.rotasIA = function () {
    st.rotasBuscando = true; APP.render();
    S.ia('ia_rotas', { amplo: true, programas: H.programas().map(function (p) { return p.nome + (p.empresa ? ' (' + p.empresa + ')' : ''); }) }).then(function (r) {
      st.rotasBuscando = false;
      var ps = H.programas(), rs = (S.db.rotas || []).filter(E.vivo), sug = [];
      (r.rotas || []).forEach(function (x) {
        var o = E.casarPrograma(String(x.origem).replace(/\s*\(.*\)$/, ''), ps), d = E.casarPrograma(String(x.destino).replace(/\s*\(.*\)$/, ''), ps);
        if (!o || !d || o.id === d.id) return;
        if (rs.some(function (k) { return k.origem_id === o.id && k.destino_id === d.id; }) || sug.some(function (k) { return k.origem.id === o.id && k.destino.id === d.id; })) return;
        sug.push({ origem: o, destino: d, proporcao: Math.round(x.recebe / x.envia * 1e10) / 1e10, observacao: x.observacao, fonte: x.fonte, minimo: x.minimo });
      });
      st.rotasSugIA = sug; APP.render();
      H.toast(sug.length ? sug.length + ' caminho(s) novo(s) encontrados — confira e adicione' : 'A IA não achou caminhos novos');
    }).catch(function (e) { st.rotasBuscando = false; APP.render(); H.toast(e.message || 'Falha'); });
  };
  A.rotaSugAdd = function (d) { var l = st.rotasSugIA || [], x = l[Number(d.i)]; if (!x) return; adicionarRotas([x], 'Encontrado pela IA' + (x.observacao ? ' — ' + x.observacao : '')); l.splice(Number(d.i), 1); APP.render(); };
  A.rotaSugTodas = function () { var n = adicionarRotas(st.rotasSugIA || [], 'Encontrado pela IA'); st.rotasSugIA = []; APP.render(); H.toast(n + ' caminho(s) adicionados'); };
  var telaRotas2 = T.rotas;
  T.rotas = function () {
    var h = telaRotas2(), f = faltando(), b = '';
    if (f.length) b += '<div class="aviso azul" style="padding:10px 12px;align-items:center"><span style="flex:1"><b>' + f.length + ' caminho(s) conhecidos</b> entre os seus programas ainda não estão aqui (ex.: ' + esc(f[0].origem.nome) + ' → ' + esc(f[0].destino.nome) + ' ' + E.fmtProporcao(f[0].proporcao) + ').</span><button class="btn peq" data-a="rotasCatalogo">Adicionar</button></div>';
    b += '<button class="btn sec lin" data-a="rotasIA"' + (st.rotasBuscando ? ' disabled' : '') + '>' + ic('ia', 17) + (st.rotasBuscando ? ' Procurando…' : ' Buscar mais caminhos com IA') + '</button>';
    var sug = st.rotasSugIA || [];
    if (sug.length) b += '<section class="cartao" style="gap:6px"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">A IA encontrou</span><button class="btn peq" data-a="rotaSugTodas">Adicionar todos</button></div>' + sug.map(function (x, i) {
      return '<div style="display:flex;align-items:center;gap:8px;font-size:13px;padding:4px 0;border-top:1px solid #F1EFF5">' + H.tile(x.origem, 26, 8) + ic('seta', 12, '#ADB5BD') + H.tile(x.destino, 26, 8) + '<span style="flex:1"><b>' + esc(x.origem.nome) + ' → ' + esc(x.destino.nome) + '</b> ' + E.fmtProporcao(x.proporcao) + (x.observacao ? '<br><span style="color:var(--cinza);font-size:12px">' + esc(x.observacao) + '</span>' : '') + '</span>' +
        (x.fonte ? '<a href="' + esc(x.fonte) + '" target="_blank" rel="noopener" style="color:var(--roxo)">' + ic('abrir', 14) + '</a>' : '') + '<button class="btn sec peq" data-a="rotaSugAdd" data-i="' + i + '">+</button></div>';
    }).join('') + '</section>';
    return h.replace('<div class="lista">', b + '<div class="lista">');
  };


  // ==================================================================== NOVIDADES DO MUNDO DAS MILHAS (IA)
  var TIPOS_NOT = [['', 'Tudo'], ['imperdivel', '⭐ Imperdíveis'], ['transferencia', 'Transferências'], ['promocao', 'Promoções'], ['status', 'Status match/challenge'], ['resgate', 'Resgates bons'], ['regra', 'Mudanças'], ['noticia', 'Notícias']];
  function noticias() { return cfgJSON('noticias_ia') || { itens: [] }; }
  function chaveNot(x) { return x.fonte || chaveTxt(x.titulo); }
  /* Atualizar = lê os feeds (grátis). Pesquisa ampla = Claude/Gemini pesquisando na internet. */
  function guardarNoticias(itensNovos, extra) {
    var antes = noticias().itens || [], ja = {}; antes.forEach(function (x) { ja[chaveNot(x)] = 1; });
    var novos = (itensNovos || []).filter(function (x) { return !ja[chaveNot(x)] && !antes.some(function (a) { return E.mesmaNoticia(a, x); }); }).map(function (x) { return Object.assign({ visto_em: hoje() }, x); });
    var lista = E.juntarNoticias(novos.concat(antes)).filter(function (x) { return !x.data || E.diasEntre(x.data, hoje()) <= 60; }).slice(0, 60)
      .map(function (x) { return x.resumo && x.resumo.length > 400 ? Object.assign({}, x, { resumo: x.resumo.slice(0, 400) + '…' }) : x; });
    // a planilha aceita até 50 mil caracteres por célula: tira as mais antigas até caber (com folga)
    var obj = Object.assign({ data: hoje(), itens: lista }, extra || {}), txt = JSON.stringify(obj);
    while (txt.length > 42000 && obj.itens.length) { obj.itens.pop(); txt = JSON.stringify(obj); }
    S.salvar('config', { id: 'noticias_ia', valor: txt });
    return novos.length;
  }
  function buscarNoticias(silencioso, ampla) {
    st.notBuscando = ampla ? 'ampla' : 'rss'; if (!silencioso) APP.render();
    var progs = H.programas().map(function (p) { return p.nome; });
    var bancos = H.meusBancos ? H.meusBancos() : [];
    var pedido = ampla ? S.ia('ia_noticias', { programas: progs.concat(bancos), amplo: true }) : S.ia('noticias_rss', { programas: progs.concat(bancos), forcar: !silencioso });
    return pedido.then(function (r) {
      st.notBuscando = false;
      st.notErro = '';
      var n = guardarNoticias(r.itens, { lido_em: new Date().toISOString(), provedor: r.provedor || '', fontes: r.fontes || (noticias().fontes || []), organizado: r.organizado !== false, motivo: r.motivo || '', lidas: r.lidas || 0 });
      var np = 0;
      if (r.promocoes && r.promocoes.length) { np = registrarPromos(r.promocoes, 'ia'); aplicarPromocoes(); S.salvar('config', { id: 'promocoes_ia', valor: JSON.stringify({ data: hoje(), fontes: (r.fontes || []).filter(function (f) { return f.ok; }).map(function (f) { return { url: '', titulo: f.nome }; }), provedor: r.provedor || '' }) }); }
      APP.render();
      if (!silencioso) H.toast((n ? n + ' novidade(s)' : 'Nada novo desde a última leitura') + (np ? ' · ' + np + ' promoção(ões) de transferência' : ''));
      return r;
    }).catch(function (e) { st.notBuscando = false; st.notErro = silencioso && /google|login|entre/i.test((e && e.message) || '') ? '' : ((e && e.message) || 'sem resposta do servidor'); marcarLimite(e); APP.render(); if (!silencioso) H.toast(e.message || 'Falha'); });
  }
  H.buscarNoticias = buscarNoticias;
  A.notBuscar = function () { buscarNoticias(false, false); };
  A.notAmpla = function () { buscarNoticias(false, true); };
  A.notFiltro = function (d) { st.notFiltro = d.v; APP.render(); };
  A.notProg = function () { var el = document.getElementById('notProg'); st.notProg = el ? el.value : ''; APP.render(); };
  function meusProgramas(x) { return (x.programas || []).map(function (n) { return E.casarPrograma(n, H.programas()); }).filter(Boolean); }
  T.novidades = function () {
    var n = noticias(), f = st.notFiltro || '', custo = E.custoMilheiro(S.db, hoje()).porMilheiro;
    var h = '<main class="tela"><div class="topo"><h1>Novidades</h1><button class="btn peq" data-a="notBuscar"' + (st.notBuscando ? ' disabled' : '') + '>' + ic('ia', 16, '#fff') + (st.notBuscando === 'rss' ? ' Lendo…' : ' Atualizar') + '</button></div>';
    if (H.versaoMenor && S.meta.modo !== 'local' && S.meta.versaoApi && H.versaoMenor(S.meta.versaoApi, '1.17.0')) h += '<div class="aviso ambar" style="padding:8px 12px"><span>Servidor desatualizado (' + esc(S.meta.versaoApi) + '): as notícias de hoje podem não chegar. Publique o Code.gs novo.</span></div>';
    if (st.notErro) h += '<div class="aviso vermelho" style="padding:8px 12px"><span>A última leitura falhou: ' + esc(st.notErro) + '</span></div>';
    var fs = n.fontes || [], fOk = fs.filter(function (x) { return x.ok; });
    h += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' + (fs.length ? '<details style="font-size:11.5px;color:var(--cinza);flex:1" data-fontes="1"><summary style="cursor:pointer">' + (n.data ? 'Atualizado ' + E.dataBR(n.data).slice(0, 5) + (isFinite(Date.parse(n.lido_em || '')) ? ' ' + new Date(n.lido_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '') + ' · ' : '') + fOk.length + ' de ' + fs.length + ' fontes</summary>' +
      (n.lidas ? '<div style="margin-top:4px">' + n.lidas + ' matérias lidas' + (n.organizado === false ? ' · sem a IA nesta leitura' + (n.motivo ? ' (' + esc(n.motivo) + ')' : '') + ' — mostrando só o que fala de milhas/pontos' : '') + '</div>' : '') +
      '<div style="display:grid;gap:2px;margin-top:4px">' + fs.map(function (x) { return '<span>' + (x.ok ? '✓ ' : '✗ ') + esc(x.nome) + (x.ok ? ' — ' + x.itens + ' matéria(s)' + (x.recente ? ', a mais nova de ' + esc(x.recente) : '') : ' — não respondeu') + '</span>'; }).join('') + '</div></details>' : '<span style="flex:1;font-size:11.5px;color:var(--cinza)">' + (n.data ? 'Atualizado ' + E.dataBR(n.data).slice(0, 5) + (isFinite(Date.parse(n.lido_em || '')) ? ' ' + new Date(n.lido_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '') : '') + '</span>') +
      '<button class="btn sec peq" data-a="notAmpla"' + (st.notBuscando ? ' disabled' : '') + '>' + ic('ia', 14) + (st.notBuscando === 'ampla' ? ' Pesquisando…' : ' Pesquisa ampla') + '</button></div>';
    // leva 9.19: imperdíveis e filtro por programa
    var usdC = H.cotacao ? H.cotacao('USD', 'BRL') : null, imp = function (x) { return E.ehImperdivel(x, custo, usdC); };
    var todos = (n.itens || []).map(function (x) { return { x: x, meus: meusProgramas(x), imp: imp(x) }; });
    var nImp = todos.filter(function (o) { return o.imp; }).length;
    var progsLista = {}; todos.forEach(function (o) { o.meus.forEach(function (p) { progsLista[p.id] = p.nome; }); (o.x.programas || []).forEach(function (nm) { if (!E.casarPrograma(nm, H.programas())) progsLista['n:' + nm] = nm; }); });
    var pf = st.notProg || '', opcoes = Object.keys(progsLista).sort(function (a, b) { return (a.indexOf('n:') === 0) - (b.indexOf('n:') === 0) || progsLista[a].localeCompare(progsLista[b]); });
    h += '<div class="chips">' + TIPOS_NOT.map(function (t) { return '<button class="chip ' + (f === t[0] ? 'on' : '') + '" data-a="notFiltro" data-v="' + t[0] + '">' + t[1] + (t[0] === 'imperdivel' && nImp ? ' (' + nImp + ')' : '') + '</button>'; }).join('') + '</div>';
    if (opcoes.length) h += '<select id="notProg" onchange="MMApp.A.notProg()" aria-label="Filtrar por programa" style="max-width:320px;height:40px;border:1px solid #DCD6EA;border-radius:12px;padding:0 12px;background:#fff;font:inherit;font-size:14px;color:var(--texto)"><option value="">Todos os programas</option>' +
      opcoes.map(function (k) { return '<option value="' + esc(k) + '"' + (pf === k ? ' selected' : '') + '>' + esc(progsLista[k]) + (k.indexOf('n:') === 0 ? ' (não cadastrado)' : '') + '</option>'; }).join('') + '</select>';
    var l = todos.filter(function (o) {
      if (f === 'imperdivel' ? !o.imp : f && o.x.tipo !== f) return false;
      if (!pf) return true;
      return pf.indexOf('n:') === 0 ? (o.x.programas || []).indexOf(pf.slice(2)) >= 0 : o.meus.some(function (p) { return p.id === pf; });
    })
      .sort(function (a, b) { return String(b.x.data || '').localeCompare(String(a.x.data || '')) || (b.meus.length ? 1 : 0) - (a.meus.length ? 1 : 0); });
    if (!l.length) return h + '<div class="vazio">' + ic('ia', 40, '#B9A8F5', 1.5) + '<span>' + (n.data ? 'Nada nesta categoria.' : 'Toque em “Atualizar”. Depois o app busca sozinho uma vez por dia.') + '</span></div></main>';
    var cores = { transferencia: ['#F59F00', '#17151F', 'transferência'], promocao: ['#FFD8A8', '#17151F', 'promoção'], status: ['#7048E8', '#fff', 'status'], resgate: ['#2B8A3E', '#fff', 'resgate'], regra: ['#C92A2A', '#fff', 'mudança'], noticia: ['#868E96', '#fff', 'notícia'] };
    l.forEach(function (o) {
      var x = o.x, c = cores[x.tipo] || cores.noticia, vencida = x.validade && x.validade < hoje();
      var usd = H.cotacao ? H.cotacao('USD', 'BRL') : null, reais = x.valor_reais || (x.valor_usd && usd ? x.valor_usd * usd : 0);
      var mil = reais && x.pontos ? reais / x.pontos * 1000 : null;
      h += '<section class="cartao" style="gap:6px;' + (vencida ? 'opacity:.55' : '') + (o.imp ? 'border:2px solid #F59F00;' : '') + '"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + (o.imp ? '<span class="badge" style="background:#E8590C;color:#fff" title="' + esc(o.imp) + '">⭐ imperdível</span>' : '') + '<span class="badge" style="background:' + c[0] + ';color:' + c[1] + '">' + c[2] + '</span>' +
        o.meus.slice(0, 3).map(function (p) { return '<span style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700">' + H.tile(p, 20, 7) + esc(p.nome) + '</span>'; }).join('') +
        (x.idioma === 'en' ? '<span class="badge" style="background:#E7F5FF;color:#1864AB">EN</span>' : '') + '<span style="margin-left:auto;font-size:11.5px;color:var(--cinza)">' + esc(x.fonte_nome || '') + (x.fonte_nome && x.data ? ' · ' : '') + (x.data ? E.dataBR(x.data) : '') + '</span></div>' +
        '<b style="font-size:15px;line-height:1.3">' + esc(x.titulo) + '</b>' + (o.imp ? '<span style="font-size:12px;font-weight:700;color:#E8590C">' + esc(o.imp) + '</span>' : '') + (x.resumo ? '<div style="font-size:13px;line-height:1.5;color:var(--suave)">' + esc(x.resumo) + '</div>' : '');
      if (mil) h += '<div class="aviso ' + (custo && mil > custo ? 'verde' : 'azul') + '" style="padding:8px 12px"><span>' + (x.classe ? esc({ economica: 'Econômica', executiva: 'Executiva', primeira: 'Primeira' }[x.classe]) + ': ' : '') + (x.valor_usd && !x.valor_reais ? 'US$ ' + Number(x.valor_usd).toLocaleString('pt-BR') + ' (≈ R$ ' + Math.round(reais).toLocaleString('pt-BR') + ')' : 'R$ ' + Number(reais).toLocaleString('pt-BR')) + ' em dinheiro ou ' + pts(x.pontos) + ' pts → <b>cada 1.000 pts vale R$ ' + mil.toFixed(2).replace('.', ',') + '</b>' + (custo ? (mil > custo ? ' (acima do seu custo de R$ ' + custo.toFixed(2).replace('.', ',') + ' — ótimo uso)' : ' (abaixo do seu custo de R$ ' + custo.toFixed(2).replace('.', ',') + ')') : '') + '</span></div>';
      h += '<div style="display:flex;gap:10px;align-items:center;font-size:12px">' + (x.validade ? '<span style="color:' + (vencida ? '#C92A2A' : 'var(--cinza)') + '">' + (vencida ? 'encerrada em ' : 'vale até ') + E.dataBR(x.validade) + '</span>' : '') + (x.tambem_em && x.tambem_em.length ? '<span style="color:var(--cinza)" title="' + esc(x.tambem_em.join(', ')) + '">também em ' + x.tambem_em.length + ' site(s)</span>' : '') +
        '<button class="btn sec peq" style="margin-left:auto;height:28px;padding:0 10px;font-size:12px" data-a="tarefaDaNoticia" data-k="' + esc(x.fonte || x.titulo) + '">' + ic('check', 13) + ' Tarefa</button>' +
        (x.fonte ? '<a href="' + esc(x.fonte) + '" target="_blank" rel="noopener" style="color:var(--roxo)">' + ic('abrir', 13) + ' ler</a>' : '') + '</div></section>';
    });
    return h + '</main>';
  };
  APP.gancho('mais', function () {
    var n = (noticias().itens || []).filter(function (x) { return x.visto_em === hoje(); }).length;
    return '<button class="linha" data-a="ir" data-t="novidades"><div class="tile" style="width:40px;height:40px;background:var(--verde-claro);color:var(--verde)">' + ic('ia', 20) + '</div><span class="meio"><span class="n">Novidades das milhas</span><span class="s">' + (n ? n + ' nova(s) hoje · ' : '') + 'promoções, status match, resgates bons</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>';
  });

  // ==================================================================== quando os dados chegarem
  var tentativas = 0;
  var esperar = setInterval(function () {
    if (++tentativas > 240) { clearInterval(esperar); return; }
    if (!prontoParaMexer()) return;
    clearInterval(esperar);
    migrarResgates();
    migrarPromos();
    migrarRotas();
    atualizarCotacoes();
    // uma leitura automática dos sites por dia (grátis; a IA só organiza o texto)
    // leva 9.11: relê sozinho ao abrir (ou voltar para) o app quando a última leitura tem mais de 3 h — do app ou do servidor
    if (noticiasVelhas()) setTimeout(function () { buscarNoticias(true, false); }, 4000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && noticiasVelhas()) buscarNoticias(true, false); });
  }, 500);
  function noticiasVelhas() {
    if (S.meta.modo === 'local' || S.meta.papel === 'membro' || !navigator.onLine || st.notBuscando) return false;
    var n = noticias(), t = Date.parse(n.lido_em || '');
    return isFinite(t) ? Date.now() - t > 3 * 3600e3 : n.data !== hoje();
  }
  H.noticiasVelhas = noticiasVelhas;
})();
