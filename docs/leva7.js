/* Minhas Milhas — leva 7: metas de viagem, qual cartão usar, acesso por pessoa (Acácio só vê a parte dele),
   backup em um clique e o aviso do resumo diário por e-mail. */
(function () {
  'use strict';
  var APP = window.MMApp, E = window.MMEngine, S = window.MMStore, H = APP.H;
  var st = APP.st, A = APP.A, T = APP.TELAS, F = APP.FOLHAS;
  var ic = H.ic, esc = H.esc, pts = H.pts, hoje = H.hoje;

  function vivos(t) { return (S.db[t] || []).filter(E.vivo); }
  function porId(t, id) { return (S.db[t] || []).find(function (x) { return x.id === id; }); }
  function admin() { return S.meta.papel !== 'membro'; }
  function filtroAtual() { return st.filtro && H.membro(st.filtro) ? st.filtro : ''; }
  function campo(id, rot, html) { return '<div class="campo"><label class="lbl" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
  function brl(n) { return 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function item(t, a, icn, bg, fg, nome, sub) { return '<button class="linha" data-a="' + a + '"' + (t ? ' data-t="' + t + '"' : '') + '><div class="tile" style="width:40px;height:40px;background:' + bg + ';color:' + fg + '">' + ic(icn, 20) + '</div><span class="meio"><span class="n">' + nome + '</span><span class="s">' + sub + '</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>'; }

  // ==================================================================== ACESSO POR PESSOA
  /* Quem entra com um e-mail cadastrado numa pessoa (ex.: Acácio) vê só a parte dele e não altera nada. */
  var membrosOrig = H.membros, salvarOrig = S.salvar, excluirOrig = S.excluir, ultimoAviso = 0;
  H.membros = function () { var l = membrosOrig(); return admin() ? l : l.filter(function (m) { return m.id === S.meta.membroAcesso; }); };
  function avisarLeitura(msg) { if (Date.now() - ultimoAviso > 4000) { ultimoAviso = Date.now(); H.toast(msg || 'Seu acesso é só para consultar'); } }
  /* Acesso "proprio" (leva 9.9): a pessoa lança e edita o que é dela — contas, pontos, cartões, vouchers, compras, reservas, metas.
     O servidor confere de novo; o que não é dela não sai do aparelho. */
  var DO_MEMBRO = { contas: 1, cartoes: 1, vip: 1, vouchers: 1, compras: 1, reservas: 1, metas: 1, clubes: 1, transferencias: 1, vinculos: 1 };
  function proprio() { return S.meta.papel === 'membro' && S.meta.acesso === 'proprio'; }
  function podeEditar(t, r) {
    if (!proprio() || !r) return false;
    var mid = S.meta.membroAcesso, atual = porId(t, r.id);
    if (DO_MEMBRO[t]) return (r.membro_id || (atual && atual.membro_id)) === mid && (!atual || atual.membro_id === mid);
    if (t === 'movimentos') { var c = porId('contas', r.conta_id || (atual && atual.conta_id)); return !!(c && c.membro_id === mid); }
    if (t === 'vip_usos') { var v = porId('vip', r.vip_id || (atual && atual.vip_id)); return !!(v && v.membro_id === mid); }
    if (t === 'programas') return !atual;
    return false;
  }
  H.podeEditar = podeEditar; H.proprio = proprio;
  var SILENCIOSAS = { config: 1, promocoes: 1, rotas: 1, planos: 1 };   // gravações automáticas do app: não avisa
  S.salvar = function (t, r) {
    if (!admin() && !podeEditar(t, r)) { if (!SILENCIOSAS[t]) avisarLeitura(proprio() ? 'Isso é do dono do app — você edita só o que é seu' : null); return Object.assign({}, porId(t, r && r.id) || {}, r); }
    if (!admin() && DO_MEMBRO[t] && !r.membro_id) r = Object.assign({}, r, { membro_id: S.meta.membroAcesso });
    return salvarOrig.apply(S, [t, r].concat(Array.prototype.slice.call(arguments, 2)));
  };
  S.excluir = function (t, id) { if (!admin() && !podeEditar(t, porId(t, id))) { avisarLeitura(proprio() ? 'Isso é do dono do app — você edita só o que é seu' : null); return; } return excluirOrig.apply(S, arguments); };
  function aplicarPapel() {
    document.body.classList.toggle('leitura', !admin() && !proprio());
    document.body.classList.toggle('proprio', proprio());
    if (!admin()) st.filtro = S.meta.membroAcesso || '';
  }
  aplicarPapel(); H.aplicarPapel = aplicarPapel;
  S.on(function () { if (S.mudouPapel) { S.mudouPapel = false; aplicarPapel(); APP.render(); } });
  var est = document.createElement('style');
  est.textContent = 'body.leitura .nav .mais,body.leitura [data-a="lancar"],body.leitura [data-a="filtro"],body.leitura .so-admin{display:none!important}' +
    '.selo-leitura{display:inline-flex;align-items:center;gap:6px;background:#FFF6E0;color:#8F5E00;border-radius:20px;padding:4px 10px;font-size:12px;font-weight:700}';
  document.head.appendChild(est);
  APP.gancho('carteira', function () {
    if (admin()) return '';
    return proprio() ? '<div class="aviso azul" style="padding:8px 12px"><span>Este é o <b>seu espaço</b>: lance seus pontos, cartões e vouchers. Você também vê o que foi dividido com você (clube, estadias). Os pontos do dono do app não aparecem aqui.</span></div>'
      : '<div class="aviso ambar" style="padding:8px 12px"><span>Você está vendo <b>só a sua parte</b>: suas contas e o que foi dividido com você (clube, estadias). O acesso é só para consulta.</span></div>';
  });
  // e-mail de acesso de cada pessoa (tela Família)
  var telaMembros = T.membros;
  T.membros = function () {
    var h = telaMembros();
    if (!admin()) return h;
    h = h.replace('Elas não precisam ter login.', 'Elas não precisam ter login. Para alguém entrar no app, cadastre o e-mail Google da pessoa e escolha se ela lança os próprios pontos ou só consulta.');
    membrosOrig().forEach(function (m) {
      var alvo = 'id="mn_' + esc(m.id) + '"', i = h.indexOf(alvo); if (i < 0) return;
      var j = h.indexOf('</div>', i); if (j < 0) return;
      var bloco = '<div class="campo"><label class="lbl" for="me_' + esc(m.id) + '">E-mail de acesso (opcional)</label><input type="email" id="me_' + esc(m.id) + '" data-memmail="' + esc(m.id) + '" value="' + esc(m.email || '') + '" placeholder="ex.: acacio@gmail.com" autocomplete="off"></div>';
      if (m.email) {
        var ac = m.acesso === 'leitura' ? 'leitura' : 'proprio', pv = m.privado === true || m.privado === 'true';
        bloco += '<div class="campo"><span class="lbl">O que ' + esc(m.nome) + ' pode fazer</span><div class="seg" style="grid-template-columns:1fr 1fr"><button class="' + (ac === 'proprio' ? 'on' : '') + '" data-a="membroAcesso" data-id="' + esc(m.id) + '" data-v="proprio">Lança os próprios pontos</button><button class="' + (ac === 'leitura' ? 'on' : '') + '" data-a="membroAcesso" data-id="' + esc(m.id) + '" data-v="leitura">Só consulta</button></div></div>' +
          '<div class="trava"><span>Não mostrar os pontos de ' + esc(m.nome) + ' para mim<small>Você continua vendo o que dividiu com ' + esc(m.nome) + ' (clube, estadias); as contas, os pontos e os cartões dele ficam só para ele</small></span><button class="sw ' + (pv ? 'on' : '') + '" data-a="membroPrivado" data-id="' + esc(m.id) + '" aria-pressed="' + pv + '" aria-label="Não mostrar os pontos de ' + esc(m.nome) + '"><i></i></button></div>';
      }
      h = h.slice(0, j + 6) + bloco + h.slice(j + 6);
    });
    return h;
  };
  document.getElementById('app').addEventListener('change', function (e) {
    var id = e.target.dataset && e.target.dataset.memmail; if (!id) return;
    e.stopImmediatePropagation();
    var v = String(e.target.value || '').trim().toLowerCase(), m = porId('membros', id);
    if (v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { H.toast('E-mail inválido'); return; }
    if (m && String(m.email || '') !== v) { S.salvar('membros', Object.assign({}, m, { email: v, acesso: m.acesso || 'proprio' })); APP.render(); H.toast(v ? 'Acesso liberado para ' + v : 'Acesso removido'); }
  }, true);
  A.membroAcesso = function (d) { var m = porId('membros', d.id); if (!m) return; S.salvar('membros', Object.assign({}, m, { acesso: d.v })); APP.render(); H.toast(d.v === 'leitura' ? m.nome + ' só consulta' : m.nome + ' lança os próprios pontos'); };
  A.membroPrivado = function (d) {
    var m = porId('membros', d.id); if (!m) return;
    var novo = !(m.privado === true || m.privado === 'true');
    S.salvar('membros', Object.assign({}, m, { privado: novo }));
    if (!novo) { S.meta.ultimoPull = ''; if (S.sync) S.sync(); }   // voltar a ver: baixa tudo de novo
    APP.render();
    H.toast(novo ? 'Os pontos de ' + m.nome + ' deixam de aparecer para você' : 'Os pontos de ' + m.nome + ' voltam a aparecer');
  };

  // ==================================================================== METAS DE VIAGEM
  var CLASSES = { economica: 'Econômica', premium: 'Premium Economy', executiva: 'Executiva', primeira: 'Primeira' };
  function progresso(m) { return E.progressoMeta(m, E.resumo(S.db, hoje()), vivos('rotas'), hoje()); }
  function cartaoMeta(m) {
    var p = progresso(m), pr = H.programa(m.programa_id), cor = E.bool(m.concluida) ? '#868E96' : p.daSoComSaldo ? '#2B8A3E' : p.da ? '#F59F00' : '#5F3DC4';
    var status = E.bool(m.concluida) ? 'concluída' : p.daSoComSaldo ? 'dá para emitir com o saldo' : p.promoFecha ? 'a promoção em vigor fecha a conta!' : p.da ? 'dá transferindo' : 'faltam ' + pts(p.falta);
    return '<section class="cartao" style="gap:8px;border-left:4px solid ' + cor + (E.bool(m.concluida) ? ';opacity:.6' : '') + '"><div style="display:flex;gap:10px;align-items:center">' + (pr ? H.tile(pr, 40) : '') +
      '<div style="flex:1;min-width:0"><b style="font-size:15px">' + esc(m.titulo) + '</b><div style="font-size:12px;color:var(--suave)">' + esc(pr ? pr.nome : '') + (m.classe ? ' · ' + esc(CLASSES[m.classe] || m.classe) : '') + (E.num(m.pessoas) > 1 ? ' · ' + E.num(m.pessoas) + ' pessoas' : '') + (m.data_alvo ? ' · até ' + E.dataBR(m.data_alvo) + (p.dias != null && p.dias >= 0 ? ' (' + p.dias + ' dias)' : '') : '') + '</div></div>' +
      '<div style="text-align:right"><div class="num" style="font-size:20px;font-weight:800">' + p.pct + '%</div></div></div>' +
      '<div style="position:relative;height:10px;border-radius:5px;background:#F0EEF5;overflow:hidden"><i style="position:absolute;left:0;top:0;bottom:0;width:' + p.pct + '%;background:' + cor + ';opacity:.45"></i><i style="position:absolute;left:0;top:0;bottom:0;width:' + p.pctSaldo + '%;background:' + cor + '"></i></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:12.5px"><span>' + pts(p.proprio) + ' no programa · ' + pts(p.comTransferencias) + ' transferindo</span><b class="num">' + pts(p.alvo) + '</b></div>' +
      '<div style="display:flex;align-items:center;gap:8px"><span class="badge" style="background:' + cor + ';color:#fff">' + status + '</span><button class="btn sec peq so-admin" style="margin-left:auto" data-a="metaEditar" data-id="' + esc(m.id) + '">' + ic('editar', 14) + ' Editar</button></div></section>';
  }
  T.metas = function () {
    var f = filtroAtual(), l = vivos('metas').filter(function (m) { return !f || !m.membro_id || m.membro_id === f; })
      .sort(function (a, b) { return (E.bool(a.concluida) ? 1 : 0) - (E.bool(b.concluida) ? 1 : 0) || String(a.data_alvo || '9').localeCompare(String(b.data_alvo || '9')); });
    var h = '<main class="tela"><div class="topo"><h1>Metas</h1>' + (admin() ? '<button class="btn peq" data-a="metaEditar" data-id="">+ Nova</button>' : H.indicadorSync()) + '</div>';
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Quanto falta para cada viagem. A barra escura é o que já está no programa; a clara é o que chega transferindo (com os bônus em vigor). Quando uma promoção fecha a conta, o app avisa aqui e no e-mail diário.</p>';
    if (!l.length) h += '<div class="vazio">' + ic('aviao', 40, '#9AC2EE', 1.5) + '<span>Nenhuma meta. Crie aqui ou toque em “Virar meta” numa pesquisa do Planejar viagem.</span></div>';
    l.forEach(function (m) { h += cartaoMeta(m); });
    return h + '</main>';
  };
  F.meta = function () {
    var f = st.f, novo = !f.id, pr = H.programa(f.programa_id);
    var h = H.cab(novo ? 'Nova meta' : 'Editar meta');
    h += campo('mtT', 'Viagem', '<input id="mtT" data-f="titulo" maxlength="60" value="' + esc(f.titulo) + '" placeholder="ex.: China 10/2027 em executiva">');
    h += '<div class="campo"><span class="lbl">Emitir em</span>' + H.gradeProgramas(f.programa_id, 'metaProg') + '</div>';
    h += '<div class="lado">' + campo('mtP', 'Pontos/milhas necessários (total)', '<input id="mtP" data-f="pontos_txt" inputmode="numeric" data-live="1" value="' + esc(f.pontos_txt ? pts(H.soDigitos(f.pontos_txt)) : '') + '" placeholder="ex.: 320.000">') +
      campo('mtD', 'Até quando', '<input id="mtD" type="date" data-f="data_alvo" value="' + esc(f.data_alvo) + '">') + '</div>';
    h += '<div class="lado">' + campo('mtC', 'Classe', '<select id="mtC" data-f="classe"><option value="">—</option>' + Object.keys(CLASSES).map(function (k) { return '<option value="' + k + '"' + (f.classe === k ? ' selected' : '') + '>' + CLASSES[k] + '</option>'; }).join('') + '</select>') +
      campo('mtN', 'Pessoas', '<input id="mtN" data-f="pessoas" inputmode="numeric" maxlength="2" value="' + esc(f.pessoas || 1) + '">') + '</div>';
    var ms = H.membros(); if (ms.length > 1) h += campo('mtM', 'Saldo de quem conta', '<select id="mtM" data-f="membro_id" data-r="1"><option value="">Família toda</option>' + ms.map(function (m) { return '<option value="' + esc(m.id) + '"' + (f.membro_id === m.id ? ' selected' : '') + '>' + esc(m.nome) + '</option>'; }).join('') + '</select>');
    var n = Number(H.soDigitos(f.pontos_txt));
    if (pr && n) { var p = E.progressoMeta({ pontos: n, programa_id: pr.id, membro_id: f.membro_id }, E.resumo(S.db, hoje()), vivos('rotas'), hoje()); h += '<div class="aviso ' + (p.da ? 'verde' : 'azul') + '" style="padding:8px 12px"><span>Hoje: ' + pts(p.comTransferencias) + ' de ' + pts(n) + ' (' + p.pct + '%)' + (p.falta ? ' — faltam ' + pts(p.falta) : ' — já dá!') + '</span></div>'; }
    h += '<button class="btn lin" data-a="metaSalvar">Salvar meta</button>';
    if (!novo) h += '<div class="chips"><button class="btn sec peq" data-a="metaConcluir">' + (E.bool(f.concluida) ? 'Reabrir' : 'Marcar como concluída') + '</button><button class="btn perigo peq" data-a="metaExcluir">' + (st.confirmar === f.id ? 'Toque de novo' : 'Excluir') + '</button></div>';
    return h;
  };
  A.metaProg = function (d) { st.f.programa_id = d.id; APP.render(); };
  A.metaEditar = function (d) {
    var m = d.id ? porId('metas', d.id) : null, ps = H.programas();
    H.abrirFolha('meta', m ? Object.assign({}, m, { pontos_txt: String(m.pontos || '') }) : { titulo: '', programa_id: (ps.find(function (p) { return /smiles/i.test(p.nome); }) || ps[0] || {}).id, pontos_txt: '', data_alvo: '', classe: '', pessoas: 1, membro_id: '' });
  };
  A.metaDaViagem = function (d) {
    H.abrirFolha('meta', { titulo: d.t || 'Viagem', programa_id: d.p, pontos_txt: String(d.n || ''), data_alvo: '', classe: d.c || '', pessoas: Number(d.q) || 1, membro_id: '' });
  };
  A.metaSalvar = function () {
    var f = st.f, n = Number(H.soDigitos(f.pontos_txt));
    if (!String(f.titulo || '').trim() || !f.programa_id || !(n > 0)) { H.toast('Informe viagem, programa e pontos'); return; }
    S.salvar('metas', { id: f.id || S.novoId('mt'), titulo: String(f.titulo).trim(), programa_id: f.programa_id, pontos: n, data_alvo: E.valida(f.data_alvo) ? f.data_alvo : '', classe: f.classe || '',
      pessoas: Number(H.soDigitos(f.pessoas)) || 1, membro_id: f.membro_id || '', obs: f.obs || '', concluida: E.bool(f.concluida) });
    H.fecharFolha(); H.toast(st.tela === 'metas' ? 'Meta salva' : 'Meta salva — acompanhe em Metas');
  };
  A.metaConcluir = function () { var m = porId('metas', st.f.id); if (m) S.salvar('metas', Object.assign({}, m, { concluida: !E.bool(m.concluida) })); H.fecharFolha(); };
  A.metaExcluir = function () { if (st.confirmar !== st.f.id) { st.confirmar = st.f.id; APP.render(); return; } st.confirmar = null; S.excluir('metas', st.f.id); H.fecharFolha(); };
  APP.gancho('carteira', function (ctx) {
    var l = vivos('metas').filter(function (m) { return !E.bool(m.concluida) && (!ctx.filtro || !m.membro_id || m.membro_id === ctx.filtro); }); if (!l.length) return '';
    var ps = l.map(function (m) { return { m: m, p: progresso(m) }; }).sort(function (a, b) { return b.p.pct - a.p.pct; }), top = ps[0], fecha = ps.filter(function (x) { return x.p.promoFecha; })[0];
    var x = fecha || top;
    return '<button class="aviso ' + (fecha ? 'verde' : 'azul') + '" data-a="ir" data-t="metas" style="align-items:center"><span class="tile" style="width:40px;height:40px;background:#1C7ED6;color:#fff">' + ic('aviao', 20) + '</span><span style="flex:1"><b>' + esc(x.m.titulo) + '</b> · ' + x.p.pct + '%' +
      (fecha ? '<br>A promoção em vigor fecha a conta — dá para emitir!' : '<br>' + (x.p.falta ? 'faltam ' + pts(x.p.falta) : 'já dá para emitir') + (l.length > 1 ? ' · +' + (l.length - 1) + ' meta(s)' : '')) + '</span></button>';
  });

  // ==================================================================== QUAL CARTÃO USAR
  function cotUSD() { return (H.cotacao && H.cotacao('USD', 'BRL')) || 5.5; }
  T.qualcartao = function () {
    var v = st.qcValor || '', f = filtroAtual(), tipo = st.qcTipo || 'nacional', l = E.melhorCartao(S.db.cartoes, E.num(v), cotUSD(), f, tipo);
    var h = '<main class="tela"><div class="topo"><h1>Qual cartão usar?</h1>' + H.indicadorSync() + '</div>';
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Digite o valor da compra e veja qual cartão rende mais pontos (pontos por dólar × cotação de hoje: US$ 1 = ' + brl(cotUSD()) + ').</p>';
    h += '<section class="cartao" style="gap:10px">' + campo('qcV', 'Valor da compra (R$)', '<input id="qcV" data-qc="1" inputmode="numeric" value="' + esc(v ? Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '') + '" placeholder="0,00" style="font-size:22px;font-weight:800">') +
      '<div class="seg" data-qctipo="1" style="grid-template-columns:repeat(3,1fr)">' + [['nacional', 'Nacional'], ['internacional', 'Internacional'], ['parceiro', 'Na parceira']].map(function (o) { return '<button class="' + (tipo === o[0] ? 'on' : '') + '" data-a="qcTipo" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></section>';
    var semPts = vivos('cartoes').filter(function (c) { return !E.pontuacaoCartao(c).length; });
    if (!l.length) h += '<div class="vazio">' + ic('cartao', 40, '#B9A8F5', 1.5) + '<span>Cadastre os cartões com “pontos por dólar” para comparar.</span></div>';
    var max = l.length ? l[0].pontos || 1 : 1;
    l.forEach(function (x, i) {
      var p = H.programa(x.programa_id), c = x.cartao;
      h += '<section class="cartao" style="gap:6px;' + (i === 0 && E.num(v) ? 'border:2px solid #2B8A3E' : '') + '"><div style="display:flex;gap:10px;align-items:center"><span style="width:42px;height:28px;border-radius:6px;background:' + esc(c.cor || '#17151F') + (c.foto ? ' url(' + c.foto + ') center/cover' : '') + ';flex:none"></span>' +
        '<div style="flex:1;min-width:0"><b>' + esc(c.nome) + '</b>' + (i === 0 && E.num(v) ? ' <span class="badge" style="background:#2B8A3E;color:#fff">melhor</span>' : '') + '<div style="font-size:12px;color:var(--suave);line-height:1.45">' + (c.banco ? esc(c.banco) + ' · ' : '') + x.porPrograma.map(function (pp) { var pr = H.programa(pp.programa_id); return String(Math.round(pp.taxa * 100) / 100).replace('.', ',') + ' pt/US$' + (pr ? ' → ' + esc(pr.nome) : '') + (tipo === 'parceiro' && pp.parceiro ? ' (na ' + esc(pp.parceiro) + ')' : ''); }).join(' + ') + '</div>' +
        (E.num(v) && x.porPrograma.length > 1 ? '<div style="font-size:12px;margin-top:2px">' + x.porPrograma.map(function (pp) { var pr = H.programa(pp.programa_id); return '<b class="num">+' + pts(pp.pontos) + '</b> ' + esc(pr ? pr.nome : ''); }).join(' + ') + '</div>' : '') + '</div>' +
        '<div class="num" style="font-size:20px;font-weight:800">' + (E.num(v) ? '+' + pts(x.pontos) : '') + '</div></div>' +
        (E.num(v) ? '<div style="height:6px;border-radius:3px;background:#F0EEF5;overflow:hidden"><i style="display:block;height:100%;width:' + Math.round(x.pontos / max * 100) + '%;background:' + (i === 0 ? '#2B8A3E' : '#B9A8F5') + '"></i></div>' : '') + '</section>';
    });
    if (semPts.length) h += '<p style="margin:0;font-size:12px;color:var(--cinza)">Sem “pontos por dólar” cadastrado: ' + esc(semPts.map(function (c) { return c.nome; }).join(', ')) + '.</p>';
    return h + '</main>';
  };
  document.getElementById('app').addEventListener('input', function (e) {
    if (!e.target.dataset || !e.target.dataset.qc) return;
    e.stopImmediatePropagation();
    var d = String(e.target.value).replace(/\D/g, '').replace(/^0+/, ''), n = d ? Number(d) / 100 : 0;
    st.qcValor = n ? String(n) : '';
    e.target.value = n ? n.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';
    clearTimeout(tQc); tQc = setTimeout(APP.render, 450);
  }, true);
  var tQc = null;
  A.qcTipo = function (d) { st.qcTipo = d.v; APP.render(); };
  var telaCartoes = T.cartoes;
  T.cartoes = function () { var h = telaCartoes(), i = h.indexOf('</p>'); var b = '<button class="aviso azul" data-a="ir" data-t="qualcartao"><span class="tag" style="background:#2B8A3E">' + ic('cartao', 14, '#fff', 2) + '</span><span><b>Qual cartão usar?</b> Compare quantos pontos cada cartão rende numa compra.</span></button>'; return i > 0 ? h.slice(0, i + 4) + b + h.slice(i + 4) : b + h; };

  // ==================================================================== BACKUP EM UM CLIQUE
  T.backup = function () {
    var n = 0; Object.keys(S.db).forEach(function (t) { n += (S.db[t] || []).length; });
    var h = '<main class="tela"><div class="topo"><h1>Backup</h1>' + H.indicadorSync() + '</div>';
    h += '<section class="cartao" style="gap:10px"><b style="font-size:15px">Baixar tudo num arquivo</b><p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Um arquivo .json com todas as abas (' + n + ' registros). As senhas do cofre vão cifradas — só abrem com a sua senha mestra.</p><button class="btn lin" data-a="backupBaixar">' + ic('extrato', 17, '#fff') + ' Baixar backup agora</button></section>';
    if (admin()) h += '<section class="cartao" style="gap:10px"><b style="font-size:15px">Restaurar de um arquivo</b><p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Junta o conteúdo do arquivo com o que está no app (o que tiver o mesmo código é substituído pela versão do arquivo). Nada é apagado.</p>' +
      '<label class="btn sec lin" style="position:relative;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer">' + ic('anexo', 17) + ' Escolher arquivo de backup<input type="file" accept="application/json,.json" data-restaurar="1" style="position:absolute;width:1px;height:1px;opacity:0"></label>' +
      (st.restaurar ? '<div class="aviso ambar" style="padding:10px 12px;align-items:center"><span style="flex:1">Arquivo de ' + esc(st.restaurar.data || '?') + ' com <b>' + st.restaurar.total + '</b> registros. Restaurar?</span><button class="btn peq" data-a="backupRestaurar">Restaurar</button></div>' : '') + '</section>';
    h += '<section class="cartao" style="gap:6px"><b style="font-size:15px">Automático</b><p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Tudo fica na sua planilha do Google, e todo dia 1º o servidor guarda uma cópia dela em <b>Drive › Minhas Milhas › Backups</b> (mantém as 12 mais recentes).</p></section>';
    return h + '</main>';
  };
  A.backupBaixar = function () {
    var dados = {}; Object.keys(S.db).forEach(function (t) { dados[t] = S.db[t]; });
    var blob = new Blob([JSON.stringify({ app: 'Minhas Milhas', versao: 7, data: hoje(), gerado_em: new Date().toISOString(), dados: dados }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'MinhasMilhas-backup-' + hoje() + '.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    H.toast('Backup baixado');
  };
  document.getElementById('app').addEventListener('change', function (e) {
    if (!e.target.dataset || !e.target.dataset.restaurar || !e.target.files || !e.target.files[0]) return;
    e.stopImmediatePropagation();
    var r = new FileReader();
    r.onload = function () {
      try {
        var j = JSON.parse(String(r.result)); if (!j || j.app !== 'Minhas Milhas' || !j.dados) throw new Error();
        var total = 0; Object.keys(j.dados).forEach(function (t) { if (Array.isArray(j.dados[t]) && S.db[t]) total += j.dados[t].length; });
        st.restaurar = { data: j.data, total: total, dados: j.dados }; APP.render();
      } catch (x) { H.toast('Esse arquivo não é um backup do Minhas Milhas'); }
    };
    r.readAsText(e.target.files[0]); e.target.value = '';
  }, true);
  A.backupRestaurar = function () {
    var b = st.restaurar; if (!b || !admin()) return; var n = 0;
    Object.keys(b.dados).forEach(function (t) { if (!S.db[t] || !Array.isArray(b.dados[t])) return; b.dados[t].forEach(function (reg) { if (reg && reg.id) { S.salvar(t, reg); n++; } }); });
    st.restaurar = null; APP.render(); H.toast(n + ' registros restaurados');
  };


  // ==================================================================== PROMOÇÃO NA RESERVA DE HOTEL (ex.: 4x pontos pelo app)
  var folhaReservaP = F.reserva;
  F.reserva = function () {
    var f = st.f, h = folhaReservaP(), t = f.promo_tipo || '';
    var b = '<div class="chips"><button class="chip ' + (!t ? 'on' : '') + '" data-a="resPromo" data-v="">Sem promoção</button><button class="chip ' + (t === 'mult' ? 'on' : '') + '" data-a="resPromo" data-v="mult">Multiplica os pontos</button><button class="chip ' + (t === 'fixo' ? 'on' : '') + '" data-a="resPromo" data-v="fixo">Pontos a mais</button></div>';
    if (t) b += '<div class="lado">' + campo('rpmV', t === 'mult' ? 'Multiplica por (x)' : 'Pontos a mais', '<input id="rpmV" data-f="promo_valor" inputmode="decimal" data-live="1" value="' + esc(f.promo_valor || '') + '" placeholder="' + (t === 'mult' ? 'ex.: 4' : 'ex.: 2000') + '">') +
      campo('rpmO', 'Condição', '<input id="rpmO" data-f="promo_obs" maxlength="80" value="' + esc(f.promo_obs || '') + '" placeholder="ex.: Black Friday, reservando pelo app ALL">') + '</div>' +
      '<span style="font-size:12px;color:var(--cinza);line-height:1.5">' + (t === 'mult' ? 'Multiplica os pontos base (ex.: 4x = base + 3x a mais). O bônus do status e os pontos de status continuam normais.' : 'Pontos extras somados à previsão (não contam como pontos de status).') + ' Promoções costumam creditar os pontos extras depois — confira no extrato.</span>';
    var resumo = t === 'mult' && E.num(f.promo_valor) > 1 ? String(E.num(f.promo_valor)).replace('.', ',') + 'x' + (f.promo_obs ? ' · ' + esc(f.promo_obs) : '') : t === 'fixo' && E.num(f.promo_valor) ? '+' + pts(f.promo_valor) + ' pts' + (f.promo_obs ? ' · ' + esc(f.promo_obs) : '') : 'nenhuma';
    b = H.sanfona ? H.sanfona('resPromo', 'Promoção da reserva', resumo, b, !!t) : b;
    var alvo = '<section style="background:';
    var i = h.indexOf(alvo, h.indexOf('Categoria do hotel'));
    return i > 0 ? h.slice(0, i) + b + h.slice(i) : h.replace('<button class="btn lin" data-a="reservaSalvar"', b + '<button class="btn lin" data-a="reservaSalvar"');
  };
  A.resPromo = function (d) { st.f.promo_tipo = d.v; if (!d.v) { st.f.promo_valor = ''; st.f.promo_obs = ''; } st.sanfonas = st.sanfonas || {}; st.sanfonas.resPromo = true; APP.render(); };
  var reservaSalvarP = A.reservaSalvar;
  A.reservaSalvar = function () {
    var f = st.f, id = f.id, antes = (S.db.reservas || []).length;
    var tipo = f.promo_tipo || '', valor = tipo ? E.num(String(f.promo_valor || '').replace(',', '.')) : 0, obs = tipo ? String(f.promo_obs || '').trim() : '';
    reservaSalvarP.apply(this, arguments);
    var r = id ? porId('reservas', id) : ((S.db.reservas || []).length > antes ? S.db.reservas[S.db.reservas.length - 1] : null);
    if (!r || st.folha) return;   // não salvou (ex.: datas erradas)
    var novo = Object.assign({}, r, { promo_tipo: valor ? tipo : '', promo_valor: valor || '', promo_obs: valor ? obs : '' });
    var p = H.programa(r.programa_id), pv = p ? E.previsaoReserva(novo, p, H.contaDe(r.membro_id, r.programa_id) || {}) : null;
    if (pv && r.situacao !== 'creditada') novo.pts_previstos = pv.total;
    S.salvar('reservas', novo);
    if (pv && pv.promo) H.toast('Reserva salva · ' + pts(pv.total) + ' pts previstos (' + pts(pv.promo) + ' da promoção)');
  };
  var telaReservasP = T.reservas;
  T.reservas = function () {
    var h = telaReservasP();
    vivos('reservas').forEach(function (r) {
      if (!r.promo_tipo || !E.num(r.promo_valor)) return;
      var tag = '<span class="badge" style="background:#FFE3EC;color:#A61E4D">' + (r.promo_tipo === 'mult' ? String(E.num(r.promo_valor)).replace('.', ',') + 'x pontos' : '+' + pts(r.promo_valor) + ' promo') + (r.promo_obs ? ' · ' + esc(r.promo_obs.slice(0, 24)) : '') + '</span>';
      var b = '<button class="btn sec peq" data-a="reservaEditar" data-id="' + esc(r.id) + '">';
      h = h.replace(b, tag + b);
    });
    return h;
  };


  // ==================================================================== BENEFÍCIOS DO CLUBE (ex.: Experiências Absolute do ALL Signature)
  function bens(c) { return E.beneficiosClube(c, hoje()); }
  var folhaClubeB = F.clube;
  F.clube = function () {
    var f = st.f, h = folhaClubeB(), tem = !!f.ben_nome;
    var b = '<div class="lado">' + campo('cbN', 'Benefício', '<input id="cbN" data-f="ben_nome" maxlength="50" value="' + esc(f.ben_nome || '') + '" placeholder="ex.: Experiência Absolute" data-live="1">') +
      campo('cbC', 'Libera a cada (meses)', '<input id="cbC" data-f="ben_cada" inputmode="numeric" maxlength="2" data-live="1" value="' + esc(f.ben_cada || '') + '" placeholder="4">') + '</div>' +
      '<div class="lado">' + campo('cbV', 'Vale por (meses)', '<input id="cbV" data-f="ben_validade" inputmode="numeric" maxlength="2" data-live="1" value="' + esc(f.ben_validade || '') + '" placeholder="12">') +
      campo('cbL', 'Níveis (0 = sem níveis)', '<input id="cbL" data-f="ben_niveis" inputmode="numeric" maxlength="1" data-live="1" value="' + esc(f.ben_niveis === undefined ? '' : f.ben_niveis) + '" placeholder="3">') + '</div>' +
      '<button class="btn sec peq" data-a="clubeBenPadrao">Usar o padrão do ALL Signature</button>';
    var l = tem ? E.beneficiosClube(Object.assign({}, f, { id: f.id || 'novo' }), hoje()) : [];
    if (tem && !E.valida(f.assinado_em)) b += '<span style="font-size:12px;color:#C92A2A">Informe a data em que assinou o clube — a contagem começa nela.</span>';
    if (l.length || (l.proximo && tem)) b += '<div style="font-size:12.5px;line-height:1.6">' + l.map(function (x) { return (x.situacao === 'usado' ? '✓ ' : x.situacao === 'perdido' ? '✗ ' : '● ') + E.dataBR(x.liberado) + (x.nivel ? ' · nível ' + x.nivel : '') + ' · ' + (x.situacao === 'usado' ? 'usado em ' + E.dataBR(x.usado_em) : x.situacao === 'perdido' ? 'venceu em ' + E.dataBR(x.vence) : 'vence ' + E.dataBR(x.vence)); }).join('<br>') +
      (l.proximo ? '<br><span style="color:var(--cinza)">Próximo: ' + E.dataBR(l.proximo.liberado) + (l.proximo.nivel ? ' · nível ' + l.proximo.nivel : '') + '</span>' : '') + '</div>' +
      '<span style="font-size:11.5px;color:var(--cinza);line-height:1.5">Libera no dia do crédito' + (H.soDigitos(f.dia) ? ' (dia ' + Math.min(28, Number(H.soDigitos(f.dia))) + ')' : '') + ', no mesmo ciclo do bônus' + (/^\d{4}-\d{2}$/.test(String(f.ciclo_ref || '')) ? ' (a partir do 1º bônus informado)' : '') + '.</span>';
    var disp = l.filter(function (x) { return x.situacao === 'disponivel'; }).length;
    b = H.sanfona ? H.sanfona('clubeBen', 'Benefícios do clube', tem ? esc(f.ben_nome) + (disp ? ' · ' + disp + ' para usar' : '') : 'nenhum', b, false) : b;
    return h.replace('<button class="btn lin" data-a="clubeSalvar"', b + '<button class="btn lin" data-a="clubeSalvar"');
  };
  A.clubeBenPadrao = function () { var f = st.f; f.ben_nome = 'Experiência Absolute'; f.ben_cada = '4'; f.ben_validade = '12'; f.ben_niveis = '3'; APP.render(); };
  var clubeSalvarB = A.clubeSalvar;
  A.clubeSalvar = function () {
    var f = st.f, id = f.id, antes = (S.db.clubes || []).length;
    var ben = { ben_nome: String(f.ben_nome || '').trim(), ben_cada: Number(H.soDigitos(f.ben_cada)) || '', ben_validade: Number(H.soDigitos(f.ben_validade)) || '', ben_niveis: f.ben_niveis === '' || f.ben_niveis == null ? '' : Number(H.soDigitos(f.ben_niveis)) };
    if (!ben.ben_nome) { ben.ben_cada = ''; ben.ben_validade = ''; ben.ben_niveis = ''; }
    clubeSalvarB.apply(this, arguments);
    var c = id ? porId('clubes', id) : ((S.db.clubes || []).length > antes ? S.db.clubes[S.db.clubes.length - 1] : null);
    if (c && ['ben_nome', 'ben_cada', 'ben_validade', 'ben_niveis'].some(function (k) { return String(c[k] == null ? '' : c[k]) !== String(ben[k]); })) S.salvar('clubes', Object.assign({}, c, ben));
  };
  var telaClubesB = T.clubes;
  T.clubes = function () {
    var h = telaClubesB();
    vivos('clubes').forEach(function (c) {
      var l = bens(c); if (!l.length && !l.proximo) return;
      var disp = l.filter(function (x) { return x.situacao === 'disponivel' || x.situacao === 'agendado'; });
      var bloco = '<div style="margin:-4px 0 10px 52px;display:flex;flex-direction:column;gap:6px">' + disp.map(function (x) {
        if (x.situacao === 'agendado') return '<div style="display:flex;align-items:center;gap:8px;background:var(--verde-claro);border-radius:12px;padding:8px 10px;font-size:12.5px"><span style="flex:1"><b>' + esc(x.nome) + (x.nivel ? ' · nível ' + x.nivel : '') + ' agendada</b>' + (x.obs ? ' · ' + esc(x.obs) : '') + '<br><span style="color:var(--cinza)">dia ' + E.dataBR(x.data_exp) + (x.pode_desistir ? ' · desistir sem perder até ' + E.dataBR(x.desistir_ate) : '') + '</span></span><button class="btn sec peq so-admin" data-a="benUsar" data-c="' + esc(c.id) + '" data-b="' + esc(x.id) + '">Ver</button></div>';
        return '<div style="display:flex;align-items:center;gap:8px;background:' + (x.dias <= 60 ? '#FFF0F6' : 'var(--fundo2)') + ';border-radius:12px;padding:8px 10px;font-size:12.5px"><span style="flex:1"><b>' + esc(x.nome) + (x.nivel ? ' · nível ' + x.nivel : '') + '</b><br><span style="color:' + (x.dias <= 60 ? '#C2255C' : 'var(--cinza)') + '">liberado ' + E.dataBR(x.liberado) + ' · vence ' + E.dataBR(x.vence) + ' (' + x.dias + ' dias)</span></span>' +
          '<button class="btn peq so-admin" data-a="benUsar" data-c="' + esc(c.id) + '" data-b="' + esc(x.id) + '">Agendar</button></div>';
      }).join('') + (l.proximo ? '<span style="font-size:11.5px;color:var(--cinza)">Próximo ' + esc(l[0] ? l[0].nome : c.ben_nome) + ': ' + E.dataBR(l.proximo.liberado) + (l.proximo.nivel ? ' (nível ' + l.proximo.nivel + ')' : '') + (l.some(function (x) { return x.situacao === 'usado'; }) ? ' · usados: ' + l.filter(function (x) { return x.situacao === 'usado'; }).length : '') + '</span>' : '') + '</div>';
      var alvo = '<button class="linha" data-a="clubeEditar" data-id="' + esc(c.id) + '">', i = h.indexOf(alvo); if (i < 0) return;
      var j = h.indexOf('</button>', i + alvo.length); if (j < 0) return;
      h = h.slice(0, j + 9) + bloco + h.slice(j + 9);
    });
    return h;
  };
  F.beneficioUso = function () {
    var f = st.f, c = porId('clubes', f.clube_id), x = c && bens(c).find(function (k) { return k.id === f.ben_id; });
    if (!x) return H.cab('Benefício');
    var h = H.cab(x.usado ? 'Agendamento' : 'Agendar / usar');
    h += '<p style="margin:0;font-size:14px"><b>' + esc(x.nome) + (x.nivel ? ' · nível ' + x.nivel : '') + '</b> · liberado ' + E.dataBR(x.liberado) + ' · vence ' + E.dataBR(x.vence) + '</p>';
    if (x.nivel) h += '<p style="margin:0;font-size:12.5px;color:var(--suave)">Com o nível ' + x.nivel + ' você pode escolher experiências ' + (x.nivel === 1 ? 'do nível 1' : x.nivel === 2 ? 'dos níveis 1 ou 2' : 'dos níveis 1, 2 ou ' + x.nivel) + '. O titular precisa participar; não gera pontos.</p>';
    if (/absolute/i.test(x.nome)) h += '<a href="https://www.allsignature.com.br/experiencias-absolute" target="_blank" rel="noopener" style="font-size:13px;color:var(--roxo)">' + ic('abrir', 13) + ' Agendar na plataforma ALL Signature</a>';
    h += '<div class="lado">' + campo('buA', 'Agendei em', '<input id="buA" type="date" data-f="agendado_em" value="' + esc(f.agendado_em) + '" data-r="1">') + campo('buD', 'Data da experiência', '<input id="buD" type="date" data-f="data_exp" value="' + esc(f.data_exp) + '" data-r="1">') + '</div>';
    h += campo('buO', 'O que é', '<input id="buO" data-f="obs" maxlength="80" value="' + esc(f.obs || '') + '" placeholder="ex.: jantar no Fairmont Rio">');
    if (E.valida(f.agendado_em) && E.valida(f.data_exp)) { var lim = [E.addDias(f.agendado_em, 7), E.addDias(f.data_exp, -3)].sort()[0]; h += '<div class="aviso ' + (hoje() <= lim ? 'azul' : 'ambar') + '" style="padding:8px 12px"><span>' + (hoje() <= lim ? 'Dá para desistir sem perder até <b>' + E.dataBR(lim) + '</b> (7 dias após agendar e até 72 h antes).' : 'Prazo de desistência já passou — se cancelar agora, a experiência conta como usada.') + ' O uso já conta a partir da confirmação do hotel.</span></div>'; }
    h += '<button class="btn lin" data-a="benSalvar">' + (x.usado ? 'Salvar' : 'Marcar como agendada') + '</button>';
    if (x.usado) h += '<button class="btn perigo lin" data-a="benDesistir">' + (x.pode_desistir ? 'Desisti dentro do prazo (devolver a experiência)' : 'Desfazer (lancei errado)') + '</button>';
    return h;
  };
  A.benUsar = function (d) {
    var c = porId('clubes', d.c), x = c && bens(c).find(function (k) { return k.id === d.b; });
    H.abrirFolha('beneficioUso', { clube_id: d.c, ben_id: d.b, agendado_em: x && x.agendado_em || hoje(), data_exp: x && x.data_exp || '', obs: x && x.obs || '' });
  };
  function usosDe(c) { var u = c.ben_usos; if (typeof u === 'string') { try { u = JSON.parse(u || '{}'); } catch (e) { u = {}; } } return u || {}; }
  A.benSalvar = function () {
    var f = st.f, c = porId('clubes', f.clube_id); if (!c || !E.valida(f.agendado_em)) { H.toast('Informe quando agendou'); return; }
    var u = usosDe(c); u[f.ben_id] = { agendado_em: f.agendado_em, data_exp: E.valida(f.data_exp) ? f.data_exp : '', obs: String(f.obs || '').trim() };
    S.salvar('clubes', Object.assign({}, c, { ben_usos: JSON.stringify(u) }));
    H.fecharFolha(); H.toast('Experiência agendada');
  };
  A.benDesistir = function () {
    var f = st.f, c = porId('clubes', f.clube_id); if (!c) return;
    if (st.confirmar !== f.ben_id) { st.confirmar = f.ben_id; H.toast('Toque de novo para confirmar'); return; } st.confirmar = null;
    var u = usosDe(c); delete u[f.ben_id];
    S.salvar('clubes', Object.assign({}, c, { ben_usos: JSON.stringify(u) }));
    H.fecharFolha(); H.toast('Experiência devolvida');
  };
  APP.gancho('carteira', function (ctx) {
    var l = []; vivos('clubes').forEach(function (c) { if (ctx.filtro && c.membro_id !== ctx.filtro && c.divide_com !== ctx.filtro) return; bens(c).forEach(function (x) { if (x.situacao === 'disponivel') l.push(x); }); });
    if (!l.length) return '';
    l.sort(function (a, b) { return a.vence < b.vence ? -1 : 1; });
    var urg = l[0].dias <= 60;
    return '<button class="aviso ' + (urg ? 'vermelho' : 'azul') + '" data-a="ir" data-t="clubes"><span class="tile" style="width:40px;height:40px;background:#AE3EC9;color:#fff">' + ic('clube', 20) + '</span><span style="flex:1"><b>' + (l.length > 1 ? l.length + ' benefícios do clube para usar' : '1 ' + esc(l[0].nome) + ' para usar') + '</b><br>' + (l.length > 1 ? esc(l[0].nome) + ' · ' : '') +
      (l[0].nivel ? 'nível ' + l[0].nivel + ' ' : '') + 'vence ' + E.dataBR(l[0].vence) + ' (' + l[0].dias + ' dias)</span></button>';
  });

  // ==================================================================== MAIS
  APP.gancho('mais', function () {
    var n = vivos('metas').filter(function (m) { return !E.bool(m.concluida); }).length;
    return item('metas', 'ir', 'aviao', 'var(--azul-claro)', 'var(--azul)', 'Metas de viagem', n ? n + ' meta(s) em andamento' : 'quanto falta para cada viagem') +
      item('qualcartao', 'ir', 'cartao', 'var(--verde-claro)', 'var(--verde)', 'Qual cartão usar?', 'o que rende mais pontos numa compra') +
      item('backup', 'ir', 'extrato', 'var(--fundo2)', 'var(--texto)', 'Backup', 'baixar tudo num arquivo ou restaurar') +
      (admin() ? '<div class="aviso azul" style="padding:10px 12px"><span>' + ic('email', 16) + ' <b>Resumo diário por e-mail</b> às 7h, com vencimentos, promoções, compras para reclamar, metas e novidades. É enviado pelo servidor (Apps Script).</span></div>' : '');
  });
})();
