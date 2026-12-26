/* Minhas Milhas — leva 2: Sala VIP, cofre de senhas, cartões (co-branded), status no programa,
   reservas de hotel com previsão de pontos, transferências e saldo projetado (potencial). */
(function () {
  'use strict';
  var APP = window.MMApp, E = window.MMEngine, S = window.MMStore, V = window.MMVault, H = APP.H;
  var st = APP.st, A = APP.A, T = APP.TELAS, F = APP.FOLHAS;
  var ic = H.ic, esc = H.esc, pts = H.pts, hoje = H.hoje;

  function vivos(t) { return S.db[t].filter(E.vivo); }
  function porId(t, id) { return S.db[t].find(function (x) { return x.id === id; }); }
  function chipsMembroFiltro() {
    var ms = H.membros(); if (ms.length < 2) return '';
    var f = st.filtro && H.membro(st.filtro) ? st.filtro : '';
    return '<div class="chips"><button class="chip ' + (!f ? 'on' : '') + '" data-a="filtro" data-id="">Família</button>' + ms.map(function (m) { return '<button class="chip ' + (f === m.id ? 'on' : '') + '" data-a="filtro" data-id="' + esc(m.id) + '">' + esc(m.nome) + '</button>'; }).join('') + '</div>';
  }
  function filtroAtual() { return st.filtro && H.membro(st.filtro) ? st.filtro : ''; }
  function topo(titulo, extra) { return '<div class="topo"><h1>' + titulo + '</h1>' + (extra || H.indicadorSync()) + '</div>'; }
  function topoVoltar(titulo, extra) { return '<div class="titulo"><button class="icone" data-a="voltar" aria-label="Voltar">' + ic('voltar', 20) + '</button><h1 style="flex:1">' + titulo + '</h1>' + (extra || '') + '</div>'; }
  function campo(id, rot, html) { return '<div class="campo"><label class="lbl" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
  function inp(id, f, val, extra) { return '<input id="' + id + '" data-f="' + f + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || 'type="text"') + '>'; }
  function sel(id, f, opcoes, val, extra) {
    return '<select id="' + id + '" data-f="' + f + '" ' + (extra || '') + '>' + opcoes.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  }
  function sw(acao, on, rot, campoNome) { return '<button class="sw ' + (on ? 'on' : '') + '" data-a="' + acao + '" data-v="' + (campoNome || '') + '" aria-label="' + esc(rot) + '" aria-pressed="' + !!on + '"><i></i></button>'; }
  function brl(n) { return 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function opcoesMembros() { return H.membros().map(function (m) { return [m.id, m.nome]; }); }
  function opcoesProgramas(vazio) { return (vazio ? [['', vazio]] : []).concat(H.programas().map(function (p) { return [p.id, p.nome]; })); }

  // ==================================================================== SALA VIP
  function vipsDe(mid) { return vivos('vip').filter(function (v) { return !mid || v.membro_id === mid; }).sort(H.porOrdem); }
  function resumoVip(mid) {
    var t = 0, ilim = false;
    vipsDe(mid).forEach(function (v) { var s = E.vipSaldo(v, S.db.vip_usos, hoje()); if (s.ilimitado) ilim = true; else t += s.restantes; });
    return { restantes: t, ilimitado: ilim, qtd: vipsDe(mid).length };
  }
  function textoVip(r) { return r.qtd ? (r.restantes + (r.ilimitado ? '+' : '') + ' acesso' + (r.restantes === 1 && !r.ilimitado ? '' : 's')) : 'nenhum cadastrado'; }

  /* Leva 11.8: Sala VIP organizada por SALA — vários cartões podem dar acesso à mesma (ex.: Bradesco Lounge pelo Amex e pelo Horizon).
     Filtros: ilimitadas, programas (Priority Pass, LoungeKey…) e com limite de usos. */
  var PROG_VIP_RE = /loungekey|lounge key|priority pass|airport companion|airport experience|dragon ?pass/i;
  function nomeSala(v) { return String(v.cartao_item || String(v.nome || '').split(' · ')[0] || '').replace(/\s*\(\s*\d+\s*acessos?[^)]*\)\s*/i, ' ').replace(/\s+/g, ' ').trim(); }
  function chaveSala(v) { return nomeSala(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\b(salas?|vip|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function acessosDoNome(v) { var m = /\(\s*(\d+)\s*acessos?\s*(\/|por)?\s*ano\s*\)/i.exec(String(v.cartao_item || '') + ' ' + String(v.nome || '')); return m ? Number(m[1]) : 0; }
  function saldoVip(v) { var x = !(E.num(v.acessos_ano) > 0) && acessosDoNome(v) ? Object.assign({}, v, { acessos_ano: acessosDoNome(v) }) : v; return E.vipSaldo(x, S.db.vip_usos, hoje()); }
  function gruposVip(mid) {
    var g = {}, ordem = [];
    vipsDe(mid).forEach(function (v) {
      var k = chaveSala(v) || v.id, n = nomeSala(v) || v.nome;
      if (!g[k]) { g[k] = { chave: k, nome: n, acessos: [] }; ordem.push(k); }
      if (n.length < g[k].nome.length) g[k].nome = n;
      var s = saldoVip(v), dup = g[k].acessos.filter(function (a) { return a.v.cartao_id === v.cartao_id && a.v.membro_id === v.membro_id && a.s.ilimitado === s.ilimitado; })[0];
      if (dup && v.cartao_id) { dup.ids.push(v.id); return; }   // mesma sala, mesmo cartão e pessoa cadastrada 2x: mostra uma vez
      g[k].acessos.push({ v: v, s: s, ids: [v.id] });
    });
    return ordem.map(function (k) {
      var x = g[k];
      x.ilimitado = x.acessos.some(function (a) { return a.s.ilimitado; });
      x.limitado = x.acessos.some(function (a) { return !a.s.ilimitado; });
      x.restantes = x.acessos.reduce(function (t, a) { return t + (a.s.ilimitado ? 0 : a.s.restantes); }, 0);
      x.total = x.acessos.reduce(function (t, a) { return t + (a.s.ilimitado ? 0 : a.s.total); }, 0);
      x.programa = PROG_VIP_RE.test(x.nome);
      return x;
    }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  }
  H.gruposVip = gruposVip; H.chaveSala = chaveSala;
  // uma vez: "United Club (2 acessos/ano)" sem número de acessos aparecia como ilimitado — grava o número que está no nome
  function corrigirAcessosDoNome() {
    if (st._migVipNome || S.meta.papel === 'membro') return; st._migVipNome = true;
    vivos('vip').forEach(function (v) { var n = acessosDoNome(v); if (n && !(E.num(v.acessos_ano) > 0)) S.salvar('vip', Object.assign({}, v, { acessos_ano: n })); });
  }
  var VIP_FILTROS = [['', 'Todas'], ['ilimitado', 'Ilimitadas'], ['programas', 'Programas'], ['limitado', 'Com limite de usos']];
  T.vip = function () {
    corrigirAcessosDoNome();
    var f = filtroAtual(), todos = gruposVip(f), vf = st.vipFiltro || '';
    var lista = todos.filter(function (g) { return !vf || (vf === 'ilimitado' && g.ilimitado) || (vf === 'programas' && g.programa) || (vf === 'limitado' && g.limitado); });
    var h = '<main class="tela">' + topo('Sala VIP', '<button class="icone" data-a="ir" data-t="cofre" aria-label="Cofre de senhas">' + ic('cofre', 20) + '</button>') + chipsMembroFiltro();
    var nIlim = todos.filter(function (g) { return g.ilimitado; }).length, usos = todos.reduce(function (t, g) { return t + g.restantes; }, 0);
    var tile = function (rot, val, cor) { return '<div style="flex:1;background:#fff;border:1px solid #EEECF3;border-radius:16px;padding:12px 14px"><div style="font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--cinza);font-weight:700">' + rot + '</div><div class="num" style="font-size:22px;font-weight:800;margin-top:2px;color:' + (cor || 'var(--tinta)') + '">' + val + '</div></div>'; };
    if (todos.length) h += '<div class="vip-resumo" style="display:flex;gap:8px">' + tile('Salas', todos.length) + tile('Ilimitadas', nIlim, '#2B8A3E') + tile('Usos contados', usos, '#5F3DC4') + '</div>';
    if (todos.length) h += '<div class="chips" data-vipfiltros="1">' + VIP_FILTROS.map(function (o) {
      var n = o[0] === '' ? todos.length : todos.filter(function (g) { return (o[0] === 'ilimitado' && g.ilimitado) || (o[0] === 'programas' && g.programa) || (o[0] === 'limitado' && g.limitado); }).length;
      return '<button class="chip ' + (vf === o[0] ? 'on' : '') + '" data-a="vipFiltro" data-v="' + o[0] + '">' + o[1] + ' <span style="opacity:.6">' + n + '</span></button>';
    }).join('') + '</div>';
    if (todos.length > 6) h += '<input type="search" data-vipbusca="1" placeholder="Buscar sala ou cartão" aria-label="Buscar sala ou cartão" value="' + esc(st.vipBusca || '') + '" style="height:44px">';
    if (!todos.length) h += '<div class="vazio">' + ic('vip', 40, '#C5B8F5', 1.5) + '<span>Cadastre as salas que seus cartões dão acesso (no cadastro do cartão ou em “Novo acesso”).</span></div>';
    else if (!lista.length) h += '<div class="vazio">Nenhuma sala nesse filtro.</div>';
    var busca = String(st.vipBusca || '').toLowerCase();
    lista.forEach(function (g) {
      var cartoesTxt = g.acessos.map(function (a) { var c = a.v.cartao_id ? porId('cartoes', a.v.cartao_id) : null; return (c ? c.nome : '') + ' ' + (H.membro(a.v.membro_id) || {}).nome; }).join(' ');
      var txtBusca = (g.nome + ' ' + cartoesTxt).toLowerCase(), oculto = busca && txtBusca.indexOf(busca) < 0;
      var pill = g.ilimitado ? '<span class="badge" style="background:#EBFBEE;color:#2B8A3E">ilimitado</span>' : '<span class="badge num" style="background:' + (g.restantes ? '#F3F0FF;color:#5F3DC4' : '#FFE3E3;color:#C92A2A') + '">' + (g.restantes ? g.restantes + ' de ' + g.total : 'esgotado') + '</span>';
      var tileCor = g.programa ? 'background:#FFF4E6;color:#D9480F' : 'background:#F3F0FF;color:#5F3DC4';
      h += '<section class="cartao vip-sala" data-busca="' + esc(txtBusca) + '" style="gap:8px' + (oculto ? ';display:none' : '') + '">' +
        '<div style="display:flex;gap:12px;align-items:center"><span class="tile" style="width:38px;height:38px;border-radius:12px;' + tileCor + '">' + ic('vip', 20) + '</span>' +
        '<div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:800;line-height:1.3">' + esc(g.nome) + '</div><div style="font-size:12px;color:var(--cinza)">' + (g.programa ? 'programa de salas · ' : '') + g.acessos.length + ' ' + (g.acessos.length === 1 ? 'forma de entrar' : 'formas de entrar') + '</div></div>' + pill + '</div>';
      var usosG = [];
      g.acessos.forEach(function (a) {
        var v = a.v, s = a.s, c = v.cartao_id ? porId('cartoes', v.cartao_id) : null, m = H.membro(v.membro_id), logins = loginsDoVip(v.id);
        usosG = usosG.concat(s.usos.map(function (u) { return { u: u, quem: c ? c.nome : v.nome }; }));
        var det = s.ilimitado ? 'ilimitado' : 'restam <b>' + s.restantes + '</b> de ' + s.total + ' · renova ' + E.dataBR(s.renovaEm).slice(0, 5);
        if (E.num(v.convidados)) det += ' · +' + E.num(v.convidados) + ' convidado' + (E.num(v.convidados) > 1 ? 's' : '');
        if (v.obs) det += ' · ' + esc(v.obs);
        if (a.ids.length > 1) det += ' · <span title="o mesmo acesso está cadastrado mais de uma vez">cadastrado ' + a.ids.length + '×</span>';
        h += '<div class="vip-acesso" style="display:flex;gap:10px;align-items:center;border-top:1px solid #F1EFF5;padding-top:8px">' +
          '<span style="flex:none;width:30px;height:20px;border-radius:4px;background:' + esc(c && c.cor || '#ADB5BD') + (c && c.foto && /^data:image\//.test(c.foto) ? ' url(' + c.foto + ') center/cover' : '') + '"></span>' +
          '<div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:700;line-height:1.3">' + esc(c ? c.nome : (v.cartao_item || v.nome)) + (m ? ' <span style="font-weight:500;color:var(--cinza)">· ' + esc(m.nome) + '</span>' : '') + '</div>' +
          '<div style="font-size:12px;color:var(--suave);line-height:1.4">' + det + '</div>' +
          (s.ilimitado ? '' : '<div style="display:flex;gap:3px;margin-top:5px">' + Array.from({ length: Math.min(s.total, 24) }, function (_, i) { return '<i style="flex:1;height:5px;border-radius:3px;display:block;background:' + (i < s.usados ? '#E4E1EC' : '#7950F2') + '"></i>'; }).join('') + '</div>') + '</div>' +
          '<button class="btn sec peq" style="flex:none;height:34px;padding:0 12px" data-a="vipUsar" data-id="' + esc(v.id) + '"' + (!s.ilimitado && !s.restantes ? ' disabled' : '') + '>Usar</button>' +
          (logins ? '<button class="icone" style="width:34px;height:34px;flex:none" data-a="vipLogin" data-id="' + esc(v.id) + '" aria-label="Login no cofre">' + ic('cofre', 16) + '</button>' : '') +
          '<button class="icone" style="width:34px;height:34px;flex:none" data-a="vipEditar" data-id="' + esc(v.id) + '" aria-label="Editar acesso">' + ic('editar', 16) + '</button></div>';
      });
      if (usosG.length) {
        usosG.sort(function (x, y) { return x.u.data < y.u.data ? 1 : -1; });
        h += '<details><summary style="font-size:12.5px;font-weight:700;cursor:pointer;padding:2px 0;color:var(--suave)">Usos neste período (' + usosG.length + ')</summary><div class="lista">' + usosG.map(function (o) {
          var u = o.u, conf = st.confirmar === u.id;
          return '<div class="linha"><span class="meio"><span class="n" style="font-size:13.5px">' + E.dataBR(u.data) + (u.local ? ' · ' + esc(u.local) : '') + '</span><span class="s">' + esc(o.quem) + ' · ' + (E.num(u.pessoas) || 1) + ' pessoa(s)' + (u.obs ? ' · ' + esc(u.obs) : '') + '</span></span><button class="icone" style="width:34px;height:34px;' + (conf ? 'background:#FFE3E3;color:#A51111' : '') + '" data-a="vipExcluirUso" data-id="' + esc(u.id) + '" aria-label="' + (conf ? 'Toque de novo para excluir' : 'Excluir uso') + '">' + ic(conf ? 'check' : 'lixo', 15) + '</button></div>';
        }).join('') + '</div></details>';
      }
      h += '</section>';
    });
    h += '<button class="btn sec peq" style="align-self:flex-start" data-a="vipEditar" data-id="">+ Novo acesso a sala VIP</button>';
    return h + '</main>';
  };
  A.vipFiltro = function (d) { st.vipFiltro = d.v || ''; APP.render(); };
  // busca sem redesenhar a tela (não perde o foco do campo)
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el || !el.dataset || !el.dataset.vipbusca) return;
    st.vipBusca = el.value; var q = el.value.toLowerCase();
    document.querySelectorAll('.vip-sala').forEach(function (sec) { sec.style.display = !q || String(sec.getAttribute('data-busca')).indexOf(q) >= 0 ? '' : 'none'; });
  }, true);
  function loginsDoVip(id) { return Object.keys(cofreCache).filter(function (k) { return cofreCache[k].obj && cofreCache[k].obj.vip_id === id; }).length; }

  F.vip = function () {
    var f = st.f, novo = !f.id;
    var cartoes = vivos('cartoes').filter(function (c) { return !f.membro_id || c.membro_id === f.membro_id || String(c.adicionais || '').split(',').indexOf(f.membro_id) >= 0; });
    var h = H.cab(novo ? 'Novo acesso VIP' : 'Editar acesso VIP');
    h += campo('vn', 'Nome', inp('vn', 'nome', f.nome, 'type="text" maxlength="40" placeholder="ex.: Priority Pass, [Banco] Black"'));
    h += '<div class="lado">' + campo('vm', 'De quem', sel('vm', 'membro_id', opcoesMembros(), f.membro_id, 'data-r="1"')) + campo('vc', 'Vem de qual cartão', sel('vc', 'cartao_id', [['', '— nenhum —']].concat(cartoes.map(function (c) { return [c.id, c.nome]; })), f.cartao_id)) + '</div>';
    h += '<div class="lado">' + campo('va', 'Acessos por ano', inp('va', 'acessos_ano', f.acessos_ano, 'inputmode="numeric" placeholder="vazio = ilimitado"')) + campo('vg', 'Convidados por acesso', inp('vg', 'convidados', f.convidados, 'inputmode="numeric" placeholder="0"')) + '</div>';
    h += campo('vr', 'Renova todo ano em (dia/mês)', inp('vr', 'renova_br', f.renova_br, 'type="text" inputmode="numeric" maxlength="5" placeholder="01/01"'));
    h += campo('vo', 'Observações', inp('vo', 'obs', f.obs, 'type="text" maxlength="120" placeholder="ex.: só salas do LoungeKey"'));
    h += '<button class="btn lin" data-a="vipSalvar">Salvar</button>';
    if (!novo) h += '<button class="btn perigo lin" data-a="vipExcluir">' + (st.confirmar === f.id ? 'Toque de novo para excluir' : 'Excluir este acesso') + '</button>';
    return h;
  };
  F.vipUso = function () {
    var f = st.f, v = porId('vip', f.vip_id), max = 1 + E.num(v && v.convidados);
    var h = H.cab('Registrar uso');
    h += '<p style="margin:0;font-size:14px"><b>' + esc(v ? v.nome : '') + '</b></p>';
    h += '<div class="lado">' + campo('ud', 'Data', inp('ud', 'data', f.data, 'type="date"')) + campo('ul', 'Sala / aeroporto', inp('ul', 'local', f.local, 'type="text" maxlength="60" placeholder="ex.: GRU T3"')) + '</div>';
    h += '<div class="campo"><span class="lbl">Quantas pessoas entraram</span><div class="chips">' + Array.from({ length: Math.max(1, max) }, function (_, i) { var n = i + 1; return '<button class="chip ' + (Number(f.pessoas) === n ? 'on' : '') + '" data-a="vipPessoas" data-v="' + n + '">' + n + (n === 1 ? ' (só titular)' : '') + '</button>'; }).join('') + '</div></div>';
    h += '<button class="btn lin" data-a="vipSalvarUso">Registrar</button>';
    return h;
  };
  function mdParaBR(md) { return /^\d{2}-\d{2}$/.test(md || '') ? md.slice(3) + '/' + md.slice(0, 2) : ''; }
  function brParaMD(br) { var m = /^(\d{1,2})\/(\d{1,2})$/.exec(String(br || '').trim()); if (!m) return '01-01'; var d = Math.min(31, Math.max(1, +m[1])), mm = Math.min(12, Math.max(1, +m[2])); return (mm < 10 ? '0' : '') + mm + '-' + (d < 10 ? '0' : '') + d; }
  A.vipEditar = function (d) {
    var v = d.id ? porId('vip', d.id) : null;
    H.abrirFolha('vip', v ? Object.assign({}, v, { renova_br: mdParaBR(v.renova) }) : { nome: '', membro_id: filtroAtual() || (H.membros()[0] || {}).id, cartao_id: '', acessos_ano: '', convidados: '', renova_br: '01/01', obs: '' });
  };
  A.vipSalvar = function () {
    var f = st.f, nome = String(f.nome || '').trim();
    if (!nome) { H.toast('Dê um nome ao acesso'); return; }
    S.salvar('vip', { id: f.id || S.novoId('v'), nome: nome, membro_id: f.membro_id, cartao_id: f.cartao_id || '', acessos_ano: H.soDigitos(f.acessos_ano) ? Number(H.soDigitos(f.acessos_ano)) : '', convidados: Number(H.soDigitos(f.convidados) || 0), renova: brParaMD(f.renova_br), obs: String(f.obs || '').trim(), ordem: f.ordem || vivos('vip').length + 1 });
    H.fecharFolha(); H.toast(nome + ' salvo');
  };
  A.vipExcluir = function () { if (st.confirmar !== st.f.id) { st.confirmar = st.f.id; APP.render(); return; } S.excluir('vip', st.f.id); st.confirmar = null; H.fecharFolha(); H.toast('Acesso excluído'); };
  A.vipUsar = function (d) { H.abrirFolha('vipUso', { vip_id: d.id, data: hoje(), local: '', pessoas: 1 }); };
  A.vipPessoas = function (d) { st.f.pessoas = Number(d.v); APP.render(); };
  A.vipSalvarUso = function () {
    var f = st.f; if (!E.valida(f.data)) { H.toast('Data inválida'); return; }
    S.salvar('vip_usos', { id: S.novoId('u'), vip_id: f.vip_id, data: f.data, local: String(f.local || '').trim(), pessoas: Number(f.pessoas) || 1 });
    var v = porId('vip', f.vip_id), s = E.vipSaldo(v, S.db.vip_usos, hoje());
    H.fecharFolha(); H.toast(s.ilimitado ? 'Uso registrado' : 'Uso registrado · restam ' + s.restantes);
  };
  A.vipExcluirUso = function (d) { if (st.confirmar !== d.id) { st.confirmar = d.id; APP.render(); return; } S.excluir('vip_usos', d.id); st.confirmar = null; H.toast('Uso excluído'); };
  A.vipLogin = function (d) { st.cofreFiltroVip = d.id; H.ir('cofre'); };

  // ==================================================================== COFRE
  var cofreCache = {};     // id -> { em: atualizado_em, obj }
  var cofreEstado = { revelar: null, busca: '', erro: '', codigo: '' };
  function cofreCfg() { return E.configObj(S.db.config); }
  function decifrarTudo() {
    if (!V.aberto()) { cofreCache = {}; return Promise.resolve(); }
    var pend = vivos('cofre').filter(function (x) { var c = cofreCache[x.id]; return !c || c.em !== x.atualizado_em; });
    var vivosIds = {}; vivos('cofre').forEach(function (x) { vivosIds[x.id] = 1; });
    Object.keys(cofreCache).forEach(function (k) { if (!vivosIds[k]) delete cofreCache[k]; });
    if (!pend.length) return Promise.resolve(false);
    return Promise.all(pend.map(function (x) { return V.abrirItem(x.dados).then(function (o) { cofreCache[x.id] = { em: x.atualizado_em, obj: o }; }).catch(function () { cofreCache[x.id] = { em: x.atualizado_em, obj: { app: '(não foi possível abrir)', erro: true } }; }); })).then(function () { return true; });
  }
  V.on(function () { if (!V.aberto()) { cofreCache = {}; cofreEstado.revelar = null; } decifrarTudo().then(function () { APP.render(); }); });
  S.on(function () { if (V.aberto()) decifrarTudo().then(function (mudou) { if (mudou) APP.render(); }); });
  ['click', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { V.tocar(); }, { passive: true }); });

  T.cofre = function () {
    var cfg = cofreCfg();
    var h = '<main class="tela">' + topo('Cofre de senhas', '<span class="badge" style="background:var(--fundo2);color:var(--suave)">só você vê</span>');
    if (!V.suportado()) return h + '<div class="aviso ambar">Este navegador não permite criptografia aqui. Abra pelo endereço https do app.</div></main>';
    if (cofreEstado.codigo) {
      return h + '<section class="cartao" style="gap:14px"><b style="font-size:16px">Guarde o seu código de recuperação</b><span style="font-size:13px;line-height:1.5;color:var(--suave)">Se esquecer a senha mestra, só este código abre o cofre. Ninguém (nem eu) consegue recuperar sem ele. Anote em papel ou guarde em outro lugar seguro.</span>' +
        '<div class="num" style="font-size:20px;font-weight:800;letter-spacing:.06em;background:var(--fundo2);border-radius:14px;padding:16px;text-align:center;word-break:break-all" id="codRec">' + esc(cofreEstado.codigo) + '</div>' +
        '<div class="chips"><button class="btn sec peq" data-a="copiarTexto" data-v="' + esc(cofreEstado.codigo) + '">' + ic('copiar', 16) + ' Copiar</button></div>' +
        '<button class="btn lin" data-a="cofreAnotei">Já anotei o código</button></section></main>';
    }
    if (!V.configurado(cfg)) {
      return h + '<section class="cartao" style="gap:12px"><div class="tile" style="width:56px;height:56px;border-radius:18px;background:var(--tinta);color:#fff">' + ic('cofre', 28) + '</div><b style="font-size:16px">Criar o cofre</b>' +
        '<span style="font-size:13px;line-height:1.5;color:var(--suave)">Escolha uma senha mestra (mínimo 6 caracteres). As senhas dos apps são embaralhadas no seu aparelho antes de irem para a planilha.</span>' +
        campo('cs1', 'Senha mestra', '<input id="cs1" type="password" autocomplete="new-password">') + campo('cs2', 'Repita a senha', '<input id="cs2" type="password" autocomplete="new-password" data-enter="cofreCriar">') +
        (cofreEstado.erro ? '<div class="aviso vermelho">' + esc(cofreEstado.erro) + '</div>' : '') + '<button class="btn lin" data-a="cofreCriar">Criar cofre</button></section></main>';
    }
    if (!V.aberto()) {
      var rec = st.cofreRecuperar;
      h += '<section class="cartao" style="gap:12px;align-items:stretch;text-align:center"><div class="tile" style="width:64px;height:64px;border-radius:20px;background:var(--tinta);color:#fff;align-self:center">' + ic('cofre', 32) + '</div><b style="font-size:16px">' + (rec ? 'Recuperar acesso' : 'Cofre trancado') + '</b>';
      if (rec) h += campo('crc', 'Código de recuperação', '<input id="crc" type="text" autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX">') + campo('cns', 'Nova senha mestra', '<input id="cns" type="password" autocomplete="new-password">') +
        '<button class="btn lin" data-a="cofreRecuperar">Recuperar e trocar a senha</button><button class="btn sec peq" data-a="cofreVoltarSenha">Voltar</button>';
      else h += '<span style="font-size:13px;color:var(--suave)">Tranca sozinho depois de 1 minuto sem uso.</span>' + campo('csm', 'Senha mestra', '<input id="csm" type="password" autocomplete="current-password" data-enter="cofreAbrir">') +
        '<button class="btn lin" data-a="cofreAbrir">Abrir cofre</button><button class="btn sec peq" data-a="cofreEsqueci">Esqueci a senha</button>';
      if (cofreEstado.erro) h += '<div class="aviso vermelho">' + esc(cofreEstado.erro) + '</div>';
      return h + '</section></main>';
    }
    // aberto
    var filtroVip = st.cofreFiltroVip && porId('vip', st.cofreFiltroVip);
    var itens = Object.keys(cofreCache).map(function (k) { return { id: k, o: cofreCache[k].obj }; })
      .filter(function (x) { return !filtroVip || x.o.vip_id === filtroVip.id; })
      .filter(function (x) { var b = String(cofreEstado.busca || '').toLowerCase(); return !b || (x.o.app + ' ' + x.o.rotulo + ' ' + x.o.usuario).toLowerCase().indexOf(b) >= 0; })
      .sort(function (a, b) { return String(a.o.app).localeCompare(String(b.o.app)) || String(a.o.rotulo).localeCompare(String(b.o.rotulo)); });
    h += '<div class="chips"><button class="btn peq" data-a="cofreNovo">+ Novo login</button><button class="btn sec peq" data-a="cofreTrancar">' + ic('cofre', 16) + ' Trancar</button></div>';
    if (filtroVip) h += '<div class="aviso azul"><span style="flex:1">Mostrando logins de <b>' + esc(filtroVip.nome) + '</b></span><button class="btn sec peq" data-a="cofreTodos">Ver todos</button></div>';
    else h += '<div class="campo"><input type="search" id="cbusca" data-cofrebusca="1" placeholder="Buscar app ou login" value="' + esc(cofreEstado.busca) + '"></div>';
    if (!itens.length) h += '<div class="vazio">' + ic('cofre', 36, '#B9A8F5', 1.5) + '<span>' + (filtroVip ? 'Nenhum login ligado a este acesso ainda.' : 'Nenhum login guardado ainda.') + '</span></div>';
    itens.forEach(function (x) {
      var o = x.o, rev = cofreEstado.revelar === x.id, v = o.vip_id && porId('vip', o.vip_id);
      h += '<section class="cartao" style="gap:8px"><div class="topo"><span style="font-size:15px;font-weight:800">' + esc(o.app) + '</span><span class="chips" style="gap:6px;align-items:center">' + (o.rotulo ? '<span class="badge" style="background:var(--azul-claro);color:var(--azul)">' + esc(o.rotulo) + '</span>' : '') +
        '<button class="icone" style="width:34px;height:34px" data-a="cofreEditar" data-id="' + esc(x.id) + '" aria-label="Editar">' + ic('editar', 16) + '</button></span></div>' +
        linhaCofre(o.usuario || '—', 'Copiar usuário', o.usuario, false) +
        '<div style="display:flex;align-items:center;gap:8px"><span class="num" style="flex:1;font-size:15px;font-weight:700;letter-spacing:.04em;word-break:break-all">' + (rev ? esc(o.senha) : '••••••••••') + '</span>' +
        '<button class="icone" style="width:36px;height:36px" data-a="cofreRevelar" data-id="' + esc(x.id) + '" aria-label="' + (rev ? 'Esconder senha' : 'Mostrar senha') + '">' + ic('olho', 18) + '</button>' +
        '<button class="icone" style="width:36px;height:36px;background:var(--roxo);color:#fff" data-a="cofreCopiar" data-id="' + esc(x.id) + '" aria-label="Copiar senha">' + ic('copiar', 18) + '</button></div>' +
        ((o.url || v || o.obs) ? '<div style="font-size:12px;color:var(--cinza)">' + (v ? 'Sala VIP: ' + esc(v.nome) : '') + (o.url ? (v ? ' · ' : '') + '<a href="' + esc(o.url) + '" target="_blank" rel="noopener">abrir site</a>' : '') + (o.obs ? '<br>' + esc(o.obs) : '') + '</div>' : '') + '</section>';
    });
    return h + '</main>';
  };
  function linhaCofre(texto, rot, valor) {
    return '<div style="display:flex;align-items:center;gap:8px"><span style="flex:1;font-size:13px;color:var(--suave);word-break:break-all">' + esc(texto) + '</span>' + (valor ? '<button class="icone" style="width:36px;height:36px" data-a="copiarTexto" data-v="' + esc(valor) + '" aria-label="' + rot + '">' + ic('copiar', 18) + '</button>' : '') + '</div>';
  }
  F.cofre = function () {
    var f = st.f, novo = !f.id;
    var h = H.cab(novo ? 'Novo login' : 'Editar login');
    h += '<div class="lado">' + campo('ka', 'App / site', inp('ka', 'app', f.app, 'type="text" maxlength="60" placeholder="ex.: Priority Pass"')) + campo('kr', 'Identificação', inp('kr', 'rotulo', f.rotulo, 'type="text" maxlength="30" placeholder="ex.: login 2, Mãe"')) + '</div>';
    h += campo('ku', 'Usuário / e-mail / CPF', inp('ku', 'usuario', f.usuario, 'type="text" autocomplete="off" maxlength="120"'));
    h += campo('ks', 'Senha', '<div style="display:flex;gap:8px"><input id="ks" data-f="senha" type="' + (st.mostrarSenha ? 'text' : 'password') + '" autocomplete="new-password" value="' + esc(f.senha) + '" style="flex:1"><button class="icone" style="height:48px;width:48px" data-a="mostrarSenha" aria-label="Mostrar senha">' + ic('olho', 18) + '</button></div>');
    h += '<div class="lado">' + campo('kv', 'Ligar à Sala VIP', sel('kv', 'vip_id', [['', '— nenhuma —']].concat(vivos('vip').map(function (v) { var m = H.membro(v.membro_id); return [v.id, v.nome + (m ? ' · ' + m.nome : '')]; })), f.vip_id)) + campo('kl', 'Site (opcional)', inp('kl', 'url', f.url, 'type="url" placeholder="https://"')) + '</div>';
    h += campo('ko', 'Observações', inp('ko', 'obs', f.obs, 'type="text" maxlength="200"'));
    h += '<button class="btn lin" data-a="cofreSalvar">Salvar no cofre</button>';
    if (!novo) h += '<button class="btn perigo lin" data-a="cofreExcluir">' + (st.confirmar === f.id ? 'Toque de novo para excluir' : 'Excluir login') + '</button>';
    return h;
  };
  A.cofreCriar = function () {
    var s1 = (document.getElementById('cs1') || {}).value || '', s2 = (document.getElementById('cs2') || {}).value || '';
    if (s1.length < 6) { cofreEstado.erro = 'A senha mestra precisa de pelo menos 6 caracteres.'; APP.render(); return; }
    if (s1 !== s2) { cofreEstado.erro = 'As duas senhas não são iguais.'; APP.render(); return; }
    cofreEstado.erro = '';
    V.criar(s1).then(function (r) { r.registros.forEach(function (x) { S.salvar('config', x); }); cofreEstado.codigo = r.codigo; APP.render(); })
      .catch(function (e) { cofreEstado.erro = e.message; APP.render(); });
  };
  A.cofreAnotei = function () { cofreEstado.codigo = ''; APP.render(); };
  A.cofreAbrir = function () {
    var s = (document.getElementById('csm') || {}).value || '';
    if (!s) return;
    V.abrir(cofreCfg(), s).then(function () { cofreEstado.erro = ''; }).catch(function (e) { cofreEstado.erro = e.message; APP.render(); });
  };
  A.cofreEsqueci = function () { st.cofreRecuperar = true; cofreEstado.erro = ''; APP.render(); };
  A.cofreVoltarSenha = function () { st.cofreRecuperar = false; cofreEstado.erro = ''; APP.render(); };
  A.cofreRecuperar = function () {
    var c = (document.getElementById('crc') || {}).value || '', n = (document.getElementById('cns') || {}).value || '';
    V.recuperar(cofreCfg(), c, n).then(function (reg) { S.salvar('config', reg); st.cofreRecuperar = false; cofreEstado.erro = ''; H.toast('Senha mestra trocada'); })
      .catch(function (e) { cofreEstado.erro = e.message; APP.render(); });
  };
  A.cofreTrancar = function () { V.trancar(); };
  A.cofreTodos = function () { st.cofreFiltroVip = null; APP.render(); };
  A.cofreRevelar = function (d) { cofreEstado.revelar = cofreEstado.revelar === d.id ? null : d.id; APP.render(); };
  A.cofreCopiar = function (d) { var o = cofreCache[d.id] && cofreCache[d.id].obj; if (o) copiar(o.senha, 'Senha copiada'); };
  A.copiarTexto = function (d) { copiar(d.v, 'Copiado'); };
  function copiar(t, msg) {
    var ok = function () { H.toast(msg); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(String(t || '')).then(ok).catch(function () { H.toast('Não consegui copiar'); });
    else H.toast('Copie manualmente');
  }
  A.cofreNovo = function () { st.mostrarSenha = false; H.abrirFolha('cofre', { app: '', rotulo: '', usuario: '', senha: '', url: '', obs: '', vip_id: st.cofreFiltroVip || '' }); };
  A.cofreEditar = function (d) { var o = cofreCache[d.id] && cofreCache[d.id].obj; if (!o) return; st.mostrarSenha = false; H.abrirFolha('cofre', Object.assign({ id: d.id }, o)); };
  A.mostrarSenha = function () { st.mostrarSenha = !st.mostrarSenha; APP.render(); };
  A.cofreSalvar = function () {
    var f = st.f; if (!String(f.app || '').trim()) { H.toast('Informe o app'); return; }
    var obj = { app: String(f.app).trim(), rotulo: String(f.rotulo || '').trim(), usuario: String(f.usuario || '').trim(), senha: String(f.senha || ''), url: /^https?:\/\//.test(f.url || '') ? f.url : '', obs: String(f.obs || '').trim(), vip_id: f.vip_id || '' };
    V.selar(obj).then(function (dados) { S.salvar('cofre', { id: f.id || S.novoId('k'), dados: dados }); H.fecharFolha(); H.toast('Guardado no cofre'); })
      .catch(function (e) { H.toast(e.message); });
  };
  A.cofreExcluir = function () { if (st.confirmar !== st.f.id) { st.confirmar = st.f.id; APP.render(); return; } S.excluir('cofre', st.f.id); st.confirmar = null; H.fecharFolha(); H.toast('Login excluído'); };

  // ==================================================================== CARTÕES
  function desenhoCartao(c, grande) {
    var cor = c.cor || '#5F3DC4', txt = H.textoSobre(cor), tit = H.membro(c.membro_id), cb = c.cobranded && c.cobrand_programa_id ? H.programa(c.cobrand_programa_id) : null;
    var w = grande ? '100%' : '100%';
    if (c.foto && /^data:image\//.test(c.foto)) return '<div style="position:relative;overflow:hidden;width:' + w + ';aspect-ratio:1.586;max-width:260px;border-radius:14px;background:#E9E6F0 url(' + c.foto + ') center/cover no-repeat;box-shadow:0 6px 18px rgba(23,21,31,.12)">' +
      '<div style="position:absolute;left:0;right:0;bottom:0;padding:22px 14px 10px;background:linear-gradient(transparent,rgba(0,0,0,.62));color:#fff;display:flex;justify-content:space-between;align-items:flex-end;gap:8px"><span style="font-size:13px;font-weight:800">' + esc(c.nome) + '</span><span class="num" style="font-size:12px;opacity:.9;white-space:nowrap">' + (c.final ? '•••• ' + esc(c.final) + ' · ' : '') + esc(tit ? tit.nome : '') + '</span></div>' +
      (cb ? '<span class="badge" style="position:absolute;top:10px;right:10px;background:rgba(255,255,255,.92);color:' + H.escuro(cb.cor) + '">co-branded ' + esc(cb.nome) + '</span>' : '') + '</div>';
    return '<div style="position:relative;overflow:hidden;width:' + w + ';aspect-ratio:1.586;max-width:260px;border-radius:14px;background:' + cor + ';color:' + txt + ';padding:16px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between">' +
      '<i style="position:absolute;right:-40px;top:-50px;width:180px;height:180px;border-radius:50%;background:' + H.misturar(cor, '#FFFFFF', .18) + ';display:block"></i>' +
      '<i style="position:absolute;right:30px;bottom:-60px;width:120px;height:120px;border-radius:50%;background:' + H.misturar(cor, '#000000', .18) + ';display:block"></i>' +
      '<div style="position:relative;display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><span style="font-size:12px;font-weight:700;opacity:.85">' + esc(c.banco || '') + '</span>' + (cb ? '<span class="badge" style="background:rgba(255,255,255,.9);color:' + H.escuro(cb.cor) + '">co-branded ' + esc(cb.nome) + '</span>' : '') + '</div>' +
      '<div style="position:relative;width:36px;height:26px;border-radius:6px;background:#F5D58A"></div>' +
      '<div style="position:relative"><div style="font-size:16px;font-weight:800">' + esc(c.nome) + '</div><div class="num" style="font-size:12px;opacity:.85">' + (c.final ? '•••• ' + esc(c.final) + ' · ' : '') + esc(tit ? tit.nome : '') + '</div></div></div>';
  }
  function miniCartao(c) {
    var cor = c.cor || '#5F3DC4', foto = c.foto && /^data:image\//.test(c.foto);
    return '<span style="flex:none;width:64px;aspect-ratio:1.586;border-radius:7px;box-shadow:0 2px 6px rgba(23,21,31,.14);overflow:hidden;position:relative;background:' + (foto ? '#E9E6F0 url(' + c.foto + ') center/cover no-repeat' : cor) + '">' +
      (foto ? '' : '<i style="position:absolute;left:7px;top:14px;width:11px;height:8px;border-radius:2px;background:#F5D58A"></i><i style="position:absolute;right:-14px;top:-18px;width:56px;height:56px;border-radius:50%;background:' + H.misturar(cor, '#FFFFFF', .18) + '"></i>') +
      (E.bool(c.bloqueado) ? '<i style="position:absolute;inset:0;background:rgba(23,21,31,.45);display:grid;place-items:center;font-style:normal;font-size:16px" aria-hidden="true">🔒</i>' : '') + '</span>';
  }
  /* leva 11.8: "MileagePlus 0,5 · 1 int. · 1 na United + Marriott 1 · 2 int. · 2 na Marriott" */
  function pontTxt(c, p) {
    var l = E.pontuacaoCartao(c), v = function (n) { return String(Math.round(n * 100) / 100).replace('.', ','); };
    if (!l.length) return p ? '→ <b style="color:' + H.escuro(p.cor) + '">' + esc(p.nome) + '</b>' : '';
    return l.map(function (x) {
      var pr = x.programa_id && H.programa(x.programa_id), t = [];
      if (x.nac) t.push(v(x.nac) + (x.int || x.par ? ' nac.' : ' pt/US$'));
      if (x.int && x.int !== x.nac) t.push(v(x.int) + ' int.'); else if (x.int && !x.nac) t.push(v(x.int) + ' int.');
      if (x.par) t.push(v(x.par) + ' na ' + esc(x.parceiro || 'parceira'));
      return (pr ? '<b style="color:' + H.escuro(pr.cor) + '">' + esc(pr.nome) + '</b> ' : '') + t.join(' · ');
    }).join(' + ');
  }
  H.pontTxt = pontTxt;
  T.cartoes = function () {
    var f = filtroAtual();
    var lista = vivos('cartoes').filter(function (c) { return !f || c.membro_id === f || String(c.adicionais || '').split(',').indexOf(f) >= 0; });
    var h = '<main class="tela">' + topo('Cartões', '<button class="btn peq" data-a="cartaoEditar" data-id="">+ Novo</button>') + chipsMembroFiltro();
    if (!lista.length) h += '<div class="vazio">' + ic('cartao', 40, '#B9A8F5', 1.5) + '<span>Cadastre seus cartões: para onde pontuam, anuidade e se são co-branded (ex.: Azul + cartão Azul).</span></div>';
    // leva 9.9: lista compacta — cartão pequeno, nome e um resumo em uma linha; tudo o mais fica na janela do cartão
    if (lista.length) h += '<section class="cartao" style="padding:6px 16px">' + lista.map(function (c) {
      var p = c.programa_id && H.programa(c.programa_id), ad = String(c.adicionais || '').split(',').filter(Boolean).map(function (id) { var m = H.membro(id); return m ? m.nome : ''; }).filter(Boolean);
      var vips = vivos('vip').filter(function (v) { return v.cartao_id === c.id; });
      var tit = H.membro(c.membro_id), cbp = c.cobranded && c.cobrand_programa_id ? H.programa(c.cobrand_programa_id) : null;
      var cancelado = E.valida(c.cancelado_em) && c.cancelado_em <= H.hoje();
      var anu = (function () {
        var cheia = E.num(c.anuidade), ef = E.anuidadeEfetiva(c, H.hoje());
        if (cancelado) return 'cancelado em ' + E.dataBR(c.cancelado_em);
        if (c.anuidade_tipo === 'meta' && E.anuidadeDoMes) {   // leva 9.10
          var ym = E.addMeses(H.hoje().slice(0, 7) + '-01', -1).slice(0, 7), am = E.anuidadeDoMes(c, ym), mn = H.mesNome ? H.mesNome(ym) : ym;
          return 'meta de gasto: ' + (!am.informado ? 'informe o gasto de ' + mn : am.desconto >= 100 ? 'isento em ' + mn : brl(am.valor) + ' em ' + mn);
        }
        if (!cheia) return 'anuidade isenta';
        if (ef === cheia) return 'anuidade ' + brl(cheia);
        return 'anuidade <s>' + brl(cheia) + '</s> ' + (ef ? brl(ef) : 'isenta') + (c.anuidade_cond ? ' (' + esc(c.anuidade_cond) + ')' : '');
      })();
      var bloq = E.bool(c.bloqueado) && !cancelado;   // leva 11.5
      var vm = /^\d{4}-\d{2}$/.test(String(c.validade_mes || '')) ? c.validade_mes : '', ymH = H.hoje().slice(0, 7), vtx = vm ? vm.slice(5, 7) + '/' + vm.slice(2, 4) : '';
      var vence = vm && !cancelado ? (vm < ymH ? 'venceu' : vm <= E.addMeses(ymH + '-01', 2).slice(0, 7) ? 'vence' : '') : '';
      var resumo = [bloq ? '<b style="color:#B35C00">aguardando desbloqueio' + (E.valida(c.recebido_em) ? ' · recebido em ' + E.dataBR(c.recebido_em) : '') + '</b>' : '', pontTxt(c, p), anu,
        vips.length ? 'Sala VIP: ' + esc(vips.map(function (v) { return v.cartao_item || String(v.nome).split(' · ')[0]; }).join(', ')) : '', ad.length ? 'adicional: ' + esc(ad.join(', ')) : ''].filter(Boolean).join(' · ');
      return '<button class="linha" data-a="cartaoEditar" data-id="' + esc(c.id) + '" style="gap:12px;padding:10px 0' + (cancelado ? ';opacity:.6' : '') + '" aria-label="Editar ' + esc(c.nome) + '">' + miniCartao(c) +
        '<span class="meio"><span class="n" style="font-size:14.5px">' + esc(c.nome) + (bloq ? ' <span class="badge" style="background:#FFF3BF;color:#8A5A00;font-size:10.5px">bloqueado</span>' : '') + (vence ? ' <span class="badge" style="background:#FFE3E3;color:#C92A2A;font-size:10.5px">' + vence + ' ' + vtx + '</span>' : '') + (cbp ? ' <span class="badge" style="background:' + H.claro(cbp.cor) + ';color:' + H.escuro(cbp.cor) + ';font-size:10.5px">co-branded ' + esc(cbp.nome) + '</span>' : '') + '</span>' +
        '<span class="s">' + esc(c.banco || '') + ({ credito: ' · crédito', debito: ' · débito', multiplo: ' · múltiplo' }[c.funcao] || '') + (c.final ? ' · •••• ' + esc(c.final) : '') + (tit ? ' · ' + esc(tit.nome) : '') + (vtx && !vence ? ' · val. ' + vtx : '') + '</span>' +
        '<span class="s" style="font-size:12px;line-height:1.45">' + resumo + '</span></span>' + ic('seta', 16, '#ADB5BD') + '</button>';
    }).join('') + '</section>';
    return h + '</main>';
  };
  F.cartao = function () {
    var f = st.f, novo = !f.id;
    var h = H.cab(novo ? 'Novo cartão' : 'Editar cartão');
    h += '<div style="display:flex;justify-content:center">' + desenhoCartao(f) + '</div>';
    h += '<div class="lado">' + campo('cn', 'Nome do cartão', inp('cn', 'nome', f.nome, 'type="text" maxlength="40" placeholder="ex.: Azul Infinite" data-live="1"')) + campo('cb', 'Banco', inp('cb', 'banco', f.banco, 'type="text" maxlength="30" placeholder="ex.: Itaú" data-live="1"')) + '</div>';
    h += '<div class="lado">' + campo('cf', 'Final (4 dígitos)', inp('cf', 'final', f.final, 'inputmode="numeric" maxlength="4" data-live="1"')) + campo('ct', 'Titular', sel('ct', 'membro_id', opcoesMembros(), f.membro_id, 'data-r="1"')) + '</div>';
    var outros = H.membros().filter(function (m) { return m.id !== f.membro_id; });
    if (outros.length) h += '<div class="campo"><span class="lbl">Adicionais</span><div class="chips">' + outros.map(function (m) { var on = String(f.adicionais || '').split(',').indexOf(m.id) >= 0; return '<button class="chip ' + (on ? 'on' : '') + '" data-a="cartaoAdicional" data-id="' + esc(m.id) + '">' + esc(m.nome) + '</button>'; }).join('') + '</div></div>';
    h += '<div class="lado">' + campo('cp', 'Pontos vão para', sel('cp', 'programa_id', opcoesProgramas('— nenhum / cashback —'), f.programa_id)) + campo('cd', 'Pontos por dólar', inp('cd', 'pts_por_dolar', f.pts_por_dolar, 'type="number" step="0.1" min="0" inputmode="decimal"')) + '</div>';
    h += '<div class="trava"><span>Cartão co-branded<small>Ligado a um programa (ex.: Azul + cartão Azul, Smiles + cartão Smiles)</small></span>' + sw('cartaoCobrand', E.bool(f.cobranded), 'Co-branded') + '</div>';
    if (E.bool(f.cobranded)) h += campo('cc', 'Programa parceiro', sel('cc', 'cobrand_programa_id', opcoesProgramas(), f.cobrand_programa_id, 'data-r="1"'));
    h += campo('cA', 'Anuidade por ano (R$)', inp('cA', 'anuidade', f.anuidade, 'type="number" step="0.01" min="0" inputmode="decimal" placeholder="0 = isenta"'));
    h += '<div class="campo"><span class="lbl">Cor do desenho</span><div class="cores">' + ['#17151F', '#5F3DC4', '#1C7ED6', '#0CA678', '#D6336C', '#F76707', '#B08D57', '#868E96'].map(function (c) { return '<button class="cor ' + (f.cor === c ? 'on' : '') + '" style="background:' + c + '" data-a="cartaoCor" data-c="' + c + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div></div>';
    h += '<button class="btn lin" data-a="cartaoSalvar">Salvar cartão</button>';
    if (!novo) h += '<button class="btn perigo lin" data-a="cartaoExcluir">' + (st.confirmar === f.id ? 'Toque de novo para excluir' : 'Excluir cartão') + '</button>';
    return h;
  };
  A.cartaoEditar = function (d) {
    var c = d.id ? porId('cartoes', d.id) : null;
    H.abrirFolha('cartao', c ? Object.assign({}, c) : { nome: '', banco: '', final: '', membro_id: filtroAtual() || (H.membros()[0] || {}).id, adicionais: '', programa_id: '', pts_por_dolar: '', cobranded: false, cobrand_programa_id: '', anuidade: '', cor: '#17151F' });
  };
  A.cartaoAdicional = function (d) { var l = String(st.f.adicionais || '').split(',').filter(Boolean), i = l.indexOf(d.id); if (i >= 0) l.splice(i, 1); else l.push(d.id); st.f.adicionais = l.join(','); APP.render(); };
  A.cartaoCobrand = function () { st.f.cobranded = !E.bool(st.f.cobranded); if (st.f.cobranded && !st.f.cobrand_programa_id) st.f.cobrand_programa_id = st.f.programa_id || ''; APP.render(); };
  A.cartaoCor = function (d) { st.f.cor = d.c; APP.render(); };
  A.cartaoSalvar = function () {
    var f = st.f, nome = String(f.nome || '').trim(); if (!nome) { H.toast('Dê um nome ao cartão'); return; }
    S.salvar('cartoes', { id: f.id || S.novoId('k'), nome: nome, banco: String(f.banco || '').trim(), final: H.soDigitos(f.final).slice(0, 4), membro_id: f.membro_id,
      adicionais: String(f.adicionais || '').split(',').filter(function (x) { return x && x !== f.membro_id; }).join(','), programa_id: f.programa_id || '', pts_por_dolar: E.num(f.pts_por_dolar) || '',
      cobranded: E.bool(f.cobranded), cobrand_programa_id: E.bool(f.cobranded) ? (f.cobrand_programa_id || '') : '', anuidade: E.num(f.anuidade) || '', cor: f.cor || '#17151F', obs: f.obs || '', foto: f.foto || '' });
    H.fecharFolha(); H.toast(nome + ' salvo');
  };
  A.cartaoExcluir = function () { if (st.confirmar !== st.f.id) { st.confirmar = st.f.id; APP.render(); return; } S.excluir('cartoes', st.f.id); st.confirmar = null; H.fecharFolha(); H.toast('Cartão excluído'); };

  // ==================================================================== RESERVAS DE HOTEL
  function progsComGanho() { return H.programas().filter(function (p) { return E.num(p.ganho_pts) > 0; }); }
  function previsao(r) {
    var p = H.programa(r.programa_id), c = H.contaDe(r.membro_id, r.programa_id) || {};
    return p ? E.previsaoReserva(r, p, c) : { total: 0, base: 0, bonus: 0, statusPts: 0, bonusPct: 0, nivel: '' };
  }
  function aReceberReservas(mid) {
    return vivos('reservas').filter(function (r) { return r.tipo !== 'voo' && (r.situacao === 'prevista' || r.situacao === 'hospedado' || !r.situacao) && (!mid || r.membro_id === mid); })
      .reduce(function (s, r) { return s + (E.num(r.pts_previstos) || previsao(r).total); }, 0);
  }
  T.reservas = function () {
    var f = filtroAtual(), hj = hoje();
    var lista = vivos('reservas').filter(function (r) { return r.tipo !== 'voo' && (!f || r.membro_id === f); }).sort(function (a, b) { return a.checkin < b.checkin ? 1 : -1; });
    // em aberto: a próxima estadia primeiro; histórico: a mais recente primeiro
    var futuras = lista.filter(function (r) { return r.situacao !== 'creditada' && r.situacao !== 'cancelada'; }).sort(function (a, b) { return a.checkin < b.checkin ? -1 : a.checkin > b.checkin ? 1 : 0; });
    var antigas = lista.filter(function (r) { return r.situacao === 'creditada' || r.situacao === 'cancelada'; });
    var h = '<main class="tela">' + topo('Reservas de hotel', '<button class="btn peq" data-a="reservaEditar" data-id="">+ Nova</button>') + chipsMembroFiltro();
    var receber = aReceberReservas(f);
    if (receber) h += '<div class="aviso verde"><span class="tag" style="background:var(--verde)">' + ic('hotel', 14, '#fff', 2) + '</span><span><b class="num">' + pts(receber) + ' pts</b> previstos das reservas em aberto.</span></div>';
    if (!progsComGanho().length) h += '<div class="aviso ambar">Para prever pontos, informe em Programas › Accor quantos pontos ganha a cada €10.</div>';
    if (!lista.length) h += '<div class="vazio">' + ic('hotel', 40, '#F5C15A', 1.5) + '<span>Cadastre uma reserva e veja quantos pontos ela vai render com o seu status.</span></div>';
    var cartaoReserva = function (r) {
      var p = H.programa(r.programa_id), m = H.membro(r.membro_id), pv = previsao(r), n = E.noites(r.checkin, r.checkout);
      var passou = r.checkout && r.checkout <= hj, sit = r.situacao || 'prevista';
      var tag = sit === 'creditada' ? ['creditada', 'var(--verde-claro)', 'var(--verde)'] : sit === 'cancelada' ? ['cancelada', '#FFE3E3', '#A51111'] : passou ? ['conferir crédito', 'var(--ambar-claro)', 'var(--ambar)'] : ['prevista', 'var(--azul-claro)', 'var(--azul)'];
      return '<section class="cartao" style="gap:8px"><div class="topo" style="align-items:flex-start"><div style="display:flex;gap:10px;align-items:center">' + (p ? H.tile(p, 38, 11) : '') + '<div><div style="font-size:15px;font-weight:800">' + esc(r.hotel || 'Hotel') + '</div><div style="font-size:12px;color:var(--cinza)">' + esc(r.cidade || '') + (r.cidade ? ' · ' : '') + E.dataBR(r.checkin) + ' → ' + E.dataBR(r.checkout) + ' · ' + n + ' noite' + (n === 1 ? '' : 's') + ' · ' + esc(m ? m.nome : '') + '</div></div></div>' +
        '<span class="badge" style="background:' + tag[1] + ';color:' + tag[2] + '">' + tag[0] + '</span></div>' +
        '<div style="display:flex;align-items:baseline;justify-content:space-between"><span style="font-size:12px;color:var(--suave)">' + (r.situacao === 'creditada' ? 'Creditado' : 'Previsto' + (pv.nivel ? ' · ' + esc(pv.nivel) + (pv.bonusPct ? ' +' + pv.bonusPct + '%' : '') : '')) + '</span><span class="num" style="font-size:20px;font-weight:800;color:' + (p ? H.escuro(p.cor) : 'inherit') + '">' + pts(E.num(r.pts_previstos) || pv.total) + ' pts</span></div>' +
        '<div class="chips">' + (sit !== 'creditada' && sit !== 'cancelada' ? '<button class="btn peq ' + (passou ? '' : 'sec') + '" data-a="reservaCreditar" data-id="' + esc(r.id) + '">' + (passou ? 'Pontos caíram' : 'Já creditou?') + '</button>' : '') + '<button class="btn sec peq" data-a="reservaEditar" data-id="' + esc(r.id) + '">' + ic('editar', 16) + ' Editar</button></div></section>';
    };
    if (futuras.length) h += '<span class="lbl">Em aberto</span>' + futuras.map(cartaoReserva).join('');
    if (antigas.length) h += '<span class="lbl">Histórico</span>' + antigas.map(cartaoReserva).join('');
    return h + '</main>';
  };
  F.reserva = function () {
    var f = st.f, novo = !f.id, ps = progsComGanho();
    var p = H.programa(f.programa_id), pv = previsao(f), conta = H.contaDe(f.membro_id, f.programa_id) || {};
    var niveis = p ? E.niveis(p) : [];
    var h = H.cab(novo ? 'Nova reserva' : 'Editar reserva');
    if (!ps.length) return h + '<div class="aviso ambar">Nenhum programa com ganho configurado. Em Programas › Accor ALL, informe "pontos a cada 10" = 25.</div>';
    h += '<div class="lado">' + campo('rm', 'Quem se hospeda', sel('rm', 'membro_id', opcoesMembros(), f.membro_id, 'data-r="1"')) + campo('rp', 'Programa', sel('rp', 'programa_id', ps.map(function (x) { return [x.id, x.nome]; }), f.programa_id, 'data-r="1"')) + '</div>';
    h += '<div class="lado">' + campo('rh', 'Hotel', inp('rh', 'hotel', f.hotel, 'type="text" maxlength="60" placeholder="ex.: Novotel Rio Preto"')) + campo('rc', 'Cidade', inp('rc', 'cidade', f.cidade, 'type="text" maxlength="40"')) + '</div>';
    h += '<div class="grade3">' + campo('ri', 'Check-in', inp('ri', 'checkin', f.checkin, 'type="date" data-r="1"')) + campo('ro', 'Check-out', inp('ro', 'checkout', f.checkout, 'type="date" data-r="1"')) + campo('rre', 'Reserva feita em', inp('rre', 'reservado_em', f.reservado_em || '', 'type="date" data-r="1"')) + '</div>';
    h += '<div class="lado">' + campo('rv', 'Valor da reserva', inp('rv', 'valor', f.valor, 'type="number" step="0.01" min="0" inputmode="decimal" data-live="1"')) + campo('rmo', 'Moeda', sel('rmo', 'moeda', [['BRL', 'Real (R$)'], ['EUR', 'Euro (€)'], ['USD', 'Dólar (US$)']], f.moeda, 'data-r="1"')) + '</div>';
    var moedaProg = (p && p.ganho_moeda) || 'EUR';
    if (f.moeda !== moedaProg) h += campo('rx', 'Câmbio: 1 ' + moedaProg + ' = quantos ' + (f.moeda === 'USD' ? 'US$' : 'R$') + '?', inp('rx', 'cambio', f.cambio, 'type="number" step="0.01" min="0" inputmode="decimal" data-live="1" placeholder="ex.: 6,30"'));
    h += '<div class="campo"><span class="lbl">Categoria do hotel (pontos a cada 10 ' + moedaProg + ' no Classic)</span><div class="chips">' + [[25, '25 · maioria'], [12.5, '12,5 · econômicos'], [10, '10'], [5, '5']].map(function (o) { return '<button class="chip peq ' + (E.num(f.pts_por_10) === o[0] ? 'on' : '') + '" data-a="reservaCat" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    if (niveis.length) h += campo('rn', 'Seu status nesta estadia', sel('rn', 'status_nivel', niveis.map(function (n) { return [n.nome, n.nome + (n.bonus ? ' (+' + n.bonus + '%)' : '')]; }), f.status_nivel || conta.status_nivel || niveis[0].nome, 'data-r="1"'));
    // previsão
    var n = E.noites(f.checkin, f.checkout);
    h += '<section style="background:' + (p ? H.claro(p.cor) : 'var(--fundo2)') + ';border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:6px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="lbl" style="color:' + (p ? H.escuro(p.cor) : '') + '">Previsão</span><span class="num" style="font-size:26px;font-weight:800;color:' + (p ? H.escuro(p.cor) : '') + '">' + pts(pv.total) + ' pts</span></div>' +
      (pv.total ? '<div style="font-size:12px;line-height:1.6;color:var(--texto)">' + pts(pv.base) + ' base' + (pv.bonus ? ' + ' + pts(pv.bonus) + ' do status ' + esc(pv.nivel) + ' (' + pv.bonusPct + '%)' : '') + (pv.promo ? ' + <b>' + pts(pv.promo) + ' da promoção</b>' : '') + '<br>Valor considerado: ' + moedaProg + ' ' + pv.valorConvertido.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + (n ? ' · ' + n + ' noite' + (n === 1 ? '' : 's') : '') + '<br>Pontos de status: +' + pts(pv.statusPts) + statusFalta(p, conta, pv.statusPts) + '</div>'
        : '<div style="font-size:12px;color:var(--suave)">Informe valor' + (f.moeda !== moedaProg ? ' e câmbio' : '') + ' para ver a previsão.</div>') + '</section>';
    h += '<span style="font-size:11px;color:var(--cinza);line-height:1.5">A Accor pontua sobre o valor sem taxas; confira o total da diária sem impostos para a previsão ficar exata.</span>';
    h += '<button class="btn lin" data-a="reservaSalvar">Salvar reserva</button>';
    if (!novo) h += '<div class="chips"><button class="btn sec peq" data-a="reservaCancelar">' + (f.situacao === 'cancelada' ? 'Reativar' : 'Marcar como cancelada') + '</button><button class="btn perigo peq" data-a="reservaExcluir">' + (st.confirmar === f.id ? 'Toque de novo' : 'Excluir') + '</button></div>';
    return h;
  };
  function statusFalta(p, conta, extra) {
    var pr = p && E.progressoNivel(p, conta, extra);
    if (!pr || !pr.proximo) return '';
    return ' · faltarão ' + pts(pr.falta) + ' para ' + esc(pr.proximo.nome);
  }
  F.creditar = function () {
    var f = st.f, r = porId('reservas', f.reserva_id), p = r && H.programa(r.programa_id);
    var h = H.cab('Pontos da estadia');
    h += '<p style="margin:0;font-size:14px"><b>' + esc(r ? r.hotel : '') + '</b> · ' + E.dataBR(r ? r.checkout : '') + '</p>';
    h += '<div class="campo"><label class="lbl" for="crp">Pontos que caíram no extrato</label><div class="valor"><input id="crp" inputmode="numeric" data-f="qtd" value="' + esc(f.qtd ? pts(f.qtd) : '') + '"><span style="font-size:13px;color:var(--cinza)">pts</span></div><span class="dica" style="font-size:12px;color:var(--cinza)">Previsto: ' + pts(f.previsto) + '. Corrija se o extrato mostrar outro valor.</span></div>';
    h += campo('crd', 'Data do crédito', inp('crd', 'data', f.data, 'type="date"'));
    var outros = H.membros().filter(function (m) { return r && m.id !== r.membro_id; });
    if (outros.length) h += '<div class="lado"><div class="campo"><label class="lbl" for="crdv">Dividir com</label><select id="crdv" data-f="divide_com" data-r="1"><option value="">— ninguém —</option>' + outros.map(function (m) { return '<option value="' + esc(m.id) + '"' + (f.divide_com === m.id ? ' selected' : '') + '>' + esc(m.nome) + '</option>'; }).join('') + '</select></div>' +
      (f.divide_com ? '<div class="campo"><label class="lbl" for="crdp">Parte dele(a) (%)</label><input id="crdp" inputmode="numeric" data-f="divide_pct" value="' + esc(f.divide_pct) + '"></div>' : '<div></div>') + '</div>';
    h += '<div class="trava"><span>Somar aos pontos de status<small>+' + pts(f.statusPts) + ' na conta de ' + esc((H.membro(r && r.membro_id) || {}).nome || '') + '</small></span>' + sw('creditarStatus', f.somarStatus, 'Somar pontos de status') + '</div>';
    h += '<button class="btn lin" data-a="creditarSalvar">Lançar ' + (p ? 'em ' + esc(p.nome) : '') + '</button>';
    return h;
  };
  A.reservaEditar = function (d) {
    var r = d.id ? porId('reservas', d.id) : null, ps = progsComGanho(), cambio = E.configObj(S.db.config).cambio_eur || '';
    H.abrirFolha('reserva', r ? Object.assign({}, r) : { membro_id: filtroAtual() || (H.membros()[0] || {}).id, programa_id: (ps[0] || {}).id, hotel: '', cidade: '', checkin: hoje(), checkout: E.addDias(hoje(), 1), valor: '', moeda: 'BRL', cambio: cambio, pts_por_10: 25, status_nivel: '', situacao: 'prevista' });
  };
  A.reservaCat = function (d) { st.f.pts_por_10 = Number(d.v); APP.render(); };
  A.reservaSalvar = function () {
    var f = st.f;
    if (!E.valida(f.checkin) || !E.valida(f.checkout) || f.checkout < f.checkin) { H.toast('Confira as datas'); return; }
    var p = H.programa(f.programa_id), conta = H.contaDe(f.membro_id, f.programa_id) || {};
    var nivel = f.status_nivel || conta.status_nivel || ((E.niveis(p)[0] || {}).nome || '');
    var rec = { id: f.id || S.novoId('h'), membro_id: f.membro_id, programa_id: f.programa_id, hotel: String(f.hotel || '').trim(), cidade: String(f.cidade || '').trim(), checkin: f.checkin, checkout: f.checkout,
      valor: E.num(f.valor) || '', moeda: f.moeda || 'BRL', cambio: E.num(f.cambio) || '', pts_por_10: E.num(f.pts_por_10) || 25, status_nivel: nivel, situacao: f.situacao || 'prevista', mov_id: f.mov_id || '', obs: f.obs || '' };
    var pv = E.previsaoReserva(rec, p, conta);
    rec.pts_previstos = pv.total; rec.status_pts_previstos = pv.statusPts;
    S.salvar('reservas', rec);
    if (E.num(f.cambio) && f.moeda === 'BRL') S.salvar('config', { id: 'cambio_eur', valor: String(f.cambio) });
    H.fecharFolha(); H.toast('Reserva salva · ' + pts(pv.total) + ' pts previstos');
  };
  A.reservaCancelar = function () { var f = st.f; S.salvar('reservas', Object.assign({}, porId('reservas', f.id), { situacao: f.situacao === 'cancelada' ? 'prevista' : 'cancelada' })); H.fecharFolha(); };
  A.reservaExcluir = function () { if (st.confirmar !== st.f.id) { st.confirmar = st.f.id; APP.render(); return; } S.excluir('reservas', st.f.id); st.confirmar = null; H.fecharFolha(); H.toast('Reserva excluída'); };
  A.reservaCreditar = function (d) {
    var r = porId('reservas', d.id), pv = previsao(r), prev = E.num(r.pts_previstos) || pv.total;
    H.abrirFolha('creditar', { reserva_id: r.id, qtd: String(prev || ''), previsto: prev, data: r.checkout && r.checkout <= hoje() ? r.checkout : hoje(), statusPts: E.num(r.status_pts_previstos) || pv.statusPts, somarStatus: true, divide_com: E.num(r.divide_pct) ? r.divide_com || '' : '', divide_pct: r.divide_pct || 50 });
  };
  A.creditarStatus = function () { st.f.somarStatus = !st.f.somarStatus; APP.render(); };
  A.creditarSalvar = function () {
    var f = st.f, r = porId('reservas', f.reserva_id), q = Number(f.qtd || 0);
    if (!(q > 0) || !E.valida(f.data)) { H.toast('Informe os pontos'); return; }
    var c = H.garantirConta(r.membro_id, r.programa_id);
    var pct = f.divide_com ? Math.max(0, Math.min(100, E.num(f.divide_pct))) : 0;
    var mv = S.salvar('movimentos', { id: S.novoId('mv'), conta_id: c.id, data: f.data, tipo: 'credito', pontos: q, origem: 'atividade', descricao: 'Estadia ' + (r.hotel || ''), validade: '', atividade: true, divide_com: pct ? f.divide_com : '', divide_pct: pct || '' });
    if (f.somarStatus && f.statusPts) S.salvar('contas', Object.assign({}, c, { status_pontos: E.num(c.status_pontos) + Number(f.statusPts) }));
    S.salvar('reservas', Object.assign({}, r, { situacao: 'creditada', mov_id: mv.id, pts_previstos: q }));
    H.fecharFolha(); H.toast('+' + pts(q) + ' pts lançados');
  };

  // ==================================================================== TRANSFERÊNCIAS (rotas) e POTENCIAL
  T.rotas = function () {
    var h = '<main class="tela">' + topoVoltar('Transferências', '<button class="btn peq" data-a="rotaEditar" data-id="">+ Nova</button>');
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">De onde para onde você pode mandar pontos, a proporção e o bônus. Atualize o "bônus atual" quando sair uma promoção — o Potencial recalcula na hora.</p>';
    var lista = vivos('rotas').sort(function (a, b) { var x = (H.programa(a.origem_id) || {}).nome || '', y = (H.programa(b.origem_id) || {}).nome || ''; return x.localeCompare(y); });
    if (!lista.length) h += '<div class="vazio">Nenhuma transferência cadastrada.</div>';
    h += '<div class="lista">' + lista.map(function (r) {
      var o = H.programa(r.origem_id), d = H.programa(r.destino_id); if (!o || !d) return '';
      var b = E.bonusRota(r, 'atual', hoje());
      return '<button class="linha" data-a="rotaEditar" data-id="' + esc(r.id) + '">' + H.tile(o, 36, 10) + ic('seta', 16, '#ADB5BD') + H.tile(d, 36, 10) + '<span class="meio"><span class="n" style="font-size:14px">' + esc(o.nome) + ' → ' + esc(d.nome) + '</span><span class="s">' + E.fmtProporcao(r.proporcao) + (E.num(r.bonus_max) ? ' · melhor já visto ' + E.num(r.bonus_max) + '%' : '') + '</span></span>' +
        (b ? '<span class="badge" style="background:#F59F00;color:#17151F">+' + b + '%' + (r.bonus_ate ? ' até ' + E.dataBR(r.bonus_ate).slice(0, 5) : '') + '</span>' : '<span class="s">sem promo</span>') + '</button>';
    }).join('') + '</div>';
    return h + '</main>';
  };
  F.rota = function () {
    var f = st.f, novo = !f.id;
    var h = H.cab(novo ? 'Nova transferência' : 'Editar transferência');
    h += '<div class="lado">' + campo('to', 'De', sel('to', 'origem_id', opcoesProgramas(), f.origem_id)) + campo('td', 'Para', sel('td', 'destino_id', opcoesProgramas(), f.destino_id)) + '</div>';
    h += campo('tp', 'Proporção (quantos pontos chegam para cada 1 enviado — 3,5 : 1 = 0,2857)', inp('tp', 'proporcao', f.proporcao, 'type="number" step="any" min="0" inputmode="decimal" placeholder="1"')) + '<span style="font-size:12px;color:var(--cinza);margin-top:-6px">Paridade: ' + E.fmtProporcao(f.proporcao) + '</span>';
    h += '<div class="lado">' + campo('tb', 'Bônus atual (%)', inp('tb', 'bonus_atual', f.bonus_atual, 'type="number" step="1" min="0" inputmode="numeric" placeholder="0"')) + campo('ta', 'Promoção válida até', inp('ta', 'bonus_ate', f.bonus_ate, 'type="date"')) + '</div>';
    h += campo('tm', 'Melhor bônus que você já viu (%)', inp('tm', 'bonus_max', f.bonus_max, 'type="number" step="1" min="0" inputmode="numeric" placeholder="ex.: 100"'));
    h += '<button class="btn lin" data-a="rotaSalvar">Salvar</button>';
    if (!novo) h += '<button class="btn perigo lin" data-a="rotaExcluir">' + (st.confirmar === f.id ? 'Toque de novo para excluir' : 'Excluir') + '</button>';
    return h;
  };
  A.rotaEditar = function (d) { var r = d.id ? porId('rotas', d.id) : null; var ps = H.programas(); H.abrirFolha('rota', r ? Object.assign({}, r) : { origem_id: (ps[0] || {}).id, destino_id: (ps[1] || {}).id, proporcao: 1, bonus_atual: '', bonus_ate: '', bonus_max: '' }); };
  A.rotaSalvar = function () {
    var f = st.f; if (!f.origem_id || !f.destino_id || f.origem_id === f.destino_id) { H.toast('Escolha programas diferentes'); return; }
    var atual = E.num(f.bonus_atual);
    S.salvar('rotas', { id: f.id || S.novoId('r'), origem_id: f.origem_id, destino_id: f.destino_id, proporcao: E.num(f.proporcao) || 1, bonus_atual: atual || 0, bonus_ate: E.valida(f.bonus_ate) ? f.bonus_ate : '', bonus_max: Math.max(E.num(f.bonus_max), atual), obs: f.obs || '' });
    H.fecharFolha(); H.toast('Transferência salva');
  };
  A.rotaExcluir = function () { if (st.confirmar !== st.f.id) { st.confirmar = st.f.id; APP.render(); return; } S.excluir('rotas', st.f.id); st.confirmar = null; H.fecharFolha(); };

  st.cenario = st.cenario || 'atual';
  T.potencial = function () {
    var f = filtroAtual(), res = E.resumo(S.db, hoje());
    var lista = E.potencial(res, vivos('rotas'), st.cenario, f);
    var max = lista.reduce(function (m, x) { return Math.max(m, x.total); }, 0) || 1;
    var h = '<main class="tela">' + topo('Potencial') + chipsMembroFiltro();
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Quantos pontos você pode ter em cada programa se transferir para ele o que tem nos bancos (Livelo, Esfera…). Cada barra é uma escolha: o mesmo ponto não vai para dois lugares.</p>';
    h += '<div class="seg" style="grid-template-columns:repeat(3,1fr)">' + [['nenhum', 'Sem bônus'], ['atual', 'Promo atual'], ['melhor', 'Melhor já visto']].map(function (o) { return '<button class="' + (st.cenario === o[0] ? 'on' : '') + '" data-a="cenario" data-v="' + o[0] + '" style="font-size:13px">' + o[1] + '</button>'; }).join('') + '</div>';
    if (!lista.length) h += '<div class="vazio">' + ic('potencial', 40, '#B9A8F5', 1.5) + '<span>Cadastre saldos em bancos de pontos e as transferências possíveis para ver o potencial.</span><button class="btn sec peq" data-a="ir" data-t="rotas">Transferências</button></div>';
    lista.forEach(function (x) {
      var p = H.programa(x.programa_id); if (!p) return;
      var w = function (v) { return (v / max * 100).toFixed(2) + '%'; };
      var ganho = x.total - x.proprio;
      h += '<section class="cartao" style="gap:10px"><div class="topo"><div style="display:flex;gap:10px;align-items:center">' + H.tile(p, 40) + '<div><div style="font-size:15px;font-weight:800">' + esc(p.nome) + '</div><div style="font-size:12px;color:var(--cinza)">hoje ' + pts(x.proprio) + (ganho ? ' · +' + pts(ganho) + ' possíveis' : '') + '</div></div></div><span class="num" style="font-size:22px;font-weight:800;color:' + H.escuro(p.cor) + '">' + pts(x.total) + '</span></div>' +
        '<div role="img" aria-label="' + esc(p.nome) + ': ' + pts(x.proprio) + ' próprios, ' + pts(x.transferido) + ' transferidos, ' + pts(x.bonus) + ' de bônus" style="display:flex;height:18px;border-radius:9px;overflow:hidden;background:var(--fundo2)">' +
        '<i style="display:block;width:' + w(x.proprio) + ';background:' + p.cor + '"></i>' +
        '<i style="display:block;width:' + w(x.transferido) + ';background:' + H.misturar(p.cor, '#FFFFFF', .55) + '"></i>' +
        '<i style="display:block;width:' + w(x.bonus) + ';background:repeating-linear-gradient(135deg,#F59F00 0 6px,#FFC94D 6px 12px)"></i></div>' +
        '<div class="chips" style="gap:12px;font-size:11px;color:var(--suave)"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:' + p.cor + ';vertical-align:-1px"></i> já tem</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:' + H.misturar(p.cor, '#FFFFFF', .55) + ';vertical-align:-1px"></i> transferindo ' + pts(x.transferido) + '</span>' + (x.bonus ? '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#F59F00;vertical-align:-1px"></i> bônus +' + pts(x.bonus) + '</span>' : '') + '</div>' +
        (x.origens.length ? '<details><summary style="font-size:12px;font-weight:700;cursor:pointer">De onde vem</summary><div class="lista">' + x.origens.map(function (o) {
          var op = H.programa(o.origem_id), m = H.membro(o.membro_id);
          return '<div class="linha" style="padding:6px 0"><span class="meio"><span class="s">' + esc(op ? op.nome : '') + ' · ' + esc(m ? m.nome : '') + ': ' + pts(o.saldo) + (o.proporcao !== 1 ? ' × ' + String(o.proporcao).replace('.', ',') : '') + (o.bonusPct ? ' + ' + o.bonusPct + '%' : '') + '</span></span><span class="num" style="font-size:13px;font-weight:700">' + pts(o.recebe) + '</span></div>';
        }).join('') + '</div></details>' : '') + '</section>';
    });
    h += '<button class="btn sec peq" style="align-self:flex-start" data-a="ir" data-t="rotas">' + ic('transferir', 16) + ' Ajustar transferências e bônus</button>';
    return h + '</main>';
  };
  A.cenario = function (d) { st.cenario = d.v; APP.render(); };

  // ==================================================================== STATUS NO PROGRAMA (dentro da tela do programa)
  APP.gancho('conta', function (ctx) {
    var p = ctx.p, c = ctx.x.conta, ns = E.niveis(p);
    if (!ns.length) return '';
    var pr = E.progressoNivel(p, c, 0), atual = E.nivelDaConta(p, c);
    var h = '<div class="campo"><label class="lbl" for="sn_' + esc(c.id) + '">Status</label><select id="sn_' + esc(c.id) + '" data-c="status_nivel" data-id="' + esc(c.id) + '">' + ns.map(function (n) { return '<option value="' + esc(n.nome) + '"' + (atual && atual.nome === n.nome ? ' selected' : '') + '>' + esc(n.nome) + (n.bonus ? ' · +' + n.bonus + '% nos pontos' : '') + '</option>'; }).join('') + '</select></div>';
    if (ns.some(function (n) { return n.min > 0; })) {
      h += '<div class="campo"><label class="lbl" for="sp_' + esc(c.id) + '">Pontos de status no ano</label><input id="sp_' + esc(c.id) + '" inputmode="numeric" data-c="status_pontos" data-id="' + esc(c.id) + '" value="' + esc(c.status_pontos || '') + '" placeholder="0"></div>';
      if (pr.proximo) h += '<div style="display:flex;flex-direction:column;gap:6px"><div style="height:8px;border-radius:4px;background:var(--fundo2);overflow:hidden"><i style="display:block;height:100%;width:' + pr.pct + '%;background:' + p.cor + '"></i></div><span style="font-size:12px;color:var(--suave)">Faltam <b class="num">' + pts(pr.falta) + '</b> pontos de status para ' + esc(pr.proximo.nome) + (aReceberStatus(c) ? ' · as reservas em aberto somam +' + pts(aReceberStatus(c)) : '') + '</span></div>';
    }
    return h;
  });
  function aReceberStatus(c) { return vivos('reservas').filter(function (r) { return r.membro_id === c.membro_id && r.programa_id === c.programa_id && r.situacao !== 'creditada' && r.situacao !== 'cancelada'; }).reduce(function (s, r) { return s + E.num(r.status_pts_previstos); }, 0); }
  APP.gancho('programa', function (ctx) {
    var p = ctx.p; if (!(E.num(p.ganho_pts) > 0)) return '';
    var abertas = vivos('reservas').filter(function (r) { return r.programa_id === p.id && r.situacao !== 'creditada' && r.situacao !== 'cancelada'; });
    return '<button class="aviso verde" data-a="ir" data-t="reservas"><span class="tag" style="background:var(--verde)">' + ic('hotel', 14, '#fff', 2) + '</span><span>' + (abertas.length ? abertas.length + ' reserva(s) em aberto · ' + pts(abertas.reduce(function (s, r) { return s + E.num(r.pts_previstos); }, 0)) + ' pts previstos' : 'Cadastre uma reserva e veja quantos pontos ela rende') + '</span></button>';
  });

  // ==================================================================== CARTEIRA: atalhos
  APP.gancho('carteira', function (ctx) {
    var f = ctx.filtro, h = '';
    var ms = H.membros(), vipTxt = (f ? [H.membro(f)] : ms).filter(Boolean).map(function (m) { var r = resumoVip(m.id); return r.qtd ? esc(m.nome) + ' ' + textoVip(r) : ''; }).filter(Boolean).join(' · ');
    h += '<button class="aviso azul" data-a="ir" data-t="vip"><span class="tile" style="width:40px;height:40px;background:#1C7ED6;color:#fff">' + ic('vip', 22) + '</span><span style="flex:1"><b style="font-size:14px">Sala VIP</b><br>' + (vipTxt || 'Cadastre seus acessos') + '</span><b style="font-size:12px;color:var(--azul)">Abrir</b></button>';
    var receber = aReceberReservas(f);
    if (receber) h += '<button class="aviso verde" data-a="ir" data-t="reservas"><span class="tag" style="background:var(--verde)">' + ic('hotel', 14, '#fff', 2) + '</span><span><b class="num">' + pts(receber) + '</b> pts a receber de reservas de hotel.</span></button>';
    return h;
  });

  // ==================================================================== MAIS
  APP.gancho('mais', function () {
    var item = function (t, icn, bg, fg, nome, sub) { return '<button class="linha" data-a="ir" data-t="' + t + '"><div class="tile" style="width:40px;height:40px;background:' + bg + ';color:' + fg + '">' + ic(icn, 20) + '</div><span class="meio"><span class="n">' + nome + '</span><span class="s">' + sub + '</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>'; };
    return item('vencimentos', 'relogio', 'var(--ambar-claro)', 'var(--ambar)', 'Vencimentos', 'próximos 90 dias, 12 meses, todos') +
      item('reservas', 'hotel', 'var(--verde-claro)', 'var(--verde)', 'Reservas de hotel', vivos('reservas').length + ' reserva(s)') +
      item('cartoes', 'cartao', '#FFE8D6', '#B4430A', 'Cartões', vivos('cartoes').length + ' cartão(ões)') +
      item('cofre', 'cofre', 'var(--fundo2)', 'var(--tinta)', 'Cofre de senhas', 'só você vê') +
      item('rotas', 'transferir', 'var(--azul-claro)', 'var(--azul)', 'Transferências entre programas', vivos('rotas').length + ' caminhos cadastrados');
  });

  // ==================================================================== PROGRAMA: níveis e ganho (na folha de editar programa)
  var folhaProgramaOriginal = F.programa;
  F.programa = function () {
    var html = folhaProgramaOriginal();
    var f = st.f, ns = E.niveis(f);
    var extra = '<span class="lbl">Status e ganho de pontos</span>' +
      '<div class="lado">' + campo('pg', 'Pontos a cada 10 (moeda abaixo)', inp('pg', 'ganho_pts', f.ganho_pts, 'type="number" step="0.5" min="0" inputmode="decimal" placeholder="ex.: 25 (Accor)"')) + campo('pm', 'Moeda de ganho', sel('pm', 'ganho_moeda', [['EUR', 'Euro'], ['USD', 'Dólar'], ['BRL', 'Real']], f.ganho_moeda || 'EUR')) + '</div>' +
      '<div class="campo"><span class="lbl">Níveis (nome · bônus % nos pontos · pontos de status para alcançar)</span>' +
      ns.map(function (n, i) { return '<div style="display:grid;grid-template-columns:2fr 1fr 1.3fr auto;gap:6px"><input aria-label="Nome do nível" data-nivel="nome" data-i="' + i + '" value="' + esc(n.nome) + '"><input aria-label="Bônus %" inputmode="numeric" data-nivel="bonus" data-i="' + i + '" value="' + esc(n.bonus) + '"><input aria-label="Pontos de status" inputmode="numeric" data-nivel="min" data-i="' + i + '" value="' + esc(n.min) + '"><button class="icone" style="width:44px;height:48px" data-a="nivelTirar" data-i="' + i + '" aria-label="Tirar nível">' + ic('lixo', 16) + '</button></div>'; }).join('') +
      '<button class="btn sec peq" style="align-self:flex-start" data-a="nivelMais">+ nível</button></div>';
    return html.replace('<button class="btn lin" data-a="salvarPrograma"', extra + '<button class="btn lin" data-a="salvarPrograma"');
  };
  function setNiveis(ns) { st.f.niveis = JSON.stringify(ns); }
  A.nivelMais = function () { var ns = E.niveis(st.f); ns.push({ nome: 'Nível ' + (ns.length + 1), bonus: 0, min: 0 }); setNiveis(ns); APP.render(); };
  A.nivelTirar = function (d) { var ns = E.niveis(st.f); ns.splice(Number(d.i), 1); setNiveis(ns); APP.render(); };
  document.getElementById('app').addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset.nivel) {
      var ns = E.niveis(st.f), n = ns[Number(el.dataset.i)]; if (!n) return;
      if (el.dataset.nivel === 'nome') { if (!el.value.trim()) return; n.nome = el.value; }
      else n[el.dataset.nivel] = Number(String(el.value).replace(/\D/g, '')) || 0;
      setNiveis(ns);
    } else if (el.dataset.cofrebusca) { cofreEstado.busca = el.value; clearTimeout(tBusca); tBusca = setTimeout(APP.render, 250); }
  });
  var tBusca = null;
  document.getElementById('app').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter && A[e.target.dataset.enter]) { e.preventDefault(); A[e.target.dataset.enter]({}); }
  });
  var salvarProgramaOriginal = A.salvarPrograma;
  A.salvarPrograma = function () {
    var f = st.f;
    if (!String(f.nome || '').trim()) { salvarProgramaOriginal(); return; }
    var ns = E.niveis(f).filter(function (n) { return String(n.nome).trim(); });
    var idAntes = f.id;
    salvarProgramaOriginal();
    // completa o registro recém-salvo com os campos da leva 2
    var alvo = idAntes ? H.programa(idAntes) : S.db.programas[S.db.programas.length - 1];
    if (alvo) S.salvar('programas', Object.assign({}, alvo, { niveis: ns.length ? JSON.stringify(ns) : '', ganho_pts: E.num(f.ganho_pts) || '', ganho_moeda: f.ganho_moeda || 'EUR' }));
  };
})();
