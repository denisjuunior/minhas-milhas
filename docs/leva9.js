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

  // ==================================================================== 9.1 — JANELA DO CLUBE EM ETAPAS
  // Novo clube: passo a passo (Plano → Assinatura → Bônus e benefícios). Editar: as mesmas 3 abas, com Salvar sempre à mão.
  var PASSOS_CLUBE = ['Plano', 'Assinatura', 'Bônus e benefícios'];
  function passoDoBloco(el) {
    var tem = function (sel) { return el.matches && el.matches(sel) || !!(el.querySelector && el.querySelector(sel)); };
    if (tem('#kp,#km,#kn,#kq,#kd')) return 0;
    if (tem('#kv,#ka,#ki,#kdv,#kc,[data-a="clubeAtivo"]') || (el.classList && el.classList.contains('aviso'))) return 1;
    if (el.tagName === 'DETAILS' || tem('[data-a="clubePlano"]')) return 2;
    return -1;
  }
  var folhaClube91 = APP.FOLHAS.clube;
  APP.FOLHAS.clube = function () {
    var f = st.f, novo = !f.id, html = folhaClube91();
    var passo = Math.max(0, Math.min(2, Number(st.clubePasso) || 0));
    var t = document.createElement('template'); t.innerHTML = html;
    var filhos = Array.prototype.slice.call(t.content.children), ultimo = 0, rodape = [];
    filhos.forEach(function (el, i) {
      if (i === 0 && el.classList.contains('cab')) return;
      var a = el.getAttribute && el.getAttribute('data-a');
      if (a === 'clubeSalvar' || a === 'clubeExcluir') { rodape.push(el); el.remove(); return; }
      var p = passoDoBloco(el); if (p < 0) p = ultimo; ultimo = p;
      if (p !== passo) el.style.display = 'none';
      // na etapa de bônus e benefícios, as seções já vêm abertas (a não ser que você tenha fechado)
      if (p === 2 && el.tagName === 'DETAILS') { var k = el.getAttribute('data-sanfona'); if (!st.sanfonas || st.sanfonas[k] === undefined) el.setAttribute('open', ''); }
    });
    var abas = '<div class="passos" role="tablist">' + PASSOS_CLUBE.map(function (n, i) {
      var feito = novo && i < passo;
      return '<button role="tab" aria-selected="' + (i === passo) + '" class="passo' + (i === passo ? ' on' : '') + (feito ? ' feito' : '') + '" data-a="clubePasso" data-p="' + i + '"><span class="passo-n">' + (feito ? '✓' : i + 1) + '</span>' + n + '</button>';
    }).join('') + '</div>';
    var cab = t.content.firstElementChild && t.content.firstElementChild.classList.contains('cab') ? t.content.firstElementChild : null;
    if (cab) cab.insertAdjacentHTML('afterend', abas);
    var corpo = t.innerHTML; if (!cab) corpo = abas + corpo;
    var salvar = rodape.filter(function (e) { return e.getAttribute('data-a') === 'clubeSalvar'; })[0], excluir = rodape.filter(function (e) { return e.getAttribute('data-a') === 'clubeExcluir'; })[0];
    var botoes = '';
    if (novo) {
      botoes = '<div class="passos-nav">' + (passo > 0 ? '<button class="btn sec" data-a="clubePasso" data-p="' + (passo - 1) + '">Voltar</button>' : '') +
        (passo < 2 ? '<button class="btn" data-a="clubeProximo">Continuar</button>' : (salvar ? salvar.outerHTML.replace('btn lin', 'btn') : '')) + '</div>';
    } else botoes = (salvar ? salvar.outerHTML : '') + (excluir ? excluir.outerHTML : '');
    return corpo + botoes;
  };
  A.clubePasso = function (d) { st.clubePasso = Number(d.p) || 0; APP.render(); var c = document.querySelector('.folha'); if (c) c.scrollTop = 0; };
  A.clubeProximo = function () {
    var f = st.f, passo = Number(st.clubePasso) || 0;
    if (passo === 0) {
      var q = Number(H.soDigitos(f.pts_mes)), dia = Number(H.soDigitos(f.dia));
      if (!(q > 0)) { H.toast('Informe os pontos por mês'); return; }
      if (!(dia >= 1 && dia <= 31)) { H.toast('Informe o dia do crédito (1 a 31)'); return; }
    }
    if (passo === 1 && !E.valida(f.inicio)) { H.toast('Informe a partir de quando lançar'); return; }
    A.clubePasso({ p: passo + 1 });
  };
  var clubeEditar91 = A.clubeEditar;
  A.clubeEditar = function () { st.clubePasso = 0; return clubeEditar91.apply(this, arguments); };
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
