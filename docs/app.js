/* Minhas Milhas — telas (leva 1: carteira, programa, lançar, saldo inicial, vencimentos, ajustes). */
(function () {
  'use strict';
  var E = window.MMEngine, S = window.MMStore, CFG = window.MM_CONFIG || {};
  var raiz = document.getElementById('app');

  // ------------------------------------------------------------ ícones (mesmo desenho do canvas)
  var I = {
    carteira: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/>',
    lancar: '<path d="M12 5v14M5 12h14"/>',
    busca: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    regras: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 6 8 6 8 9s-8 3-8 9M16 3c0 6-8 6-8 9s8 3 8 9"/>',
    programas: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    config: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    familia: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 2 6 5"/>',
    voltar: '<path d="M15 5l-7 7 7 7"/>',
    seta: '<path d="M9 5l7 7-7 7"/>',
    apagar: '<path d="M9 5h11v14H9l-6-7z"/><path d="M12 9l5 6M17 9l-5 6"/>',
    lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    sync: '<path d="M20 11a8 8 0 00-14.6-4.5M4 4v3h3M4 13a8 8 0 0014.6 4.5M20 20v-3h-3"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    entrada: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    saida: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    sair: '<path d="M10 4H5v16h5M16 8l4 4-4 4M20 12H9"/>',
    vip: '<path d="M5 11V8a3 3 0 013-3h8a3 3 0 013 3v3"/><path d="M3 13a2 2 0 014 0v2h10v-2a2 2 0 014 0v4a1 1 0 01-1 1H4a1 1 0 01-1-1z"/><path d="M6 18v2M18 18v2"/>',
    cofre: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3M12 14v3"/>',
    cartao: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
    transferir: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
    potencial: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    hotel: '<path d="M3 18V6M3 14h18v4M21 18v-6a3 3 0 00-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
    olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
    abrir: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
    estrela: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    voucher: '<path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H5a2 2 0 00-2-2v-2a2 2 0 000-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
    clube: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z"/>',
    custo: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5V8M12 16v1.5"/>',
    anexo: '<path d="M21 11.5l-8.6 8.6a5 5 0 01-7.1-7.1l8.6-8.6a3.5 3.5 0 015 5l-8.6 8.6a2 2 0 01-2.8-2.8l7.9-7.9"/>',
    aviao: '<path d="M10.5 13.5L3 11l1.5-1.5 7 1 4-4.5c1-1 2.5-1.5 3.5-.5s.5 2.5-.5 3.5l-4.5 4 1 7L13.5 21l-2.5-7.5-3.5 3.5V20l-1.5 1-1-3-3-1 1-1.5h3z"/>',
    sacola: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
    ia: '<path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z"/><path d="M18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    extrato: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 15.5h7M9 19h4"/>',
    conferir: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"/>'
  };
  function ic(n, t, cor, sw) {
    return '<svg width="' + (t || 22) + '" height="' + (t || 22) + '" viewBox="0 0 24 24" fill="none" stroke="' + (cor || 'currentColor') + '" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[n] + '</svg>';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ------------------------------------------------------------ cores
  var PALETA = ['#D6336C', '#F76707', '#0CA678', '#7048E8', '#1C7ED6', '#F59F00', '#E03131', '#495057'];
  function hexRgb(h) { h = String(h || '#5F3DC4').replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join(''); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgbHex(r) { return '#' + r.map(function (x) { x = Math.max(0, Math.min(255, Math.round(x))); return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }
  function misturar(a, b, t) { var x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function claro(h) { return misturar(h, '#FFFFFF', 0.86); }
  function escuro(h) { return misturar(h, '#000000', 0.38); }
  function textoSobre(h) { var c = hexRgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) > 160 ? '#17151F' : '#FFFFFF'; }
  function siteLimpo(x) { return String(x || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/[^a-z0-9.-]/g, ''); }
  function nomeProg(p) { return esc(p.nome) + (p.empresa ? ' <span style="font-weight:500;color:var(--cinza);font-size:.86em">· ' + esc(p.empresa) + '</span>' : ''); }
  /* Logo: tenta Google (site e www.site) e depois DuckDuckGo. O Google devolve um globo de 16 px quando
     não acha o ícone (caso do voeazul.com.br) — isso também conta como "não achou". */
  /* Logo: Google (site), Google (www.site) e DuckDuckGo. Ícone pequeno (16 px) pode ser o globo genérico
     do Google ou um favicon real — fica guardado e só é usado se nenhuma fonte trouxer um maior. */
  window.MMLogo = function (img, erro) {
    var t = Number(img.getAttribute('data-t') || 0);
    if (t >= 99) { if (erro) img.remove(); return; }
    if (!erro && img.naturalWidth > 16) return;
    if (!erro && !img.getAttribute('data-bom')) img.setAttribute('data-bom', img.src);
    var site = (img.getAttribute('data-site') || '').replace(/^www\./, '');
    var fontes = ['https://www.google.com/s2/favicons?domain=www.' + site + '&sz=128', 'https://icons.duckduckgo.com/ip3/' + site + '.ico'];
    if (t >= fontes.length) { var bom = img.getAttribute('data-bom'); img.setAttribute('data-t', 99); if (bom) img.src = bom; else img.remove(); return; }
    img.setAttribute('data-t', t + 1); img.src = fontes[t];
  };
  function tile(p, t, fs) {
    t = t || 40;
    var site = siteLimpo(p.site);
    if (p.logo && /^data:image\//.test(p.logo)) return '<div class="tile" style="position:relative;overflow:hidden;width:' + t + 'px;height:' + t + 'px;background:#fff;border:1px solid #EEECF3;box-sizing:border-box"><img src="' + p.logo + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:14%;box-sizing:border-box"></div>';
    if (site) return '<div class="tile" style="position:relative;overflow:hidden;width:' + t + 'px;height:' + t + 'px;background:' + claro(p.cor) + ';color:' + escuro(p.cor) + ';font-size:' + (fs || 12) + 'px">' + esc(p.codigo || (p.nome || '?').slice(0, 2).toUpperCase()) +
      '<img src="https://www.google.com/s2/favicons?domain=' + site + '&amp;sz=128" data-site="' + site + '" alt="" loading="lazy" referrerpolicy="no-referrer" onload="MMLogo(this)" onerror="MMLogo(this,1)" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:18%;box-sizing:border-box;background:#fff;border:1px solid #EEECF3;border-radius:inherit"></div>';
    return '<div class="tile" style="width:' + t + 'px;height:' + t + 'px;background:' + claro(p.cor) + ';color:' + escuro(p.cor) + ';font-size:' + (fs || 12) + 'px">' + esc(p.codigo || (p.nome || '?').slice(0, 2).toUpperCase()) + '</div>';
  }

  // ------------------------------------------------------------ dados
  function cfg() { return E.configObj(S.db.config); }
  function porOrdem(a, b) { return (E.num(a.ordem) || 999) - (E.num(b.ordem) || 999) || String(a.nome).localeCompare(String(b.nome)); }
  function membros() { return S.db.membros.filter(E.vivo).sort(porOrdem); }
  /* leva 11.1: no topo da Carteira só a família e quem divide pontos com você. Pessoa "privada" que não divide nada
     (ex.: uma amiga que só usa o app para as milhas dela) não aparece. Quem entra como convidado não vê nomes no topo. */
  function compartilha(id) {
    var d = S.db, viva = function (x) { return E.vivo(x) && x.divide_com === id; };
    return (d.movimentos || []).some(viva) || (d.clubes || []).some(viva) || (d.reservas || []).some(viva) || (d.compras || []).some(viva);
  }
  function membrosTopo() {
    if (S.meta.papel === 'membro') return [];
    return membros().filter(function (m) { return !(m.privado === true || m.privado === 'true') || compartilha(m.id); });
  }
  function programas() { return S.db.programas.filter(E.vivo).sort(porOrdem); }
  function membro(id) { return S.db.membros.find(function (m) { return m.id === id; }); }
  function programa(id) { return S.db.programas.find(function (p) { return p.id === id; }); }
  function contaDe(m, p) { return S.db.contas.find(function (c) { return E.vivo(c) && c.membro_id === m && c.programa_id === p; }); }
  function garantirConta(m, p) { return contaDe(m, p) || S.salvar('contas', { id: S.novoId('ct'), membro_id: m, programa_id: p, clube_ativo: false }); }
  function movsDaConta(id) { return S.db.movimentos.filter(function (x) { return E.vivo(x) && x.conta_id === id; }); }
  function hoje() { return E.hojeISO(); }
  function pts(n) { return E.fmtPts(n); }
  function quando(d) { var n = E.diasEntre(hoje(), d); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 0 ? 'em ' + n + ' dias' : 'há ' + (-n) + ' dias'; }

  // ------------------------------------------------------------ estado da tela
  var st = { tela: 'carteira', param: null, filtro: '', folha: null, f: {}, toast: '', horizonte: 90, confirmar: null };
  var tToast = null;
  /* Se a tela for redesenhada entre o "apertar" e o "soltar" do dedo/mouse, o toque se perde.
     Então, com o dedo na tela, o redesenho espera ele soltar. */
  var apertando = false, renderPendente = false;
  document.addEventListener('pointerdown', function () { apertando = true; }, true);
  function soltou() { apertando = false; if (renderPendente) { renderPendente = false; setTimeout(function () { if (!campoEmFoco()) render(); }, 0); } }
  document.addEventListener('pointerup', soltou, true);
  document.addEventListener('pointercancel', soltou, true);
  function campoEmFoco() { return !!document.querySelector('#app input:focus, #app select:focus, #app textarea:focus') || !!(typeof campoFocado !== 'undefined' && campoFocado && document.body.contains(campoFocado)); }
  function pedirRender() { if (apertando) { renderPendente = true; return; } render(); }
  function toast(msg) { st.toast = msg; pedirRender(); clearTimeout(tToast); tToast = setTimeout(function () { st.toast = ''; pedirRender(); }, 2600); }

  function ir(tela, param) {
    st.tela = tela; st.param = param || null; st.confirmar = null;
    try { history.pushState({ tela: tela, param: param || null }, ''); } catch (e) {}
    render(); window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', function (ev) {
    if (st.folha) { st.folha = null; render(); return; }
    var s = ev.state || { tela: 'carteira' };
    st.tela = s.tela; st.param = s.param; render();
  });
  function abrirFolha(nome, dados) {
    st.folha = nome; st.f = dados || {};
    try { history.pushState({ tela: st.tela, param: st.param, folha: nome }, ''); } catch (e) {}
    render();
  }
  function fecharFolha() { if (st.folha) { st.folha = null; try { history.back(); } catch (e) { render(); } } }

  // ------------------------------------------------------------ render
  function precisaEntrar() {
    if (S.meta.modo === 'local') return false;
    if (!S.configurado()) return true;
    var temDados = S.db.membros.length > 0;
    return !S.auth.token() && !temDados;
  }

  function render() {
    var ativo = document.activeElement, foco = ativo && ativo.id;
    // o que a pessoa está digitando no campo em foco não pode sumir quando a tela é redesenhada (ex.: sincronização)
    var digitando = foco && /^(INPUT|TEXTAREA)$/.test(ativo.tagName) && !/^(date|checkbox|radio|file|button|submit)$/.test(ativo.type) ? { v: ativo.value, a: ativo.selectionStart, b: ativo.selectionEnd } : null;
    var html;
    if (precisaEntrar()) html = telaEntrada();
    else {
      var corpo = TELAS[st.tela] || telaCarteira;
      html = corpo() + nav() + (st.folha ? folha() : '');
    }
    if (st.toast) html += '<div class="toast" role="status">' + esc(st.toast) + '</div>';
    raiz.innerHTML = html;
    // datas: limita o ano a 4 dígitos (sem isso o Chrome aceita até 6 e o ano "escorrega" ao digitar)
    Array.prototype.forEach.call(raiz.querySelectorAll('input[type="date"]'), function (i) { if (!i.getAttribute('max')) i.setAttribute('max', '2100-12-31'); if (!i.getAttribute('min')) i.setAttribute('min', '1990-01-01'); });
    var g = document.getElementById('gbtn'); if (g) S.auth.botao(g);
    if (foco) {
      var el = document.getElementById(foco);
      if (el && el.focus) {
        var manter = digitando && el.value !== digitando.v && /^(INPUT|TEXTAREA)$/.test(el.tagName) && !el.dataset.f;
        if (manter) el.value = digitando.v;
        el.focus();
        try {
          if (manter && digitando.a != null) el.setSelectionRange(digitando.a, digitando.b);
          else if (el.setSelectionRange && el.type === 'text') { var n = el.value.length; el.setSelectionRange(n, n); }
        } catch (e) {}
      }
    }
  }

  /* Celular: barra de baixo com 5 botões. Computador: menu lateral organizado por assunto. */
  /* Menu: no celular, a barra de baixo (Carteira, Compras, +, Potencial, Mais) — leva 9.20: Compras no lugar da Sala VIP.
     No computador, menu lateral em grupos que abrem e fecham (o app lembra). */
  var NAV_GRUPOS = [
    ['ganhar', 'Ganhar pontos', [['clubes', 'clube', 'Clubes'], ['compras', 'sacola', 'Compras bonificadas'], ['cartoes', 'cartao', 'Cartões'], ['qualcartao', 'cartao', 'Qual cartão usar?']]],
    ['viagens', 'Viagens', [['metas', 'estrela', 'Metas de viagem'], ['viagens', 'aviao', 'Planejar viagem'], ['award', 'busca', 'Assentos com milhas'], ['voos', 'aviao', 'Voos'], ['reservas', 'hotel', 'Reservas de hotel'], ['vip', 'vip', 'Sala VIP'], ['vouchers', 'voucher', 'Vouchers'], ['gmail', 'email', 'Reservas do Gmail']]],
    ['oportunidades', 'Oportunidades', [['novidades', 'ia', 'Novidades das milhas'], ['promocoes', 'ia', 'Promoções'], ['rotas', 'transferir', 'Transferências'], ['custo', 'custo', 'Custo do milheiro']]],
    ['ajustes', 'Ajustes', [['programas', 'programas', 'Programas'], ['membros', 'familia', 'Família'], ['cofre', 'cofre', 'Cofre de senhas'], ['backup', 'extrato', 'Backup']]]
  ];
  function navFechados() { try { return JSON.parse(localStorage.getItem('mm_nav_fechados') || '{}') || {}; } catch (e) { return {}; } }
  function nav() {
    var b = function (t, n, rot, cls) { return '<button data-a="ir" data-t="' + t + '" class="' + (st.tela === t ? 'on' : '') + (cls ? ' ' + cls : '') + '" title="' + rot + '">' + ic(n) + '<span class="nav-rot">' + rot + '</span></button>'; };
    var fech = navFechados();
    var grupos = NAV_GRUPOS.map(function (g) {
      var itens = g[2].filter(function (x) { return TELAS[x[0]]; });
      var fechado = !!fech[g[0]];
      var vis = fechado ? itens.filter(function (x) { return x[0] === st.tela; }) : itens;
      return '<div class="nav-grupo' + (fechado ? ' fechado' : '') + '"><button class="nav-sec" data-a="navGrupo" data-g="' + g[0] + '" aria-expanded="' + !fechado + '"><span class="nav-rot">' + g[1] + '</span>' + (fechado ? '<span class="nav-qtd">' + itens.length + '</span>' : '') + '<span class="nav-seta">' + ic('seta', 14) + '</span></button>' +
        vis.map(function (x) { return b(x[0], x[1], x[2]); }).join('') + '</div>';
    }).join('');
    return '<nav class="nav" aria-label="Navegação">' +
      b('carteira', 'carteira', 'Carteira') + b('compras', 'sacola', 'Compras', 'so-mob') +
      '<button class="mais" data-a="lancar" aria-label="Lançar pontos">' + ic('lancar', 26, '#fff', 2.2) + '</button>' +
      b('potencial', 'potencial', 'Potencial') + b('vencimentos', 'relogio', 'Vencimentos', 'so-desk') + b('extrato', 'extrato', 'Extrato em PDF', 'so-desk') +
      grupos + b('mais', 'config', 'Mais', 'nav-fim') + '</nav>';
  }
  function navGrupo(d) {
    var f = navFechados(); f[d.g] = !f[d.g];
    try { localStorage.setItem('mm_nav_fechados', JSON.stringify(f)); } catch (e) {}
    render();
  }

  function indicadorSync() {
    var s = S.status, cor = 'ponto', txt = 'Sincronizado';
    if (S.meta.modo === 'local') { cor += ' apagado'; txt = 'Só neste aparelho'; }
    else if (s === 'sincronizando') { cor += ' amarelo'; txt = 'Sincronizando…'; }
    else if (s === 'offline') { cor += ' apagado'; txt = 'Sem internet · salvo aqui'; }
    else if (s === 'login') { cor += ' amarelo'; txt = 'Entrar para sincronizar'; }
    else if (s === 'erro') { cor += ' vermelho'; txt = 'Erro ao sincronizar'; }
    if (S.fila.length && S.meta.modo !== 'local' && s !== 'sincronizando') txt += ' · ' + S.fila.length + ' na fila';
    return '<button class="sync" data-a="sync"><span class="' + cor + '"></span>' + txt + '</button>';
  }

  // ------------------------------------------------------------ entrada
  function telaEntrada() {
    var barras = ['#D6336C:70', '#F76707:52', '#5F3DC4:90', '#0CA678:44', '#1C7ED6:64'].map(function (x) { var p = x.split(':'); return '<i style="background:' + p[0] + ';height:' + p[1] + 'px"></i>'; }).join('');
    var acoes = S.configurado()
      ? '<div id="gbtn"></div><p class="lbl" style="margin:0">Acesso só para e-mails autorizados</p><button class="btn sec peq" data-a="local">Usar só neste aparelho (sem nuvem)</button>'
      : '<div class="aviso ambar">O servidor ainda não foi ligado. Siga o LEIA-ME para colar o endereço do Apps Script e o ID do Google em config.js.</div><button class="btn lin" data-a="local">Experimentar só neste aparelho</button>';
    return '<div class="entrada"><div class="caixa"><div class="barras">' + barras + '</div><h1>Minhas Milhas</h1><p style="margin:0;color:var(--suave);line-height:1.5">Os pontos da família num só lugar, com vencimento calculado pela regra de cada programa.</p>' + acoes + '</div></div>';
  }

  // ------------------------------------------------------------ carteira
  function telaCarteira() {
    var res = E.resumo(S.db, hoje());
    var ms = membros();
    var filtro = st.filtro && membro(st.filtro) ? st.filtro : '';
    var contas = filtro && E.visaoMembro ? E.visaoMembro(res, S.db, filtro) : res.contas;
    var total = contas.reduce(function (s, x) { return s + x.calc.saldo; }, 0);
    var venc = E.vencimentos(res, 90, filtro);
    var vencidos = venc.filter(function (v) { return v.vencido; });
    var futuros = venc.filter(function (v) { return !v.vencido; });
    var em90 = futuros.reduce(function (s, v) { return s + v.pontos; }, 0);
    var prox = futuros[0];
    var nome = CFG.NOME && S.meta.papel !== 'membro' ? 'Olá, ' + esc(CFG.NOME) : 'Olá';   // quem entra como convidado não vê o nome do dono

    var h = '<main class="tela"><div class="topo"><div><div class="sub">' + nome + '</div><h1>Minhas Milhas</h1></div>' + indicadorSync() + '</div>';
    var topo = membrosTopo();
    if (topo.length > 1) {
      h += '<div class="chips"><button class="chip ' + (!filtro ? 'on' : '') + '" data-a="filtro" data-id="">Família</button>' +
        topo.map(function (m) { return '<button class="chip ' + (filtro === m.id ? 'on' : '') + '" data-a="filtro" data-id="' + esc(m.id) + '">' + esc(m.nome) + '</button>'; }).join('') + '</div>';
    }
    var potT = E.potencialTotal ? E.potencialTotal(res, S.db.rotas || [], 'atual', filtro) : null;
    h += '<section class="total">' + (potT && potT.ganho > 0 ? '<button data-a="ir" data-t="potencial" style="align-self:flex-start;border:none;background:rgba(255,255,255,.12);color:#E3DBFF;border-radius:10px;padding:5px 10px;font-size:12px;font-weight:600">Potencial com transferências: <b class="num" style="color:#fff">' + pts(potT.potencial) + '</b> ›</button>' : '') + '<div><div class="k">Saldo real · ' + esc(filtro ? membro(filtro).nome : 'família') + '</div><div class="v num">' + pts(total) + '</div></div>' +
      '<div class="mini"><div><small>Vence em 90 dias</small><b class="num">' + pts(em90) + '</b></div><div><small>Próximo vencimento</small><b class="num">' + (prox ? E.dataBR(prox.venc) : '—') + '</b></div></div></section>';

    if (vencidos.length) {
      var vp = vencidos.reduce(function (s, v) { return s + v.pontos; }, 0);
      h += '<button class="aviso vermelho" data-a="ir" data-t="vencimentos"><span class="tag" style="background:#C92A2A">!</span><span>' + pts(vp) + ' pts já passaram do vencimento sem baixa. Toque para conferir.</span></button>';
    } else if (prox && prox.dias <= 60) {
      h += '<button class="aviso ambar" data-a="ir" data-t="vencimentos"><span class="tag num">' + prox.dias + 'd</span><span>' + pts(prox.pontos) + ' pts ' + esc(prox.programa.nome) + (ms.length > 1 ? ' (' + esc(prox.membro.nome) + ')' : '') + ' vencem em ' + E.dataBR(prox.venc) + '.</span></button>';
    }

    h += gancho('carteira', { res: res, filtro: filtro });
    // por programa
    var porProg = {};
    contas.forEach(function (x) { var k = x.programa.id; (porProg[k] = porProg[k] || { p: x.programa, total: 0, partes: [] }); porProg[k].total += x.calc.saldo; porProg[k].partes.push(x); });
    var lista = Object.keys(porProg).map(function (k) { return porProg[k]; }).sort(function (a, b) { return b.total - a.total; });
    var movsConta = {}; S.db.movimentos.forEach(function (m) { (movsConta[m.conta_id] = movsConta[m.conta_id] || []).push(m); });
    function atualizado(g) {
      var u = null; g.partes.forEach(function (x) { var d = E.ultimaAtualizacao(x.conta, movsConta[x.conta.id]); if (d && (!u || d < u)) u = d; });
      if (!u) return '';
      var n = E.diasEntre(u, hoje());
      return '<span style="display:block;font-size:11px;' + (n > 60 ? 'color:var(--alerta);font-weight:700' : 'color:var(--cinza)') + '">' + (n <= 0 ? 'atualizado hoje' : 'atualizado há ' + n + ' dia' + (n === 1 ? '' : 's')) + '</span>';
    }

    h += '<div class="topo"><span class="lbl">Programas</span><span style="display:flex;align-items:center;gap:10px">' + (S.meta.ultimaSync ? '<span class="lbl" style="text-transform:none;letter-spacing:0;font-weight:500">' + esc(horaSync()) + '</span>' : '') +
      (lista.length ? '<button class="btn sec peq" data-a="ultimosLanc" style="height:32px;padding:0 10px;font-size:12.5px;white-space:nowrap;flex:none">' + ic('extrato', 14) + ' Últimos lançamentos</button>' : '') + '</span></div>';
    if (!lista.length) {
      h += '<div class="vazio">' + ic('carteira', 40, '#B9A8F5', 1.5) + '<span>Comece informando quanto você e a sua família têm hoje em cada programa.</span><button class="btn" data-a="inicial">Cadastrar saldo atual</button></div>';
    } else {
      h += '<div class="lista">' + lista.map(function (g) {
        var sub = ms.length > 1 && !filtro ? g.partes.sort(function (a, b) { return porOrdem(a.membro, b.membro); }).map(function (x) {
            // leva 9.15: conta com pontos de outra pessoa dentro → mostra cada parte
            var pd = E.partesDivididas ? E.partesDivididas(S.db.movimentos.filter(function (m) { return m.conta_id === x.conta.id; })) : {}, fora = 0, txt = [];
            Object.keys(pd).forEach(function (k) { if (k !== x.membro.id && pd[k]) { fora += pd[k]; var o = membro(k); txt.push(esc(o ? o.nome : '?') + ' ' + pts(pd[k])); } });
            return esc(x.membro.nome) + ' ' + pts(x.calc.saldo - fora) + (txt.length ? ' · ' + txt.join(' · ') + ' <span style="opacity:.75">(na conta de ' + esc(x.membro.nome) + ')</span>' : '');
          }).join(' · ') : (g.partes[0].naContaDe ? 'parte dividida, na conta de ' + esc(g.partes[0].naContaDe.nome) : regraCurta(g.partes[0]) + (g.partes[0].partesOutros ? ' · ' + pts(g.partes[0].partesOutros) + ' são de outra pessoa' : ''));
        // tocar no saldo abre o extrato; o lápis discreto leva aos ajustes do programa
        return '<div class="linha linha-prog"><button class="linha-abrir" data-a="verExtrato" data-id="' + esc(g.p.id) + '" aria-label="Extrato de ' + esc(g.p.nome) + '">' + tile(g.p) + '<span class="meio"><span class="n">' + nomeProg(g.p) + '</span><span class="s">' + sub + atualizado(g) + '</span></span><span class="v num">' + pts(g.total) + '</span></button>' +
          '<button class="lapis" data-a="ir" data-t="programa" data-id="' + esc(g.p.id) + '" aria-label="Ajustes de ' + esc(g.p.nome) + '" title="Ajustes do programa">' + ic('editar', 15) + '</button></div>';
      }).join('') + '</div>';
      h += '<button class="btn sec peq" data-a="inicial" style="align-self:flex-start">+ Saldo de outro programa</button>';
    }
    return h + '</main>';
  }
  function regraCurta(x) {
    var c = x.calc;
    if (c.protegido === 'nunca') return 'pontos não vencem';
    if (c.protegido === 'clube') return 'não vence · clube ativo';
    if (c.protegido === 'status') return 'não vence · status ativo';
    if (c.proximo) return 'próximo vencimento ' + E.dataBR(c.proximo.venc);
    return '';
  }
  function horaSync() { var d = new Date(S.meta.ultimaSync); return 'atualizado ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }

  // ------------------------------------------------------------ programa
  function descricaoRegra(p) {
    var r = E.regra(p, cfg()), partes = [];
    if (r.nunca) return 'Os pontos não vencem.';
    if (r.dataFixa) { var ult = E.vencDataFixa(hoje(), r.dataFixa); partes.push('todo o saldo vence todo ano em ' + r.dataFixa.slice(3) + '/' + r.dataFixa.slice(0, 2) + ' — use até ' + E.dataBR(ult)); }
    else if (r.renova) partes.push('renova o saldo todo ' + r.mesesRenova + ' meses após a última atividade');
    else partes.push('cada crédito vence em ' + r.meses + ' meses' + (r.proprio ? '' : ' (padrão)'));
    if (r.status) partes.push('não vence com status ativo');
    if (r.clube) partes.push('clube ativo interrompe o vencimento');
    var t = partes.join(' · ');
    return t.charAt(0).toUpperCase() + t.slice(1) + '.';
  }

  function telaPrograma() {
    var p = programa(st.param);
    if (!p || !E.vivo(p)) { st.tela = 'carteira'; return telaCarteira(); }
    var res = E.resumo(S.db, hoje());
    var contas = res.contas.filter(function (x) { return x.programa.id === p.id; }).sort(function (a, b) { return porOrdem(a.membro, b.membro); });
    var r = E.regra(p, cfg());
    var h = '<main class="tela"><div class="titulo"><button class="icone" data-a="voltar" aria-label="Voltar">' + ic('voltar', 20) + '</button>' + tile(p, 44, 13) + '<h1 style="flex:1;line-height:1.1">' + esc(p.nome) + (p.empresa ? '<br><span style="font-size:13px;font-weight:600;color:var(--cinza);letter-spacing:0">' + esc(p.empresa) + '</span>' : '') + '</h1><button class="icone" data-a="editarPrograma" data-id="' + esc(p.id) + '" aria-label="Editar programa">' + ic('editar', 20) + '</button></div>';
    h += '<div class="regra" style="background:' + claro(p.cor) + '">' + ic('regras', 16, escuro(p.cor)) + '<span>' + esc(descricaoRegra(p)) + (p.regulamento ? ' <a href="' + esc(p.regulamento) + '" target="_blank" rel="noopener">Regulamento</a>' : '') + '</span></div>';

    contas.forEach(function (x) {
      var c = x.conta, calc = x.calc;
      h += '<section class="cartao"><div class="topo"><div><div class="lbl">' + esc(x.membro.nome) + '</div><div class="num" style="font-size:28px;font-weight:800;letter-spacing:-.02em">' + pts(calc.saldo) + '</div></div>' +
        '<button class="btn sec peq" data-a="lancar" data-m="' + esc(x.membro.id) + '" data-p="' + esc(p.id) + '">+ Lançar</button></div>';
      if (r.clube) h += '<div class="trava"><span>Clube ativo<small>Enquanto estiver ativo, estes pontos não vencem</small></span><button class="sw ' + (E.bool(c.clube_ativo) ? 'on' : '') + '" data-a="clube" data-id="' + esc(c.id) + '" aria-label="Clube ativo" aria-pressed="' + E.bool(c.clube_ativo) + '"><i></i></button></div>';
      if (r.status || E.niveis(p).length) h += '<div class="campo"><label class="lbl" for="st_' + esc(c.id) + '">Status ativo até</label><input type="date" id="st_' + esc(c.id) + '" data-c="status_ate" data-id="' + esc(c.id) + '" value="' + esc(c.status_ate || '') + '"></div>';
      if (r.renova) h += '<div class="campo"><label class="lbl" for="ua_' + esc(c.id) + '">Última atividade (estadia, voo, compra)</label><input type="date" id="ua_' + esc(c.id) + '" data-c="ultima_atividade" data-id="' + esc(c.id) + '" value="' + esc(c.ultima_atividade || '') + '"><span class="dica" style="font-size:12px;color:var(--cinza)">Créditos lançados aqui já contam como atividade.</span></div>';
      h += gancho('conta', { x: x, p: p, r: r });
      if (calc.lotes.length) {
        h += '<div class="lista">' + calc.lotes.map(function (l) {
          var t = l.venc ? (l.vencido ? '<span class="badge" style="background:#FFE3E3;color:#A51111">venceu ' + E.dataBR(l.venc) + '</span>' : 'vence ' + E.dataBR(l.venc) + ' · ' + quando(l.venc)) : '<span class="badge" style="background:var(--verde-claro);color:var(--verde)">não vence' + (l.motivo === 'nunca' ? '' : ' · ' + (l.motivo === 'clube' ? 'clube' : 'status')) + '</span>';
          return '<div class="linha"><span class="meio"><span class="s">' + (l.inicial ? 'saldo inicial' : 'crédito de ' + E.dataBR(l.data)) + '</span><span style="font-size:13px">' + t + '</span></span><span class="v num">' + pts(l.restante) + '</span></div>';
        }).join('') + '</div>';
      }
      h += '</section>';
    });
    h += gancho('programa', { p: p, contas: contas });
    var semConta = membros().filter(function (m) { return !contaDe(m.id, p.id); });
    if (semConta.length) h += '<button class="btn sec peq" data-a="inicial" data-p="' + esc(p.id) + '" data-m="' + esc(semConta[0].id) + '" style="align-self:flex-start">+ Saldo de ' + esc(semConta.map(function (m) { return m.nome; }).join(' / ')) + ' neste programa</button>';

    // histórico
    var ids = {}; contas.forEach(function (x) { ids[x.conta.id] = x.membro; });
    var movs = S.db.movimentos.filter(function (m) { return E.vivo(m) && ids[m.conta_id]; }).sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : (a.criado_em < b.criado_em ? 1 : -1); });
    var cortes = E.cortesSaldoInicial(movs);
    h += '<span class="lbl">Histórico</span>';
    if (!movs.length) h += '<div class="vazio">Nenhum lançamento ainda.</div>';
    else h += '<div class="lista">' + movs.slice(0, 200).map(function (m) {
      var ent = E.ENTRADAS[m.tipo];
      var rot = m.tipo === 'saldo_inicial' ? 'Saldo inicial' : m.tipo === 'expirou' ? 'Expirou' : rotuloOrigem(m.origem, ent);
      var conf = st.confirmar === m.id, antigo = E.antesDoSaldoInicial(m, cortes);
      return '<div class="linha"' + (antigo ? ' style="opacity:.75"' : '') + '><div class="tile" style="width:36px;height:36px;background:' + (ent ? 'var(--verde-claro)' : '#FFE3E3') + ';color:' + (ent ? 'var(--verde)' : '#A51111') + '">' + ic(ent ? 'entrada' : 'saida', 18) + '</div>' +
        '<span class="meio"><span class="n" style="font-size:14px">' + esc(rot) + (m.descricao ? ' · <span style="font-weight:500">' + esc(m.descricao) + '</span>' : '') + '</span><span class="s">' + E.dataBR(m.data) + ' · ' + esc(ids[m.conta_id].nome) + (m.validade ? ' · vence ' + E.dataBR(m.validade) : '') + '</span>' +
        (antigo ? '<span class="badge" style="align-self:flex-start;margin-top:3px;background:#F1F3F5;color:#868E96">já incluído no saldo inicial de ' + E.dataBR(cortes[m.conta_id]) + ' · não soma</span>' : '') + '</span>' +
        '<span class="v num" style="color:' + (antigo ? 'var(--cinza);text-decoration:line-through' : ent ? 'var(--verde)' : '#A51111') + '">' + (ent ? '+' : '−') + pts(m.pontos) + '</span>' +
        '<button class="icone" style="width:36px;height:36px;' + (conf ? 'background:#FFE3E3;color:#A51111' : '') + '" data-a="excluirMov" data-id="' + esc(m.id) + '" aria-label="' + (conf ? 'Toque de novo para excluir' : 'Excluir lançamento') + '">' + ic(conf ? 'check' : 'lixo', 16) + '</button></div>';
    }).join('') + '</div>';
    if (st.confirmar) h += '<p class="lbl" style="margin:0;text-transform:none;letter-spacing:0">Toque de novo no botão vermelho para excluir.</p>';
    return h + '</main>';
  }
  var ORIGENS_ENT = [['cartao', 'Cartão'], ['bonus', 'Compra bônus'], ['compra', 'Compra de pontos'], ['transferencia', 'Transferência'], ['clube', 'Clube'], ['atividade', 'Voo / estadia'], ['ajuste', 'Ajuste']];
  var ORIGENS_SAI = [['resgate', 'Resgate'], ['transferencia', 'Transferência'], ['expirou', 'Expirou'], ['ajuste', 'Ajuste']];
  function rotuloOrigem(o, ent) { var l = (ent ? ORIGENS_ENT : ORIGENS_SAI).concat(ORIGENS_ENT, ORIGENS_SAI); var x = l.find(function (k) { return k[0] === o; }); return x ? x[1] : (ent ? 'Crédito' : 'Saída'); }

  // ------------------------------------------------------------ vencimentos
  function telaVencimentos() {
    var res = E.resumo(S.db, hoje());
    var filtro = st.filtro && membro(st.filtro) ? st.filtro : '';
    var dias = st.horizonte;
    var lista = E.vencimentos(res, dias, filtro);
    var vencidos = lista.filter(function (v) { return v.vencido; }), futuros = lista.filter(function (v) { return !v.vencido; });
    var protegidas = res.contas.filter(function (x) { return x.calc.protegido && x.calc.saldo > 0 && (!filtro || x.membro.id === filtro); });
    var ms = membros();
    var h = '<main class="tela"><div class="topo"><h1>Vencimentos</h1>' + indicadorSync() + '</div>';
    if (ms.length > 1) h += '<div class="chips"><button class="chip ' + (!filtro ? 'on' : '') + '" data-a="filtro" data-id="">Família</button>' + ms.map(function (m) { return '<button class="chip ' + (filtro === m.id ? 'on' : '') + '" data-a="filtro" data-id="' + esc(m.id) + '">' + esc(m.nome) + '</button>'; }).join('') + '</div>';
    h += '<div class="chips">' + [[90, '90 dias'], [365, '12 meses'], [3650, 'Todos']].map(function (o) { return '<button class="chip peq ' + (dias === o[0] ? 'on' : '') + '" data-a="horizonte" data-d="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';

    if (vencidos.length) {
      h += '<span class="lbl" style="color:#A51111">Passaram do prazo sem baixa</span><div class="lista">' + vencidos.map(function (v) {
        return '<div class="linha">' + tile(v.programa, 38, 11) + '<span class="meio"><span class="n">' + esc(v.programa.nome) + ' · ' + esc(v.membro.nome) + '</span><span class="s">venceu ' + E.dataBR(v.venc) + ' · confira o extrato</span></span><span class="v num">' + pts(v.pontos) + '</span>' +
          '<button class="btn perigo peq" data-a="baixa" data-c="' + esc(v.conta.id) + '" data-d="' + esc(v.venc) + '" data-n="' + v.pontos + '">Dar baixa</button></div>';
      }).join('') + '</div>';
    }
    h += '<span class="lbl">Próximos</span>';
    if (!futuros.length) h += '<div class="vazio">' + ic('check', 34, '#0CA678', 2) + '<span>Nada vence nesse período.</span></div>';
    else h += '<div class="lista">' + futuros.map(function (v) {
      var urg = v.dias <= 30;
      return '<button class="linha" data-a="ir" data-t="programa" data-id="' + esc(v.programa.id) + '"><span class="tile num" style="width:48px;height:38px;font-size:12px;background:' + (urg ? 'var(--alerta)' : 'var(--ambar-claro)') + ';color:' + (urg ? '#fff' : 'var(--ambar)') + '">' + v.dias + 'd</span><span class="meio"><span class="n">' + esc(v.programa.nome) + ' · ' + esc(v.membro.nome) + '</span><span class="s">' + E.dataBR(v.venc) + ' · ' + motivoTexto(v.motivo) + '</span></span><span class="v num">' + pts(v.pontos) + '</span></button>';
    }).join('') + '</div>';
    if (protegidas.length) {
      h += '<span class="lbl">Não vencem agora</span><div class="lista">' + protegidas.map(function (x) {
        return '<div class="linha">' + tile(x.programa, 38, 11) + '<span class="meio"><span class="n">' + esc(x.programa.nome) + ' · ' + esc(x.membro.nome) + '</span><span class="s">' + (x.calc.protegido === 'nunca' ? 'não vencem (regra do programa)' : x.calc.protegido === 'clube' ? 'clube ativo' : 'status ativo até ' + E.dataBR(x.conta.status_ate)) + '</span></span><span class="v num">' + pts(x.calc.saldo) + '</span></div>';
      }).join('') + '</div>';
    }
    return h + '</main>';
  }
  function motivoTexto(m) { return { padrao: 'prazo padrão', programa: 'prazo do programa', informada: 'data informada', atividade: 'conta da última atividade' }[m] || ''; }

  // ------------------------------------------------------------ programas
  function telaProgramas() {
    var res = E.resumo(S.db, hoje());
    var h = '<main class="tela"><div class="topo"><h1>Programas</h1><button class="btn peq" data-a="editarPrograma" data-id="">+ Novo</button></div>';
    h += '<div class="lista">' + programas().map(function (p) {
      var saldo = res.contas.filter(function (x) { return x.programa.id === p.id; }).reduce(function (s, x) { return s + x.calc.saldo; }, 0);
      return '<button class="linha" data-a="ir" data-t="programa" data-id="' + esc(p.id) + '">' + tile(p) + '<span class="meio"><span class="n">' + nomeProg(p) + '</span><span class="s">' + esc(descricaoRegra(p)) + '</span></span><span class="v num">' + pts(saldo) + '</span></button>';
    }).join('') + '</div>';
    return h + '</main>';
  }

  // ------------------------------------------------------------ mais / ajustes
  function telaMais() {
    var c = cfg(), meses = E.num(c.meses_padrao) || 24;
    var h = '<main class="tela"><div class="topo"><h1>Mais</h1>' + indicadorSync() + '</div>';
    h += '<div class="lista">' +
      '<button class="linha" data-a="ir" data-t="membros"><div class="tile" style="width:40px;height:40px;background:var(--verde-claro);color:var(--verde)">' + ic('familia', 20) + '</div><span class="meio"><span class="n">Família</span><span class="s">' + membros().map(function (m) { return esc(m.nome); }).join(', ') + '</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>' +
      '<button class="linha" data-a="ir" data-t="programas"><div class="tile" style="width:40px;height:40px;background:var(--roxo-claro);color:var(--roxo)">' + ic('programas', 20) + '</div><span class="meio"><span class="n">Programas e regras</span><span class="s">' + programas().length + ' programas</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>' +
      gancho('mais', {}) + '</div>';
    h += '<section class="cinza" style="display:flex;align-items:center;gap:12px"><span style="flex:1"><b style="font-size:15px">Vencimento padrão</b><br><span style="font-size:12px;color:var(--suave)">Vale para programas sem regra própria. Lançado hoje → vence ' + E.dataBR(E.addMeses(hoje(), meses)) + '</span></span>' +
      '<button class="icone" style="background:#fff" data-a="meses" data-d="-1" aria-label="Menos meses">−</button><b class="num" style="min-width:52px;text-align:center;font-size:18px">' + meses + ' m</b><button class="icone" style="background:#fff" data-a="meses" data-d="1" aria-label="Mais meses">+</button></section>';

    h += '<span class="lbl">Sincronização</span><section class="cinza" style="display:flex;flex-direction:column;gap:10px">';
    if (S.meta.modo === 'local') {
      h += '<span style="font-size:13px;line-height:1.5">Os dados estão só neste aparelho.' + (S.configurado() ? ' Entre com o Google para levar tudo para a nuvem.' : ' Quando o servidor estiver ligado (LEIA-ME), dá para levar tudo para a nuvem.') + '</span>';
      if (S.configurado()) h += '<button class="btn" data-a="paraNuvem">Levar para a nuvem</button>';
    } else {
      h += '<span style="font-size:13px">' + (S.auth.email() ? 'Conta: <b>' + esc(S.auth.email()) + '</b><br>' : '') + (S.meta.ultimaSync ? 'Última sincronização: ' + new Date(S.meta.ultimaSync).toLocaleString('pt-BR') : 'Ainda não sincronizou') + (S.fila.length ? '<br>' + S.fila.length + ' alteração(ões) esperando envio' : '') + (S.erro ? '<br><span style="color:#A51111">' + esc(S.erro) + '</span>' : '') + '</span>';
      if (S.status === 'login' || !S.auth.token()) h += '<div id="gbtn"></div>';
      h += '<div class="chips"><button class="btn sec peq" data-a="sync">' + ic('sync', 16) + ' Sincronizar agora</button>' + (S.auth.token() ? '<button class="btn sec peq" data-a="sair">' + ic('sair', 16) + ' Sair</button>' : '') + '</div>';
    }
    h += '</section><p class="lbl" style="margin:0;text-align:center">Minhas Milhas · leva 9</p>';
    return h + '</main>';
  }

  function telaMembros() {
    var h = '<main class="tela"><div class="titulo"><button class="icone" data-a="voltar" aria-label="Voltar">' + ic('voltar', 20) + '</button><h1 style="flex:1">Família</h1><button class="btn peq" data-a="novoMembro">+ Pessoa</button></div>';
    h += '<p style="margin:0;font-size:13px;color:var(--suave);line-height:1.5">Pessoas cujos pontos você controla. Elas não precisam ter login.</p>';
    membros().forEach(function (m) {
      var temSaldo = E.resumo(S.db, hoje()).contas.some(function (x) { return x.membro.id === m.id && x.calc.saldo !== 0; });
      h += '<section class="cartao"><div class="campo"><label class="lbl" for="mn_' + esc(m.id) + '">Nome</label><input type="text" id="mn_' + esc(m.id) + '" data-mem="nome" data-id="' + esc(m.id) + '" value="' + esc(m.nome) + '" maxlength="40"></div>' +
        '<div class="cores">' + PALETA.map(function (c) { return '<button class="cor ' + (m.cor === c ? 'on' : '') + '" style="background:' + c + '" data-a="corMembro" data-id="' + esc(m.id) + '" data-c="' + c + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div>' +
        (temSaldo ? '' : '<button class="btn perigo peq" style="align-self:flex-start" data-a="excluirMembro" data-id="' + esc(m.id) + '">' + (st.confirmar === m.id ? 'Toque de novo para remover' : 'Remover') + '</button>') + '</section>';
    });
    return h + '</main>';
  }

  // ------------------------------------------------------------ folhas
  function folha() {
    var corpo = FOLHAS[st.folha];
    return '<div class="fundo" data-a="fechar"></div><section class="folha" role="dialog" aria-modal="true"><div class="alca"></div>' + (corpo ? corpo() : '') + '</section>';
  }
  function cab(t) { return '<div class="cab"><h2>' + t + '</h2><button class="fechar" data-a="fechar">Fechar</button></div>'; }
  function chipsMembros(sel, acao) {
    var ms = membros();
    return '<div class="chips">' + ms.map(function (m) { return '<button class="chip ' + (sel === m.id ? 'on' : '') + '" data-a="' + acao + '" data-id="' + esc(m.id) + '">' + esc(m.nome) + '</button>'; }).join('') + '</div>';
  }
  function gradeProgramas(sel, acao) {
    var uso = {};
    S.db.movimentos.forEach(function (m) { var c = S.db.contas.find(function (x) { return x.id === m.conta_id; }); if (c && (!uso[c.programa_id] || m.criado_em > uso[c.programa_id])) uso[c.programa_id] = m.criado_em || ''; });
    var todos = programas().slice().sort(function (a, b) { var ua = uso[a.id] || '', ub = uso[b.id] || ''; return ua === ub ? porOrdem(a, b) : (ua < ub ? 1 : -1); });
    // favoritos primeiro (na ordem escolhida); os outros atrás de "+ outros"
    var fav = favoritos(), ps = todos;
    if (fav.length) {
      var favProgs = fav.map(programa).filter(function (p) { return p && E.vivo(p); });
      var resto = todos.filter(function (p) { return fav.indexOf(p.id) < 0; });
      ps = favProgs.concat(st.verTodosProgs ? resto : resto.filter(function (p) { return p.id === sel; }));
      var mais = resto.filter(function (p) { return p.id !== sel; }).length;
      return '<div class="grade">' + ps.map(botaoProg).join('') + '</div>' + (mais && !st.verTodosProgs ? '<button class="btn sec peq" style="align-self:flex-start" data-a="verTodosProgs">+ outros (' + mais + ')</button>' : '');
    }
    return '<div class="grade">' + ps.map(botaoProg).join('') + '</div>';
    function botaoProg(p) {
      var on = sel === p.id;
      return '<button class="prog" data-a="' + acao + '" data-id="' + esc(p.id) + '" style="background:' + (on ? p.cor : claro(p.cor)) + ';color:' + (on ? textoSobre(p.cor) : escuro(p.cor)) + '" aria-pressed="' + on + '"><b>' + esc(p.codigo || p.nome.slice(0, 2)) + '</b><span>' + esc(p.nome) + '</span></button>';
    }
  }

  /* Programas que aparecem primeiro no Lançar. Guardados em Config ("favoritos"); se nunca foi definido,
     usa a lista do Denilson: Livelo, Uau (Caixa), Accor, Azul, Esfera, LATAM e Smiles. */
  var FAV_PADRAO = [/^livelo$/, /^uau/, /^accor|^all /, /^tudoazul$|^azul/, /^esfera$/, /^latam/, /^smiles$/];
  function favoritos() {
    var c = cfg().favoritos;
    if (c !== undefined && c !== null && c !== '') return String(c).split(',').filter(function (id) { var p = programa(id); return p && E.vivo(p); });
    var ps = programas(), out = [];
    FAV_PADRAO.forEach(function (re) { var p = ps.find(function (x) { return re.test(String(x.nome).toLowerCase()) && out.indexOf(x.id) < 0; }); if (p) out.push(p.id); });
    return out;
  }

  // lançar
  function novoLancar(d) {
    var ultimo = {}; try { ultimo = JSON.parse(localStorage.getItem('mm_ultimo') || '{}'); } catch (e) {}
    var ms = membros(), ps = programas();
    return {
      sentido: 'entrada', membro: d.m || (membro(ultimo.m) ? ultimo.m : (ms[0] && ms[0].id)), programa: d.p || (programa(ultimo.p) ? ultimo.p : (ps[0] && ps[0].id)),
      qtd: '', origem: 'cartao', data: hoje(), validade: '', alterarValidade: false, descricao: '', divide_com: '', divide_pct: 50
    };
  }
  function folhaLancar() {
    // leva 9.20: sem teclado na tela — o campo de pontos já abre com o teclado do celular; o essencial em cima e o resto em "Mais opções"
    var f = st.f, p = programa(f.programa), ms = membros();
    if (!ms.length || !programas().length) return cab('Lançar pontos') + '<div class="vazio">Cadastre a família e os programas primeiro (menu Mais).</div>';
    var conta = contaDe(f.membro, f.programa) || {};
    var ent = f.sentido === 'entrada';
    var exp = p ? E.explicar(p, cfg(), conta, f.data || hoje(), hoje()) : null;
    var qtd = Number(f.qtd || 0);
    var h = cab('Lançar pontos');
    h += '<div class="seg"><button class="' + (ent ? 'on' : '') + '" data-a="sentido" data-v="entrada">Entrou</button><button class="' + (!ent ? 'on' : '') + '" data-a="sentido" data-v="saida">Saiu</button></div>';
    h += '<div class="campo"><label class="lbl" for="qtd">Quantos pontos</label><div class="valor"><input id="qtd" inputmode="numeric" enterkeyhint="done" autocomplete="off" data-f="qtd" value="' + esc(f.qtd ? pts(f.qtd) : '') + '" placeholder="0"><span style="font-size:13px;color:var(--cinza)">pts</span></div></div>';
    h += '<div class="campo"><span class="lbl">Programa</span>' + gradeProgramas(f.programa, 'fPrograma') + '</div>';
    if (ms.length > 1) h += '<div class="campo"><span class="lbl">' + (ent ? 'Para quem' : 'De quem') + '</span>' + chipsMembros(f.membro, 'fMembro') + '</div>';
    var origens = ent ? ORIGENS_ENT : ORIGENS_SAI;
    h += '<div class="campo"><span class="lbl">De onde veio</span><div class="chips">' + origens.map(function (o) { return '<button class="chip peq ' + (f.origem === o[0] ? 'on' : '') + '" data-a="fOrigem" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    if (ent && (f.origem === 'compra' || f.origem === 'clube')) h += '<div class="campo"><label class="lbl" for="vpago">Quanto pagou (R$) — entra no custo do milheiro</label><input id="vpago" type="number" step="0.01" min="0" inputmode="decimal" data-f="valor_pago" value="' + esc(f.valor_pago || '') + '"></div>';
    // mais opções: data, observação, validade, dividir
    var outrasPessoas = ms.filter(function (m) { return m.id !== f.membro; });
    var aberto = st.lancarMais || f.data !== hoje() || !!f.descricao || !!f.divide_com || f.alterarValidade;
    var o = '<div class="lado"><div class="campo"><label class="lbl" for="data">Data</label><input type="date" id="data" data-f="data" data-r="1" value="' + esc(f.data) + '" max="' + E.addDias(hoje(), 1) + '"></div><div class="campo"><label class="lbl" for="desc">Obs.</label><input type="text" id="desc" data-f="descricao" value="' + esc(f.descricao || '') + '" placeholder="ex.: fatura nov"></div></div>';
    if (ent && exp) {
      o += '<div class="regra" style="background:' + (exp.venc ? 'var(--fundo2)' : claro(p.cor)) + '">' + ic('relogio', 16) + '<span>' + esc(f.alterarValidade && E.valida(f.validade) ? 'Vence em ' + E.dataBR(f.validade) + ' (data informada).' : exp.texto) + ' <button data-a="alterarValidade" style="border:none;background:none;color:var(--roxo);font-weight:700;padding:0;cursor:pointer;font:inherit">' + (f.alterarValidade ? 'usar a regra' : 'alterar') + '</button></span></div>';
      if (f.alterarValidade) o += '<div class="campo"><label class="lbl" for="validade">Vence em</label><input type="date" id="validade" data-f="validade" data-r="1" value="' + esc(f.validade) + '"></div>';
    }
    if (outrasPessoas.length) {   // leva 9.15: entradas e saídas, em % ou em pontos
      var emPts = f.divide_modo === 'pts';
      o += '<div class="lado"><div class="campo"><label class="lbl" for="ldv">' + (ent ? 'Dividir com' : 'Sai também da parte de') + '</label><select id="ldv" data-f="divide_com" data-r="1"><option value="">— ninguém —</option>' + outrasPessoas.map(function (m) { return '<option value="' + esc(m.id) + '"' + (f.divide_com === m.id ? ' selected' : '') + '>' + esc(m.nome) + '</option>'; }).join('') + '</select></div>' +
        (f.divide_com ? '<div class="campo"><span class="lbl" style="display:flex;justify-content:space-between;align-items:center">Parte dele(a)<span class="seg" style="display:inline-grid;grid-template-columns:1fr 1fr;width:92px;height:26px;padding:2px"><button class="' + (!emPts ? 'on' : '') + '" style="font-size:11px;padding:0" data-a="divModo" data-v="pct">%</button><button class="' + (emPts ? 'on' : '') + '" style="font-size:11px;padding:0" data-a="divModo" data-v="pts">pts</button></span></span>' +
          (emPts ? '<input id="ldp" inputmode="numeric" data-f="divide_pts" data-live="1" value="' + esc(f.divide_pts || '') + '" placeholder="' + (qtd ? pts(Math.floor(qtd / 2)) : '1.000') + '" aria-label="Parte dele(a) em pontos">' : '<input id="ldp" inputmode="numeric" data-f="divide_pct" data-live="1" value="' + esc(f.divide_pct) + '" aria-label="Parte dele(a) em %">') + '</div>' : '<div></div>') + '</div>';
      if (f.divide_com && qtd > 0) {
        var parte = E.parteMov({ divide_com: f.divide_com, pontos: qtd, divide_pts: emPts ? Number(String(f.divide_pts || '').replace(/\D/g, '')) : 0, divide_pct: emPts ? 0 : Math.max(0, Math.min(100, E.num(f.divide_pct))) });
        var nm = esc((membro(f.membro) || {}).nome || ''), no = esc((membro(f.divide_com) || {}).nome || '');
        o += '<p style="margin:0;font-size:12px;color:var(--suave)">' + (ent ? 'Os pontos entram na conta de ' + nm + '; ' + pts(parte) + ' ficam marcados como de ' + no + '.' : 'Saem ' + pts(qtd) + ' da conta de ' + nm + ': ' + pts(parte) + ' da parte de ' + no + ' e ' + pts(qtd - parte) + ' de ' + nm + '.') + '</p>';
      }
    }
    var resumoMais = [f.data !== hoje() ? E.dataBR(f.data) : 'hoje', f.descricao ? '“' + esc(f.descricao) + '”' : '', f.divide_com ? 'dividido' : '', ent && exp && exp.venc ? 'vence ' + E.dataBR(f.alterarValidade && E.valida(f.validade) ? f.validade : exp.venc) : ''].filter(Boolean).join(' · ');
    h += '<details class="mais-opcoes"' + (aberto ? ' open' : '') + ' ontoggle="MMApp.st.lancarMais=this.open"><summary>Mais opções <span>' + resumoMais + '</span></summary><div class="mais-corpo">' + o + '</div></details>';
    h += '<div class="lancar-rodape"><button class="btn lin" data-a="salvarLancar" id="btnLancar"' + (qtd > 0 ? '' : ' disabled') + '>' + rotuloLancar() + '</button></div>';
    return h;
  }
  function rotuloLancar() {
    var f = st.f, p = programa(f.programa), q = Number(f.qtd || 0);
    return (f.sentido === 'entrada' ? 'Lançar ' : 'Tirar ') + (q > 0 ? pts(q) + ' pts' : 'pontos') + (p ? ' em ' + esc(p.nome) : '');
  }

  // saldo inicial
  function folhaInicial() {
    var f = st.f, p = programa(f.programa), ms = membros();
    if (!ms.length || !programas().length) return cab('Saldo atual') + '<div class="vazio">Cadastre a família e os programas primeiro.</div>';
    var r = p ? E.regra(p, cfg()) : {};
    var conta = contaDe(f.membro, f.programa);
    var h = cab('Saldo atual');
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Quanto já existe hoje. Esse saldo <b>não entra</b> no cálculo do custo do milheiro.</p>';
    if (ms.length > 1) h += '<div class="campo"><span class="lbl">De quem</span>' + chipsMembros(f.membro, 'fMembro') + '</div>';
    h += '<div class="campo"><span class="lbl">Programa</span>' + gradeProgramas(f.programa, 'fPrograma') + '</div>';
    if (conta) h += '<div class="aviso azul">' + esc(membro(f.membro).nome) + ' já tem conta neste programa. O valor será somado como mais um saldo inicial.</div>';
    h += '<div class="lado"><div class="campo"><label class="lbl" for="saldo">Saldo hoje</label><input id="saldo" inputmode="numeric" data-f="saldo" value="' + esc(f.saldo ? pts(f.saldo) : '') + '" placeholder="0"></div><div class="campo"><label class="lbl" for="dataSaldo">Data do saldo</label><input type="date" id="dataSaldo" data-f="data" data-r="1" value="' + esc(f.data) + '"></div></div>';
    h += '<span class="lbl">Desse saldo, quanto vence e quando? (do extrato, opcional)</span>';
    (f.lotes || []).forEach(function (l, i) {
      h += '<div class="lado"><div class="campo"><input inputmode="numeric" aria-label="Pontos do lote ' + (i + 1) + '" data-lote="pts" data-i="' + i + '" value="' + esc(l.pts ? pts(l.pts) : '') + '" placeholder="pontos"></div><div class="campo"><input type="date" aria-label="Vencimento do lote ' + (i + 1) + '" data-lote="venc" data-i="' + i + '" value="' + esc(l.venc) + '"></div></div>';
    });
    h += '<button class="btn sec peq" style="align-self:flex-start" data-a="maisLote">+ outro vencimento</button>';
    var declarado = (f.lotes || []).reduce(function (s, l) { return s + (Number(l.pts) || 0); }, 0);
    var resto = (Number(f.saldo) || 0) - declarado;
    if (p) h += '<div class="regra" style="background:var(--fundo2)">' + ic('relogio', 16) + '<span>' + (resto < 0 ? '<b style="color:#A51111">Os vencimentos somam mais que o saldo.</b>' : (declarado ? 'O restante (' + pts(resto) + ' pts) segue a regra: ' : 'Sem datas informadas, segue a regra: ') + esc(E.explicar(p, cfg(), conta || { clube_ativo: f.clube, status_ate: f.status_ate }, f.data, hoje()).texto)) + '</span></div>';
    if (r.clube) h += '<div class="trava"><span>Clube ativo<small>Interrompe o vencimento</small></span><button class="sw ' + (f.clube ? 'on' : '') + '" data-a="fClube" aria-label="Clube ativo" aria-pressed="' + !!f.clube + '"><i></i></button></div>';
    if (r.status) h += '<div class="campo"><label class="lbl" for="fst">Status ativo até (se tiver)</label><input type="date" id="fst" data-f="status_ate" data-r="1" value="' + esc(f.status_ate || '') + '"></div>';
    if (r.renova) h += '<div class="campo"><label class="lbl" for="fua">Última atividade (estadia, voo…)</label><input type="date" id="fua" data-f="ultima" data-r="1" value="' + esc(f.ultima || '') + '"></div>';
    h += '<button class="btn lin" data-a="salvarInicial"' + ((Number(f.saldo) > 0 && resto >= 0) ? '' : ' disabled') + '>Salvar saldo</button>';
    return h;
  }

  // programa (novo/editar)
  function folhaPrograma() {
    var f = st.f, novo = !f.id;
    var h = cab(novo ? 'Novo programa' : 'Editar programa');
    h += '<div class="lado"><div class="campo"><label class="lbl" for="pn">Nome</label><input type="text" id="pn" data-f="nome" data-r="1" value="' + esc(f.nome) + '" maxlength="40" placeholder="ex.: Smiles"></div><div class="campo"><label class="lbl" for="pc">Sigla</label><input type="text" id="pc" data-f="codigo" data-up="1" value="' + esc(f.codigo) + '" maxlength="3" placeholder="SM"></div></div>';
    h += '<div class="campo"><label class="lbl" for="pt">Tipo</label><select id="pt" data-f="tipo"><option value="banco"' + (f.tipo === 'banco' ? ' selected' : '') + '>Banco / cartão (Livelo, Esfera…)</option><option value="aereo"' + (f.tipo === 'aereo' ? ' selected' : '') + '>Companhia aérea</option><option value="hotel"' + (f.tipo === 'hotel' ? ' selected' : '') + '>Hotel</option><option value="outro"' + (f.tipo === 'outro' ? ' selected' : '') + '>Outro</option></select></div>';
    h += '<div class="campo"><span class="lbl">Cor</span><div class="cores">' + PALETA.map(function (c) { return '<button class="cor ' + (f.cor === c ? 'on' : '') + '" style="background:' + c + '" data-a="fCor" data-c="' + c + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div></div>';
    var padrao = E.num(cfg().meses_padrao) || 24;
    h += '<span class="lbl">Regra de vencimento</span>';
    h += '<div class="seg"><button class="' + (!E.num(f.regra_meses) ? 'on' : '') + '" data-a="fPrazo" data-v="padrao">Padrão (' + padrao + ' m)</button><button class="' + (E.num(f.regra_meses) ? 'on' : '') + '" data-a="fPrazo" data-v="proprio">Prazo próprio</button></div>';
    if (E.num(f.regra_meses)) h += '<div class="campo"><label class="lbl" for="rm">Meses até vencer</label><input id="rm" inputmode="numeric" data-f="regra_meses" data-r="1" value="' + esc(f.regra_meses) + '"></div>';
    h += '<div class="trava"><span>Não vence com status<small>Ex.: LATAM com categoria ativa</small></span><button class="sw ' + (E.bool(f.regra_status) ? 'on' : '') + '" data-a="fTrava" data-v="regra_status" aria-label="Não vence com status" aria-pressed="' + E.bool(f.regra_status) + '"><i></i></button></div>';
    h += '<div class="trava"><span>Clube ativo interrompe<small>Ex.: Livelo com Clube</small></span><button class="sw ' + (E.bool(f.regra_clube) ? 'on' : '') + '" data-a="fTrava" data-v="regra_clube" aria-label="Clube interrompe" aria-pressed="' + E.bool(f.regra_clube) + '"><i></i></button></div>';
    h += '<div class="trava"><span>Renova com atividade<small>Ex.: Accor — tudo vale X meses após a última estadia</small></span><button class="sw ' + (E.bool(f.regra_renova) ? 'on' : '') + '" data-a="fTrava" data-v="regra_renova" aria-label="Renova com atividade" aria-pressed="' + E.bool(f.regra_renova) + '"><i></i></button></div>';
    if (E.bool(f.regra_renova)) h += '<div class="campo"><label class="lbl" for="rr">Meses após a última atividade</label><input id="rr" inputmode="numeric" data-f="regra_meses_renova" data-r="1" value="' + esc(f.regra_meses_renova || 12) + '"></div>';
    h += '<div class="campo"><label class="lbl" for="rg">Link do regulamento (opcional)</label><input type="url" id="rg" data-f="regulamento" value="' + esc(f.regulamento) + '" placeholder="https://"></div>';
    h += '<button class="btn lin" data-a="salvarPrograma"' + (String(f.nome || '').trim() ? '' : ' disabled') + '>Salvar</button>';
    if (!novo) {
      var usado = S.db.contas.some(function (c) { return E.vivo(c) && c.programa_id === f.id && movsDaConta(c.id).length; });
      if (!usado) h += '<button class="btn perigo lin" data-a="excluirPrograma">' + (st.confirmar === f.id ? 'Toque de novo para excluir' : 'Excluir programa') + '</button>';
    }
    return h;
  }

  // ------------------------------------------------------------ ações
  function soDigitos(v) { return String(v || '').replace(/\D/g, '').slice(0, 9); }
  var A = {
    ir: function (d) { ir(d.t, d.id); },
    voltar: function () { history.back(); },
    filtro: function (d) { st.filtro = d.id; render(); },
    horizonte: function (d) { st.horizonte = Number(d.d); render(); },
    sync: function () { if (S.meta.modo === 'local') { ir('mais'); return; } if (!S.auth.token()) { S.auth.pedir(); ir('mais'); return; } S.sync(); },
    sair: function () { S.auth.sair(); render(); },
    local: function () { S.usarLocal(); ir('carteira'); toast('Usando só neste aparelho'); },
    paraNuvem: function () { if (!S.auth.token()) { S.auth.pedir(); toast('Entre com o Google para enviar'); return; } S.sairDoLocal(); toast('Enviando seus dados para a nuvem…'); },
    fechar: function () { fecharFolha(); },

    lancar: function (d) { st.verTodosProgs = false; st.lancarMais = false; abrirFolha('lancar', novoLancar(d || {})); setTimeout(function () { var q = document.getElementById('qtd'); if (q) try { q.focus(); } catch (e) {} }, 320); },
    verTodosProgs: function () { st.verTodosProgs = true; render(); },
    divModo: function (d) { st.f.divide_modo = d.v; render(); },
    sentido: function (d) { st.f.sentido = d.v; st.f.origem = d.v === 'entrada' ? 'cartao' : 'resgate'; render(); },
    fMembro: function (d) { st.f.membro = d.id; render(); },
    fPrograma: function (d) { st.f.programa = d.id; render(); },
    fOrigem: function (d) { st.f.origem = d.v; render(); },
    alterarValidade: function () { st.f.alterarValidade = !st.f.alterarValidade; if (st.f.alterarValidade && !st.f.validade) { var p = programa(st.f.programa); var e = p && E.explicar(p, cfg(), contaDe(st.f.membro, st.f.programa) || {}, st.f.data, hoje()); st.f.validade = (e && e.venc) || E.addMeses(st.f.data, 24); } render(); },
    tecla: function (d) {
      var v = soDigitos(st.f.qtd);
      v = d.k === 'del' ? v.slice(0, -1) : (v === '0' ? '' : v) + d.k;
      st.f.qtd = soDigitos(v).replace(/^0+/, ''); render();
    },
    salvarLancar: function () {
      var f = st.f, q = Number(f.qtd || 0);
      if (!(q > 0) || !f.membro || !f.programa || !E.valida(f.data)) return;
      var c = garantirConta(f.membro, f.programa), ent = f.sentido === 'entrada';
      var tipo = ent ? 'credito' : (f.origem === 'expirou' ? 'expirou' : 'debito');
      S.salvar('movimentos', {
        id: S.novoId('mv'), conta_id: c.id, data: f.data, tipo: tipo, pontos: q, origem: f.origem,
        descricao: String(f.descricao || '').trim(), validade: ent && f.alterarValidade && E.valida(f.validade) ? f.validade : '',
        atividade: ent ? true : (f.origem === 'resgate' || f.origem === 'transferencia'), valor_pago: ent && E.num(f.valor_pago) > 0 ? E.num(f.valor_pago) : '',
        divide_com: f.divide_com && f.divide_com !== f.membro ? f.divide_com : '',
        divide_pct: f.divide_com && f.divide_com !== f.membro && f.divide_modo !== 'pts' ? (Math.max(1, Math.min(100, E.num(f.divide_pct))) || 50) : '',
        divide_pts: f.divide_com && f.divide_com !== f.membro && f.divide_modo === 'pts' ? (Math.min(q, Number(String(f.divide_pts || '').replace(/\D/g, ''))) || Math.floor(q / 2)) : ''
      });
      try { localStorage.setItem('mm_ultimo', JSON.stringify({ m: f.membro, p: f.programa })); } catch (e) {}
      var p = programa(f.programa), cIni = contaDe(f.membro, f.programa), corte = cIni ? E.cortesSaldoInicial(S.db.movimentos.filter(function (m) { return m.conta_id === cIni.id; }))[cIni.id] : '';
      fecharFolha();
      if (corte && f.data < corte) toast('Guardado no histórico, mas não soma: é anterior ao saldo inicial de ' + E.dataBR(corte) + ' (já está dentro dele)');
      else toast((ent ? '+' : '−') + pts(q) + ' pts em ' + p.nome);
    },

    inicial: function (d) {
      var ms = membros(), ps = programas();
      abrirFolha('inicial', { membro: d.m || (ms[0] && ms[0].id), programa: d.p || (ps[0] && ps[0].id), saldo: '', data: hoje(), lotes: [{ pts: '', venc: '' }], clube: false, status_ate: '', ultima: '' });
    },
    maisLote: function () { st.f.lotes.push({ pts: '', venc: '' }); render(); },
    fClube: function () { st.f.clube = !st.f.clube; render(); },
    salvarInicial: function () {
      var f = st.f, total = Number(f.saldo || 0);
      var lotes = (f.lotes || []).filter(function (l) { return Number(l.pts) > 0 && E.valida(l.venc); });
      var declarado = lotes.reduce(function (s, l) { return s + Number(l.pts); }, 0);
      if (!(total > 0) || declarado > total || !E.valida(f.data)) return;
      var c = garantirConta(f.membro, f.programa), p = programa(f.programa), r = E.regra(p, cfg());
      var mud = {};
      if (r.clube) mud.clube_ativo = !!f.clube;
      if (r.status && E.valida(f.status_ate)) mud.status_ate = f.status_ate;
      if (r.renova && E.valida(f.ultima)) mud.ultima_atividade = f.ultima;
      if (Object.keys(mud).length) S.salvar('contas', Object.assign({}, c, mud));
      lotes.forEach(function (l) { S.salvar('movimentos', { id: S.novoId('mv'), conta_id: c.id, data: f.data, tipo: 'saldo_inicial', pontos: Number(l.pts), origem: 'inicial', validade: l.venc, descricao: 'Saldo inicial', atividade: false }); });
      if (total - declarado > 0) S.salvar('movimentos', { id: S.novoId('mv'), conta_id: c.id, data: f.data, tipo: 'saldo_inicial', pontos: total - declarado, origem: 'inicial', validade: '', descricao: 'Saldo inicial', atividade: false });
      fecharFolha(); toast('Saldo de ' + p.nome + ' salvo');
    },

    clube: function (d) { var c = S.db.contas.find(function (x) { return x.id === d.id; }); if (c) { S.salvar('contas', Object.assign({}, c, { clube_ativo: !E.bool(c.clube_ativo) })); } },
    excluirMov: function (d) {
      if (st.confirmar !== d.id) { st.confirmar = d.id; render(); return; }
      S.excluir('movimentos', d.id); st.confirmar = null; toast('Lançamento excluído');
    },
    baixa: function (d) {
      var c = S.db.contas.find(function (x) { return x.id === d.c; });
      if (!c) return;
      S.salvar('movimentos', { id: S.novoId('mv'), conta_id: c.id, data: d.d, tipo: 'expirou', pontos: Number(d.n), origem: 'expirou', descricao: 'Baixa de vencimento', atividade: false });
      toast('Baixa de ' + pts(d.n) + ' pts registrada');
    },
    meses: function (d) {
      var atual = E.num(cfg().meses_padrao) || 24, novo = Math.max(1, Math.min(120, atual + Number(d.d)));
      S.salvar('config', { id: 'meses_padrao', valor: String(novo) });
    },

    editarPrograma: function (d) {
      var p = d.id ? programa(d.id) : null;
      abrirFolha('programa', p ? Object.assign({}, p) : { nome: '', codigo: '', tipo: 'aereo', cor: PALETA[programas().length % PALETA.length], regra_meses: '', regra_status: false, regra_clube: false, regra_renova: false, regra_meses_renova: 12, regulamento: '' });
    },
    navGrupo: navGrupo,
    fCor: function (d) { st.f.cor = d.c; render(); },
    fPrazo: function (d) { st.f.regra_meses = d.v === 'proprio' ? (E.num(st.f.regra_meses) || 36) : ''; render(); },
    fTrava: function (d) { st.f[d.v] = !E.bool(st.f[d.v]); render(); },
    salvarPrograma: function () {
      var f = st.f, nome = String(f.nome || '').trim();
      if (!nome) return;
      var reg = {
        id: f.id || S.novoId('p'), nome: nome, codigo: String(f.codigo || nome.slice(0, 2)).toUpperCase().slice(0, 3), tipo: f.tipo || 'outro', cor: f.cor || PALETA[0],
        regra_meses: E.num(f.regra_meses) > 0 ? Math.round(E.num(f.regra_meses)) : '', regra_status: E.bool(f.regra_status), regra_clube: E.bool(f.regra_clube),
        regra_renova: E.bool(f.regra_renova), regra_meses_renova: E.num(f.regra_meses_renova) > 0 ? Math.round(E.num(f.regra_meses_renova)) : 12,
        regulamento: /^https?:\/\//.test(String(f.regulamento || '')) ? String(f.regulamento) : '', ordem: f.ordem || programas().length + 1
      };
      S.salvar('programas', reg); fecharFolha(); toast(nome + ' salvo');
    },
    excluirPrograma: function () {
      if (st.confirmar !== st.f.id) { st.confirmar = st.f.id; render(); return; }
      S.excluir('programas', st.f.id); st.confirmar = null; st.folha = null; ir('programas'); toast('Programa excluído');
    },

    novoMembro: function () { S.salvar('membros', { id: S.novoId('m'), nome: 'Nova pessoa', cor: PALETA[membros().length % PALETA.length], ordem: membros().length + 1 }); },
    corMembro: function (d) { var m = membro(d.id); if (m) S.salvar('membros', Object.assign({}, m, { cor: d.c })); },
    excluirMembro: function (d) {
      if (st.confirmar !== d.id) { st.confirmar = d.id; render(); return; }
      S.excluir('membros', d.id); st.confirmar = null;
    }
  };

  raiz.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    var a = el.getAttribute('data-a');
    if (A[a]) { e.preventDefault(); A[a](el.dataset, el); }
  });

  raiz.addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset.f) {
      var k = el.dataset.f, v = el.value;
      if (k === 'qtd' || k === 'saldo') {
        v = soDigitos(v).replace(/^0+/, '');
        st.f[k] = v;
        var fmt = v ? pts(v) : '';
        if (el.value !== fmt) { el.value = fmt; try { el.setSelectionRange(fmt.length, fmt.length); } catch (x) {} }
        var b = document.getElementById('btnLancar'); if (b && k === 'qtd') { b.innerHTML = rotuloLancar(); b.disabled = !(Number(v) > 0); }
        if (k === 'saldo') atualizarDepois();
        return;
      }
      if (el.dataset.up) { v = v.toUpperCase(); el.value = v; }
      st.f[k] = v;
      if (el.dataset.live) atualizarDepois();
      if (k === 'nome') { var s = raiz.querySelector('[data-a="salvarPrograma"]'); if (s) s.disabled = !v.trim(); }
    } else if (el.dataset.lote) {
      var i = Number(el.dataset.i), l = st.f.lotes[i];
      if (el.dataset.lote === 'pts') { var dg = soDigitos(el.value).replace(/^0+/, ''); l.pts = dg; var f2 = dg ? pts(dg) : ''; if (el.value !== f2) el.value = f2; atualizarDepois(); }
      else l.venc = el.value;
    }
  });
  var tAtual = null;
  function atualizarDepois() { clearTimeout(tAtual); tAtual = setTimeout(render, 500); }

  /* Datas: enquanto a pessoa digita (dia, mês, ANO), o navegador dispara "change" a cada número.
     Redesenhar ou salvar nesse meio-tempo bagunçava o campo. Agora a data só é processada ao sair do campo. */
  function aplicarMudanca(el) {
    if (el.type === 'date' && el.value && !E.valida(el.value)) { toast('Data inválida — use um ano entre 1990 e 2100'); return; }
    if (el.dataset.f && el.dataset.r) { st.f[el.dataset.f] = el.value; render(); }
    else if (el.dataset.lote === 'venc') { render(); }
    else if (el.dataset.c && el.dataset.id) {
      var c = S.db.contas.find(function (x) { return x.id === el.dataset.id; });
      if (c && String(c[el.dataset.c] == null ? '' : c[el.dataset.c]) !== el.value) { var mud = {}; mud[el.dataset.c] = el.value; S.salvar('contas', Object.assign({}, c, mud)); toast('Salvo'); }
    } else if (el.dataset.mem) {
      var m = membro(el.dataset.id), nome = el.value.trim();
      if (m && nome) S.salvar('membros', Object.assign({}, m, { nome: nome }));
    }
  }
  // foco controlado por nós: dentro do campo de data o Chrome troca o foco entre dia/mês/ano e às vezes
  // document.activeElement fica vazio por um instante — por isso não dá para confiar só nele.
  var campoFocado = null;
  raiz.addEventListener('focusin', function (e) { campoFocado = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) ? e.target : null; });
  raiz.addEventListener('focusout', function (e) { if (campoFocado === e.target) campoFocado = null; });
  raiz.addEventListener('change', function (e) {
    var el = e.target;
    if (el.type === 'date' && (document.activeElement === el || campoFocado === el)) {
      if (el.dataset.f) st.f[el.dataset.f] = el.value;   // guarda sem redesenhar
      el.dataset.pendente = '1';
      return;
    }
    aplicarMudanca(el);
  });
  // Ao sair de uma data indo direto para outro campo (ex.: check-in → check-out), não redesenha agora:
  // redesenhar trocaria o campo em que a pessoa já está digitando. Atualiza quando ela sair dos campos.
  var mudancasEsperando = [];
  function ehCampo(x) { return !!(x && /^(INPUT|SELECT|TEXTAREA)$/.test(x.tagName) && raiz.contains(x)); }
  raiz.addEventListener('focusout', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.pendente) { delete el.dataset.pendente; mudancasEsperando.push(el); }
    if (!mudancasEsperando.length) return;
    if (ehCampo(e.relatedTarget)) return;
    var lista = mudancasEsperando; mudancasEsperando = [];
    setTimeout(function () {
      if (campoEmFoco()) { mudancasEsperando = lista.concat(mudancasEsperando); return; }
      lista.forEach(function (x) { if (x.type === 'date' && x.value && !E.valida(x.value)) { toast('Data inválida — use um ano entre 1990 e 2100'); return; } if (x.dataset.c && x.dataset.id) aplicarMudanca(x); else if (x.dataset.f) st.f[x.dataset.f] = x.value; });
      render();
    }, 0);
  });
  // Enter num campo de data confirma
  raiz.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.type === 'date') e.target.blur();
    if (e.key === 'Enter' && e.target.id === 'qtd') { e.preventDefault(); if (Number(st.f.qtd || 0) > 0) A.salvarLancar(); }   // "Ok" do teclado já lança
  });

  // ------------------------------------------------------------ registro (as levas novas acrescentam telas aqui)
  var TELAS = { carteira: telaCarteira, programa: telaPrograma, vencimentos: telaVencimentos, programas: telaProgramas, mais: telaMais, membros: telaMembros };
  var FOLHAS = { lancar: folhaLancar, inicial: folhaInicial, programa: folhaPrograma };
  var GANCHOS = {};
  function gancho(nome, ctx) { return (GANCHOS[nome] || []).map(function (f) { try { return f(ctx) || ''; } catch (e) { console.error(e); return ''; } }).join(''); }
  window.MMApp = {
    st: st, render: render, A: A, TELAS: TELAS, FOLHAS: FOLHAS,
    gancho: function (nome, f) { (GANCHOS[nome] = GANCHOS[nome] || []).push(f); },
    H: { ic: ic, I: I, esc: esc, tile: tile, claro: claro, escuro: escuro, textoSobre: textoSobre, misturar: misturar, PALETA: PALETA, cfg: cfg, porOrdem: porOrdem,
      membros: membros, membrosTopo: membrosTopo, programas: programas, membro: membro, programa: programa, contaDe: contaDe, garantirConta: garantirConta, hoje: hoje, pts: pts, quando: quando,
      ir: ir, abrirFolha: abrirFolha, fecharFolha: fecharFolha, toast: toast, cab: cab, chipsMembros: chipsMembros, gradeProgramas: gradeProgramas, indicadorSync: indicadorSync, soDigitos: soDigitos, favoritos: favoritos, nomeProg: nomeProg, siteLimpo: siteLimpo, descricaoRegra: descricaoRegra }
  };

  // ------------------------------------------------------------ início
  S.on(function () { if (apertando) { renderPendente = true; return; } if (!campoEmFoco()) render(); });
  S.iniciar().then(function () {
    try { history.replaceState({ tela: 'carteira' }, ''); } catch (e) {}
    render();
    return S.auth.iniciar();
  }).then(function () {
    render();
    if (S.meta.modo !== 'local' && S.configurado()) { if (S.auth.token()) S.sync(); else S.auth.pedir(); }
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
