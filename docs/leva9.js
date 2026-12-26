/* Minhas Milhas — leva 9: planos de viagem guardados e acompanhados (oportunidades no app e no e-mail),
   histórico das consultas pagas e busca de assentos com milhas (seats.aero, opcional). */
(function () {
  'use strict';
  var APP = window.MMApp, E = window.MMEngine, S = window.MMStore, H = APP.H;
  var st = APP.st, A = APP.A, T = APP.TELAS;
  var ic = H.ic, esc = H.esc, pts = H.pts, hoje = H.hoje;

  function porId(t, id) { return (S.db[t] || []).find(function (x) { return x.id === id; }); }
  function admin() { return S.meta.papel !== 'membro'; }
  function json(v, padrao) { if (v && typeof v === 'object') return v; try { return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function campo(id, rot, html) { return '<div class="campo"><label class="lbl" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
  var CABINES = [['economica', 'Econômica'], ['premium', 'Premium'], ['executiva', 'Executiva'], ['primeira', 'Primeira']];
  function nomeCabine(c) { var x = CABINES.find(function (k) { return k[0] === c; }); return x ? x[1] : c; }

  // ==================================================================== planos antigos (guardados em Config) → aba Planos_Viagem
  function migrarPlanosAntigos() {
    var c = porId('config', 'viagens_ia'); if (!c || !E.vivo(c) || !admin()) return;
    var l = json(c.valor, []) || []; if (!l.length) return;
    l.forEach(function (p) {
      if (porId('planos', p.id)) return;
      S.salvar('planos', { id: p.id, pedido: p.pedido, origem: p.origem || '', quando: p.quando || '', pessoas: Number(p.pessoas) || 1, classes: (p.classes || []).join(','), data: p.data || hoje(),
        resultado: JSON.stringify(p.resultado || {}), acompanhar: true, palavras: '', iata_origem: '', iata_destino: '', janela_ini: '', janela_fim: '', cabine: 'executiva', milhas_max: '', award: '', award_em: '' });
    });
    S.salvar('config', { id: 'viagens_ia', valor: '[]' });
  }

  // ==================================================================== pesquisa enviada (evita pedir de novo e pagar duas vezes)
  var CH_PEND = 'mm_vg_pendente';
  function pendente() {
    var p = json(localStorage.getItem(CH_PEND), null); if (!p || !p.id) return null;
    if (porId('planos', p.id)) { localStorage.removeItem(CH_PEND); return null; }           // já chegou
    if (Date.now() - p.em > 20 * 60000) { localStorage.removeItem(CH_PEND); return null; }    // passou muito tempo
    return p;
  }
  H.vgPendente = pendente;
  H.vgMarcarPendente = function (id, pedido) {
    try { if (id) localStorage.setItem(CH_PEND, JSON.stringify({ id: id, pedido: String(pedido || '').slice(0, 80), em: Date.now() })); else localStorage.removeItem(CH_PEND); } catch (e) {}
  };

  // ==================================================================== uso da IA paga (histórico)
  function carregarUso(forcar) {
    if (!admin() || S.meta.modo === 'local' || (st.iaUso && !forcar) || st.iaUsoCarregando) return;
    st.iaUsoCarregando = true;
    S.ia('ia_uso', {}).then(function (r) { st.iaUso = r; st.iaUsoCarregando = false; APP.render(); }).catch(function () { st.iaUsoCarregando = false; });
  }
  var NOMES_ACAO = { ia_viagem: 'Planejar viagem', ia_promocoes: 'Promoções', ia_noticias: 'Novidades (ampla)', ia_salas: 'Salas VIP', ia_loja: 'Regra da loja', ia_rotas: 'Caminhos', automatica: 'Automática' };
  function blocoUso() {
    var u = st.iaUso; if (!u) return '';
    var c = u.claude || {}, h = '';
    var falhas = (u.log || []).filter(function (x) { return x.provedor === 'claude' && !x.ok; }).length;
    h += '<details class="sanfona" data-sanfona="iaUso"><summary><span class="sf-t">' + ic('ia', 16) + ' Consultas com IA</span><span class="sf-r">' + (c.ativo ? 'Claude: ' + c.usado + ' de ' + c.limite + ' no mês' : 'só Gemini (grátis)') + '</span></summary><div class="sf-c">';
    h += '<span style="font-size:12px;color:var(--cinza);line-height:1.5">A pesquisa da viagem usa o Claude (pago). Cada consulta conta uma vez, mesmo quando a resposta vem em partes. Se der erro <b>antes</b> de o Claude responder, não conta.' + (falhas ? ' Consultas que falharam depois da resposta aparecem aqui como “não deu certo”.' : '') + '</span>';
    if ((u.log || []).length) h += '<div class="lista">' + u.log.slice(0, 15).map(function (x) {
      var d = new Date(x.em), quando = isNaN(d) ? '' : d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      return '<div class="linha" style="padding:6px 0"><span class="meio"><span class="n" style="font-size:13px">' + esc(NOMES_ACAO[x.acao] || x.acao) + ' · ' + (x.provedor === 'claude' ? 'Claude (pago)' : 'Gemini') + '</span><span class="s">' + quando + (x.msg ? ' · ' + esc(x.msg) : '') + '</span></span>' +
        '<span class="badge" style="background:' + (x.ok ? 'var(--verde-claro);color:var(--verde)' : '#FFE3E3;color:#A51111') + '">' + (x.ok ? 'ok' : 'não deu certo') + '</span></div>';
    }).join('') + '</div>';
    else h += '<span style="font-size:12px;color:var(--cinza)">Nenhuma consulta registrada ainda (o histórico começa nesta versão).</span>';
    return h + '</div></details>';
  }

  H.topoPlano = function () {
    migrarPlanosAntigos(); carregarUso(false);
    var h = '', p = pendente();
    if (p) {
      var min = Math.max(1, Math.round((Date.now() - p.em) / 60000));
      h += '<div class="aviso ambar" style="padding:10px 12px;flex-direction:column;align-items:flex-start;gap:6px"><span><b>Pesquisa enviada há ' + min + ' min</b>' + (p.pedido ? ' (“' + esc(p.pedido) + '”)' : '') + '. Se a conexão caiu, o servidor guarda o plano quando terminar — ele aparece aqui sozinho. Não precisa pedir de novo.</span>' +
        '<div class="chips"><button class="btn sec peq" data-a="vgAtualizar">Atualizar agora</button><button class="btn sec peq" data-a="vgDescartar">Dispensar aviso</button></div></div>';
    }
    if (st.vgConfirmaDeNovo) h += '<div class="aviso ambar" style="padding:8px 12px"><span>Toque em <b>Pesquisar</b> de novo para mandar outra consulta (conta mais uma no Claude).</span></div>';
    return h + blocoUso();
  };
  A.vgAtualizar = function () { Promise.resolve(S.sync && S.sync()).then(function () { var p = pendente(); if (!p) { var l = H.planosViagem(); if (l[0]) st.vgSel = l[0].id; } APP.render(); H.toast(p ? 'Ainda não chegou' : 'Plano atualizado'); }); carregarUso(true); };
  A.vgDescartar = function () { H.vgMarcarPendente(null); st.vgConfirmaDeNovo = false; APP.render(); };

  // ==================================================================== acompanhar o plano: oportunidades
  function noticias() { var c = porId('config', 'noticias_ia'); return ((c && E.vivo(c) && json(c.valor, {})) || {}).itens || []; }
  function oportunidades(p) { return E.oportunidadesPlano(porId('planos', p.id) || p, { noticias: noticias(), promocoes: S.db.promocoes || [], programas: S.db.programas || [], hoje: hoje() }); }
  H.oportunidadesPlano = oportunidades;

  H.extraPlano = function (p0) {
    var p = porId('planos', p0.id); if (!p) return '';
    var on = E.bool(p.acompanhar), o = oportunidades(p), ro = admin() ? '' : ' disabled';
    var h = '<section class="cartao" style="gap:10px"><div class="trava" style="padding:0;background:none"><span><b>Acompanhar esta viagem</b><small>O app e o e-mail das 7h avisam quando aparecer promoção, notícia ou assento com milhas para ela</small></span>' +
      '<button class="sw ' + (on ? 'on' : '') + '" data-a="planoAcompanhar" data-id="' + esc(p.id) + '" aria-label="Acompanhar esta viagem" aria-pressed="' + on + '"' + ro + '><i></i></button></div>';
    if (on) {
      h += campo('plw_' + p.id, 'Palavras para as notícias (separe por vírgula)', '<input id="plw_' + esc(p.id) + '" data-pl="palavras" data-id="' + esc(p.id) + '" maxlength="200" value="' + esc(p.palavras || '') + '" placeholder="China, Pequim, Xangai, Doha"' + ro + '>');
      h += '<details class="sanfona" data-sanfona="plRota_' + esc(p.id) + '"' + (!p.iata_origem || !p.iata_destino ? ' open' : '') + '><summary><span class="sf-t">Rota para buscar assentos</span><span class="sf-r">' + (p.iata_origem && p.iata_destino ? esc(p.iata_origem) + ' → ' + esc(p.iata_destino) + ' · ' + esc(nomeCabine(p.cabine || 'executiva')) : 'preencher') + '</span></summary><div class="sf-c">' +
        '<div class="lado">' + campo('plo_' + p.id, 'Saída (IATA)', '<input id="plo_' + esc(p.id) + '" data-pl="iata_origem" data-id="' + esc(p.id) + '" maxlength="3" value="' + esc(p.iata_origem || '') + '" placeholder="GRU" style="text-transform:uppercase"' + ro + '>') +
        campo('pld_' + p.id, 'Destino (IATA, vírgula)', '<input id="pld_' + esc(p.id) + '" data-pl="iata_destino" data-id="' + esc(p.id) + '" maxlength="23" value="' + esc(p.iata_destino || '') + '" placeholder="PEK,PVG" style="text-transform:uppercase"' + ro + '>') + '</div>' +
        '<div class="lado">' + campo('pli_' + p.id, 'A partir de', '<input type="date" id="pli_' + esc(p.id) + '" data-pl="janela_ini" data-id="' + esc(p.id) + '" value="' + esc(p.janela_ini || '') + '"' + ro + '>') +
        campo('plf_' + p.id, 'Até', '<input type="date" id="plf_' + esc(p.id) + '" data-pl="janela_fim" data-id="' + esc(p.id) + '" value="' + esc(p.janela_fim || '') + '"' + ro + '>') + '</div>' +
        '<div class="lado">' + campo('plc_' + p.id, 'Classe', '<select id="plc_' + esc(p.id) + '" data-pl="cabine" data-id="' + esc(p.id) + '"' + ro + '>' + CABINES.map(function (c) { return '<option value="' + c[0] + '"' + ((p.cabine || 'executiva') === c[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select>') +
        campo('plm_' + p.id, 'Avisar até (milhas por pessoa)', '<input id="plm_' + esc(p.id) + '" data-pl="milhas_max" data-id="' + esc(p.id) + '" inputmode="numeric" maxlength="9" value="' + esc(p.milhas_max ? pts(p.milhas_max) : '') + '" placeholder="qualquer valor"' + ro + '>') + '</div>' +
        '</div></details>';
    }
    // oportunidades
    if (o.total) {
      h += '<div style="font-size:13px;font-weight:800;color:#5F3DC4">' + ic('estrela', 15, '#5F3DC4') + ' ' + o.total + ' oportunidade(s) agora</div>';
      o.awards.forEach(function (a) { h += linhaAward(a, Number(p.pessoas) || 1); });
      o.promocoes.forEach(function (pr) { h += '<div class="linha" style="padding:6px 0"><span class="meio"><span class="n" style="font-size:13px">' + ic('transferir', 14) + ' ' + esc(pr.origem) + ' → ' + esc(pr.destino) + ' <b>+' + E.num(pr.bonus_pct) + '%</b></span><span class="s">' + (pr.fim ? 'até ' + E.dataBR(pr.fim) : 'em vigor') + (pr.condicao ? ' · ' + esc(String(pr.condicao).slice(0, 90)) : '') + '</span></span></div>'; });
      o.noticias.forEach(function (n) { h += '<div class="linha" style="padding:6px 0"><span class="meio"><span class="n" style="font-size:13px">' + (n.fonte ? '<a href="' + esc(n.fonte) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(n.titulo) + '</a>' : esc(n.titulo)) + '</span><span class="s">' + (n.data ? E.dataBR(n.data) + ' · ' : '') + esc(String(n.resumo || '').slice(0, 120)) + '</span></span></div>'; });
    } else if (on) h += '<span style="font-size:12px;color:var(--cinza)">Nada novo por enquanto. O app confere as notícias e promoções todo dia' + (st.iaUso && st.iaUso.seats ? ' e os assentos com milhas às 7h' : '') + '.</span>';
    if (on && p.iata_origem && p.iata_destino) {
      h += '<div class="chips"><button class="btn sec peq" data-a="planoAward" data-id="' + esc(p.id) + '"' + (st.awardBuscando ? ' disabled' : '') + '>' + ic('busca', 15) + (st.awardBuscando === p.id ? ' Buscando assentos…' : ' Buscar assentos agora') + '</button>' +
        '<button class="btn sec peq" data-a="awardDoPlano" data-id="' + esc(p.id) + '">Abrir na busca de assentos</button></div>';
      if (p.award_em) h += '<span style="font-size:11px;color:var(--cinza)">Assentos conferidos em ' + E.dataBR(String(p.award_em).slice(0, 10)) + '.</span>';
    }
    return h + '</section>';
  };
  function linhaAward(a, pessoas) {
    var prog = E.casarPrograma(a.programa, H.programas()), res = E.resumo(S.db, hoje()), v = prog ? E.viabilidadeEmissao(E.num(a.milhas) * pessoas, prog.id, res, (S.db.rotas || []).filter(E.vivo), '') : null;
    var cor = !v ? 'var(--cinza)' : v.daSoComSaldo ? '#2B8A3E' : v.da ? '#B26B00' : '#C92A2A';
    return '<div class="linha" style="padding:7px 0;gap:10px">' + (prog ? H.tile(prog, 32, 9) : '<div class="tile" style="width:32px;height:32px;background:var(--fundo2)">' + ic('aviao', 16) + '</div>') +
      '<span class="meio"><span class="n" style="font-size:13.5px">' + esc(a.origem || '') + ' → ' + esc(a.destino || '') + ' · ' + E.dataBR(a.data) + '</span><span class="s">' + esc(a.programa) + ' · ' + esc(nomeCabine(a.cabine)) + (a.cias ? ' · ' + esc(a.cias) : '') + (a.direto ? ' · direto' : '') + (a.assentos ? ' · ' + a.assentos + ' assento(s)' : '') +
      (v ? ' · <b style="color:' + cor + '">' + (v.daSoComSaldo ? 'dá com o saldo' : v.da ? 'dá transferindo' : 'faltam ' + pts(v.falta)) + '</b>' : '') + '</span></span>' +
      '<span class="v num" style="text-align:right">' + pts(a.milhas) + '<small style="display:block;font-size:10.5px;font-weight:600;color:var(--cinza)">por pessoa</small></span></div>';
  }
  A.planoAcompanhar = function (d) { var p = porId('planos', d.id); if (!p) return; S.salvar('planos', Object.assign({}, p, { acompanhar: !E.bool(p.acompanhar) })); APP.render(); };
  document.getElementById('app').addEventListener('change', function (e) {
    var t = e.target, k = t.dataset && t.dataset.pl; if (!k) return;
    e.stopImmediatePropagation();
    var p = porId('planos', t.dataset.id); if (!p) return;
    var v = String(t.value || '').trim();
    if (k === 'iata_origem') v = v.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    if (k === 'iata_destino') v = v.toUpperCase().split(/[^A-Z]+/).filter(function (x) { return x.length === 3; }).slice(0, 4).join(',');
    if (k === 'milhas_max') v = H.soDigitos(v) ? Number(H.soDigitos(v)) : '';
    if ((k === 'janela_ini' || k === 'janela_fim') && v && !E.valida(v)) { H.toast('Data inválida'); return; }
    if (String(p[k] == null ? '' : p[k]) === String(v)) return;
    var mud = {}; mud[k] = v; S.salvar('planos', Object.assign({}, p, mud)); H.toast('Salvo');
    if (k !== 'palavras') APP.render();
  }, true);
  A.planoAward = function (d) {
    var p = porId('planos', d.id); if (!p) return;
    st.awardBuscando = p.id; APP.render();
    var pronto = function () { st.awardBuscando = false; };
    // grava antes no servidor o que foi digitado (o servidor lê o plano da planilha)
    Promise.resolve(S.sync && S.sync()).then(function () { return S.ia('award_plano', { id: p.id }); }).then(function (r) {
      pronto(); if (r.plano) S.salvar('planos', r.plano);
      APP.render(); H.toast((r.itens || []).length ? (r.itens.length + ' opção(ões) de assento encontradas') : 'Nenhum assento com milhas nessa rota e período');
    }).catch(function (e) { pronto(); APP.render(); if (e.codigo === 'sem_seats') { st.tela = 'award'; APP.render(); } H.toast(e.message || 'Falha ao buscar assentos'); });
  };
  A.awardDoPlano = function (d) {
    var p = porId('planos', d.id); if (!p) return;
    st.aw = { origem: p.iata_origem || '', destino: p.iata_destino || '', ini: p.janela_ini || '', fim: p.janela_fim || '', cabines: {}, programas: {} };
    st.aw.cabines[p.cabine || 'executiva'] = true;
    APP.A.ir({ t: 'award' });
  };

  // carteira: avisa oportunidades
  APP.gancho('carteira', function () {
    if (!admin()) return '';
    var l = (S.db.planos || []).filter(function (p) { return E.vivo(p) && E.bool(p.acompanhar); }).map(function (p) { return { p: p, o: oportunidades(p) }; }).filter(function (x) { return x.o.total; });
    if (!l.length) return '';
    var x = l[0];
    return '<button class="aviso azul" data-a="planoVer" data-id="' + esc(x.p.id) + '" style="text-align:left"><span class="tag" style="background:#5F3DC4">' + ic('aviao', 14, '#fff', 2) + '</span><span><b>Oportunidade para ' + (l.length > 1 ? l.length + ' viagens' : '“' + esc(String(x.p.pedido).slice(0, 40)) + '”') + '</b>: ' +
      [x.o.awards.length ? x.o.awards.length + ' assento(s) com milhas' : '', x.o.promocoes.length ? x.o.promocoes.length + ' promoção(ões)' : '', x.o.noticias.length ? x.o.noticias.length + ' notícia(s)' : ''].filter(Boolean).join(', ') + '</span></button>';
  });
  A.planoVer = function (d) { st.vgSel = d.id; APP.A.ir({ t: 'viagens' }); };

  // ==================================================================== ASSENTOS COM MILHAS
  var PROGRAMAS_SEATS = [['smiles', 'Smiles'], ['azul', 'TudoAzul'], ['american', 'AAdvantage'], ['qatar', 'Qatar'], ['flyingblue', 'Flying Blue'], ['aeroplan', 'Aeroplan'], ['united', 'United'], ['lifemiles', 'LifeMiles'], ['emirates', 'Emirates'], ['turkish', 'Turkish'], ['alaska', 'Alaska'], ['virginatlantic', 'Virgin Atlantic']];
  var SITES = [['Smiles', 'https://www.smiles.com.br/'], ['LATAM Pass', 'https://latampass.latam.com/pt_br/'], ['TudoAzul', 'https://www.voeazul.com.br/br/pt/programa-fidelidade'], ['AAdvantage', 'https://www.aa.com/'],
    ['Qatar Privilege Club', 'https://www.qatarairways.com/pt-br/Privilege-Club.html'], ['Flying Blue', 'https://www.flyingblue.com/'], ['Iberia (Avios)', 'https://www.iberia.com/'], ['seats.aero (todos)', 'https://seats.aero/search']];
  function aw() { if (!st.aw) st.aw = { origem: 'GRU', destino: '', ini: '', fim: '', cabines: { executiva: true }, programas: {} }; return st.aw; }
  T.award = function () {
    carregarUso(false);
    var f = aw(), r = st.awRes, semChave = st.iaUso && !st.iaUso.seats;
    var h = '<main class="tela"><div class="topo"><h1>Assentos com milhas</h1>' + H.indicadorSync() + '</div>';
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Procura <b>disponibilidade real</b> de passagens com milhas (dia a dia, por programa e classe) e mostra se você consegue emitir com o que tem ou transferindo.</p>';
    if (semChave || st.awSemChave) h += ajudaSeats();
    h += '<section class="cartao" style="gap:10px"><div class="lado">' + campo('awO', 'Saindo de (IATA)', '<input id="awO" data-aw="origem" maxlength="3" value="' + esc(f.origem) + '" placeholder="GRU" style="text-transform:uppercase">') +
      campo('awD', 'Para (IATA, vírgula)', '<input id="awD" data-aw="destino" maxlength="23" value="' + esc(f.destino) + '" placeholder="PEK,PVG" style="text-transform:uppercase">') + '</div>' +
      '<div class="lado">' + campo('awI', 'De', '<input type="date" id="awI" data-aw="ini" value="' + esc(f.ini) + '">') + campo('awF', 'Até', '<input type="date" id="awF" data-aw="fim" value="' + esc(f.fim) + '">') + '</div>' +
      '<div class="campo"><span class="lbl">Classe</span><div class="chips">' + CABINES.map(function (c) { return '<button class="chip ' + (f.cabines[c[0]] ? 'on' : '') + '" data-a="awCabine" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="campo"><span class="lbl">Programas (nenhum = todos)</span><div class="chips">' + PROGRAMAS_SEATS.map(function (p) { return '<button class="chip ' + (f.programas[p[0]] ? 'on' : '') + '" data-a="awProg" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
      '<button class="btn lin" data-a="awBuscar"' + (st.awBuscando ? ' disabled' : '') + '>' + ic('busca', 17, '#fff') + (st.awBuscando ? ' Buscando…' : ' Buscar assentos') + '</button></section>';
    if (r) h += resultadoAward(r);
    h += '<details class="sanfona" data-sanfona="awSites"><summary><span class="sf-t">Buscar direto nos sites</span><span class="sf-r">LATAM Pass e outros</span></summary><div class="sf-c"><span style="font-size:12px;color:var(--cinza)">O LATAM Pass não está na busca automática: confira no site.</span><div class="chips">' +
      SITES.map(function (x) { return '<a class="btn sec peq" href="' + esc(x[1]) + '" target="_blank" rel="noopener">' + ic('abrir', 13) + ' ' + esc(x[0]) + '</a>'; }).join('') + '</div></div></details>';
    return h + '</main>';
  };
  function ajudaSeats() {
    return '<div class="aviso azul" style="padding:12px;flex-direction:column;align-items:flex-start;gap:6px"><b>Ligar a busca automática</b><span style="font-size:12.5px;line-height:1.55">A busca usa o <b>seats.aero</b>, que acompanha a disponibilidade de Smiles, TudoAzul, AAdvantage, Qatar, Flying Blue, Aeroplan e outros. Precisa da assinatura <b>Pro</b> (uso pessoal, até 1.000 buscas por dia).<br>' +
      '1. Assine o Pro em seats.aero e gere a chave em <b>Settings › API</b> (começa com <code>pro_</code>).<br>2. No Apps Script: <b>Configurações do projeto › Propriedades do script</b> › adicionar <code>SEATS_AERO_KEY</code> com a chave.<br>Depois disso, a busca funciona aqui e os planos acompanhados são conferidos todo dia às 7h.</span>' +
      '<a class="btn sec peq" href="https://seats.aero/" target="_blank" rel="noopener">' + ic('abrir', 13) + ' Abrir seats.aero</a></div>';
  }
  function resultadoAward(r) {
    var itens = r.itens || [], pessoas = 1;
    if (!itens.length) return '<div class="vazio"><span>Nenhum assento com milhas encontrado para ' + esc(r.origem) + ' → ' + esc(r.destino) + ' nesse período. Tente outras datas ou aeroportos.</span></div>';
    // melhor preço por programa e classe
    var melhor = {}; itens.forEach(function (a) { var k = a.programa + '|' + a.cabine; if (!melhor[k] || a.milhas < melhor[k].milhas) melhor[k] = a; });
    var top = Object.keys(melhor).map(function (k) { return melhor[k]; }).sort(function (a, b) { return a.milhas - b.milhas; });
    var h = '<section class="cartao" style="gap:4px"><div style="font-size:14px;font-weight:800">Melhor preço por programa</div>' + top.slice(0, 8).map(function (a) { return linhaAward(a, pessoas); }).join('') + '</section>';
    var filtroDia = st.awDia || '';
    var dias = {}; itens.forEach(function (a) { dias[a.data] = 1; });
    h += '<section class="cartao" style="gap:4px"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:14px">Todas as datas (' + itens.length + ')</b><span style="font-size:11px;color:var(--cinza)">' + esc(r.origem) + ' → ' + esc(r.destino) + '</span></div>' +
      itens.slice(0, st.awMais ? 200 : 30).map(function (a) { return linhaAward(a, pessoas); }).join('') +
      (itens.length > 30 && !st.awMais ? '<button class="btn sec peq" data-a="awMais">Ver todas</button>' : '') + '</section>';
    h += '<p style="margin:0;font-size:11.5px;color:var(--cinza);line-height:1.5">Disponibilidade guardada pelo seats.aero (pode ter mudado). Taxas e conexões: confira no site do programa antes de transferir pontos.</p>';
    return h;
  }
  document.getElementById('app').addEventListener('input', function (e) { var k = e.target.dataset && e.target.dataset.aw; if (k) { e.stopImmediatePropagation(); aw()[k] = e.target.value; } }, true);
  document.getElementById('app').addEventListener('change', function (e) { if (e.target.dataset && e.target.dataset.aw) e.stopImmediatePropagation(); }, true);
  A.awCabine = function (d) { var f = aw(); f.cabines[d.v] = !f.cabines[d.v]; APP.render(); };
  A.awProg = function (d) { var f = aw(); f.programas[d.v] = !f.programas[d.v]; APP.render(); };
  A.awMais = function () { st.awMais = true; APP.render(); };
  A.awBuscar = function () {
    var f = aw(), o = String(f.origem || '').toUpperCase().replace(/[^A-Z]/g, ''), dsts = String(f.destino || '').toUpperCase().split(/[^A-Z]+/).filter(function (x) { return x.length === 3; });
    if (o.length !== 3 || !dsts.length) { H.toast('Informe os aeroportos (ex.: GRU e PEK)'); return; }
    if (f.ini && f.fim && f.fim < f.ini) { H.toast('A data final é antes da inicial'); return; }
    var cab = CABINES.map(function (c) { return c[0]; }).filter(function (c) { return f.cabines[c]; });
    st.awBuscando = true; st.awMais = false; APP.render();
    S.ia('award_busca', { origem: o, destino: dsts.join(','), ini: f.ini, fim: f.fim, cabines: cab, programas: Object.keys(f.programas).filter(function (k) { return f.programas[k]; }) }).then(function (r) {
      st.awBuscando = false; st.awSemChave = false; st.awRes = r; APP.render();
      H.toast((r.itens || []).length + ' opção(ões) encontradas');
    }).catch(function (e) {
      st.awBuscando = false; if (e.codigo === 'sem_seats') st.awSemChave = true; APP.render();
      H.toast(e.message || 'Falha na busca');
    });
  };
  APP.gancho('mais', function () {
    return '<button class="linha" data-a="ir" data-t="award"><div class="tile" style="width:40px;height:40px;background:var(--azul-claro);color:var(--azul)">' + ic('busca', 20) + '</div><span class="meio"><span class="n">Assentos com milhas</span><span class="s">disponibilidade por data, programa e classe</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>';
  });

  // ==================================================================== JANELAS EM ETAPAS (clube 9.1, reserva 9.5)
  /* Divide o HTML de uma janela em etapas, sem tirar nenhum campo do lugar (os escondidos continuam guardando o que foi digitado).
     cfg: { nomes: [...], chave: 'clubePasso', passoDe(el) → índice ou -1 (herda do anterior), salvar: 'clubeSalvar', rodape: [ações que vão para o fim], proximo: 'clubeProximo' } */
  function emEtapas(html, cfg) {
    var novo = !st.f.id, total = cfg.nomes.length, passo = Math.max(0, Math.min(total - 1, Number(st[cfg.chave]) || 0));
    var t = document.createElement('template'); t.innerHTML = html;
    var filhos = Array.prototype.slice.call(t.content.children), ultimo = 0, rodape = [];
    filhos.forEach(function (el, i) {
      if (i === 0 && el.classList.contains('cab')) return;
      var a = el.getAttribute && el.getAttribute('data-a');
      if (a === cfg.salvar || (cfg.rodape || []).indexOf(a) >= 0 || (cfg.rodape || []).some(function (r) { return el.querySelector && el.querySelector('[data-a="' + r + '"]'); })) { rodape.push(el); el.remove(); return; }
      var p = cfg.passoDe(el); if (p < 0) p = ultimo; ultimo = p;
      if (p !== passo) el.style.display = 'none';
      if (p === passo && p === total - 1 && el.tagName === 'DETAILS' && cfg.abrirNoFim) { var k = el.getAttribute('data-sanfona'); if (!st.sanfonas || st.sanfonas[k] === undefined) el.setAttribute('open', ''); }
    });
    var abas = '<div class="passos" role="tablist">' + cfg.nomes.map(function (n, i) {
      var feito = novo && i < passo;
      return '<button role="tab" aria-selected="' + (i === passo) + '" class="passo' + (i === passo ? ' on' : '') + (feito ? ' feito' : '') + '" data-a="etapaIr" data-k="' + cfg.chave + '" data-p="' + i + '"><span class="passo-n">' + (feito ? '✓' : i + 1) + '</span>' + n + '</button>';
    }).join('') + '</div>';
    var cab = t.content.firstElementChild && t.content.firstElementChild.classList.contains('cab') ? t.content.firstElementChild : null;
    if (cab) cab.insertAdjacentHTML('afterend', abas);
    var corpo = (cab ? '' : abas) + t.innerHTML;
    var salvar = rodape.filter(function (e) { return e.getAttribute('data-a') === cfg.salvar; })[0], outros = rodape.filter(function (e) { return e !== salvar; });
    if (novo) return corpo + '<div class="passos-nav">' + (passo > 0 ? '<button class="btn sec" data-a="etapaIr" data-k="' + cfg.chave + '" data-p="' + (passo - 1) + '">Voltar</button>' : '') +
      (passo < total - 1 ? '<button class="btn" data-a="' + cfg.proximo + '">Continuar</button>' : (salvar ? salvar.outerHTML.replace('btn lin', 'btn') : '')) + '</div>';
    return corpo + (salvar ? salvar.outerHTML : '') + outros.map(function (e) { return e.outerHTML; }).join('');
  }
  H.emEtapas = emEtapas;
  A.etapaIr = function (d) { st[d.k] = Number(d.p) || 0; APP.render(); var c = document.querySelector('.folha'); if (c) c.scrollTop = 0; };
  function tem(el, sel) { return el.matches && el.matches(sel) || !!(el.querySelector && el.querySelector(sel)); }

  // ---- clube: Plano → Assinatura → Bônus e benefícios
  var folhaClube91 = APP.FOLHAS.clube;
  APP.FOLHAS.clube = function () {
    return emEtapas(folhaClube91(), { nomes: ['Plano', 'Assinatura', 'Bônus e benefícios'], chave: 'clubePasso', salvar: 'clubeSalvar', rodape: ['clubeExcluir'], proximo: 'clubeProximo', abrirNoFim: true,
      passoDe: function (el) {
        if (tem(el, '#kp,#km,#kn,#kq,#kd')) return 0;
        if (tem(el, '#kv,#ka,#ki,#kdv,#kc,[data-a="clubeAtivo"]') || (el.classList && el.classList.contains('aviso'))) return 1;
        if (el.tagName === 'DETAILS' || tem(el, '[data-a="clubePlano"]')) return 2;
        return -1;
      } });
  };
  A.clubePasso = function (d) { A.etapaIr({ k: 'clubePasso', p: d.p }); };
  A.clubeProximo = function () {
    var f = st.f, passo = Number(st.clubePasso) || 0;
    if (passo === 0) {
      var q = Number(H.soDigitos(f.pts_mes)), dia = Number(H.soDigitos(f.dia));
      if (!(q > 0)) { H.toast('Informe os pontos por mês'); return; }
      if (!(dia >= 1 && dia <= 31)) { H.toast('Informe o dia do crédito (1 a 31)'); return; }
    }
    if (passo === 1 && !E.valida(f.inicio)) { H.toast('Informe a partir de quando lançar'); return; }
    A.etapaIr({ k: 'clubePasso', p: passo + 1 });
  };
  var clubeEditar91 = A.clubeEditar;
  A.clubeEditar = function () { st.clubePasso = 0; return clubeEditar91.apply(this, arguments); };

  // ---- reserva de hotel: Estadia → Valores e pontos → Previsão
  var folhaReserva95 = APP.FOLHAS.reserva;
  APP.FOLHAS.reserva = function () {
    var h = folhaReserva95();
    if (h.indexOf('data-a="reservaSalvar"') < 0) return h;   // sem programa configurado: só o aviso
    return emEtapas(h, { nomes: ['Estadia', 'Valores e pontos', 'Previsão'], chave: 'reservaPasso', salvar: 'reservaSalvar', rodape: ['reservaCancelar', 'reservaExcluir'], proximo: 'reservaProximo',
      passoDe: function (el) {
        if (tem(el, '#rm,#rp,#rh,#rc,#ri,#ro,#rre')) return 0;
        if (tem(el, '#rv,#rmo,#rx,#rn,[data-a="reservaCat"],[data-a="reservaComPontos"]') || (el.getAttribute && el.getAttribute('data-sanfona') === 'resPromo')) return 1;
        if (el.tagName === 'SECTION' || (el.getAttribute && el.getAttribute('data-sanfona') === 'anexo')) return 2;
        return -1;
      } });
  };
  A.reservaProximo = function () {
    var f = st.f, passo = Number(st.reservaPasso) || 0;
    if (passo === 0) {
      if (!E.valida(f.checkin) || !E.valida(f.checkout) || f.checkout < f.checkin) { H.toast('Confira as datas da estadia'); return; }
      if (!String(f.hotel || '').trim()) { H.toast('Informe o hotel'); return; }
    }
    A.etapaIr({ k: 'reservaPasso', p: passo + 1 });
  };
  var reservaEditar95 = A.reservaEditar;
  A.reservaEditar = function (d) {
    st.reservaPasso = 0;
    var r = reservaEditar95.apply(this, arguments);
    if (st.f && !d.id && !st.f.reservado_em) { st.f.reservado_em = hoje(); APP.render(); }   // reserva nova: feita hoje (dá para mudar)
    return r;
  };

  // ==================================================================== 9.10 — ANUIDADE COM META DE GASTO NO MÊS (paga num mês, isento no outro)
  function valorBR(v) { var t = String(v == null ? '' : v).trim().replace(/[R$\s]/g, ''); if (!t) return ''; if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); var n = Number(t); return isFinite(n) && n >= 0 ? n : ''; }
  function brl2(n) { return 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function mesNome(ym) { var m = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(ym.slice(5, 7)) - 1]; return m + '/' + ym.slice(2, 4); }
  function mesAnterior(d) { return E.addMeses((d || hoje()).slice(0, 7) + '-01', -1).slice(0, 7); }
  function mesesRecentes(n) { var l = [], m = mesAnterior(); for (var i = 0; i < n; i++) { l.push(m); m = E.addMeses(m + '-01', -1).slice(0, 7); } return l; }
  function prepMeta(f) {
    if (f._fxN !== undefined) return;
    var fx = E.faixasAnuidade(f); if (!fx.length) fx = [{ gasto: 5000, desconto: 50 }, { gasto: 10000, desconto: 100 }];
    f._fxN = fx.length; fx.forEach(function (x, i) { f['_fxg' + i] = String(x.gasto); f['_fxd' + i] = String(x.desconto); });
    var g = E.gastosCartao(f); Object.keys(g).forEach(function (k) { f['_gm' + k] = String(g[k]); });
  }
  function metaHTML(f) {
    prepMeta(f);
    var parc = E.parcelaAnuidade({ anuidade: f.anuidade, anuidade_mensal: valorBR(f.anuidade_mensal) });
    var h = '<div class="lado" data-anuidade="1">' + campo('cAm', 'Parcela por mês (R$)', '<input id="cAm" data-f="anuidade_mensal" inputmode="decimal" maxlength="12" value="' + esc(f.anuidade_mensal || '') + '" placeholder="' + (E.num(f.anuidade) ? 'anuidade ÷ 12 = ' + brl2(E.num(f.anuidade) / 12).replace('R$ ', '') : 'ex.: 105,00') + '">') +
      campo('cAc', 'Condição (opcional)', '<input id="cAc" data-f="anuidade_cond" maxlength="80" value="' + esc(f.anuidade_cond || '') + '" placeholder="ex.: gasto na fatura do mês">') + '</div>';
    h += '<div class="campo" data-anuidade="1" data-faixas="1"><span class="lbl">Desconto conforme o gasto do mês</span>';
    for (var i = 0; i < f._fxN; i++) {
      h += '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><span style="font-size:13px;color:var(--cinza);flex:none">gastou ≥ R$</span><input id="fxg' + i + '" data-f="_fxg' + i + '" inputmode="decimal" maxlength="12" value="' + esc(f['_fxg' + i] || '') + '" style="flex:1;min-width:0" aria-label="Gasto mínimo da faixa ' + (i + 1) + '">' +
        '<span style="font-size:13px;color:var(--cinza);flex:none">→</span><input id="fxd' + i + '" data-f="_fxd' + i + '" inputmode="numeric" maxlength="3" value="' + esc(f['_fxd' + i] || '') + '" style="width:64px;flex:none" aria-label="Desconto da faixa ' + (i + 1) + ' em %"><span style="font-size:13px;color:var(--cinza);flex:none">%</span>' +
        '<button class="btn sec peq" style="height:40px;flex:none;padding:0 10px" data-a="faixaTirar" data-i="' + i + '" aria-label="Tirar faixa">×</button></div>';
    }
    h += '<button class="btn sec peq" data-a="faixaAdd" style="align-self:flex-start">+ Faixa</button>' +
      '<span style="font-size:11.5px;color:var(--cinza);line-height:1.45;margin-top:4px">Ex.: gastou R$ 5 mil → 50% da parcela; R$ 10 mil → isento (100%). Todo mês o app pergunta quanto você gastou e calcula o que pagou.</span></div>';
    var ms = mesesRecentes(6), pago = 0, isentos = 0, inf = 0;
    var linhas = ms.map(function (ym) {
      var c = { anuidade: f.anuidade, anuidade_tipo: 'meta', anuidade_mensal: valorBR(f.anuidade_mensal), anuidade_faixas: metaSalvar(f).anuidade_faixas, gastos: '{}' };
      var g = valorBR(f['_gm' + ym]), gs = {}; if (g !== '') gs[ym] = g; c.gastos = JSON.stringify(gs);
      var am = E.anuidadeDoMes(c, ym); if (am.informado) { inf++; pago += am.valor; if (am.desconto >= 100) isentos++; }
      return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><label for="gm' + ym + '" style="font-size:13px;width:56px;flex:none">' + mesNome(ym) + '</label><input id="gm' + ym + '" data-f="_gm' + ym + '" data-live="1" inputmode="decimal" maxlength="12" value="' + esc(f['_gm' + ym] || '') + '" placeholder="gasto R$" style="flex:1;min-width:0">' +
        '<span style="font-size:12px;flex:none;min-width:92px;text-align:right;color:' + (!am.informado ? 'var(--cinza)' : am.desconto >= 100 ? 'var(--verde)' : 'var(--texto)') + '">' + (!am.informado ? '—' : am.desconto >= 100 ? 'isento' : brl2(am.valor) + (am.desconto ? ' (−' + am.desconto + '%)' : '')) + '</span></div>';
    }).join('');
    h += H.sanfona('cartaoGastos', 'Gastos por mês', inf ? (isentos ? 'isento em ' + isentos + ' de ' + inf : brl2(pago) + ' em ' + inf + ' mês(es)') : 'parcela ' + brl2(parc), '<div data-anuidade="1">' + linhas + '<span style="font-size:11.5px;color:var(--cinza)">Mês sem gasto informado conta a parcela cheia no custo do milheiro.</span></div>', true).replace('<details', '<details data-anuidade="1"');
    return h;
  }
  function metaSalvar(f) {
    prepMeta(f);
    var fx = []; for (var i = 0; i < f._fxN; i++) { var g = valorBR(f['_fxg' + i]), d = Math.min(100, Number(H.soDigitos(f['_fxd' + i])) || 0); if (g && d) fx.push({ gasto: g, desconto: d }); }
    fx.sort(function (a, b) { return a.gasto - b.gasto; });
    var gs = E.gastosCartao(f);   // mantém meses antigos que não aparecem na lista
    Object.keys(f).forEach(function (k) { if (k.indexOf('_gm') === 0) { var v = valorBR(f[k]); if (v === '') delete gs[k.slice(3)]; else gs[k.slice(3)] = v; } });
    return { anuidade_mensal: valorBR(f.anuidade_mensal), anuidade_faixas: JSON.stringify(fx), gastos: JSON.stringify(gs) };
  }
  A.faixaAdd = function () { var f = st.f; prepMeta(f); var i = f._fxN++; f['_fxg' + i] = ''; f['_fxd' + i] = ''; APP.render(); };
  A.faixaTirar = function (d) {
    var f = st.f, i = Number(d.i); prepMeta(f);
    for (var j = i; j < f._fxN - 1; j++) { f['_fxg' + j] = f['_fxg' + (j + 1)]; f['_fxd' + j] = f['_fxd' + (j + 1)]; }
    f._fxN--; delete f['_fxg' + f._fxN]; delete f['_fxd' + f._fxN]; APP.render();
  };
  // carteira: no começo de cada mês pergunta o gasto do mês anterior nos cartões com meta
  function cartoesMeta() { return (S.db.cartoes || []).filter(function (c) { return E.vivo(c) && c.anuidade_tipo === 'meta' && !(E.valida(c.cancelado_em) && c.cancelado_em <= hoje()) && (admin() || (H.podeEditar && H.podeEditar('cartoes', c))); }); }
  APP.gancho('carteira', function () {
    var ym = mesAnterior(), l = cartoesMeta().filter(function (c) { var g = E.gastosCartao(c)[ym]; return (g === undefined || g === '' || g === null) && !(st.gastoPulado || {})[c.id + ym]; });
    if (!l.length) return '';
    var c = l[0];
    return '<div class="aviso azul" data-gasto-mes="' + esc(c.id) + '" style="display:block"><b>Quanto você gastou no ' + esc(c.nome) + ' em ' + mesNome(ym) + '?</b>' +
      '<span style="display:block;font-size:12px;color:var(--suave);margin:2px 0 8px">É o que define se a parcela da anuidade foi cheia, com desconto ou isenta.' + (l.length > 1 ? ' (+' + (l.length - 1) + ' cartão(ões))' : '') + '</span>' +
      '<div style="display:flex;gap:8px"><input id="gastoMes" inputmode="decimal" maxlength="12" placeholder="R$" aria-label="Gasto em ' + mesNome(ym) + '" style="flex:1;min-width:0;height:42px">' +
      '<button class="btn peq" style="height:42px;flex:none" data-a="gastoMesSalvar" data-id="' + esc(c.id) + '">Salvar</button><button class="btn sec peq" style="height:42px;flex:none" data-a="gastoMesPular" data-id="' + esc(c.id) + '">Depois</button></div></div>';
  });
  A.gastoMesSalvar = function (d) {
    var el = document.getElementById('gastoMes'), v = valorBR(el && el.value), c = porId('cartoes', d.id), ym = mesAnterior();
    if (v === '' || !c) { H.toast('Informe quanto gastou (pode ser 0)'); return; }
    var gs = E.gastosCartao(c); gs[ym] = v;
    var n = Object.assign({}, c, { gastos: JSON.stringify(gs) }); S.salvar('cartoes', n);
    var am = E.anuidadeDoMes(n, ym);
    H.toast(am.desconto >= 100 ? 'Isento em ' + mesNome(ym) + ' 🎉' : am.desconto ? 'Desconto de ' + am.desconto + '%: ' + brl2(am.valor) : 'Parcela cheia: ' + brl2(am.valor));
    APP.render();
  };
  A.gastoMesPular = function (d) { st.gastoPulado = st.gastoPulado || {}; st.gastoPulado[d.id + mesAnterior()] = 1; APP.render(); };
  H.mesNome = mesNome;

  // ==================================================================== 9.6 — CARTÃO: link com IA, desconto/isenção de anuidade, em etapas
  var VIP_CHIPS = ['LoungeKey', 'Priority Pass', 'Visa Airport Companion'];
  var folhaCartao96 = APP.FOLHAS.cartao;
  APP.FOLHAS.cartao = function () {
    var f = st.f, h = folhaCartao96();
    // link da página do cartão + IA (etapa 1)
    var lk = '<div class="campo"><label class="lbl" for="cu">Link da página do cartão (opcional)</label><div style="display:flex;gap:8px"><input id="cu" data-f="link" type="url" inputmode="url" maxlength="300" value="' + esc(f.link || '') + '" placeholder="https://www.banco.com.br/cartoes/…" style="flex:1;min-width:0">' +
      '<button class="btn sec peq" style="height:46px;flex:none" data-a="cartaoLinkIA"' + (f._linkLendo ? ' disabled' : '') + '>' + ic('ia', 15) + ' Preencher</button></div>' +
      (f._linkLendo ? '<div role="status" style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--suave);margin-top:4px">' + (H.logoDancando ? H.logoDancando(16) : '') + 'Lendo a página do cartão…</div>'
        : f._linkResumo ? '<span style="font-size:12px;color:var(--cinza);line-height:1.5;margin-top:4px">' + f._linkResumo + '</span>'
        : '<span style="font-size:11.5px;color:var(--cinza);line-height:1.45;margin-top:4px">A IA lê a página e preenche o que achar: nome, banco, programa, pontos por dólar, anuidade e isenção, sala VIP e a foto do cartão. Confira antes de salvar.</span>') + '</div>';
    var alvoNome = '<div class="lado"><div class="campo"><label class="lbl" for="cn">';
    h = h.indexOf(alvoNome) >= 0 ? h.replace(alvoNome, lk + alvoNome) : h;
    // anuidade: cheia, com desconto ou isenta (etapa 2)
    var t = f.anuidade_tipo || 'cheia', cheia = E.num(f.anuidade);
    var an = '<div class="campo" data-anuidade="1"><span class="lbl">Na prática</span><div class="seg" style="grid-template-columns:repeat(4,1fr)">' + [['cheia', 'Paga cheia'], ['desconto', 'Com desconto'], ['meta', 'Meta de gasto'], ['isenta', 'Isenta']].map(function (o) { return '<button class="' + (t === o[0] ? 'on' : '') + '" data-a="cartaoAnuidade" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    if (t === 'meta') an += metaHTML(f);
    else if (t !== 'cheia') {
      an += '<div class="grade3" data-anuidade="1">' + (t === 'desconto' ? campo('cAd', 'Desconto (%)', '<input id="cAd" data-f="anuidade_desc" inputmode="numeric" maxlength="3" data-live="1" value="' + esc(f.anuidade_desc || '') + '" placeholder="ex.: 50">') : '') +
        campo('cAc', 'Condição', '<input id="cAc" data-f="anuidade_cond" maxlength="80" value="' + esc(f.anuidade_cond || '') + '" placeholder="ex.: gasto de R$ 5 mil/mês">') +
        campo('cAa', 'Vale até (opcional)', '<input id="cAa" type="date" data-f="anuidade_ate" data-r="1" value="' + esc(f.anuidade_ate || '') + '">') + '</div>';
      var ef = E.anuidadeEfetiva({ anuidade: cheia, anuidade_tipo: t, anuidade_desc: f.anuidade_desc, anuidade_ate: f.anuidade_ate }, hoje());
      if (cheia) an += '<span data-anuidade="1" style="font-size:12px;color:var(--cinza);line-height:1.5">Você paga <b>' + (ef ? 'R$ ' + ef.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'nada') + '</b> por ano' + (f.anuidade_ate ? ' até ' + E.dataBR(f.anuidade_ate) + ' (depois volta à cheia)' : '') + '. É esse valor que entra no custo do milheiro.</span>';
    }
    an += '<div class="lado" data-anuidade="1">' + campo('cAi', 'Paga anuidade desde (opcional)', '<input id="cAi" type="date" data-f="anuidade_inicio" value="' + esc(f.anuidade_inicio || '') + '">') +
      campo('cAx', 'Cartão cancelado em', '<input id="cAx" type="date" data-f="cancelado_em" data-r="1" value="' + esc(f.cancelado_em || '') + '">') + '</div>' +
      '<span data-anuidade="1" style="font-size:11.5px;color:var(--cinza);line-height:1.45">No custo do milheiro a anuidade entra <b>mês a mês</b> (1/12 por mês), a partir de quando você começou a usar o app (ou da data acima), e para no cancelamento.</span>';
    h = h.replace(/(<div class="campo"><label class="lbl" for="cA">[\s\S]*?<\/div>)/, '$1' + an);
    // leva 11.8: pontuação por programa (nacional / internacional / na parceira), vários programas
    h = h.replace(/<div class="lado"><div class="campo"><label class="lbl" for="cp">[\s\S]*?for="cd">[\s\S]*?<\/div><\/div>/, pontuacaoHTML(f));
    // leva 11.5: cartão novo ainda bloqueado (pendente de desbloqueio)
    var bq = E.bool(f.bloqueado), salvo = f.id && porId('cartoes', f.id), bqSalvo = salvo && E.bool(salvo.bloqueado);
    var fn = f.funcao || (f.id ? '' : 'credito');   // leva 11.7: crédito, débito ou múltiplo
    var blqFn = '<div class="campo" data-bloq="1"><span class="lbl">Função</span><div class="seg" style="grid-template-columns:repeat(3,1fr)">' + [['credito', 'Crédito'], ['debito', 'Débito'], ['multiplo', 'Múltiplo']].map(function (o) { return '<button class="' + (fn === o[0] ? 'on' : '') + '" data-a="cartaoFuncao" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    var blq = blqFn + (bqSalvo ? '<div class="aviso-bloq" data-bloq="1" style="display:flex;gap:10px;align-items:center;background:#FFF3BF;border-radius:14px;padding:10px 12px"><span style="font-size:20px">🔒</span><span style="flex:1;font-size:13px;line-height:1.4;color:#5C3D00"><b>Aguardando desbloqueio</b>' + (E.valida(salvo.recebido_em) ? '<br>recebido em ' + E.dataBR(salvo.recebido_em) : '') + '</span><button class="btn peq" data-a="cartaoDesbloquear">Já desbloqueei</button></div>' : '') +
      '<div class="trava" data-bloq="1"><span>Cartão bloqueado<small>Cartão novo que ainda precisa ser desbloqueado</small></span><button class="sw ' + (bq ? 'on' : '') + '" data-a="cartaoBloq" aria-label="Cartão bloqueado" aria-pressed="' + bq + '"><i></i></button></div>' +
      (bq ? '<div class="campo" data-bloq="1"><label class="lbl" for="cBr">Recebido em (opcional)</label><input id="cBr" type="date" data-f="recebido_em" value="' + esc(f.recebido_em || '') + '"></div>' : '') +
      '<div class="campo" data-bloq="1"><label class="lbl" for="cVl">Validade (mês/ano)</label><input id="cVl" data-f="_validade" inputmode="numeric" maxlength="5" placeholder="MM/AA" autocomplete="cc-exp" value="' + esc(f._validade != null ? f._validade : validadeTxt(f.validade_mes)) + '"></div>';
    var h2 = h.replace(/(<label class="lbl" for="ct">[\s\S]*?<\/select><\/div><\/div>)/, '$1' + blq);
    h = h2 !== h ? h2 : h.replace(/(<div class="lado"><div class="campo"><label class="lbl" for="cp">)/, blq + '$1');
    return emEtapas(h, { nomes: ['Cartão', 'Pontos e anuidade', 'Sala VIP e foto'], chave: 'cartaoPasso', salvar: 'cartaoSalvar', rodape: ['cartaoExcluir'], proximo: 'cartaoProximo',
      passoDe: function (el) {
        if (tem(el, '#cu,#cn,#cb,#cf,#ct,#cBr,#cVl,[data-a="cartaoFuncao"],[data-a="cartaoBloq"],[data-a="cartaoDesbloquear"],[data-a="cartaoAdicional"],[data-ia],[data-a="cartaoSemFoto"]')) return 0;
        if (tem(el, '#cp,#cd,#cc,#cA,#cAi,#cAx,[data-a="cartaoCobrand"],[data-pont]') || (el.getAttribute && el.getAttribute('data-anuidade'))) return 1;
        if (tem(el, '[data-a="cartaoCor"]') || el.tagName === 'DETAILS') return 2;
        return -1;
      } });
  };
  A.cartaoProximo = function () {
    var f = st.f, passo = Number(st.cartaoPasso) || 0;
    if (passo === 0 && !String(f.nome || '').trim()) { H.toast('Dê um nome ao cartão'); return; }
    A.etapaIr({ k: 'cartaoPasso', p: passo + 1 });
  };
  function validadeTxt(ym) { return /^\d{4}-\d{2}$/.test(String(ym || '')) ? ym.slice(5, 7) + '/' + ym.slice(2, 4) : ''; }
  function validadeMes(t) {
    var m = /^\s*(\d{1,2})\s*\/?\s*(\d{2}|\d{4})\s*$/.exec(String(t || '')); if (!m) return '';
    var mes = Number(m[1]), ano = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
    return mes >= 1 && mes <= 12 && ano >= 2000 && ano <= 2099 ? ano + '-' + ('0' + mes).slice(-2) : '';
  }
  H.validadeTxt = validadeTxt; H.validadeMes = validadeMes;
  // MM/AA: põe a barra sozinho enquanto digita
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el || el.id !== 'cVl') return;
    var dg = el.value.replace(/\D/g, '').slice(0, 4), v = dg.length > 2 ? dg.slice(0, 2) + '/' + dg.slice(2) : dg;
    if (el.value !== v) el.value = v;
    if (st.f) st.f._validade = v;
  }, true);
  // ---- 11.8: pontuação em vários programas
  function numBR(v) { var t = String(v == null ? '' : v).trim().replace(/\s/g, ''); if (!t) return ''; if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.'); var n = Number(t); return isFinite(n) && n >= 0 ? n : ''; }
  function txtNum(n) { return n === '' || n == null || !(Number(n) > 0) ? '' : String(n).replace('.', ','); }
  function linhasPont(f) {
    if (!f._pont) f._pont = E.pontuacaoCartao(f).map(function (x) { return { programa_id: x.programa_id, nac: txtNum(x.nac), int: txtNum(x.int), parceiro: x.parceiro, par: txtNum(x.par) }; });
    if (!f._pont.length) f._pont.push({ programa_id: f.programa_id || '', nac: txtNum(f.pts_por_dolar), int: '', parceiro: '', par: '' });
    return f._pont;
  }
  function pontuacaoHTML(f) {
    var ls = linhasPont(f), progs = H.programas();
    var opc = function (sel) { return '<option value="">— nenhum / cashback —</option>' + progs.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join(''); };
    var inN = function (i, k, v, ph) { return '<input' + (i === 0 && k === 'nac' ? ' id="cd"' : '') + ' data-pt="' + i + ':' + k + '" inputmode="decimal" maxlength="5" value="' + esc(v || '') + '" placeholder="' + ph + '" style="text-align:center;min-width:0;width:100%;padding:0 4px">'; };
    var h = '<div class="campo" data-pont="1"><span class="lbl">Pontuação (pontos por US$ 1)</span><div style="display:flex;flex-direction:column;gap:10px">';
    ls.forEach(function (x, i) {
      h += '<div class="pont-linha" style="border:1px solid #EEECF3;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px">' +
        '<div style="display:flex;gap:8px;align-items:center"><select id="' + (i === 0 ? 'cp' : 'cp' + i) + '" data-ptsel="' + i + '" style="flex:1;min-width:0">' + opc(x.programa_id) + '</select>' +
        (ls.length > 1 ? '<button class="icone" style="width:38px;height:38px;flex:none" data-a="cartaoPontTirar" data-i="' + i + '" aria-label="Tirar este programa">' + ic('lixo', 16) + '</button>' : '') + '</div>' +
        '<div style="display:flex;gap:6px"><label style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;font-size:10.5px;color:var(--cinza);font-weight:700;letter-spacing:.02em">NACIONAL' + inN(i, 'nac', x.nac, 'ex.: 1') + '</label>' +
        '<label style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;font-size:10.5px;color:var(--cinza);font-weight:700;letter-spacing:.02em">INTERNACIONAL' + inN(i, 'int', x.int, 'igual') + '</label>' +
        '<label style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;font-size:10.5px;color:var(--cinza);font-weight:700;letter-spacing:.02em">NA PARCEIRA' + inN(i, 'par', x.par, '—') + '</label></div>' +
        '<input data-pt="' + i + ':parceiro" maxlength="30" value="' + esc(x.parceiro || '') + '" placeholder="Parceira (ex.: United, Marriott, Azul)" style="height:40px">' + '</div>';
    });
    h += '<button class="btn sec peq" style="align-self:flex-start" data-a="cartaoPontAdd">+ Pontua em outro programa</button>';
    return h + '<span style="font-size:11.5px;color:var(--cinza);line-height:1.45">Ex.: Bradesco Horizon — MileagePlus 0,5 nacional, 1 internacional, 1 na United; Marriott 1, 2 e 2 na Marriott.</span></div></div>';
  }
  H.pontuacaoHTML = pontuacaoHTML;
  A.cartaoPontAdd = function () { linhasPont(st.f).push({ programa_id: '', nac: '', int: '', parceiro: '', par: '' }); APP.render(); };
  A.cartaoPontTirar = function (d) { var l = linhasPont(st.f); l.splice(Number(d.i), 1); APP.render(); };
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el || !el.dataset || !el.dataset.pt || !st.f || !st.f._pont) return;
    e.stopImmediatePropagation();
    var k = el.dataset.pt.split(':'), l = st.f._pont[Number(k[0])]; if (l) l[k[1]] = el.value;
  }, true);
  document.addEventListener('change', function (e) {
    var el = e.target; if (!el || !el.dataset || el.dataset.ptsel === undefined || !st.f || !st.f._pont) return;
    e.stopImmediatePropagation();
    var l = st.f._pont[Number(el.dataset.ptsel)]; if (l) l.programa_id = el.value;
    if (Number(el.dataset.ptsel) === 0) st.f.programa_id = el.value;
  }, true);
  function pontSalvar(f) {   // → { pontuacao, programa_id, pts_por_dolar } (o 1º programa continua em programa_id/pts_por_dolar)
    var l = linhasPont(f).map(function (x) { return { programa_id: x.programa_id || '', nac: numBR(x.nac), int: numBR(x.int), parceiro: String(x.parceiro || '').trim().slice(0, 30), par: numBR(x.par) }; })
      .filter(function (x) { return x.programa_id || x.nac || x.int || x.par; });
    var p0 = l[0] || { programa_id: '', nac: '', int: '' };
    return { pontuacao: l.length > 1 || (l[0] && (l[0].int || l[0].par || l[0].parceiro)) ? JSON.stringify(l) : '', programa_id: p0.programa_id, pts_por_dolar: p0.nac || p0.int || '' };
  }
  H.pontSalvar = pontSalvar;
  A.cartaoFuncao = function (d) { st.f.funcao = d.v; APP.render(); };
  A.cartaoBloq = function () { st.f.bloqueado = !E.bool(st.f.bloqueado); if (st.f.bloqueado && !E.valida(st.f.recebido_em)) st.f.recebido_em = hoje(); APP.render(); };
  A.cartaoDesbloquear = function () {
    var f = st.f, c = f.id && porId('cartoes', f.id); if (!c) return;
    S.salvar('cartoes', Object.assign({}, c, { bloqueado: false, recebido_em: '', status_em: new Date().toISOString() }));
    f.bloqueado = false; f.recebido_em = ''; APP.render(); H.toast(c.nome + ' desbloqueado');
  };
  A.cartaoAnuidade = function (d) { st.f.anuidade_tipo = d.v === 'cheia' ? '' : d.v; APP.render(); };
  var cartaoEditar96 = A.cartaoEditar;
  A.cartaoEditar = function () { st.cartaoPasso = 0; return cartaoEditar96.apply(this, arguments); };
  var cartaoSalvar96 = A.cartaoSalvar;
  A.cartaoSalvar = function () {
    var f = st.f, id = f.id, antes = (S.db.cartoes || []).length;
    var t = f.anuidade_tipo === 'desconto' || f.anuidade_tipo === 'isenta' || f.anuidade_tipo === 'meta' ? f.anuidade_tipo : '';
    var extra = { link: /^https?:\/\//i.test(String(f.link || '').trim()) ? String(f.link).trim() : '', anuidade_tipo: t, anuidade_desc: t === 'desconto' ? Math.min(100, Number(H.soDigitos(f.anuidade_desc)) || 0) || '' : '',
      anuidade_cond: t ? String(f.anuidade_cond || '').trim().slice(0, 80) : '', anuidade_ate: t && E.valida(f.anuidade_ate) ? f.anuidade_ate : '',
      anuidade_inicio: E.valida(f.anuidade_inicio) ? f.anuidade_inicio : '', cancelado_em: E.valida(f.cancelado_em) ? f.cancelado_em : '',
      bloqueado: E.bool(f.bloqueado), recebido_em: E.bool(f.bloqueado) && E.valida(f.recebido_em) ? f.recebido_em : '',
      validade_mes: f._validade != null ? validadeMes(f._validade) : (/^\d{4}-\d{2}$/.test(String(f.validade_mes || '')) ? f.validade_mes : ''),
      funcao: /^(credito|debito|multiplo)$/.test(String(f.funcao || '')) ? f.funcao : (id ? '' : 'credito') };
    if (f._validade != null && String(f._validade).trim() && !extra.validade_mes) { H.toast('Validade inválida: use MM/AA (ex.: 08/31)'); return; }
    Object.assign(extra, pontSalvar(f));   // leva 11.8
    var antesK = id && porId('cartoes', id);   // leva 11.6: marca quando a situação mudou (vale também no Minhas Finanças)
    if (!antesK || E.bool(antesK.bloqueado) !== extra.bloqueado || String(antesK.recebido_em || '') !== extra.recebido_em || String(antesK.validade_mes || '') !== extra.validade_mes || String(antesK.funcao || '') !== extra.funcao) {
      if (!antesK && !extra.bloqueado && !extra.validade_mes && !extra.funcao) extra.status_em = ''; else extra.status_em = new Date().toISOString();
    }
    if (t === 'meta') Object.assign(extra, metaSalvar(f)); else Object.assign(extra, { anuidade_mensal: '', anuidade_faixas: '' });
    cartaoSalvar96.apply(this, arguments);
    var c = id ? porId('cartoes', id) : ((S.db.cartoes || []).length > antes ? S.db.cartoes[S.db.cartoes.length - 1] : null);
    if (c) S.salvar('cartoes', Object.assign({}, c, extra));
  };
  A.cartaoLinkIA = function () {
    var f = st.f, url = String(f.link || '').trim();
    if (!/^https?:\/\/\S+\.\S+/i.test(url)) { H.toast('Cole o link da página do cartão (https://…)'); return; }
    f._linkLendo = true; f._linkResumo = ''; APP.render();
    S.ia('ia_cartao', { url: url, nome: f.nome || '', amplo: true }).then(function (r) {
      f._linkLendo = false;
      var d = r.dados || {}, achou = [];
      if (d.nome) { f.nome = d.nome; achou.push('nome'); }
      if (d.banco) { f.banco = d.banco; achou.push('banco'); }
      var p = d.programa && E.casarPrograma(d.programa, H.programas());
      if (p) { f.programa_id = p.id; achou.push('programa ' + p.nome); if (d.cobranded) { f.cobranded = true; f.cobrand_programa_id = p.id; } }
      else if (d.programa) achou.push('programa ' + d.programa + ' (não cadastrado)');
      if (d.pts_por_dolar) { f.pts_por_dolar = String(d.pts_por_dolar); achou.push(String(d.pts_por_dolar).replace('.', ',') + ' pts/US$'); }
      if (p || d.pts_por_dolar) { f.pontuacao = ''; delete f._pont; }   // 11.8: a pontuação é remontada com o que a IA achou
      if (d.anuidade) { f.anuidade = String(d.anuidade); achou.push('anuidade'); }
      if (d.anuidade_tipo === 'meta' && (d.anuidade_faixas || []).length) { delete f._fxN; f.anuidade_faixas = JSON.stringify(d.anuidade_faixas); }
      if (d.anuidade_tipo && d.anuidade_tipo !== 'cheia') { f.anuidade_tipo = d.anuidade_tipo; if (d.anuidade_desc) f.anuidade_desc = String(d.anuidade_desc); if (d.anuidade_cond) f.anuidade_cond = d.anuidade_cond; achou.push(d.anuidade_tipo === 'isenta' ? 'isenção' : d.anuidade_tipo === 'meta' ? 'meta de gasto' : 'desconto'); }
      if (d.vip_programa) {
        var nomeVip = VIP_CHIPS.filter(function (n) { return n.toLowerCase().indexOf(String(d.vip_programa).toLowerCase().split(' ')[0]) === 0; })[0] || d.vip_programa;
        f.vip_programa = nomeVip; f._vipOutro = VIP_CHIPS.indexOf(nomeVip) < 0; f.vip_acessos = d.vip_acessos ? String(d.vip_acessos) : ''; achou.push('sala VIP');
      }
      if ((d.salas_proprias || []).length) {
        var ex = f._extras || (function () { try { return JSON.parse(f.vip_extras || '[]') || []; } catch (e) { return []; } })();
        d.salas_proprias.forEach(function (n) { if (!ex.some(function (x) { return x.nome === n; })) ex.push({ nome: n, acessos: '', convidados: 0 }); });
        f._extras = ex; achou.push('salas próprias');
      }
      if ((d.beneficios || []).length && !f.obs) f.obs = d.beneficios.join(' · ').slice(0, 300);
      var fim = function () {
        f._linkResumo = achou.length ? 'A IA preencheu: ' + esc(achou.join(', ')) + (r.foto ? ' e a foto' : '') + (r.via_pesquisa ? ' (o site não deixou ler; veio de uma pesquisa)' : '') + '. Confira as etapas antes de salvar.' : 'A IA não achou informações nessa página.';
        if (st.f === f) APP.render(); H.toast(achou.length ? 'Cartão preenchido pela IA' : 'Nada encontrado na página');
      };
      if (r.foto && H.comprimir) H.comprimir(r.foto).then(function (m) { f.foto = m || r.foto; f._fotoNova = true; fim(); }, fim); else fim();
    }).catch(function (e) { f._linkLendo = false; if (st.f === f) APP.render(); H.toast(e.message || 'Não consegui ler a página'); });
  };
  // ==================================================================== 9.7 — CUSTO DO MILHEIRO: anuidade mês a mês, com o detalhe por cartão
  var telaCusto97 = T.custo;
  T.custo = function () {
    var h = telaCusto97(), c = E.custoMilheiro(S.db, hoje(), st.filtro && H.membro(st.filtro) ? st.filtro : '');
    h = h.replace('Anuidade conta o valor anual cadastrado no cartão.', 'Anuidade entra mês a mês (1/12 por mês): só os meses em que você já acompanhava os pontos no app e o cartão existia, até o cancelamento.');
    if ((c.cartoes || []).length) {
      var b = '<details class="sanfona" data-sanfona="custoCartoes"' + (st.sanfonas && st.sanfonas.custoCartoes ? ' open' : '') + '><summary><span class="sf-t">Anuidade por cartão</span><span class="sf-r">' + c.cartoes.length + ' cartão(ões)</span></summary><div class="sf-c">' +
        c.cartoes.map(function (k) {
          return '<div class="linha" style="padding:6px 0"><span class="meio"><span class="n" style="font-size:14px">' + esc(k.nome || 'Cartão') + (k.cancelado ? ' <span class="badge" style="background:#F1F3F5;color:#868E96">cancelado</span>' : '') + '</span><span class="s">' +
            (k.meta ? 'parcela R$ ' + k.mensal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' · isento em ' + k.isentos + ' de ' + k.meses + ' ' + (k.meses === 1 ? 'mês' : 'meses') + (k.semGasto ? ' · ' + k.semGasto + ' sem gasto informado (conta cheia)' : '')
              : (k.mensal ? 'R$ ' + k.mensal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '/mês' : 'isenta') + ' × ' + k.meses + ' ' + (k.meses === 1 ? 'mês' : 'meses')) + '</span></span><b class="num">R$ ' + k.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '</b></div>';
        }).join('') + '</div></details>';
      var alvo = '<p style="margin:0;font-size:12px;line-height:1.6;color:var(--cinza)">Não entram';
      h = h.indexOf(alvo) >= 0 ? h.replace(alvo, b + alvo) : h;
    }
    return h;
  };


  // ==================================================================== 9.8 — SEUS BANCOS: promoções e buscas olham os bancos dos seus cartões e contas
  function normB(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function bancosManuais() { var c = porId('config', 'bancos'); return (c && E.vivo(c) && json(c.valor, [])) || []; }
  function meusBancos() {
    var vistos = {}, out = [];
    (S.db.cartoes || []).filter(function (c) { return E.vivo(c) && !(E.valida(c.cancelado_em) && c.cancelado_em <= hoje()); }).map(function (c) { return String(c.banco || '').trim(); })
      .concat(bancosManuais()).forEach(function (b) { var k = normB(b); if (k && !vistos[k]) { vistos[k] = 1; out.push(b); } });
    return out;
  }
  H.meusBancos = meusBancos;
  // "C6 Bank" casa com "C6", "Banco C6", "C6 Átomos"; "Itaú" com "Itaú Personnalité"
  var GENERICAS = { banco: 1, bank: 1, cartao: 1, cartoes: 1, do: 1, da: 1, de: 1, s: 1, a: 1 };
  function chaveBanco(b) { return normB(b).split(' ').filter(function (w) { return w && !GENERICAS[w]; })[0] || ''; }
  H.bancoDaPromo = function (p) {
    var txt = ' ' + normB((p.origem || '') + ' ' + (p.destino || '') + ' ' + (p.condicao || '')) + ' ';
    return meusBancos().filter(function (b) { var k = chaveBanco(b); return k && txt.indexOf(' ' + k + ' ') >= 0; })[0] || '';
  };
  var telaPromos98 = T.promocoes;
  T.promocoes = function () {
    var h = telaPromos98(), auto = (S.db.cartoes || []).filter(E.vivo).map(function (c) { return String(c.banco || '').trim(); }).filter(Boolean), man = bancosManuais();
    var vistos = {}, autoU = auto.filter(function (b) { var k = normB(b); if (vistos[k]) return false; vistos[k] = 1; return true; });
    var b = '<span style="font-size:12px;color:var(--cinza);line-height:1.5">As buscas (sites de milhas e IA) também procuram promoções desses bancos, e as promoções deles ganham a marca “você tem”. Os bancos dos seus cartões entram sozinhos; acrescente os bancos em que você só tem conta.</span>' +
      '<div class="chips">' + autoU.map(function (x) { return '<span class="chip on" title="do cadastro de cartões">' + ic('cartao', 12) + ' ' + esc(x) + '</span>'; }).join('') +
      man.map(function (x, i) { return '<button class="chip on" data-a="bancoTirar" data-i="' + i + '" aria-label="Tirar ' + esc(x) + '">' + esc(x) + ' ✕</button>'; }).join('') + '</div>' +
      (admin() ? '<div class="campo"><label class="lbl" for="bnNovo">Banco em que você tem conta</label><div style="display:flex;gap:8px"><input id="bnNovo" type="text" maxlength="40" placeholder="ex.: C6 Bank, Inter, Nubank" style="flex:1;min-width:0"><button class="btn peq" style="height:46px;flex:none" data-a="bancoAdd">Adicionar</button></div></div>' : '');
    var sec = H.sanfona('meusBancos', 'Seus bancos e cartões', (autoU.length + man.length) + ' banco(s)', b, false);
    if ((st.promoAba || 'painel') !== 'painel') return h;
    // logo depois do texto explicativo, antes de "Em vigor"
    var j = h.indexOf('<h2 style="margin:8px 0 0');
    return j > 0 ? h.slice(0, j) + sec + h.slice(j) : h.replace('</main>', sec + '</main>');
  };
  A.bancoAdd = function () {
    var el = document.getElementById('bnNovo'), n = el ? String(el.value || '').trim() : '';
    if (!n) { H.toast('Escreva o nome do banco'); return; }
    var l = bancosManuais(); if (!l.some(function (x) { return normB(x) === normB(n); }) && !meusBancos().some(function (x) { return normB(x) === normB(n); })) l.push(n.slice(0, 40));
    S.salvar('config', { id: 'bancos', valor: JSON.stringify(l) }); APP.render(); H.toast(n + ' incluído nas buscas');
  };
  A.bancoTirar = function (d) { var l = bancosManuais(); l.splice(Number(d.i), 1); S.salvar('config', { id: 'bancos', valor: JSON.stringify(l) }); APP.render(); };

  // servidor publicado mais velho que o app: avisa na carteira
  var API_MIN = '1.25.0';
  function versaoMenor(a, b) { var x = String(a || '0').split('.').map(Number), y = String(b).split('.').map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; }
  H.versaoMenor = versaoMenor;
  APP.gancho('carteira', function () {
    if (!admin() || S.meta.modo === 'local' || !S.meta.ultimaSync || !versaoMenor(S.meta.versaoApi, API_MIN)) return '';
    return '<div class="aviso ambar"><span class="tag" style="background:var(--ambar)">!</span><span><b>Atualize o servidor</b>: o Apps Script publicado' + (S.meta.versaoApi ? ' (versão ' + esc(S.meta.versaoApi) + ')' : '') + ' é mais antigo que o app. Substitua o Code.gs e o Engine.gs, rode o setup e publique uma <b>nova versão</b> da implantação — senão funções novas dão “ação desconhecida”.</span></div>';
  });

  // ==================================================================== 9.12 — ÚLTIMOS LANÇAMENTOS (Carteira → Extrato em ordem de lançamento)
  var telaExtrato912 = T.extrato;
  function chipsModo(m) { return '<div class="chips" data-modo-extrato="1">' + [['programa', 'Por programa'], ['ultimos', 'Últimos lançamentos']].map(function (o) { return '<button class="chip ' + (m === o[0] ? 'on' : '') + '" data-a="extModo" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
  T.extrato = function () {
    var x = H.extratoCfg(), modo = x.modo || 'programa', h = telaExtrato912();
    var alvo = '<div class="no-print" style="display:flex;flex-direction:column;gap:10px">';
    h = h.replace(alvo, alvo + chipsModo(modo));
    if (modo !== 'ultimos') return h;
    h = h.replace(/<button class="btn[^"]*"[^>]*data-a="extrato(?:Pdf|Compartilhar)"[^>]*>[\s\S]*?<\/button>/g, '');
    var i = h.indexOf('<article class="doc-extrato">');
    return (i > 0 ? h.slice(0, i) : h.replace(/<\/main>$/, '')) + listaUltimos(x) + '</main>';
  };
  function listaUltimos(x) {
    var f = st.filtro && H.membro(st.filtro) ? st.filtro : '', contas = {};
    (S.db.contas || []).forEach(function (c) { if (E.vivo(c) && (!f || c.membro_id === f) && (!x.programa || c.programa_id === x.programa)) contas[c.id] = c; });
    var quando = function (m) { return String(m.criado_em || m.atualizado_em || m.data || ''); };
    var movs = (S.db.movimentos || []).filter(function (m) { return E.vivo(m) && contas[m.conta_id] && (!x.de || m.data >= x.de) && (!x.ate || m.data <= x.ate); })
      .sort(function (a, b) { return quando(b) < quando(a) ? -1 : quando(b) > quando(a) ? 1 : (b.data < a.data ? -1 : 1); });
    if (!movs.length) return '<div class="vazio">' + ic('extrato', 40, '#C5B8F5', 1.5) + '<span>Nenhum lançamento nesse filtro.</span></div>';
    var n = st.ultN || 50, cortes = E.cortesSaldoInicial(movs);
    var h = '<p style="margin:0;font-size:12.5px;color:var(--cinza)">Do mais recente para o mais antigo, na ordem em que foram lançados. Toque para abrir o programa.</p><section class="cartao" style="padding:4px 14px;gap:0">';
    h += movs.slice(0, n).map(function (m) {
      var c = contas[m.conta_id], p = H.programa(c.programa_id) || { nome: '?' }, mb = H.membro(c.membro_id), ent = E.ENTRADAS[m.tipo], antigo = E.antesDoSaldoInicial(m, cortes);
      var lanc = quando(m).length > 10 ? new Date(quando(m)) : null;
      var lancTxt = lanc && !isNaN(lanc) ? 'lançado ' + lanc.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + lanc.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
      return '<button class="linha" data-a="ir" data-t="programa" data-id="' + esc(p.id || '') + '" style="gap:10px;padding:9px 0' + (antigo ? ';opacity:.7' : '') + '">' + H.tile(p, 34, 10) +
        '<span class="meio"><span class="n" style="font-size:14px">' + esc(p.nome) + ' · <span style="font-weight:500">' + esc(H.rotuloMov(m)) + '</span></span>' +
        '<span class="s">' + E.dataBR(m.data) + (mb ? ' · ' + esc(mb.nome) : '') + (lancTxt ? ' · ' + lancTxt : '') + (antigo ? ' · já no saldo inicial' : '') + '</span></span>' +
        '<span class="v num" style="color:' + (antigo ? 'var(--cinza);text-decoration:line-through' : ent ? 'var(--verde)' : '#A51111') + '">' + (ent ? '+' : '−') + pts(m.pontos) + '</span></button>';
    }).join('') + '</section>';
    if (movs.length > n) h += '<button class="btn sec" data-a="ultMais">Ver mais (' + (movs.length - n) + ')</button>';
    return h;
  }
  A.ultimosLanc = function () { var x = H.extratoCfg(); x.modo = 'ultimos'; x.programa = ''; st.ultN = 50; H.ir('extrato'); };
  A.extModo = function (d) { H.extratoCfg().modo = d.v; st.ultN = 50; APP.render(); };
  A.ultMais = function () { st.ultN = (st.ultN || 50) + 50; APP.render(); };
  var verExtrato912 = A.verExtrato;
  A.verExtrato = function () { H.extratoCfg().modo = 'programa'; return verExtrato912.apply(this, arguments); };

  // ==================================================================== 9.13 — BARRA DE NOTÍCIAS NA CARTEIRA + ATALHOS COM "OLHINHO"
  function notCfg() { var r = porId('config', 'noticias_ia'); if (!r || !E.vivo(r)) return { itens: [] }; try { return JSON.parse(r.valor) || { itens: [] }; } catch (e) { return { itens: [] }; } }
  var RE_EN = /\b(the|and|for|with|from|your|you|now|new|how|why|what|miles|points|award|awards|sale|deal|deals|bonus|get|offer|card|status|match|lounge|flight|flights|hotel|business|class|first|best|is|are|to|of|on|in)\b/gi;
  function pareceIngles(t) { t = String(t || ''); if (/[ãõçáéíóúâêô]/i.test(t)) return false; var m = t.match(RE_EN) || []; return m.length >= 2 || (m.length === 1 && t.split(/\s+/).length <= 4); }
  function itensTicker() {
    var hj = hoje(), progs = H.programas(), n = notCfg();
    return (n.itens || []).filter(function (x) { return x.titulo && (!x.validade || x.validade >= hj) && (!x.data || E.diasEntre(x.data, hj) <= 10); })
      .map(function (x) { var meus = (x.programas || []).some(function (p) { return E.casarPrograma(p, progs); }); return { x: x, peso: (E.ehImperdivel(x) ? 4 : 0) + (meus ? 2 : 0) + (x.tipo !== 'noticia' ? 1 : 0) }; })
      .sort(function (a, b) { return b.peso - a.peso || String(b.x.data || '').localeCompare(String(a.x.data || '')); }).slice(0, 12).map(function (o) { return o.x; });
  }
  var TK_TIPO = { transferencia: ['transferência', '#F59F00', '#17151F'], promocao: ['promoção', '#FFD8A8', '#17151F'], status: ['status', '#7048E8', '#fff'], resgate: ['resgate', '#2B8A3E', '#fff'], regra: ['mudança', '#C92A2A', '#fff'], noticia: ['notícia', '#868E96', '#fff'] };
  function tickerHTML() {
    var l = itensTicker(); if (!l.length) return '';
    var item = function (x) {
      var t = TK_TIPO[x.tipo] || TK_TIPO.noticia, tag = x.fonte ? 'a href="' + esc(x.fonte) + '" target="_blank" rel="noopener"' : 'button data-a="ir" data-t="novidades"';
      return '<' + tag + ' class="tk-item">' + (E.ehImperdivel(x) ? '<span class="tk-tipo" style="background:#E8590C;color:#fff">⭐ imperdível</span>' : '') + '<span class="tk-tipo" style="background:' + t[1] + ';color:' + t[2] + '">' + t[0] + '</span>' + esc(x.titulo) + '</' + tag.split(' ')[0] + '>';
    };
    var faixa = l.map(item).join('<span class="tk-sep">•</span>');
    return '<div class="ticker" role="region" aria-label="Novidades das milhas"><button class="tk-rot" data-a="ir" data-t="novidades">' + ic('ia', 14, '#fff') + 'Novidades</button>' +
      '<div class="tk-janela"><div class="tk-faixa" style="animation-duration:' + Math.max(25, l.length * 9) + 's">' + faixa + '<span class="tk-sep">•</span><span aria-hidden="true" style="display:contents">' + faixa + '</span><span class="tk-sep">•</span></div></div></div>';
  }
  H.tickerHTML = tickerHTML;
  var ATALHOS = { vip: 'Sala VIP', reservas: 'pontos de reservas', vouchers: 'vouchers', compras: 'pontos a creditar' };
  function atalhosOcultos() { try { return localStorage.getItem('mm_atalhos_ocultos') !== '0'; } catch (e) { return true; } }
  var telaCarteira913 = T.carteira;
  T.carteira = function () {
    var h = telaCarteira913(), tk = tickerHTML();
    if (tk) {
      var i = h.indexOf('<div class="chips">'), j = h.indexOf('<section class="total">'), k = i > 0 && (j < 0 || i < j) ? i : j;
      h = k > 0 ? h.slice(0, k) + tk + h.slice(k) : h;
    }
    // Sala VIP, pontos de reservas, vouchers e pontos a creditar: escondidos atrás do olhinho (avisos urgentes continuam aparecendo)
    var achados = [], ocultos = atalhosOcultos(), pos = -1;
    h = h.replace(/<button class="aviso (\w+)" data-a="ir" data-t="(vip|reservas|vouchers|compras)"[\s\S]*?<\/button>/g, function (bloco, cor, t, off) {
      if (cor === 'vermelho' || cor === 'ambar') return bloco;
      achados.push(t); if (pos < 0) pos = off;
      return ocultos ? '<!--atalho-->' : bloco;
    });
    if (!achados.length) return h;
    var linha = '<button class="olho-atalhos" data-a="atalhosOlho" aria-pressed="' + (!ocultos) + '">' + ic('olho', 16) + '<span>' + (ocultos ? esc(achados.map(function (t) { return ATALHOS[t]; }).join(' · ')) : 'Ocultar Sala VIP, reservas, vouchers e a creditar') + '</span></button>';
    if (ocultos) { var a = h.indexOf('<!--atalho-->'); h = h.slice(0, a) + linha + h.slice(a).replace(/<!--atalho-->/g, ''); }
    else { var b = h.indexOf('<button class="aviso', pos); h = b >= 0 ? h.slice(0, b) + linha + h.slice(b) : h; }
    return h;
  };
  A.atalhosOlho = function () { try { localStorage.setItem('mm_atalhos_ocultos', atalhosOcultos() ? '0' : '1'); } catch (e) {} APP.render(); };
  // notícias guardadas ainda em inglês: traduz uma vez (Google Tradutor do Apps Script, grátis)
  var traduzindo = false;
  function traduzirGuardadas() {
    if (traduzindo || !admin() || S.meta.modo === 'local' || !navigator.onLine || !S.meta.ultimaSync || !S.db || !Array.isArray(S.db.config)) return;
    var n = notCfg(), alvo = (n.itens || []).filter(function (x) { return !x.traduzido && (x.idioma === 'en' || pareceIngles(x.titulo)) && (pareceIngles(x.titulo) || pareceIngles(x.resumo)); }).slice(0, 20);
    if (!alvo.length) return;
    traduzindo = true;
    var textos = []; alvo.forEach(function (x) { textos.push(x.titulo || '', x.resumo || ''); });
    S.ia('traduzir', { textos: textos }).then(function (r) {
      var t = r.textos || [], atual = notCfg(), mapa = {};
      alvo.forEach(function (x, i) { mapa[x.fonte || x.titulo] = { titulo: t[i * 2] || x.titulo, resumo: t[i * 2 + 1] || x.resumo }; });
      atual.itens = (atual.itens || []).map(function (x) { var m = mapa[x.fonte || x.titulo]; return m ? Object.assign({}, x, m, { traduzido: true }) : x; });
      S.salvar('config', { id: 'noticias_ia', valor: JSON.stringify(atual) }); traduzindo = false; APP.render();
    }).catch(function () { traduzindo = false; });
  }
  H.traduzirGuardadas = traduzirGuardadas;
  setTimeout(traduzirGuardadas, 6000);
  S.on(function () { setTimeout(traduzirGuardadas, 1500); });
  var estTicker = document.createElement('style');
  estTicker.textContent = '.ticker{display:flex;align-items:stretch;background:#17151F;border-radius:14px;overflow:hidden;min-height:40px}' +
    '.tk-rot{flex:none;display:flex;align-items:center;gap:6px;border:none;background:#5F3DC4;color:#fff;font:inherit;font-size:12px;font-weight:800;padding:0 12px;cursor:pointer;text-transform:uppercase;letter-spacing:.04em}' +
    '.tk-janela{flex:1;overflow:hidden;position:relative;display:flex;align-items:center;-webkit-mask-image:linear-gradient(90deg,transparent,#000 16px,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(90deg,transparent,#000 16px,#000 calc(100% - 24px),transparent)}' +
    '.tk-faixa{display:inline-flex;align-items:center;white-space:nowrap;animation:tkAndar linear infinite;will-change:transform}' +
    '.ticker:hover .tk-faixa,.ticker:focus-within .tk-faixa,.tk-faixa:active{animation-play-state:paused}' +
    '.tk-item{display:inline-flex;align-items:center;gap:7px;color:#F1EEFA;text-decoration:none;font-size:13px;font-weight:600;border:none;background:none;font-family:inherit;cursor:pointer;padding:0}' +
    '.tk-tipo{font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.03em;border-radius:6px;padding:2px 6px}.tk-sep{color:#6B6880;margin:0 14px}' +
    '@keyframes tkAndar{from{transform:translateX(0)}to{transform:translateX(-50%)}}' +
    '@media (prefers-reduced-motion:reduce){.tk-faixa{animation:none}.tk-janela{overflow-x:auto}}' +
    '.olho-atalhos{display:flex;align-items:center;gap:8px;border:1px dashed #DCD6EA;background:transparent;border-radius:12px;padding:8px 12px;font:inherit;font-size:12.5px;color:var(--cinza);cursor:pointer;text-align:left}' +
    '.olho-atalhos span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
  document.head.appendChild(estTicker);

  // ==================================================================== 9.14 — RESUMO POR E-MAIL: quando saiu e "enviar agora"
  function statusResumo() { var r = porId('config', 'resumo_status'); if (!r || !E.vivo(r)) return null; try { return JSON.parse(r.valor); } catch (e) { return null; } }
  APP.gancho('mais', function () {
    if (!admin() || S.meta.modo === 'local') return '';
    var r = statusResumo(), quando = r && isFinite(Date.parse(r.em)) ? new Date(r.em) : null, velho = !quando || Date.now() - quando.getTime() > 26 * 3600e3;
    var txt = !r ? 'ainda sem registro — toque em Enviar agora para testar' : !r.ok ? 'deu erro em ' + quando.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ': ' + esc(r.erro || '')
      : 'último enviado ' + quando.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + (r.para ? ' para ' + esc(r.para) : '') + (velho ? ' — não saiu nas últimas 24 h' : '');
    var cor = r && r.ok && !velho ? 'var(--verde)' : r && !r.ok ? '#C92A2A' : 'var(--alerta)';
    return '<div class="linha" data-resumo="1"><div class="tile" style="width:40px;height:40px;background:#F3F0FF;color:#5F3DC4">' + ic('email', 20) + '</div><span class="meio"><span class="n">Resumo diário por e-mail</span><span class="s" style="color:' + cor + '">' + txt + '</span></span>' +
      '<button class="btn sec peq" data-a="resumoAgora"' + (st.resumoEnviando ? ' disabled' : '') + ' style="flex:none">' + (st.resumoEnviando ? 'Enviando…' : 'Enviar agora') + '</button></div>';
  });
  A.resumoAgora = function () {
    st.resumoEnviando = true; APP.render();
    S.ia('resumo_agora', {}).then(function (r) {
      st.resumoEnviando = false; H.toast('Resumo enviado para ' + (r.para || 'o seu e-mail') + (r.gatilho_recriado ? ' · o envio das 7h foi religado' : ''));
      if (S.sync) S.sync(); APP.render();
    }).catch(function (e) { st.resumoEnviando = false; APP.render(); H.toast(e.message || 'Não consegui enviar'); });
  };

  // ==================================================================== 9.15 — PONTOS DE OUTRA PESSOA DENTRO DA SUA CONTA (ex.: ALL Signature com o Acácio)
  var FOL = APP.FOLHAS;
  function movsConta(id) { return (S.db.movimentos || []).filter(function (m) { return m.conta_id === id && E.vivo(m); }); }
  APP.gancho('conta', function (ctx) {
    var c = ctx.x.conta; if (!c || H.membros().length < 2 || (H.podeEditar && !admin() && !H.podeEditar('contas', c))) return '';
    var partes = E.partesDivididas(movsConta(c.id)), tem = Object.keys(partes).some(function (k) { return k !== c.membro_id && partes[k]; });
    return '<button class="btn sec peq" data-a="parteSaldoAbrir" data-id="' + esc(c.id) + '" style="align-self:flex-start">' + ic('familia', 15) + (tem ? ' Parte de outra pessoa no saldo inicial' : ' Tem pontos de outra pessoa nesta conta?') + '</button>';
  });
  // extrato só da parte da outra pessoa (para prestar contas a ela)
  APP.gancho('conta', function (ctx) {
    var c = ctx.x.conta; if (!c) return '';
    var partes = E.partesDivididas(movsConta(c.id)), ks = Object.keys(partes).filter(function (k) { return k !== c.membro_id && H.membro(k) && (movsConta(c.id).some(function (m) { return m.divide_com === k; })); });
    return ks.map(function (k) { return '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec peq" data-a="extratoParte" data-m="' + esc(k) + '" data-p="' + esc(c.programa_id) + '">' + ic('extrato', 15) + ' Extrato da parte de ' + esc(H.membro(k).nome) + '</button>' +
      '<button class="btn sec peq" data-a="resumoMesParte" data-m="' + esc(k) + '" data-p="' + esc(c.programa_id) + '">' + ic('abrir', 15) + ' Enviar o mês para ' + esc(H.membro(k).nome) + '</button></div>'; }).join('');
  });
  // leva 11.2: resumo do mês da parte da pessoa, direto para o compartilhar (WhatsApp)
  A.resumoMesParte = function (d) { var x = H.extratoCfg(); x.modo = 'programa'; x.programa = d.p; x.preset = 'mes'; x.de = hoje().slice(0, 8) + '01'; x.ate = hoje(); st.filtro = d.m; H.ir('extrato'); setTimeout(function () { A.extratoCompartilhar(); }, 50); };
  A.extratoParte = function (d) { var x = H.extratoCfg(); x.modo = 'programa'; x.programa = d.p; x.preset = 'tudo'; x.de = ''; x.ate = hoje(); st.filtro = d.m; H.ir('extrato'); };
  A.parteSaldoAbrir = function (d) {
    var c = porId('contas', d.id); if (!c) return;
    var corte = E.cortesSaldoInicial(movsConta(c.id))[c.id];
    var ja = movsConta(c.id).filter(function (m) { return m.tipo === 'saldo_inicial' && m.divide_com && m.origem === 'parte' && m.data === corte; })[0];
    var outros = H.membros().filter(function (m) { return m.id !== c.membro_id; });
    H.abrirFolha('parteSaldo', { conta_id: c.id, corte: corte || '', mov_id: ja ? ja.id : '', divide_com: ja ? ja.divide_com : (outros[0] || {}).id, pontos: ja ? String(ja.pontos) : '' });
  };
  FOL.parteSaldo = function () {
    var f = st.f, c = porId('contas', f.conta_id); if (!c) return H.cab('Parte de outra pessoa') + '<div class="vazio">Conta não encontrada.</div>';
    var p = H.programa(c.programa_id) || { nome: '' }, dono = H.membro(c.membro_id) || { nome: '' }, outros = H.membros().filter(function (m) { return m.id !== c.membro_id; });
    var h = H.cab('Pontos de outra pessoa');
    if (!f.corte) return h + '<div class="aviso ambar"><span>Esta conta ainda não tem <b>saldo inicial</b>. Lance o saldo inicial de ' + esc(dono.nome) + ' primeiro e depois volte aqui.</span></div>';
    var q = Number(H.soDigitos(f.pontos)) || 0, no = esc((H.membro(f.divide_com) || {}).nome || '');
    h += '<p style="margin:0;font-size:13px;color:var(--suave);line-height:1.5">Os pontos ficam na conta de <b>' + esc(dono.nome) + '</b> no ' + esc(p.nome) + ', mas uma parte é de outra pessoa (ex.: clube pago meio a meio). Informe quanto <b>dela</b> já estava na conta em ' + E.dataBR(f.corte) + ' (data do saldo inicial) e <b>não foi lançado</b> no saldo inicial de ' + esc(dono.nome) + '.</p>';
    h += campo('psq', 'De quem', '<select id="psq" data-f="divide_com" data-r="1">' + outros.map(function (m) { return '<option value="' + esc(m.id) + '"' + (f.divide_com === m.id ? ' selected' : '') + '>' + esc(m.nome) + '</option>'; }).join('') + '</select>');
    h += campo('psp', 'Pontos dele(a) na conta em ' + E.dataBR(f.corte), '<input id="psp" data-f="pontos" inputmode="numeric" data-live="1" value="' + esc(f.pontos || '') + '" placeholder="ex.: 5.000">');
    var atual = E.resumo(S.db, hoje()).contas.find(function (x) { return x.conta.id === c.id; }), saldo = atual ? atual.calc.saldo : 0, antes = f.mov_id ? Number((porId('movimentos', f.mov_id) || {}).pontos) || 0 : 0;
    if (q || antes) h += '<div class="aviso azul" style="padding:8px 12px"><span>A conta passa a ter <b class="num">' + pts(saldo - antes + q) + '</b> (hoje: ' + pts(saldo) + '): ' + pts(q) + ' de ' + no + ' + o resto de ' + esc(dono.nome) + '. Confira se bate com o saldo do programa.</span></div>';
    h += '<p style="margin:0;font-size:12px;color:var(--cinza)">Depois disso: reservas pagas com pontos podem sair da parte de ' + (no || 'cada um') + ' (etapa "Valores e pontos" da reserva), e você escolhe se os pontos ganhos também se dividem.</p>';
    h += '<button class="btn" data-a="parteSaldoSalvar">Salvar</button>' + (f.mov_id ? '<button class="btn sec" data-a="parteSaldoTirar">Tirar a parte</button>' : '');
    return h;
  };
  A.parteSaldoSalvar = function () {
    var f = st.f, c = porId('contas', f.conta_id), q = Number(H.soDigitos(f.pontos)) || 0;
    if (!c || !f.corte || !f.divide_com || !q) { H.toast('Informe a pessoa e os pontos'); return; }
    var antigo = f.mov_id ? porId('movimentos', f.mov_id) : null, nome = (H.membro(f.divide_com) || {}).nome || '';
    S.salvar('movimentos', Object.assign({}, antigo || { id: S.novoId('mv') }, { conta_id: c.id, data: f.corte, tipo: 'saldo_inicial', pontos: q, origem: 'parte', validade: '', descricao: 'Saldo inicial — parte de ' + nome, atividade: false, divide_com: f.divide_com, divide_pts: q, divide_pct: '', excluido: false }));
    H.fecharFolha(); H.toast(pts(q) + ' pts de ' + nome + ' guardados nesta conta');
  };
  A.parteSaldoTirar = function () { var f = st.f; if (f.mov_id) S.excluir('movimentos', f.mov_id); H.fecharFolha(); H.toast('Parte retirada'); };
  H.parteDe = function (contaId) { return E.partesDivididas(movsConta(contaId)); };

  // ==================================================================== 9.18 — TAREFAS (ex.: reservar na Accor até 20/12 para ganhar 5 mil pts)
  function tarefas() { var r = porId('config', 'tarefas'); if (!r || !E.vivo(r)) return []; try { return JSON.parse(r.valor).itens || []; } catch (e) { return []; } }
  function salvarTarefas(l) {
    var hj = hoje();   // feitas há mais de 60 dias saem da lista
    l = l.filter(function (t) { return !t.feita || !t.feita_em || E.diasEntre(t.feita_em, hj) <= 60; }).slice(0, 150);
    S.salvar('config', { id: 'tarefas', valor: JSON.stringify({ itens: l }) });
  }
  function pendentes() { return tarefas().filter(function (t) { return !t.feita; }).sort(function (a, b) { return String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')); }); }
  H.tarefasPendentes = pendentes;
  A.tarefaDaNoticia = function (d) {
    var n = notCfg(), x = (n.itens || []).find(function (i) { return (i.fonte || i.titulo) === d.k; }); if (!x) return;
    var prazo = x.validade || E.fimDoTexto(x.titulo + ' ' + (x.resumo || ''), x.data || hoje());
    H.abrirFolha('tarefa', { id: '', titulo: x.titulo, prazo: prazo || '', obs: x.resumo ? String(x.resumo).slice(0, 200) : '', link: x.fonte || '', origem: 'noticia' });
  };
  A.tarefaNova = function () { H.abrirFolha('tarefa', { id: '', titulo: '', prazo: '', obs: '', link: '' }); };
  A.tarefaEditar = function (d) { var t = tarefas().find(function (x) { return x.id === d.id; }); if (t) H.abrirFolha('tarefa', Object.assign({}, t)); };
  FOL.tarefa = function () {
    var f = st.f, h = H.cab(f.id ? 'Tarefa' : 'Nova tarefa');
    h += campo('tfT', 'O que fazer', '<input id="tfT" data-f="titulo" maxlength="140" value="' + esc(f.titulo || '') + '" placeholder="ex.: Reservar na Accor (ganha 5 mil pts)">');
    h += '<div class="lado">' + campo('tfP', 'Prazo', '<input id="tfP" type="date" data-f="prazo" value="' + esc(f.prazo || '') + '">') + campo('tfL', 'Link (opcional)', '<input id="tfL" type="url" data-f="link" value="' + esc(f.link || '') + '" placeholder="https://">') + '</div>';
    h += campo('tfO', 'Anotação (opcional)', '<input id="tfO" data-f="obs" maxlength="200" value="' + esc(f.obs || '') + '">');
    h += '<button class="btn" data-a="tarefaSalvar">Salvar</button>' + (f.id ? '<button class="btn sec" data-a="tarefaExcluir">Excluir</button>' : '');
    return h;
  };
  A.tarefaSalvar = function () {
    var f = st.f, tit = String(f.titulo || '').trim(); if (!tit) { H.toast('Diga o que fazer'); return; }
    var l = tarefas(), rec = { id: f.id || S.novoId('tf'), titulo: tit.slice(0, 140), prazo: E.valida(f.prazo) ? f.prazo : '', link: /^https?:\/\//.test(String(f.link || '')) ? String(f.link) : '', obs: String(f.obs || '').slice(0, 200), feita: !!f.feita, feita_em: f.feita_em || '', criada_em: f.criada_em || hoje(), origem: f.origem || 'manual' };
    var i = l.findIndex(function (x) { return x.id === rec.id; }); if (i >= 0) l[i] = rec; else l.push(rec);
    salvarTarefas(l); H.fecharFolha(); H.toast('Tarefa salva' + (rec.prazo ? ' · até ' + E.dataBR(rec.prazo) : ''));
  };
  A.tarefaExcluir = function () { salvarTarefas(tarefas().filter(function (x) { return x.id !== st.f.id; })); H.fecharFolha(); };
  A.tarefaFeita = function (d) {
    var l = tarefas(), t = l.find(function (x) { return x.id === d.id; }); if (!t) return;
    t.feita = !t.feita; t.feita_em = t.feita ? hoje() : ''; salvarTarefas(l); APP.render(); if (t.feita) H.toast('Feito ✓');
  };
  function linhaTarefa(t) {
    var hj = hoje(), dias = t.prazo ? E.diasEntre(hj, t.prazo) : null, cor = dias === null ? 'var(--cinza)' : dias < 0 ? '#C92A2A' : dias <= 3 ? 'var(--alerta)' : 'var(--cinza)';
    return '<div class="linha" style="gap:10px;padding:8px 0' + (t.feita ? ';opacity:.55' : '') + '"><button class="btn sec peq" style="width:32px;height:32px;padding:0;flex:none;border-radius:50%' + (t.feita ? ';background:var(--verde);color:#fff' : '') + '" data-a="tarefaFeita" data-id="' + esc(t.id) + '" aria-label="' + (t.feita ? 'Desfazer' : 'Marcar como feita') + '">' + ic('check', 15) + '</button>' +
      '<button class="meio" style="border:none;background:none;text-align:left;font:inherit;cursor:pointer;padding:0" data-a="tarefaEditar" data-id="' + esc(t.id) + '"><span class="n" style="font-size:14px' + (t.feita ? ';text-decoration:line-through' : '') + '">' + esc(t.titulo) + '</span>' +
      (t.prazo || t.obs ? '<span class="s" style="color:' + cor + '">' + (t.prazo ? (dias < 0 ? 'venceu ' : 'até ') + E.dataBR(t.prazo) + (dias !== null && dias >= 0 && dias <= 7 ? ' (' + (dias === 0 ? 'hoje' : dias + ' dia(s)') + ')' : '') : '') + (t.obs ? (t.prazo ? ' · ' : '') + esc(t.obs) : '') + '</span>' : '') + '</button>' +
      (t.link ? '<a href="' + esc(t.link) + '" target="_blank" rel="noopener" style="color:var(--roxo);flex:none">' + ic('abrir', 15) + '</a>' : '') + '</div>';
  }
  // Vencimentos: tarefas no topo
  var telaVenc918 = T.vencimentos;
  T.vencimentos = function () {
    var h = telaVenc918(), l = pendentes(), feitas = tarefas().filter(function (t) { return t.feita; }).slice(-5).reverse();
    var bloco = '<section class="cartao" data-tarefas="1" style="gap:2px"><div style="display:flex;align-items:center;gap:8px"><b style="flex:1">Tarefas' + (l.length ? ' <span style="color:var(--cinza);font-weight:600">(' + l.length + ')</span>' : '') + '</b><button class="btn sec peq" data-a="tarefaNova">+ Nova</button></div>' +
      (l.length ? l.map(linhaTarefa).join('') : '<span style="font-size:12.5px;color:var(--cinza)">Nenhuma. Em Novidades, toque em "Tarefa" numa promoção para lembrar de fazer.</span>') +
      (feitas.length ? '<details style="margin-top:4px"><summary style="font-size:12px;color:var(--cinza);cursor:pointer">Feitas (' + feitas.length + ')</summary>' + feitas.map(linhaTarefa).join('') + '</details>' : '') + '</section>';
    var i = h.indexOf('</div>', h.indexOf('data-a="horizonte"'));
    return i > 0 ? h.slice(0, i + 6) + bloco + h.slice(i + 6) : h.replace('</main>', bloco + '</main>');
  };
  // Carteira: tarefa com prazo em até 3 dias
  APP.gancho('carteira', function () {
    var hj = hoje(), l = pendentes().filter(function (t) { return t.prazo && E.diasEntre(hj, t.prazo) <= 3; });
    if (!l.length) return '';
    return '<button class="aviso ambar" data-a="ir" data-t="vencimentos" style="text-align:left"><span><b>' + (l.length === 1 ? 'Tarefa' : l.length + ' tarefas') + ':</b> ' + l.slice(0, 2).map(function (t) { return esc(t.titulo) + ' — ' + (t.prazo < hj ? 'venceu ' : 'até ') + E.dataBR(t.prazo); }).join('; ') + '</span></button>';
  });

  // ==================================================================== 9.9 — PESSOA PRIVADA: o dono não vê as contas dela (só o que dividiu com ela)
  function purgarPrivados() {
    if (!admin()) return;
    var priv = {}; (S.db.membros || []).forEach(function (m) { if (E.vivo(m) && (m.privado === true || m.privado === 'true')) priv[m.id] = 1; });
    if (!Object.keys(priv).length) return;
    var contasPriv = {}; (S.db.contas || []).forEach(function (c) { if (priv[c.membro_id]) contasPriv[c.id] = 1; });
    var vipsPriv = {}; (S.db.vip || []).forEach(function (v) { if (priv[v.membro_id]) vipsPriv[v.id] = 1; });
    var mudou = false, tira = function (t, fn) { var antes = (S.db[t] || []).length; S.db[t] = (S.db[t] || []).filter(function (r) { return !fn(r); }); if (S.db[t].length !== antes) mudou = true; };
    tira('contas', function (c) { return contasPriv[c.id]; });
    tira('movimentos', function (m) { return contasPriv[m.conta_id]; });
    ['cartoes', 'vip', 'vouchers', 'compras', 'reservas', 'metas', 'clubes', 'transferencias', 'vinculos'].forEach(function (t) { tira(t, function (r) { return priv[r.membro_id]; }); });
    tira('vip_usos', function (u) { return vipsPriv[u.vip_id]; });
    return mudou;
  }
  H.purgarPrivados = purgarPrivados;
  // leva 11.1: no aparelho do convidado, tira nomes de quem não divide pontos com ele (podiam estar guardados de antes)
  function purgarNomesConvidado() {
    if (S.meta.papel !== 'membro' || !S.meta.membroAcesso) return false;
    var mid = S.meta.membroAcesso, d = S.db, donos = {};
    (d.contas || []).forEach(function (c) { if (E.vivo(c)) donos[c.membro_id] = 1; });
    ['clubes', 'reservas'].forEach(function (t) { (d[t] || []).forEach(function (r) { if (E.vivo(r) && r.divide_com === mid) donos[r.membro_id] = 1; }); });
    var antes = (d.membros || []).length;
    d.membros = (d.membros || []).filter(function (m) { return m.id === mid || donos[m.id]; });
    return d.membros.length !== antes;
  }
  purgarPrivados(); purgarNomesConvidado();
  S.on(function () { var a = purgarPrivados(), b = purgarNomesConvidado(); if (a || b) APP.render(); });
  var estPassos = document.createElement('style');
  estPassos.textContent = '.passos{display:flex;gap:6px;background:var(--fundo2);border-radius:14px;padding:4px}' +
    '.passos .passo{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;border:none;background:none;border-radius:11px;padding:8px 6px;font:inherit;font-size:12.5px;font-weight:700;color:var(--cinza);cursor:pointer;min-height:40px}' +
    '.passos .passo.on{background:#fff;color:var(--tinta);box-shadow:0 1px 3px rgba(23,21,31,.08)}' +
    '.passos .passo-n{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:10px;background:#E4E0EC;color:var(--texto);font-size:11px;flex:none}' +
    '.passos .passo.on .passo-n{background:var(--roxo);color:#fff}.passos .passo.feito .passo-n{background:var(--verde);color:#fff}' +
    '.passos-nav{display:flex;gap:10px}.passos-nav .btn{flex:1}' +
    '@media (max-width:420px){.passos .passo{font-size:11.5px;flex-direction:column;gap:2px;padding:6px 4px}}';
  document.head.appendChild(estPassos);
})();
