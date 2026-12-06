/* Minhas Milhas — leva 8.2: salas VIP próprias do cartão (Centurion, LATAM, Mastercard Black…)
   e busca com IA dos aeroportos onde o cartão dá acesso. */
(function () {
  'use strict';
  var APP = window.MMApp, E = window.MMEngine, S = window.MMStore, H = APP.H;
  var st = APP.st, A = APP.A, T = APP.TELAS, F = APP.FOLHAS;
  var ic = H.ic, esc = H.esc;

  function porId(t, id) { return (S.db[t] || []).find(function (x) { return x.id === id; }); }
  function json(v, padrao) { if (v && typeof v === 'object') return v; try { return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
  function admin() { return S.meta.papel !== 'membro'; }

  var SALAS_PROPRIAS = ['The Centurion Lounge (Amex)', 'Salas VIP LATAM', 'Sala Mastercard Black'];
  H.SALAS_PROPRIAS = SALAS_PROPRIAS;

  function extrasDe(f) { return (json(f.vip_extras, []) || []).filter(function (x) { return x && x.nome; }); }
  function salasDe(c) { var r = json(c && c.vip_salas, null); return r && r.salas ? r : null; }

  /* Lista de aeroportos agrupada por país → aeroporto. */
  function listaSalas(r, filtro) {
    var porPais = {};
    r.salas.filter(function (s) {
      if (!filtro) return true;
      var q = norm(filtro);
      return norm([s.aeroporto, s.cidade, s.pais, s.sala, s.beneficio].join(' ')).indexOf(q) >= 0;
    }).forEach(function (s) {
      var p = s.pais || 'Outros'; (porPais[p] = porPais[p] || {});
      var k = s.aeroporto + (s.cidade ? ' · ' + s.cidade : ''); (porPais[p][k] = porPais[p][k] || []).push(s);
    });
    var paises = Object.keys(porPais).sort(function (a, b) { return a === 'Brasil' ? -1 : b === 'Brasil' ? 1 : a.localeCompare(b); });
    if (!paises.length) return '<span style="font-size:13px;color:var(--cinza)">Nenhuma sala encontrada.</span>';
    return paises.map(function (p) {
      return '<div class="salas-pais"><div style="font-size:12px;font-weight:800;color:var(--cinza);text-transform:uppercase;letter-spacing:.04em;margin-top:6px">' + esc(p) + '</div>' +
        Object.keys(porPais[p]).sort().map(function (k) {
          return '<div class="linha" style="align-items:flex-start;padding:8px 0"><span class="num" style="min-width:42px;font-weight:800;color:#1864AB">' + esc(k.split(' · ')[0]) + '</span><span class="meio"><span class="n" style="font-size:13px">' + esc(k.split(' · ')[1] || '') + '</span>' +
            porPais[p][k].map(function (s) {
              return '<span class="s">' + esc(s.sala) + (s.terminal ? ' · ' + esc(s.terminal) : '') + (s.beneficio ? ' — <b>' + esc(s.beneficio) + '</b>' : '') + (s.observacao ? ' · ' + esc(s.observacao) : '') + '</span>';
            }).join('') + '</span></div>';
        }).join('') + '</div>';
    }).join('');
  }

  function blocoResultado(r, chaveFiltro) {
    var filtro = st[chaveFiltro] || '';
    var aeroportos = {}; r.salas.forEach(function (s) { aeroportos[s.aeroporto] = 1; });
    var h = '<div class="aviso azul" style="padding:10px 12px;flex-direction:column;align-items:flex-start;gap:6px"><span style="font-size:13px;line-height:1.5">' + esc(r.resumo || 'Regras encontradas pela IA.') + '</span>' +
      '<span style="font-size:11px;color:var(--cinza)">Pesquisado em ' + E.dataBR(r.data) + (H.nomeProvedor ? esc(H.nomeProvedor(r.provedor)) : '') + ' · ' + Object.keys(aeroportos).length + ' aeroporto(s). Confira no site do emissor antes de viajar.</span></div>';
    if (r.salas.length > 6) h += '<input type="search" data-salafiltro="' + esc(chaveFiltro) + '" value="' + esc(filtro) + '" placeholder="Filtrar: GRU, Lisboa, Centurion…" style="margin-top:4px">';
    h += '<div class="salas-lista">' + listaSalas(r, filtro) + '</div>';
    if (r.fontes && r.fontes.length) h += '<div style="font-size:11px;color:var(--cinza);line-height:1.6">Fontes: ' + r.fontes.slice(0, 5).map(function (u) { var url = typeof u === 'string' ? u : u.url; var t = (typeof u === 'object' && u.titulo) || String(url || '').replace(/^https?:\/\/(www\.)?/, '').split('/')[0]; return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(t) + '</a>' : ''; }).join(' · ') + '</div>';
    return h;
  }

  // ==================================================================== FOLHA DO CARTÃO
  var folhaCartao8 = F.cartao;
  F.cartao = function () {
    var f = st.f, h = folhaCartao8();
    if (f._extras === undefined) f._extras = extrasDe(f);
    var ex = f._extras, nomes = ex.map(function (x) { return x.nome; });
    var b = '<span style="font-size:12px;color:var(--cinza);line-height:1.5">Salas que o próprio cartão abre, além do programa acima (ex.: Amex Platinum → Centurion; cartões LATAM Pass → Salas VIP LATAM).</span>';
    b += '<div class="chips">' + SALAS_PROPRIAS.map(function (n) { return '<button class="chip ' + (nomes.indexOf(n) >= 0 ? 'on' : '') + '" data-a="cartaoSalaPropria" data-v="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') +
      '<button class="chip ' + (st.salaOutra ? 'on' : '') + '" data-a="cartaoSalaPropria" data-v="__outro">Outra</button></div>';
    if (st.salaOutra) b += '<div class="lado"><div class="campo"><label class="lbl" for="cso">Nome da sala</label><input id="cso" data-salanova="1" maxlength="40" placeholder="ex.: Sala VIP GOL Smiles"></div><button class="btn sec peq" style="align-self:flex-end" data-a="cartaoSalaOutra">Adicionar</button></div>';
    ex.forEach(function (x, i) {
      b += '<div class="linha" style="gap:8px"><span class="meio"><span class="n" style="font-size:14px">' + esc(x.nome) + '</span></span>' +
        '<input data-extra="' + i + '" data-k="acessos" inputmode="numeric" maxlength="3" style="width:92px" value="' + esc(x.acessos === '' || x.acessos == null ? '' : String(x.acessos)) + '" placeholder="ilimitado" aria-label="Acessos por ano em ' + esc(x.nome) + '">' +
        '<input data-extra="' + i + '" data-k="convidados" inputmode="numeric" maxlength="2" style="width:64px" value="' + esc(x.convidados ? String(x.convidados) : '') + '" placeholder="+0" aria-label="Convidados em ' + esc(x.nome) + '">' +
        '<button class="icone" style="width:36px;height:36px" data-a="cartaoSalaTirar" data-i="' + i + '" aria-label="Tirar ' + esc(x.nome) + '">' + ic('lixo', 16) + '</button></div>';
    });
    if (ex.length) b += '<span style="font-size:11px;color:var(--cinza)">Acessos por ano (vazio = ilimitado) e convidados por acesso. Cada sala vira um item na tela Sala VIP.</span>';

    // busca com IA
    var r = salasDe(f);
    b += '<button class="btn sec" data-a="cartaoSalasIA"' + (st.salasBuscando ? ' disabled' : '') + '>' + ic('ia', 18) + (st.salasBuscando ? ' Pesquisando salas…' : (r ? ' Pesquisar de novo com IA' : ' Buscar com IA onde este cartão dá acesso')) + '</button>';
    if (r) {
      var sugestoes = (r.beneficios || []).filter(function (bn) {
        var n = norm(bn.nome);
        return n && nomes.every(function (x) { return norm(x) !== n; }) && norm(f.vip_programa) !== n;
      });
      if (sugestoes.length) b += '<div class="campo"><span class="lbl">A IA encontrou estes benefícios — toque para incluir</span><div class="chips">' + sugestoes.map(function (bn) {
        return '<button class="chip" data-a="cartaoSalaSugerida" data-v="' + esc(bn.nome) + '" data-n="' + esc(bn.acessos_ano) + '">+ ' + esc(bn.nome) + (bn.acessos_ano ? ' (' + bn.acessos_ano + '/ano)' : ' (ilimitado)') + '</button>';
      }).join('') + '</div></div>';
      b += blocoResultado(r, 'filtroSalasCartao');
    }
    var resumo = (ex.length ? ex.length + ' sala(s) própria(s)' : 'nenhuma') + (r ? ' · ' + r.salas.length + ' salas pesquisadas' : '');
    b = H.sanfona('cartaoSalas', 'Salas próprias e aeroportos', resumo, b, false);
    var alvo = '<button class="btn lin" data-a="cartaoSalvar"';
    return h.indexOf(alvo) >= 0 ? h.replace(alvo, b + alvo) : h + b;
  };

  A.cartaoSalaPropria = function (d) {
    var f = st.f; f._extras = f._extras || extrasDe(f);
    if (d.v === '__outro') { st.salaOutra = !st.salaOutra; APP.render(); return; }
    var i = f._extras.map(function (x) { return x.nome; }).indexOf(d.v);
    if (i >= 0) f._extras.splice(i, 1); else f._extras.push({ nome: d.v, acessos: '', convidados: 0 });
    APP.render();
  };
  A.cartaoSalaOutra = function () {
    var el = document.querySelector('[data-salanova]'), n = el ? String(el.value || '').trim() : '';
    if (!n) { H.toast('Escreva o nome da sala'); return; }
    var f = st.f; f._extras = f._extras || extrasDe(f);
    if (!f._extras.some(function (x) { return x.nome === n; })) f._extras.push({ nome: n, acessos: '', convidados: 0 });
    st.salaOutra = false; APP.render();
  };
  A.cartaoSalaSugerida = function (d) {
    var f = st.f; f._extras = f._extras || extrasDe(f);
    f._extras.push({ nome: d.v, acessos: Number(d.n) > 0 ? Number(d.n) : '', convidados: 0 });
    APP.render();
  };
  A.cartaoSalaTirar = function (d) { var f = st.f; f._extras = f._extras || extrasDe(f); f._extras.splice(Number(d.i), 1); APP.render(); };

  document.getElementById('app').addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.extra !== undefined && st.f && st.f._extras) {
      var x = st.f._extras[Number(t.dataset.extra)]; if (!x) return;
      var v = H.soDigitos(t.value); x[t.dataset.k] = t.dataset.k === 'acessos' ? (v ? Number(v) : '') : Number(v || 0);
    } else if (t.dataset && t.dataset.salafiltro) {
      st[t.dataset.salafiltro] = t.value;
      var caixa = t.parentNode.querySelector('.salas-lista'), r = t.dataset.salafiltro === 'filtroSalasCartao' ? salasDe(st.f) : salasDe(porId('cartoes', t.dataset.cartao || ''));
      if (caixa && r) caixa.innerHTML = listaSalas(r, t.value);
    }
  });

  A.cartaoSalasIA = function () {
    var f = st.f, nome = String(f.nome || '').trim();
    if (!nome) { H.toast('Dê um nome ao cartão primeiro (ex.: Amex Platinum)'); return; }
    var acessos = [];
    if (f.vip_programa) acessos.push(f.vip_programa + (f.vip_acessos ? ' ' + f.vip_acessos + '/ano' : ' ilimitado'));
    (f._extras || extrasDe(f)).forEach(function (x) { acessos.push(x.nome + (x.acessos ? ' ' + x.acessos + '/ano' : '')); });
    st.salasBuscando = true; APP.render();
    var alvo = f;
    S.ia('ia_salas', { cartao: nome, banco: f.banco || '', bandeira: '', acessos: acessos, amplo: true }).then(function (r) {
      st.salasBuscando = false;
      var obj = { resumo: r.resumo, beneficios: r.beneficios || [], salas: r.salas || [], fontes: r.fontes || [], provedor: r.provedor, data: r.data }, guardado = JSON.stringify(obj);
      while (guardado.length > 45000 && obj.salas.length) { obj.salas = obj.salas.slice(0, Math.floor(obj.salas.length * 0.8)); guardado = JSON.stringify(obj); }   // limite da célula da planilha
      alvo.vip_salas = guardado;
      if (alvo.id && porId('cartoes', alvo.id)) S.salvar('cartoes', Object.assign({}, porId('cartoes', alvo.id), { vip_salas: guardado }));
      APP.render();
      H.toast((r.salas || []).length ? (r.salas.length + ' salas encontradas') : 'A IA não achou salas para este cartão');
    }).catch(function (e) {
      st.salasBuscando = false; if (H.marcarLimite) H.marcarLimite(e); APP.render();
      H.toast(e.message || 'Falha ao pesquisar salas');
    });
  };

  // salvar: guarda vip_extras/vip_salas e cria/atualiza/remove os itens na Sala VIP
  var cartaoSalvar8 = A.cartaoSalvar;
  A.cartaoSalvar = function () {
    var f = st.f, id = f.id, antes = (S.db.cartoes || []).length;
    var extras = (f._extras || extrasDe(f)).map(function (x) { return { nome: String(x.nome).slice(0, 40), acessos: Number(x.acessos) > 0 ? Number(x.acessos) : '', convidados: Number(x.convidados) || 0 }; });
    var salas = f.vip_salas || '', renova = f.vip_renova || '01-01';
    cartaoSalvar8.apply(this, arguments);
    var c = id ? porId('cartoes', id) : ((S.db.cartoes || []).length > antes ? S.db.cartoes[S.db.cartoes.length - 1] : null);
    if (!c) return;
    S.salvar('cartoes', Object.assign({}, c, { vip_extras: extras.length ? JSON.stringify(extras) : '', vip_salas: typeof salas === 'string' ? salas : JSON.stringify(salas) }));
    sincronizarExtras(porId('cartoes', c.id) || c, extras, c.vip_renova || renova);
    st.salaOutra = false; st.filtroSalasCartao = '';
  };
  function sincronizarExtras(c, extras, renova) {
    var atuais = (S.db.vip || []).filter(function (v) { return E.vivo(v) && v.cartao_id === c.id && v.cartao_item; });
    var nomes = extras.map(function (x) { return x.nome; });
    atuais.forEach(function (v) { if (nomes.indexOf(v.cartao_item) < 0) S.excluir('vip', v.id); });
    extras.forEach(function (x) {
      var v = atuais.filter(function (a) { return a.cartao_item === x.nome; })[0];
      S.salvar('vip', Object.assign({}, v || { id: S.novoId('v'), obs: 'Sala própria do cartão', ordem: (S.db.vip || []).filter(E.vivo).length + 1 },
        { nome: x.nome + ' · ' + c.nome, membro_id: c.membro_id, cartao_id: c.id, cartao_item: x.nome, acessos_ano: x.acessos, convidados: x.convidados, renova: v && v.renova ? v.renova : (renova || '01-01') }));
    });
  }
  H.sincronizarExtras = sincronizarExtras;

  // editar um item de sala própria pela tela Sala VIP não pode perder o vínculo com o cartão
  var vipSalvar8 = A.vipSalvar;
  A.vipSalvar = function () {
    var id = st.f.id, antes = id ? porId('vip', id) : null, item = antes && antes.cartao_item;
    vipSalvar8.apply(this, arguments);
    var depois = id ? porId('vip', id) : null;
    if (item && depois && !depois.cartao_item) S.salvar('vip', Object.assign({}, depois, { cartao_item: item }));
  };
  var cartaoEditar8 = A.cartaoEditar;
  A.cartaoEditar = function () { st.salaOutra = false; st.filtroSalasCartao = ''; return cartaoEditar8.apply(this, arguments); };

  // ==================================================================== VENCIMENTO EM DATA FIXA ANUAL (ex.: Stix em 01/09)
  function mdParaBR(md) { md = E.mmdd(md); return md ? md.slice(3) + '/' + md.slice(0, 2) : ''; }
  var folhaPrograma8 = F.programa;
  F.programa = function () {
    var f = st.f, h = folhaPrograma8();
    if (f._fixaBR === undefined) f._fixaBR = mdParaBR(f.regra_data_fixa);
    var on = f._fixaOn === undefined ? !!f._fixaBR : f._fixaOn;
    var b = '<div class="trava"><span>Vence tudo numa data fixa todo ano<small>Ex.: Stix — o saldo inteiro vence em 01/09; dá para usar até 31/08</small></span><button class="sw ' + (on ? 'on' : '') + '" data-a="progDataFixa" aria-label="Vence numa data fixa todo ano" aria-pressed="' + on + '"><i></i></button></div>';
    if (on) {
      var md = E.mmdd(f._fixaBR), ate = md ? E.vencDataFixa(H.hoje(), md) : '';
      b += '<div class="campo"><label class="lbl" for="pdf">Dia em que os pontos vencem (dia/mês)</label><input id="pdf" data-f="_fixaBR" data-fixa="1" inputmode="numeric" maxlength="5" value="' + esc(f._fixaBR || '') + '" placeholder="01/09">' +
        '<span class="dica" id="pdfDica" style="font-size:12px;color:var(--cinza)">' + (ate ? 'Gaste até ' + E.dataBR(ate) + ' (e assim todo ano). Ignora o prazo em meses e a renovação por atividade.' : 'Use dia/mês, ex.: 01/09') + '</span></div>';
    }
    var alvo = '<div class="trava"><span>Não vence com status';
    return h.indexOf(alvo) >= 0 ? h.replace(alvo, b + alvo) : h;
  };
  A.progDataFixa = function () {
    var f = st.f, on = f._fixaOn === undefined ? !!f._fixaBR : f._fixaOn;
    f._fixaOn = !on; if (f._fixaOn && !f._fixaBR) f._fixaBR = '';
    APP.render();
  };
  document.getElementById('app').addEventListener('input', function (e) {
    var t = e.target; if (!t.dataset || !t.dataset.fixa) return;
    var v = t.value.replace(/\D/g, '').slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2);
    if (v !== t.value) t.value = v; st.f._fixaBR = v;
    var md = E.mmdd(v), d = document.getElementById('pdfDica');
    if (d) d.textContent = md ? 'Gaste até ' + E.dataBR(E.vencDataFixa(H.hoje(), md)) + ' (e assim todo ano). Ignora o prazo em meses e a renovação por atividade.' : 'Use dia/mês, ex.: 01/09';
  });
  var salvarPrograma8 = A.salvarPrograma;
  A.salvarPrograma = function () {
    var f = st.f, id = f.id, nome = String(f.nome || '').trim(), antes = (S.db.programas || []).length;
    var on = f._fixaOn === undefined ? !!f._fixaBR : f._fixaOn, md = on ? E.mmdd(f._fixaBR) : null;
    if (on && !md) { H.toast('Informe o dia/mês do vencimento (ex.: 01/09)'); return; }
    salvarPrograma8.apply(this, arguments);
    if (!nome) return;
    var p = id ? porId('programas', id) : ((S.db.programas || []).length > antes ? S.db.programas[S.db.programas.length - 1] : null);
    if (p && String(p.regra_data_fixa || '') !== String(md || '')) S.salvar('programas', Object.assign({}, p, { regra_data_fixa: md || '' }));
  };

  // ==================================================================== NÚMERO DO PROGRAMA (por pessoa)
  APP.gancho('conta', function (ctx) {
    var c = ctx.x.conta, ro = !admin();
    return '<div class="campo"><label class="lbl" for="nf_' + esc(c.id) + '">Nº no programa</label><div style="display:flex;gap:8px">' +
      '<input id="nf_' + esc(c.id) + '" data-c="numero" data-id="' + esc(c.id) + '" value="' + esc(c.numero || '') + '" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="número de fidelidade" style="flex:1"' + (ro ? ' readonly' : '') + '>' +
      (c.numero ? '<button class="icone" style="width:44px;height:44px" data-a="copiarNumero" data-v="' + esc(c.numero) + '" aria-label="Copiar número">' + ic('copiar', 18) + '</button>' : '') + '</div></div>';
  });
  A.copiarNumero = function (d) {
    var ok = function () { H.toast('Número copiado'); };
    try { navigator.clipboard.writeText(d.v).then(ok, function () { H.toast(d.v); }); } catch (e) { H.toast(d.v); }
  };

  // ==================================================================== TELA SALA VIP: "onde usar" por cartão
  var telaVip8 = T.vip;
  T.vip = function () {
    var h = telaVip8();
    var filtro = st.filtro && H.membro(st.filtro) ? st.filtro : '';
    var cartoes = (S.db.cartoes || []).filter(function (c) { return E.vivo(c) && salasDe(c) && (!filtro || c.membro_id === filtro || String(c.adicionais || '').split(',').indexOf(filtro) >= 0); });
    if (!cartoes.length) return h;
    var b = '<section class="cartao"><div style="font-size:15px;font-weight:800">' + ic('vip', 18) + ' Onde usar seus cartões</div>' + cartoes.map(function (c) {
      var r = salasDe(c), aer = {}; r.salas.forEach(function (s) { aer[s.aeroporto] = 1; });
      var chave = 'filtroSalas_' + c.id;
      return '<details data-sanfona="vipOnde_' + esc(c.id) + '"' + (st.sanfonas && st.sanfonas['vipOnde_' + c.id] ? ' open' : '') + '><summary style="font-size:13px;font-weight:700;cursor:pointer;padding:6px 0">' + esc(c.nome) + ' · ' + Object.keys(aer).length + ' aeroporto(s)</summary><div style="display:flex;flex-direction:column;gap:6px">' +
        blocoResultado(r, chave).replace('data-salafiltro="' + esc(chave) + '"', 'data-salafiltro="' + esc(chave) + '" data-cartao="' + esc(c.id) + '"') +
        (admin() ? '<button class="btn sec peq" style="align-self:flex-start" data-a="cartaoEditar" data-id="' + esc(c.id) + '">Pesquisar de novo no cartão</button>' : '') + '</div></details>';
    }).join('') + '</section>';
    var fim = h.lastIndexOf('</main>');
    return fim >= 0 ? h.slice(0, fim) + b + h.slice(fim) : h + b;
  };
})();
