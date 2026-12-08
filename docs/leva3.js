/* Minhas Milhas — leva 3: logos e empresa dos programas, regra "nunca vence", conferir saldo (data da última
   atualização), clubes com crédito automático, custo do milheiro, transferências registradas e vouchers. */
(function () {
  'use strict';
  var APP = window.MMApp, E = window.MMEngine, S = window.MMStore, H = APP.H;
  var st = APP.st, A = APP.A, T = APP.TELAS, F = APP.FOLHAS;
  var ic = H.ic, esc = H.esc, pts = H.pts, hoje = H.hoje;

  function vivos(t) { return (S.db[t] || []).filter(E.vivo); }
  function porId(t, id) { return (S.db[t] || []).find(function (x) { return x.id === id; }); }
  function filtroAtual() { return st.filtro && H.membro(st.filtro) ? st.filtro : ''; }
  function chipsFiltro() {
    var ms = H.membros(); if (ms.length < 2) return '';
    var f = filtroAtual();
    return '<div class="chips"><button class="chip ' + (!f ? 'on' : '') + '" data-a="filtro" data-id="">Família</button>' + ms.map(function (m) { return '<button class="chip ' + (f === m.id ? 'on' : '') + '" data-a="filtro" data-id="' + esc(m.id) + '">' + esc(m.nome) + '</button>'; }).join('') + '</div>';
  }
  function topo(t, extra) { return '<div class="topo"><h1>' + t + '</h1>' + (extra || H.indicadorSync()) + '</div>'; }
  function campo(id, rot, html) { return '<div class="campo"><label class="lbl" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
  function inp(id, f, val, extra) { return '<input id="' + id + '" data-f="' + f + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || 'type="text"') + '>'; }
  function sel(id, f, op, val, extra) { return '<select id="' + id + '" data-f="' + f + '" ' + (extra || '') + '>' + op.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
  function sw(acao, on, rot) { return '<button class="sw ' + (on ? 'on' : '') + '" data-a="' + acao + '" aria-label="' + esc(rot) + '" aria-pressed="' + !!on + '"><i></i></button>'; }
  function opMembros() { return H.membros().map(function (m) { return [m.id, m.nome]; }); }
  function opProgs(vazio) { return (vazio ? [['', vazio]] : []).concat(H.programas().map(function (p) { return [p.id, p.nome + (p.empresa ? ' · ' + p.empresa : '')]; })); }
  function brl(n) { return 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function confirmar(id) { if (st.confirmar !== id) { st.confirmar = id; APP.render(); return false; } st.confirmar = null; return true; }
  function item(t, icn, bg, fg, nome, sub) { return '<button class="linha" data-a="ir" data-t="' + t + '"><div class="tile" style="width:40px;height:40px;background:' + bg + ';color:' + fg + '">' + ic(icn, 20) + '</div><span class="meio"><span class="n">' + nome + '</span><span class="s">' + sub + '</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>'; }

  // ==================================================================== PROGRAMAS: empresa, site (logo), nunca vence
  var CONHECIDOS = {
    'livelo': ['Bradesco e Banco do Brasil', 'livelo.com.br'], 'esfera': ['Santander', 'esfera.com.vc'],
    'smiles': ['GOL', 'smiles.com.br'], 'latam pass': ['LATAM', 'latamairlines.com'], 'tudoazul': ['Azul', 'voeazul.com.br'], 'azul fidelidade': ['Azul', 'voeazul.com.br'],
    'accor all': ['Accor', 'all.accor.com'], 'all accor': ['Accor', 'all.accor.com'],
    'qatar airways': ['Qatar Airways · Privilege Club', 'qatarairways.com'], 'privilege club': ['Qatar Airways', 'qatarairways.com'],
    'aadvantage': ['American Airlines', 'aa.com'], 'mileageplus': ['United Airlines', 'united.com'], 'miles & go': ['TAP Air Portugal', 'flytap.com'], 'miles&go': ['TAP Air Portugal', 'flytap.com'],
    'aeroplan': ['Air Canada', 'aircanada.com'], 'flying blue': ['Air France e KLM', 'flyingblue.com'], 'avios': ['British Airways e Iberia', 'britishairways.com'],
    'iberia plus': ['Iberia', 'iberia.com'], 'connectmiles': ['Copa Airlines', 'copaair.com'], 'lifemiles': ['Avianca', 'lifemiles.com'], 'skymiles': ['Delta', 'delta.com'],
    'krisflyer': ['Singapore Airlines', 'singaporeair.com'], 'emirates skywards': ['Emirates', 'emirates.com'], 'skywards': ['Emirates', 'emirates.com'], 'etihad guest': ['Etihad', 'etihad.com'],
    'marriott bonvoy': ['Marriott', 'marriott.com'], 'hilton honors': ['Hilton', 'hilton.com'], 'world of hyatt': ['Hyatt', 'hyatt.com'], 'ihg one rewards': ['IHG', 'ihg.com'],
    'wyndham rewards': ['Wyndham', 'wyndhamhotels.com'], 'meliá rewards': ['Meliá', 'melia.com'], 'melia rewards': ['Meliá', 'melia.com'], 'atmos': ['Alaska e Hawaiian', 'alaskaair.com'],
    'pontos multiplus': ['LATAM', 'latamairlines.com'], 'uau': ['Caixa', 'caixa.gov.br'], 'uau caixa': ['Caixa', 'caixa.gov.br'], 'átomos': ['C6 Bank', 'c6bank.com.br'], 'atomos': ['C6 Bank', 'c6bank.com.br'], 'inter loop': ['Banco Inter', 'bancointer.com.br']
  };
  function chaveNome(n) { return String(n || '').toLowerCase().trim().replace(/\s+/g, ' '); }
  function sugestao(nome) { return CONHECIDOS[chaveNome(nome)] || null; }

  var folhaProgAnterior = F.programa;
  F.programa = function () {
    var f = st.f, html = folhaProgAnterior(), sug = sugestao(f.nome);
    var extra = '<div class="lado">' + campo('pe', 'Companhia / empresa', inp('pe', 'empresa', f.empresa, 'type="text" maxlength="50" placeholder="' + esc(sug ? sug[0] : 'ex.: Air Canada') + '"')) +
      campo('ps', 'Site (para a logo)', inp('ps', 'site', f.site, 'type="text" maxlength="60" placeholder="' + esc(sug ? sug[1] : 'ex.: aircanada.com') + '" autocapitalize="off"')) + '</div>' +
      (sug && (!f.empresa || !f.site) ? '<button class="btn sec peq" style="align-self:flex-start" data-a="progSugestao">Usar ' + esc(sug[0]) + ' · ' + esc(sug[1]) + '</button>' : '');
    var favs = H.favoritos(), ehFav = f.id ? favs.indexOf(f.id) >= 0 : !!f.favorito;
    if (f.favorito === undefined) f.favorito = ehFav;
    extra += '<div class="trava"><span>Mostrar primeiro no Lançar<small>Seus programas do dia a dia ficam na frente; os outros atrás de “+ outros”</small></span>' + sw('progFavorito', !!f.favorito, 'Mostrar primeiro') + '</div>';
    var nunca = '<div class="trava"><span>Pontos nunca vencem<small>Ex.: MileagePlus (United) — ignora prazos, clube e status</small></span>' + sw('progNunca', E.bool(f.regra_nunca), 'Pontos nunca vencem') + '</div>';
    html = html.replace('<div class="campo"><label class="lbl" for="pt">Tipo</label>', extra + '<div class="campo"><label class="lbl" for="pt">Tipo</label>');
    html = html.replace('<span class="lbl">Regra de vencimento</span>', '<span class="lbl">Regra de vencimento</span>' + nunca);
    return html;
  };
  A.progSugestao = function () { var s = sugestao(st.f.nome); if (s) { if (!st.f.empresa) st.f.empresa = s[0]; if (!st.f.site) st.f.site = s[1]; } APP.render(); };
  A.progFavorito = function () { st.f.favorito = !st.f.favorito; APP.render(); };
  A.progNunca = function () { st.f.regra_nunca = !E.bool(st.f.regra_nunca); APP.render(); };
  var salvarProgAnterior = A.salvarPrograma;
  A.salvarPrograma = function () {
    var f = st.f;
    if (!String(f.nome || '').trim()) { salvarProgAnterior(); return; }
    var id = f.id, extra = { empresa: String(f.empresa || '').trim(), site: H.siteLimpo(f.site), regra_nunca: E.bool(f.regra_nunca) };
    var sug = sugestao(f.nome);
    if (sug && !extra.empresa) extra.empresa = sug[0];
    if (sug && !extra.site) extra.site = sug[1];
    var querFav = f.favorito;
    salvarProgAnterior();
    var alvo = id ? H.programa(id) : S.db.programas[S.db.programas.length - 1];
    if (alvo) S.salvar('programas', Object.assign({}, alvo, extra));
    if (alvo && querFav !== undefined) {
      var favs = H.favoritos().filter(function (x) { return x !== alvo.id; });
      if (querFav) favs.push(alvo.id);
      S.salvar('config', { id: 'favoritos', valor: favs.join(',') });
    }
  };
  var telaProgsAnterior = T.programas;
  T.programas = function () {
    var faltam = H.programas().filter(function (p) { var s = sugestao(p.nome); return s && (!p.empresa || !p.site); });
    var semSug = H.programas().filter(function (p) { return !p.site && !sugestao(p.nome); });
    var h = telaProgsAnterior();
    var aviso = '';
    if (faltam.length) aviso += '<button class="aviso azul" data-a="progCompletar"><span class="tag" style="background:#1C7ED6">' + ic('estrela', 14, '#fff', 2) + '</span><span>Completar logo e companhia de ' + faltam.length + ' programa(s) conhecidos (' + esc(faltam.map(function (p) { return p.nome; }).slice(0, 4).join(', ')) + (faltam.length > 4 ? '…' : '') + ').</span></button>';
    if (semSug.length) aviso += '<p style="margin:0;font-size:12px;color:var(--cinza);line-height:1.5">Sem logo ainda: ' + esc(semSug.map(function (p) { return p.nome; }).join(', ')) + '. Toque no programa › editar › site, ou use “Buscar logos com IA”.</p>';
    return h.replace('<div class="lista">', aviso + '<div class="lista">');
  };
  A.progCompletar = function () {
    var n = 0;
    H.programas().forEach(function (p) {
      var s = sugestao(p.nome); if (!s || (p.empresa && p.site)) return;
      S.salvar('programas', Object.assign({}, p, { empresa: p.empresa || s[0], site: p.site || s[1] })); n++;
    });
    H.toast(n + ' programa(s) completados');
  };

  // ==================================================================== CONFERIR SALDO (data da última atualização)
  APP.gancho('conta', function (ctx) {
    var movs0 = S.db.movimentos.filter(function (m) { return m.conta_id === ctx.x.conta.id; });
    var partes = E.partesDivididas(movs0), ks = Object.keys(partes).filter(function (k) { return k !== ctx.x.membro.id && partes[k] > 0; });
    if (!ks.length) return '';
    return '<div class="aviso azul" style="padding:8px 12px">' + ic('familia', 18) + '<span>Desse saldo, ' + ks.map(function (k) { var m = H.membro(k); return '<b class="num">' + pts(partes[k]) + '</b> são de ' + esc(m ? m.nome : '?'); }).join(', ') + ' (conta dividida). Parte de ' + esc(ctx.x.membro.nome) + ': <b class="num">' + pts(ctx.x.calc.saldo - ks.reduce(function (s, k) { return s + partes[k]; }, 0)) + '</b>.</span></div>';
  });
  APP.gancho('conta', function (ctx) {
    var c = ctx.x.conta, movs = S.db.movimentos.filter(function (m) { return m.conta_id === c.id; });
    var u = E.ultimaAtualizacao(c, movs), n = u ? E.diasEntre(u, hoje()) : null;
    return '<div style="display:flex;align-items:center;gap:10px;justify-content:space-between;background:' + (n === null || n > 60 ? 'var(--ambar-claro)' : 'var(--fundo2)') + ';border-radius:12px;padding:8px 10px">' +
      '<span style="font-size:12px;color:var(--texto)">' + (u ? 'Saldo atualizado em <b>' + E.dataBR(u) + '</b> (' + (n <= 0 ? 'hoje' : 'há ' + n + ' dia' + (n === 1 ? '' : 's')) + ')' : 'Saldo nunca conferido') + '</span>' +
      '<button class="btn sec peq" style="height:34px;background:#fff" data-a="conferir" data-id="' + esc(c.id) + '">' + ic('conferir', 15) + ' Conferir</button></div>';
  });
  F.conferir = function () {
    var f = st.f, c = porId('contas', f.conta_id), p = c && H.programa(c.programa_id), m = c && H.membro(c.membro_id);
    var res = E.resumo(S.db, hoje()), x = res.contas.find(function (k) { return k.conta.id === f.conta_id; });
    var atual = x ? x.calc.saldo : 0, novo = f.saldo === '' ? null : Number(f.saldo), dif = novo === null ? 0 : novo - atual;
    var h = H.cab('Conferir saldo');
    h += '<p style="margin:0;font-size:14px"><b>' + esc(p ? p.nome : '') + '</b> · ' + esc(m ? m.nome : '') + '</p>';
    h += '<div class="cinza" style="display:flex;justify-content:space-between"><span style="font-size:13px">Saldo no app</span><b class="num">' + pts(atual) + '</b></div>';
    h += '<div class="campo"><label class="lbl" for="cfs">Saldo que aparece no site/app do programa hoje</label><div class="valor"><input id="cfs" inputmode="numeric" data-f="saldo" value="' + esc(f.saldo ? pts(f.saldo) : '') + '" placeholder="' + pts(atual) + '"><span style="font-size:13px;color:var(--cinza)">pts</span></div></div>';
    if (novo !== null && dif !== 0) h += '<div class="aviso ' + (dif > 0 ? 'verde' : 'ambar') + '">Vou lançar um ajuste de <b class="num">' + (dif > 0 ? '+' : '−') + pts(Math.abs(dif)) + '</b> para bater com o programa.</div>';
    h += '<button class="btn lin" data-a="conferirSalvar">' + (novo === null || dif === 0 ? 'Está certo — marcar como conferido hoje' : 'Ajustar e marcar como conferido') + '</button>';
    return h;
  };
  A.conferir = function (d) { H.abrirFolha('conferir', { conta_id: d.id, saldo: '' }); };
  A.conferirSalvar = function () {
    var f = st.f, c = porId('contas', f.conta_id); if (!c) return;
    var res = E.resumo(S.db, hoje()), x = res.contas.find(function (k) { return k.conta.id === c.id; });
    var atual = x ? x.calc.saldo : 0, novo = f.saldo === '' ? atual : Number(f.saldo), dif = novo - atual;
    if (dif) S.salvar('movimentos', { id: S.novoId('mv'), conta_id: c.id, data: hoje(), tipo: dif > 0 ? 'credito' : 'debito', pontos: Math.abs(dif), origem: 'ajuste', descricao: 'Ajuste na conferência', atividade: false });
    S.salvar('contas', Object.assign({}, porId('contas', c.id), { conferido_em: hoje() }));
    H.fecharFolha(); H.toast(dif ? 'Ajuste lançado · saldo conferido' : 'Saldo conferido hoje');
  };
  // saldo digitado também atualiza o aviso de ajuste
  document.getElementById('app').addEventListener('input', function (e) { if ((st.folha === 'conferir' && e.target.id === 'cfs') || (st.folha === 'transferir' && e.target.id === 'tq')) { clearTimeout(tCf); tCf = setTimeout(APP.render, 600); } });
  var tCf = null;

  // ==================================================================== CLUBES
  T.clubes = function () {
    var f = filtroAtual(), lista = vivos('clubes').filter(function (c) { return !f || c.membro_id === f; });
    var h = '<main class="tela">' + topo('Clubes', '<button class="btn peq" data-a="clubeEditar" data-id="">+ Novo</button>') + chipsFiltro();
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Os pontos de cada clube ativo entram sozinhos no dia do crédito, com o valor pago — e contam no custo do milheiro. Clube ativo também marca a conta como “clube ativo” para a regra de vencimento.</p>';
    if (!lista.length) h += '<div class="vazio">' + ic('clube', 40, '#F3A2C0', 1.5) + '<span>Nenhum clube cadastrado.</span></div>';
    var mensal = 0;
    lista.forEach(function (c) {
      var p = H.programa(c.programa_id), m = H.membro(c.membro_id), at = E.bool(c.ativo);
      if (at) mensal += E.num(c.valor_mes);
      var ultimo = S.db.movimentos.filter(function (x) { return E.vivo(x) && String(x.id).indexOf('clb_' + c.id + '_') === 0; }).sort(function (a, b) { return a.data < b.data ? 1 : -1; })[0];
      h += '<button class="linha" data-a="clubeEditar" data-id="' + esc(c.id) + '">' + (p ? H.tile(p, 40) : '') + '<span class="meio"><span class="n">' + esc(c.nome || (p ? 'Clube ' + p.nome : 'Clube')) + ' · ' + esc(m ? m.nome : '') + '</span>' +
        '<span class="s">+' + pts(c.pts_mes) + ' pts todo dia ' + E.num(c.dia) + (E.num(c.bonus_pct) ? ' · +' + E.num(c.bonus_pct) + '% ' + (E.num(c.bonus_cada) > 1 ? 'a cada ' + E.num(c.bonus_cada) + ' meses' : 'todo mês') : '') + (ultimo ? ' · último ' + E.dataBR(ultimo.data) : '') + (function () { var tc = E.tempoClube(c, hoje()); return tc.texto ? (tc.cancelado ? ' · cancelado ' + E.dataBR(tc.cancelado) + ' (ficou ' + tc.texto + ') · retorno ' + (tc.podeVoltar ? 'liberado' : 'a partir de ' + E.dataBR(tc.voltaEm)) : ' · há ' + tc.texto) : ''; })() + (c.divide_com && H.membro(c.divide_com) ? ' · ' + E.num(c.divide_pct) + '% de ' + esc(H.membro(c.divide_com).nome) : '') + '</span>' +
        '<span class="badge" style="align-self:flex-start;margin-top:3px;background:' + (at ? 'var(--verde-claro);color:var(--verde)' : '#F1F3F5;color:#868E96') + '">' + (at ? 'CRÉDITO AUTOMÁTICO' : (c.cancelado_em ? 'CANCELADO' : 'PAUSADO')) + '</span></span>' +
        '<span class="v num" style="font-size:14px">' + (E.num(c.valor_mes) ? brl(c.valor_mes) : '') + '</span></button>';
    });
    if (mensal) h += '<div class="cinza" style="display:flex;justify-content:space-between"><span style="font-size:13px">Total dos clubes ativos</span><b class="num">' + brl(mensal) + '/mês</b></div>';
    return h + '</main>';
  };
  F.clube = function () {
    var f = st.f, novo = !f.id;
    var h = H.cab(novo ? 'Novo clube' : 'Editar clube');
    h += '<div class="lado">' + campo('kp', 'Programa', sel('kp', 'programa_id', opProgs(), f.programa_id)) + campo('km', 'De quem', sel('km', 'membro_id', opMembros(), f.membro_id)) + '</div>';
    h += campo('kn', 'Nome do plano (opcional)', inp('kn', 'nome', f.nome, 'type="text" maxlength="40" placeholder="ex.: Clube Livelo 2.000"'));
    h += '<div class="lado">' + campo('kq', 'Pontos por mês', inp('kq', 'pts_mes', f.pts_mes, 'inputmode="numeric" data-live="1" placeholder="2.000"')) + campo('kd', 'Dia do crédito', inp('kd', 'dia', f.dia, 'inputmode="numeric" maxlength="2" placeholder="12"')) + '</div>';
    h += '<div class="lado">' + campo('kv', 'Valor por mês (R$)', inp('kv', 'valor_mes', f.valor_mes, 'type="number" step="0.01" min="0" inputmode="decimal"')) + campo('ka', 'Assinado em', inp('ka', 'assinado_em', f.assinado_em, 'type="date" data-r="1"')) + '</div>';
    h += campo('ki', 'Começar a lançar no app a partir de', inp('ki', 'inicio', f.inicio, 'type="date"')) + '<span style="font-size:12px;color:var(--cinza);line-height:1.5;margin-top:-6px">Se você já informou o saldo atual do programa, use o próximo crédito (ex.: o dia do crédito do mês que vem) — assim os meses passados não entram em dobro.</span>';
    // bônus periódico
    var hb = '<div class="lado">' + campo('kbp', 'Bônus (%)', inp('kbp', 'bonus_pct', f.bonus_pct, 'type="number" step="1" min="0" inputmode="numeric" data-live="1" placeholder="ex.: 100 = dobro"')) +
      campo('kbc', 'A cada', sel('kbc', 'bonus_cada', [['1', 'todo mês'], ['2', '2 meses'], ['3', '3 meses'], ['4', '4 meses'], ['6', '6 meses'], ['12', '12 meses']], f.bonus_cada || '1', 'data-r="1"')) + '</div>' +
      '<div class="lado">' + campo('kbr', '1º bônus em (mês)', inp('kbr', 'ciclo_ref', f.ciclo_ref || '', 'type="month" min="2000-01" max="2100-12" data-r="1"')) + campo('kba', 'Promoção vale até (opcional)', inp('kba', 'bonus_ate', f.bonus_ate, 'type="date"')) + '</div>';
    var prev = E.creditosDeClube(Object.assign({}, f, { id: 'prev', ativo: true, inicio: E.valida(f.assinado_em) ? f.assinado_em : (E.valida(f.inicio) ? f.inicio : hoje()), pts_mes: H.soDigitos(f.pts_mes) }), E.addMeses(hoje(), 12)).filter(function (c) { return c.bonus > 0 && c.data >= hoje(); }).slice(0, 3);
    if (E.num(f.bonus_pct) > 0) hb += '<span style="font-size:12px;line-height:1.5;color:var(--suave)">' + (prev.length ? 'Próximos créditos com bônus: ' + prev.map(function (c) { return E.dataBR(c.data) + ' (' + pts(c.pontos) + ')'; }).join(', ') + '. ' + (/^\d{4}-\d{2}$/.test(String(f.ciclo_ref || '')) ? 'Contando do 1º bônus informado.' : 'Vazio no “1º bônus em”: conta ' + (Number(f.bonus_cada) > 1 ? f.bonus_cada + ' meses depois da assinatura' : 'desde o mês da assinatura') + '.') + (f.ben_nome ? ' Os benefícios do clube seguem o mesmo ciclo e o mesmo dia.' : '') : 'Informe pontos, dia e data da assinatura.') + '</span>';
    hb += '<span style="font-size:11px;color:var(--cinza);line-height:1.5">Ex.: Accor dá o dobro a cada quadrimestre → 100% a cada 4 meses. Azul dando 80% → 80% todo mês.</span>';
    var resB = E.num(f.bonus_pct) > 0 ? '+' + E.num(f.bonus_pct) + '% ' + (Number(f.bonus_cada) > 1 ? 'a cada ' + f.bonus_cada + ' meses' : 'todo mês') : 'sem bônus';
    h += H.sanfona ? H.sanfona('clubeBonus', 'Bônus do clube', resB, hb, false) : hb;
    var outros = H.membros().filter(function (m) { return m.id !== f.membro_id; });
    if (outros.length) h += '<div class="lado">' + campo('kdv', 'Dividir pontos e custo com', sel('kdv', 'divide_com', [['', '— ninguém —']].concat(outros.map(function (m) { return [m.id, m.nome]; })), f.divide_com, 'data-r="1"')) +
      (f.divide_com ? campo('kdp', 'Parte dele(a) (%)', inp('kdp', 'divide_pct', f.divide_pct, 'inputmode="numeric" placeholder="50"')) : '<div></div>') + '</div>';
    h += '<div class="trava"><span>Ativo<small>Desligue quando cancelar o clube</small></span>' + sw('clubeAtivo', E.bool(f.ativo), 'Clube ativo') + '</div>';
    if (!E.bool(f.ativo)) h += '<div class="lado">' + campo('kc', 'Cancelado em', inp('kc', 'cancelado_em', f.cancelado_em, 'type="date" data-r="1"')) + campo('kvm', 'Promoção de retorno após (meses)', inp('kvm', 'volta_meses', f.volta_meses || 12, 'inputmode="numeric" maxlength="2" data-live="1"')) + '</div>';
    var tc = E.tempoClube(Object.assign({}, f, { cancelado_em: E.bool(f.ativo) ? '' : f.cancelado_em }), hoje());
    if (tc.texto) h += '<div class="aviso ' + (tc.cancelado ? (tc.podeVoltar ? 'verde' : 'ambar') : 'azul') + '" style="padding:8px 12px"><span>' + (tc.cancelado ? 'Ficou <b>' + tc.texto + '</b> no clube (' + E.dataBR(tc.inicio) + ' a ' + E.dataBR(tc.cancelado) + '). ' + (tc.podeVoltar ? 'Já pode voltar aproveitando promoção de retorno.' : 'Promoção de retorno a partir de <b>' + E.dataBR(tc.voltaEm) + '</b>.') : 'Assinante há <b>' + tc.texto + '</b> (desde ' + E.dataBR(tc.inicio) + ').') + '</span></div>';
    h += '<button class="btn lin" data-a="clubeSalvar">Salvar clube</button>';
    if (!novo) h += '<button class="btn perigo lin" data-a="clubeExcluir">' + (st.confirmar === f.id ? 'Toque de novo para excluir' : 'Excluir clube (os créditos já lançados ficam)') + '</button>';
    return h;
  };
  A.clubeEditar = function (d) {
    var c = d.id ? porId('clubes', d.id) : null;
    var lv = H.programas().filter(function (p) { return E.bool(p.regra_clube); })[0] || H.programas()[0] || {};
    H.abrirFolha('clube', c ? Object.assign({}, c) : { programa_id: lv.id, membro_id: filtroAtual() || (H.membros()[0] || {}).id, nome: '', pts_mes: '', dia: '', valor_mes: '', inicio: hoje(), assinado_em: hoje(), bonus_pct: '', bonus_cada: '1', bonus_ate: '', cancelado_em: '', volta_meses: 12, ativo: true });
  };
  A.clubeAtivo = function () { st.f.ativo = !E.bool(st.f.ativo); if (!st.f.ativo && !E.valida(st.f.cancelado_em)) st.f.cancelado_em = hoje(); if (st.f.ativo) st.f.cancelado_em = ''; APP.render(); };
  A.clubeSalvar = function () {
    var f = st.f, q = Number(H.soDigitos(f.pts_mes)), dia = Number(H.soDigitos(f.dia));
    if (!(q > 0) || !(dia >= 1 && dia <= 31) || !E.valida(f.inicio)) { H.toast('Confira pontos, dia e data'); return; }
    var p = H.programa(f.programa_id);
    var rec = S.salvar('clubes', { id: f.id || S.novoId('kb'), nome: String(f.nome || '').trim() || ('Clube ' + (p ? p.nome : '')), membro_id: f.membro_id, programa_id: f.programa_id, pts_mes: q, dia: dia, valor_mes: E.num(f.valor_mes) || '', inicio: f.inicio, ativo: E.bool(f.ativo), obs: f.obs || '', assinado_em: E.valida(f.assinado_em) ? f.assinado_em : '', cancelado_em: !E.bool(f.ativo) && E.valida(f.cancelado_em) ? f.cancelado_em : '', bonus_pct: E.num(f.bonus_pct) || '', bonus_cada: E.num(f.bonus_pct) ? (Number(f.bonus_cada) || 1) : '', bonus_ate: E.num(f.bonus_pct) && E.valida(f.bonus_ate) ? f.bonus_ate : '', ciclo_ref: /^\d{4}-\d{2}$/.test(String(f.ciclo_ref || '')) ? f.ciclo_ref : '', volta_meses: Number(H.soDigitos(f.volta_meses)) || 12, divide_com: f.divide_com || '', divide_pct: f.divide_com ? (Math.max(0, Math.min(100, E.num(f.divide_pct))) || 50) : '' });
    sincronizarConta(rec);
    H.fecharFolha();
    var n = lancarClubes();
    H.toast('Clube salvo' + (n ? ' · ' + n + ' crédito(s) lançados' : ''));
  };
  A.clubeExcluir = function () { if (!confirmar(st.f.id)) return; var c = porId('clubes', st.f.id); S.excluir('clubes', st.f.id); if (c) sincronizarConta(Object.assign({}, c, { ativo: false })); H.fecharFolha(); };
  function sincronizarConta(clube) {
    var algum = vivos('clubes').some(function (c) { return c.membro_id === clube.membro_id && c.programa_id === clube.programa_id && E.bool(c.ativo); });
    var conta = H.garantirConta(clube.membro_id, clube.programa_id);
    if (E.bool(conta.clube_ativo) !== algum) S.salvar('contas', Object.assign({}, conta, { clube_ativo: algum }));
  }
  /* Lança os créditos mensais que faltam. Ids fixos: nunca duplica, nem entre aparelhos. */
  function lancarClubes() {
    var ids = {}; S.db.movimentos.forEach(function (m) { ids[m.id] = 1; });
    var n = 0, hj = hoje();
    vivos('clubes').forEach(function (c) {
      E.creditosDeClube(c, hj).forEach(function (cr) {
        if (ids[cr.id]) return;
        var conta = H.garantirConta(c.membro_id, c.programa_id);
        S.salvar('movimentos', { id: cr.id, conta_id: conta.id, data: cr.data, tipo: 'credito', pontos: cr.pontos, origem: 'clube', descricao: c.nome || 'Clube', atividade: true, valor_pago: cr.valor || '', divide_com: c.divide_com || '', divide_pct: c.divide_com ? E.num(c.divide_pct) || 50 : '' });
        ids[cr.id] = 1; n++;
      });
    });
    return n;
  }
  var clubesRodando = false;
  S.on(function () {
    // só depois de sincronizar (ou no modo local), para não recriar um crédito apagado em outro aparelho
    if (clubesRodando || !(S.status === 'ok' || S.meta.modo === 'local') || !(S.meta.ultimaSync || S.meta.modo === 'local')) return;
    clubesRodando = true;
    setTimeout(function () { try { var n = lancarClubes(); if (n) H.toast(n + ' crédito(s) de clube lançados'); } finally { clubesRodando = false; } }, 50);
  });

  // ==================================================================== CUSTO DO MILHEIRO
  T.custo = function () {
    var f = filtroAtual(), c = E.custoMilheiro(S.db, hoje(), f);
    var h = '<main class="tela">' + topo('Custo do milheiro') + chipsFiltro();
    h += '<section class="total" style="background:#F59F00;color:#17151F"><div><div class="k" style="color:#5C3A00">Últimos 12 meses</div><div class="v num">' + (c.porMilheiro != null ? brl(c.porMilheiro) : '—') + '</div><div style="font-size:13px;color:#5C3A00">por 1.000 pontos ganhos</div></div></section>';
    h += '<section class="cinza" style="display:flex;flex-direction:column;gap:8px;font-size:14px">' +
      '<div style="display:flex;justify-content:space-between"><span>Anuidades dos cartões</span><b class="num">' + brl(c.anuidades) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between"><span>Clubes pagos</span><b class="num">' + brl(c.clubes) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between"><span>Compras de pontos</span><b class="num">' + brl(c.compras) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-top:1px solid #E4E1EC;padding-top:8px;font-weight:800"><span>Total gasto</span><span class="num">' + brl(c.total) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between"><span>Pontos ganhos no período</span><b class="num">' + pts(c.pontos) + '</b></div></section>';
    h += '<p style="margin:0;font-size:12px;line-height:1.6;color:var(--cinza)">Não entram: o saldo que você já tinha antes do app e os pontos que só mudaram de programa numa transferência (o bônus entra). Anuidade conta o valor anual cadastrado no cartão.</p>';
    if (c.porMilheiro != null) h += '<div class="aviso azul"><span>Um resgate vale a pena quando cada 1.000 pontos economizam mais de <b>' + brl(c.porMilheiro) + '</b>.</span></div>';
    return h + '</main>';
  };

  // ==================================================================== TRANSFERIR (registrar) + histórico
  F.transferir = function () {
    var f = st.f, rotas = vivos('rotas'), r = porId('rotas', f.rota_id);
    if (r && f.bonusDaRota !== r.id) { f.bonus = E.bonusRota(r, 'atual', hoje()); f.bonusDaRota = r.id; }
    var res = E.resumo(S.db, hoje()), o = r && res.contas.find(function (x) { return x.membro.id === f.membro_id && x.programa.id === r.origem_id; });
    var disp = o ? o.calc.saldo : 0, calc = E.calcularTransferencia(f.qtd, r && r.proporcao, f.bonus);
    var hist = vivos('transferencias').filter(function (t) { return r && t.origem_id === r.origem_id && t.destino_id === r.destino_id; });
    var recorde = Math.max.apply(null, [E.num(r && r.bonus_max)].concat(hist.map(function (t) { return E.num(t.bonus_pct); })));
    var h = H.cab('Transferir pontos');
    if (!rotas.length) return h + '<div class="aviso ambar">Cadastre os caminhos em Transferências primeiro.</div>';
    h += '<div class="lado">' + campo('tm', 'De quem', sel('tm', 'membro_id', opMembros(), f.membro_id, 'data-r="1"')) + campo('tr', 'Caminho', sel('tr', 'rota_id', rotas.map(function (x) { var a = H.programa(x.origem_id), b = H.programa(x.destino_id); return [x.id, (a ? a.nome : '?') + ' → ' + (b ? b.nome : '?')]; }), f.rota_id, 'data-r="1"')) + '</div>';
    h += '<div class="cinza" style="font-size:13px">Disponível na origem: <b class="num">' + pts(disp) + '</b></div>';
    h += '<div class="campo"><label class="lbl" for="tq">Quantos pontos enviar</label><div class="valor"><input id="tq" inputmode="numeric" data-f="qtd" value="' + esc(f.qtd ? pts(f.qtd) : '') + '" placeholder="0"><span style="font-size:13px;color:var(--cinza)">pts</span></div></div>';
    h += '<div class="campo"><span class="lbl">Bônus da promoção</span><div class="chips">' + [0, 30, 50, 70, 80, 100].map(function (b) { return '<button class="chip peq ' + (Number(f.bonus) === b ? 'on' : '') + '" data-a="trBonus" data-v="' + b + '">' + b + '%</button>'; }).join('') +
      '<input aria-label="Outro bônus" inputmode="numeric" data-f="bonus" data-live="1" value="' + esc(f.bonus) + '" style="width:70px;height:32px;border-radius:10px;border:1px solid #DDDAE6;padding:0 8px"></div></div>';
    h += '<section style="background:var(--azul-claro);border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:6px;font-size:13px">' +
      '<div style="display:flex;justify-content:space-between"><span>Sai da origem</span><b class="num">−' + pts(calc.sai) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between"><span>Chega (1:' + String(E.num(r && r.proporcao) || 1).replace('.', ',') + ')</span><b class="num">+' + pts(calc.base) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between"><span>Bônus ' + E.num(f.bonus) + '%</span><b class="num" style="color:var(--verde)">+' + pts(calc.bonus) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-top:1px solid #B5D3F3;padding-top:6px;font-size:15px"><b>Recebe no total</b><b class="num" style="color:var(--azul)">' + pts(calc.total) + '</b></div>' +
      '<div style="font-size:12px;color:var(--suave)">' + (recorde ? (E.num(f.bonus) >= recorde ? 'É o melhor bônus que você já registrou nesse caminho.' : 'Seu recorde nesse caminho: ' + recorde + '%.') : 'Primeiro registro nesse caminho.') + '</div></section>';
    if (calc.sai > disp) h += '<div class="aviso ambar">Você está enviando mais do que o saldo do app (' + pts(disp) + '). Confira o saldo antes.</div>';
    h += '<div class="lado">' + campo('td', 'Data', inp('td', 'data', f.data, 'type="date"')) + '<div class="trava" style="padding-top:22px"><span style="font-size:13px">Bônus já caiu</span>' + sw('trCaiu', f.caiu, 'Bônus já caiu') + '</div></div>';
    h += '<button class="btn lin" data-a="trSalvar"' + (calc.sai > 0 ? '' : ' disabled') + '>Registrar transferência</button>';
    return h;
  };
  A.transferir = function (d) {
    var rotas = vivos('rotas'), r = (d && d.id && porId('rotas', d.id)) || rotas[0];
    H.abrirFolha('transferir', { membro_id: filtroAtual() || (H.membros()[0] || {}).id, rota_id: r ? r.id : '', qtd: '', bonus: r ? E.bonusRota(r, 'atual', hoje()) : 0, bonusDaRota: r ? r.id : '', data: hoje(), caiu: true });
  };
  A.trBonus = function (d) { st.f.bonus = Number(d.v); APP.render(); };
  A.trCaiu = function () { st.f.caiu = !st.f.caiu; APP.render(); };
  A.trSalvar = function () {
    var f = st.f, r = porId('rotas', f.rota_id); if (!r || !E.valida(f.data)) return;
    var calc = E.calcularTransferencia(f.qtd, r.proporcao, f.bonus); if (!calc.sai) return;
    var de = H.garantirConta(f.membro_id, r.origem_id), para = H.garantirConta(f.membro_id, r.destino_id);
    var po = H.programa(r.origem_id), pd = H.programa(r.destino_id), desc = (po ? po.nome : '') + ' → ' + (pd ? pd.nome : '');
    var ms = S.salvar('movimentos', { id: S.novoId('mv'), conta_id: de.id, data: f.data, tipo: 'debito', pontos: calc.sai, origem: 'transferencia', descricao: 'Para ' + (pd ? pd.nome : ''), atividade: true });
    var mb = S.salvar('movimentos', { id: S.novoId('mv'), conta_id: para.id, data: f.data, tipo: 'credito', pontos: calc.base, origem: 'transferencia', descricao: 'De ' + (po ? po.nome : ''), atividade: true });
    var mbo = null;
    if (calc.bonus && f.caiu) mbo = S.salvar('movimentos', { id: S.novoId('mv'), conta_id: para.id, data: f.data, tipo: 'credito', pontos: calc.bonus, origem: 'bonus_transf', descricao: 'Bônus ' + E.num(f.bonus) + '% ' + desc, atividade: true });
    S.salvar('transferencias', { id: S.novoId('tf'), membro_id: f.membro_id, origem_id: r.origem_id, destino_id: r.destino_id, data: f.data, pontos: calc.sai, proporcao: E.num(r.proporcao) || 1, bonus_pct: E.num(f.bonus), recebido_base: calc.base, recebido_bonus: mbo ? calc.bonus : 0, mov_saida: ms.id, mov_base: mb.id, mov_bonus: mbo ? mbo.id : '' });
    if (E.num(f.bonus) > E.num(r.bonus_max)) S.salvar('rotas', Object.assign({}, r, { bonus_max: E.num(f.bonus) }));
    H.fecharFolha(); H.toast('Transferência registrada · +' + pts(mbo ? calc.total : calc.base) + ' em ' + (pd ? pd.nome : ''));
  };
  A.trBonusCaiu = function (d) {
    var t = porId('transferencias', d.id); if (!t) return;
    var esperado = Math.floor(E.num(t.recebido_base) * E.num(t.bonus_pct) / 100), para = H.garantirConta(t.membro_id, t.destino_id);
    var po = H.programa(t.origem_id), pd = H.programa(t.destino_id);
    var mbo = S.salvar('movimentos', { id: S.novoId('mv'), conta_id: para.id, data: hoje(), tipo: 'credito', pontos: esperado, origem: 'bonus_transf', descricao: 'Bônus ' + E.num(t.bonus_pct) + '% ' + (po ? po.nome : '') + ' → ' + (pd ? pd.nome : ''), atividade: true });
    S.salvar('transferencias', Object.assign({}, t, { recebido_bonus: esperado, mov_bonus: mbo.id }));
    H.toast('+' + pts(esperado) + ' de bônus lançados');
  };
  var telaRotasAnterior = T.rotas;
  T.rotas = function () {
    var h = telaRotasAnterior();
    var hist = vivos('transferencias').sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    var bloco = '<button class="btn lin" data-a="transferir">' + ic('transferir', 18) + ' Registrar uma transferência</button>';
    if (hist.length) {
      bloco += '<span class="lbl">Transferências feitas</span><div class="lista">' + hist.map(function (t) {
        var po = H.programa(t.origem_id), pd = H.programa(t.destino_id), m = H.membro(t.membro_id);
        var pend = E.num(t.bonus_pct) > 0 && !E.num(t.recebido_bonus);
        return '<div class="linha"><span class="meio"><span class="n" style="font-size:14px">' + esc(po ? po.nome : '?') + ' → ' + esc(pd ? pd.nome : '?') + ' · <span class="num">' + pts(t.pontos) + '</span></span><span class="s">' + E.dataBR(t.data) + ' · ' + esc(m ? m.nome : '') + ' · bônus ' + E.num(t.bonus_pct) + '%</span></span>' +
          (pend ? '<button class="btn peq" style="background:var(--verde)" data-a="trBonusCaiu" data-id="' + esc(t.id) + '">Bônus caiu</button>' : '<span class="v num" style="color:var(--verde)">+' + pts(E.num(t.recebido_base) + E.num(t.recebido_bonus)) + '</span>') + '</div>';
      }).join('') + '</div>';
    }
    return h.replace('</main>', bloco + '</main>');
  };
  var telaPotAnterior = T.potencial;
  T.potencial = function () {
    var h = telaPotAnterior(), f = filtroAtual(), t = E.potencialTotal(E.resumo(S.db, hoje()), vivos('rotas'), st.cenario || 'atual', f);
    var resumo = '<section class="cinza" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span style="font-size:13px;color:var(--suave)">Saldo real <b class="num" style="color:var(--tinta)">' + pts(t.real) + '</b><br>Mandando cada saldo pelo melhor caminho</span><b class="num" style="font-size:22px;color:var(--roxo)">' + pts(t.potencial) + '</b></section>';
    return h.replace('<div class="seg"', resumo + '<div class="seg"').replace('</main>', '<button class="btn lin" data-a="transferir">' + ic('transferir', 18) + ' Registrar uma transferência</button></main>');
  };

  // ==================================================================== VOUCHERS / VALE-COMPRAS
  var MOEDAS = [['BRL', 'Real (R$)'], ['USD', 'Dólar americano (US$)'], ['EUR', 'Euro (€)'], ['CAD', 'Dólar canadense (C$)'], ['GBP', 'Libra (£)'], ['ARS', 'Peso argentino'], ['CLP', 'Peso chileno'], ['JPY', 'Iene (¥)'], ['CNY', 'Yuan (¥)']];
  function valorVoucher(v) {
    if (v.tipo === 'pontos') { var p = H.programa(v.programa_id); return pts(v.valor) + ' pts' + (p ? ' ' + p.nome : ''); }
    try { return Number(v.valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: v.moeda || 'BRL' }); } catch (e) { return (v.moeda || '') + ' ' + v.valor; }
  }
  /* Voucher em moeda estrangeira: quanto vale em reais pela cotação do dia (leva 9.7). Usa o saldo, se já teve uso parcial. */
  function emReais(v) {
    if (v.tipo === 'pontos' || !v.moeda || v.moeda === 'BRL' || !H.cotacao) return '';
    var tx = H.cotacao(v.moeda, 'BRL'); if (!tx) { if (H.atualizarCotacoes) H.atualizarCotacoes(false); return ''; }
    var sv = E.saldoVoucher ? E.saldoVoucher(v) : { saldo: E.num(v.valor) }, base = sv.usado ? sv.saldo : E.num(v.valor);
    var c = (S.db.config || []).find(function (x) { return x.id === 'cotacoes'; }), dt = '';
    try { dt = JSON.parse(c.valor).data; } catch (e) {}
    return '≈ ' + (base * tx).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) + (sv.usado ? ' (saldo)' : '') + ' <span style="font-weight:500;color:var(--cinza)">· 1 ' + esc(v.moeda) + ' = R$ ' + tx.toFixed(2).replace('.', ',') + (dt ? ' em ' + E.dataBR(dt) : '') + '</span>';
  }
  H.voucherEmReais = emReais;
  function situacao(v) {
    if (v.situacao === 'usado') return ['usado', '#F1F3F5', '#868E96'];
    if (E.valida(v.validade) && v.validade < hoje()) return ['vencido', '#FFE3E3', '#A51111'];
    if (E.valida(v.validade) && E.diasEntre(hoje(), v.validade) <= 60) return ['vence em ' + E.diasEntre(hoje(), v.validade) + 'd', 'var(--ambar-claro)', 'var(--ambar)'];
    return ['ativo', 'var(--verde-claro)', 'var(--verde)'];
  }
  T.vouchers = function () {
    var f = filtroAtual();
    var lista = vivos('vouchers').filter(function (v) { return !f || v.membro_id === f; }).sort(function (a, b) {
      var ua = a.situacao === 'usado' ? 1 : 0, ub = b.situacao === 'usado' ? 1 : 0; if (ua !== ub) return ua - ub;
      return (a.validade || '9999') < (b.validade || '9999') ? -1 : 1;
    });
    var h = '<main class="tela">' + topo('Vouchers', '<button class="btn peq" data-a="voucherEditar" data-id="">+ Novo</button>') + chipsFiltro();
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Créditos de viagem, vale-compras e vouchers de companhias, em qualquer moeda ou em pontos. A IA também encontra vouchers no seu Gmail (Reservas do Gmail).</p>';
    if (!lista.length) h += '<div class="vazio">' + ic('voucher', 40, '#B9A8F5', 1.5) + '<span>Nenhum voucher guardado.</span></div>';
    lista.forEach(function (v) {
      var s = situacao(v), m = H.membro(v.membro_id), conf = st.revelarCod === v.id;
      h += '<section class="cartao" style="gap:8px;' + (v.situacao === 'usado' ? 'opacity:.6' : '') + '"><div class="topo" style="align-items:flex-start"><div><div style="font-size:15px;font-weight:800">' + esc(v.emissor || 'Voucher') + '</div><div style="font-size:12px;color:var(--cinza)">' + esc(v.descricao || '') + (v.descricao ? ' · ' : '') + esc(m ? m.nome : '') + '</div></div><span class="badge" style="background:' + s[1] + ';color:' + s[2] + '">' + s[0] + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="num" style="font-size:24px;font-weight:800">' + esc(valorVoucher(v)) + (emReais(v) ? '<small style="display:block;font-size:12.5px;font-weight:600;color:var(--suave);letter-spacing:0">' + emReais(v) + '</small>' : '') + '</span><span style="font-size:12px;color:var(--cinza)">' + (v.validade ? 'válido até ' + E.dataBR(v.validade) : 'sem validade') + '</span></div>' +
        (v.codigo ? '<div style="display:flex;align-items:center;gap:8px;background:var(--fundo2);border-radius:12px;padding:8px 10px"><span class="num" style="flex:1;font-size:14px;font-weight:700;letter-spacing:.05em;word-break:break-all">' + (conf ? esc(v.codigo) : '••••••' + esc(String(v.codigo).slice(-3))) + '</span><button class="icone" style="width:34px;height:34px;background:#fff" data-a="voucherVer" data-id="' + esc(v.id) + '" aria-label="Mostrar código">' + ic('olho', 16) + '</button><button class="icone" style="width:34px;height:34px;background:#fff" data-a="copiarTexto" data-v="' + esc(v.codigo) + '" aria-label="Copiar código">' + ic('copiar', 16) + '</button></div>' : '') +
        '<div class="chips">' + (v.link ? '<a class="btn sec peq" href="' + esc(v.link) + '" target="_blank" rel="noopener" style="text-decoration:none">' + ic('abrir', 15) + ' Abrir</a>' : '') +
        '<button class="btn sec peq" data-a="voucherEditar" data-id="' + esc(v.id) + '">' + ic('editar', 15) + ' Editar</button>' + (v.situacao !== 'usado' ? '<button class="btn sec peq" data-a="voucherUsado" data-id="' + esc(v.id) + '">Marcar como usado</button>' : '') + '</div></section>';
    });
    return h + '</main>';
  };
  F.voucher = function () {
    var f = st.f, novo = !f.id, pontos = f.tipo === 'pontos';
    var h = H.cab(novo ? 'Novo voucher' : 'Editar voucher');
    h += '<div class="lado">' + campo('ve', 'Empresa / emissor', inp('ve', 'emissor', f.emissor, 'type="text" maxlength="50" placeholder="ex.: Air Canada"')) + campo('vm', 'De quem', sel('vm', 'membro_id', opMembros(), f.membro_id)) + '</div>';
    h += campo('vd', 'Descrição', inp('vd', 'descricao', f.descricao, 'type="text" maxlength="80" placeholder="ex.: crédito por voo cancelado"'));
    h += '<div class="seg"><button class="' + (!pontos ? 'on' : '') + '" data-a="voucherTipo" data-v="dinheiro">Valor em dinheiro</button><button class="' + (pontos ? 'on' : '') + '" data-a="voucherTipo" data-v="pontos">Em pontos</button></div>';
    h += '<div class="lado">' + campo('vv', pontos ? 'Pontos' : 'Valor', inp('vv', 'valor', f.valor, 'type="number" step="0.01" min="0" inputmode="decimal"')) +
      (pontos ? campo('vp', 'Programa', sel('vp', 'programa_id', opProgs('— escolha —'), f.programa_id)) : campo('vmo', 'Moeda', sel('vmo', 'moeda', MOEDAS, f.moeda || 'BRL'))) + '</div>';
    h += '<div class="lado">' + campo('vc', 'Código / número', inp('vc', 'codigo', f.codigo, 'type="text" maxlength="80" autocapitalize="characters" autocomplete="off"')) + campo('vval', 'Válido até', inp('vval', 'validade', f.validade, 'type="date"')) + '</div>';
    h += campo('vl', 'Link para usar (opcional)', inp('vl', 'link', f.link, 'type="url" placeholder="https://"'));
    h += campo('vo', 'Observações', inp('vo', 'obs', f.obs, 'type="text" maxlength="200" placeholder="ex.: vale só para voos da própria cia"'));
    h += '<button class="btn lin" data-a="voucherSalvar">Salvar voucher</button>';
    if (!novo) h += '<div class="chips"><button class="btn sec peq" data-a="voucherReativar">' + (f.situacao === 'usado' ? 'Voltar para ativo' : 'Marcar como usado') + '</button><button class="btn perigo peq" data-a="voucherExcluir">' + (st.confirmar === f.id ? 'Toque de novo' : 'Excluir') + '</button></div>';
    return h;
  };
  A.voucherEditar = function (d) { var v = d.id ? porId('vouchers', d.id) : null; H.abrirFolha('voucher', v ? Object.assign({}, v) : { emissor: '', membro_id: filtroAtual() || (H.membros()[0] || {}).id, descricao: '', tipo: 'dinheiro', valor: '', moeda: 'BRL', programa_id: '', codigo: '', validade: '', link: '', obs: '', situacao: 'ativo' }); };
  A.voucherTipo = function (d) { st.f.tipo = d.v; APP.render(); };
  A.voucherVer = function (d) { st.revelarCod = st.revelarCod === d.id ? null : d.id; APP.render(); };
  A.voucherUsado = function (d) { var v = porId('vouchers', d.id); if (v) { S.salvar('vouchers', Object.assign({}, v, { situacao: 'usado' })); H.toast('Marcado como usado'); } };
  A.voucherReativar = function () { var v = porId('vouchers', st.f.id); if (v) S.salvar('vouchers', Object.assign({}, v, { situacao: v.situacao === 'usado' ? 'ativo' : 'usado' })); H.fecharFolha(); };
  A.voucherExcluir = function () { if (!confirmar(st.f.id)) return; S.excluir('vouchers', st.f.id); H.fecharFolha(); H.toast('Voucher excluído'); };
  A.voucherSalvar = function () {
    var f = st.f; if (!String(f.emissor || '').trim()) { H.toast('Informe a empresa'); return; }
    if (f.tipo === 'pontos' && !f.programa_id) { H.toast('Escolha o programa'); return; }
    S.salvar('vouchers', { id: f.id || S.novoId('vc'), membro_id: f.membro_id, emissor: String(f.emissor).trim(), programa_id: f.tipo === 'pontos' ? f.programa_id : '', descricao: String(f.descricao || '').trim(), tipo: f.tipo || 'dinheiro',
      valor: E.num(f.valor) || '', moeda: f.tipo === 'pontos' ? 'PTS' : (f.moeda || 'BRL'), codigo: String(f.codigo || '').trim(), validade: E.valida(f.validade) ? f.validade : '', situacao: f.situacao || 'ativo',
      link: /^https?:\/\//.test(f.link || '') ? f.link : '', obs: String(f.obs || '').trim() });
    H.fecharFolha(); H.toast('Voucher salvo');
  };

  // aviso na carteira: vouchers vencendo
  APP.gancho('carteira', function (ctx) {
    var f = ctx.filtro, ativos = vivos('vouchers').filter(function (v) { return v.situacao !== 'usado' && (!f || v.membro_id === f) && !(E.valida(v.validade) && v.validade < hoje()); });
    if (!ativos.length) return '';
    var prox = ativos.filter(function (v) { return E.valida(v.validade); }).sort(function (a, b) { return a.validade < b.validade ? -1 : 1; })[0];
    var urg = prox && E.diasEntre(hoje(), prox.validade) <= 60;
    return '<button class="aviso ' + (urg ? 'ambar' : 'azul') + '" data-a="ir" data-t="vouchers"><span class="tile" style="width:40px;height:40px;background:' + (urg ? 'var(--alerta)' : '#7048E8') + ';color:#fff">' + ic('voucher', 20) + '</span><span style="flex:1"><b style="font-size:14px">' + ativos.length + ' voucher(s) guardado(s)</b><br>' + (prox ? esc(prox.emissor) + ' · ' + esc(valorVoucher(prox)) + ' vence ' + E.dataBR(prox.validade) : 'sem validade cadastrada') + '</span></button>';
  });


  // ==================================================================== PROGRAMAS VINCULADOS (Accor + Qatar, Accor + Azul…)
  APP.gancho('programa', function (ctx) {
    var p = ctx.p, vs = vivos('vinculos').filter(function (v) { return v.programa_id === p.id; });
    var h = '<span class="lbl">Programas vinculados</span>';
    if (!vs.length) h += '<p style="margin:0;font-size:12px;color:var(--cinza);line-height:1.5">Se você ligou este programa a outro (ex.: Accor com Qatar ou Azul), cada estadia pontua nos dois. Cadastre aqui.</p>';
    vs.forEach(function (v) {
      var pa = H.programa(v.parceiro_id), m = H.membro(v.membro_id);
      h += '<button class="linha" data-a="vinculoEditar" data-id="' + esc(v.id) + '">' + (pa ? H.tile(pa, 36, 10) : '') + '<span class="meio"><span class="n" style="font-size:14px">' + esc(pa ? pa.nome : '?') + ' · ' + esc(m ? m.nome : '') + '</span><span class="s">' + String(E.num(v.pts_por_10)).replace('.', ',') + ' pts a cada 10 ' + esc(v.moeda || 'EUR') + (v.desde ? ' · desde ' + E.dataBR(v.desde) : '') + '</span></span><span class="badge" style="background:' + (E.bool(v.ativo) ? 'var(--verde-claro);color:var(--verde)' : '#F1F3F5;color:#868E96') + '">' + (E.bool(v.ativo) ? 'vinculado' : 'desligado') + '</span></button>';
    });
    return h + '<button class="btn sec peq" style="align-self:flex-start" data-a="vinculoEditar" data-id="" data-p="' + esc(p.id) + '">+ Vincular a outro programa</button>';
  });
  F.vinculo = function () {
    var f = st.f, novo = !f.id, p = H.programa(f.programa_id);
    var h = H.cab(novo ? 'Vincular programas' : 'Editar vínculo');
    h += '<p style="margin:0;font-size:13px;color:var(--suave)">Quando pontuar em <b>' + esc(p ? p.nome : '') + '</b>, também ganha em:</p>';
    h += '<div class="lado">' + campo('lp', 'Programa parceiro', sel('lp', 'parceiro_id', opProgs('— escolha —').filter(function (o) { return o[0] !== f.programa_id; }), f.parceiro_id)) + campo('lm', 'Conta de quem', sel('lm', 'membro_id', opMembros(), f.membro_id)) + '</div>';
    h += '<div class="lado">' + campo('lq', 'Pontos no parceiro a cada 10', inp('lq', 'pts_por_10', f.pts_por_10, 'type="number" step="0.1" min="0" inputmode="decimal" placeholder="confira no site"')) + campo('lmo', 'Moeda', sel('lmo', 'moeda', [['EUR', 'Euro'], ['USD', 'Dólar'], ['BRL', 'Real']], f.moeda || 'EUR')) + '</div>';
    h += campo('ld', 'Vinculado desde', inp('ld', 'desde', f.desde, 'type="date"'));
    h += '<div class="trava"><span>Vínculo ativo<small>Desligue se desfizer a ligação entre as contas</small></span>' + sw('vinculoAtivo', E.bool(f.ativo), 'Vínculo ativo') + '</div>';
    h += '<button class="btn lin" data-a="vinculoSalvar">Salvar</button>';
    if (!novo) h += '<button class="btn perigo lin" data-a="vinculoExcluir">' + (st.confirmar === f.id ? 'Toque de novo para excluir' : 'Excluir vínculo') + '</button>';
    return h;
  };
  A.vinculoEditar = function (d) {
    var v = d.id ? porId('vinculos', d.id) : null;
    H.abrirFolha('vinculo', v ? Object.assign({}, v) : { programa_id: d.p, parceiro_id: '', membro_id: filtroAtual() || (H.membros()[0] || {}).id, pts_por_10: '', moeda: 'EUR', desde: hoje(), ativo: true });
  };
  A.vinculoAtivo = function () { st.f.ativo = !E.bool(st.f.ativo); APP.render(); };
  A.vinculoSalvar = function () {
    var f = st.f; if (!f.parceiro_id) { H.toast('Escolha o programa parceiro'); return; }
    S.salvar('vinculos', { id: f.id || S.novoId('vn'), membro_id: f.membro_id, programa_id: f.programa_id, parceiro_id: f.parceiro_id, pts_por_10: E.num(f.pts_por_10) || '', moeda: f.moeda || 'EUR', ativo: E.bool(f.ativo), desde: E.valida(f.desde) ? f.desde : '', obs: f.obs || '' });
    H.fecharFolha(); H.toast('Vínculo salvo');
  };
  A.vinculoExcluir = function () { if (!confirmar(st.f.id)) return; S.excluir('vinculos', st.f.id); H.fecharFolha(); };

  // previsão da reserva também no parceiro
  var folhaReservaAnterior = F.reserva;
  F.reserva = function () {
    var html = folhaReservaAnterior(), f = st.f, p = H.programa(f.programa_id);
    var vs = E.vinculosAtivos(S.db.vinculos, f.membro_id, f.programa_id, f.checkout || hoje());
    if (!vs.length || !p) return html;
    var bloco = '<section style="background:var(--fundo2);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:6px"><span class="lbl">Também pontua (programas vinculados)</span>' + vs.map(function (v) {
      var pa = H.programa(v.parceiro_id), n = E.previsaoParceiro(f, p, v);
      return '<div style="display:flex;justify-content:space-between;align-items:center;font-size:14px"><span style="display:flex;gap:8px;align-items:center">' + (pa ? H.tile(pa, 28, 9) : '') + esc(pa ? pa.nome : '?') + '</span><b class="num">' + (E.num(v.pts_por_10) ? '+' + pts(n) + ' pts' : 'informe a regra no vínculo') + '</b></div>';
    }).join('') + '</section>';
    var alvo = '<span style="font-size:11px;color:var(--cinza);line-height:1.5">A Accor pontua';
    return html.indexOf(alvo) >= 0 ? html.replace(alvo, bloco + alvo) : html.replace('<button class="btn lin" data-a="reservaSalvar"', bloco + '<button class="btn lin" data-a="reservaSalvar"');
  };
  // crédito: lança também no parceiro
  var reservaCreditarAnterior = A.reservaCreditar;
  A.reservaCreditar = function (d) {
    reservaCreditarAnterior(d);
    var r = porId('reservas', d.id), p = r && H.programa(r.programa_id); if (!r || !p) return;
    E.vinculosAtivos(S.db.vinculos, r.membro_id, r.programa_id, r.checkout).forEach(function (v) { st.f['parc_' + v.id] = String(E.previsaoParceiro(r, p, v) || ''); });
    APP.render();
  };
  var folhaCreditarAnterior = F.creditar;
  F.creditar = function () {
    var html = folhaCreditarAnterior(), f = st.f, r = porId('reservas', f.reserva_id);
    var vs = r ? E.vinculosAtivos(S.db.vinculos, r.membro_id, r.programa_id, r.checkout) : [];
    if (!vs.length) return html;
    var bloco = vs.map(function (v) { var pa = H.programa(v.parceiro_id); return campo('pc_' + v.id, 'Também caiu em ' + esc(pa ? pa.nome : '?') + ' (vínculo)', '<input id="pc_' + esc(v.id) + '" inputmode="numeric" data-f="parc_' + esc(v.id) + '" value="' + esc(f['parc_' + v.id] || '') + '" placeholder="0">'); }).join('');
    return html.replace('<div class="trava"><span>Somar aos pontos de status', bloco + '<div class="trava"><span>Somar aos pontos de status');
  };
  var creditarSalvarAnterior = A.creditarSalvar;
  A.creditarSalvar = function () {
    var f = Object.assign({}, st.f), r = porId('reservas', f.reserva_id);
    var antes = S.db.movimentos.length;
    creditarSalvarAnterior();
    if (!r || S.db.movimentos.length === antes) return;   // crédito principal não foi lançado
    var n = 0;
    E.vinculosAtivos(S.db.vinculos, r.membro_id, r.programa_id, r.checkout).forEach(function (v) {
      var q = Number(String(f['parc_' + v.id] || '').replace(/\D/g, ''));
      if (!(q > 0)) return;
      var c = H.garantirConta(v.membro_id, v.parceiro_id), p = H.programa(r.programa_id);
      S.salvar('movimentos', { id: S.novoId('mv'), conta_id: c.id, data: f.data, tipo: 'credito', pontos: q, origem: 'parceiro', descricao: 'Estadia ' + (r.hotel || '') + ' (vínculo ' + (p ? p.nome : '') + ')', atividade: true });
      n++;
    });
    if (n) H.toast('Crédito lançado também em ' + n + ' programa(s) vinculado(s)');
  };

  // ==================================================================== MAIS
  APP.gancho('mais', function () {
    var c = E.custoMilheiro(S.db, hoje());
    return item('vouchers', 'voucher', 'var(--roxo-claro)', 'var(--roxo)', 'Vouchers e vale-compras', vivos('vouchers').filter(function (v) { return v.situacao !== 'usado'; }).length + ' ativo(s)') +
      item('clubes', 'clube', 'var(--rosa-claro)', 'var(--rosa)', 'Clubes', vivos('clubes').filter(function (k) { return E.bool(k.ativo); }).length + ' ativo(s) · crédito automático') +
      item('custo', 'custo', 'var(--ambar-claro)', 'var(--ambar)', 'Custo do milheiro', c.porMilheiro != null ? brl(c.porMilheiro) + ' por 1.000 pts' : 'cadastre anuidades e clubes');
  });
})();
