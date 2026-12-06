/* Minhas Milhas — leva 5: IA (Gemini) lendo prints/PDFs (extrato, cartão, reserva, voo, voucher, compra),
   reservas e vouchers do Gmail, logos que faltam, foto do cartão e upgrade/downgrade de clube. */
(function () {
  'use strict';
  var APP = window.MMApp, E = window.MMEngine, S = window.MMStore, H = APP.H;
  var st = APP.st, A = APP.A, T = APP.TELAS, F = APP.FOLHAS;
  var ic = H.ic, esc = H.esc, pts = H.pts, hoje = H.hoje;

  function vivos(t) { return (S.db[t] || []).filter(E.vivo); }
  function porId(t, id) { return (S.db[t] || []).find(function (x) { return x.id === id; }); }
  function filtroAtual() { return st.filtro && H.membro(st.filtro) ? st.filtro : ''; }
  function topo(t, extra) { return '<div class="topo"><h1>' + t + '</h1>' + (extra || H.indicadorSync()) + '</div>'; }
  function campo(id, rot, html) { return '<div class="campo"><label class="lbl" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
  function inp(id, f, val, extra) { return '<input id="' + id + '" data-f="' + f + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || 'type="text"') + '>'; }
  function sw(acao, on, rot) { return '<button class="sw ' + (on ? 'on' : '') + '" data-a="' + acao + '" aria-label="' + esc(rot) + '" aria-pressed="' + !!on + '"><i></i></button>'; }
  function antesDoSalvar(html, acao, bloco) { var alvo = '<button class="btn lin" data-a="' + acao + '"'; return html.indexOf(alvo) >= 0 ? html.replace(alvo, bloco + alvo) : html + bloco; }
  function depoisDoCab(html, bloco) { var i = html.indexOf('</div>', html.indexOf('class="cab"')); return i < 0 ? bloco + html : html.slice(0, i + 6) + bloco + html.slice(i + 6); }
  function brl(n) { return 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function cfgJSON(id, padrao) { var r = porId('config', id); if (!r || !E.vivo(r)) return padrao; try { return JSON.parse(r.valor); } catch (e) { return padrao; } }
  function salvarCfgJSON(id, v) { S.salvar('config', { id: id, valor: JSON.stringify(v) }); }
  function nomesProgramas() { return H.programas().map(function (p) { return p.nome; }); }
  function data(v) { return E.valida(String(v || '')) ? String(v) : ''; }
  function numero(v) { var n = Number(String(v == null ? '' : v).replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }

  // ==================================================================== LEITURA COM IA (componente)
  /* Zona "Preencher com IA": cole (Ctrl+V) ou escolha uma imagem/PDF. A IA devolve os campos e a folha é preenchida. */
  function zonaIA(tipo, texto) {
    var lendo = st.iaLendo === tipo;
    return '<label class="zona-ia" style="position:relative;display:flex;align-items:center;gap:10px;border-radius:14px;padding:11px 12px;cursor:pointer;font-size:13px;background:linear-gradient(120deg,#F3EEFF,#E7F5FF);border:1.5px solid #D0C3FA">' +
      (lendo && H.logoDancando ? H.logoDancando(34) : '<span style="width:34px;height:34px;border-radius:10px;background:#5F3DC4;display:grid;place-items:center;flex:none">' + ic('ia', 19, '#fff') + '</span>') +
      '<span style="flex:1;line-height:1.35">' + (lendo ? '<b>Lendo com IA…</b> aguarde alguns segundos' : '<b>Preencher com IA</b><br><span style="color:var(--suave)">' + (texto || 'Cole um print (Ctrl+V) ou toque para escolher imagem/PDF') + '</span>') + '</span>' +
      '<input type="file" accept="image/*,application/pdf" data-ia="' + esc(tipo) + '" style="position:absolute;width:1px;height:1px;opacity:0" aria-label="Preencher com IA"></label>';
  }
  var APLICAR = {};   // tipo → function(dados, arquivoDataUrl)
  var raiz = document.getElementById('app');
  function preparar(file) {
    if (!file) return Promise.reject(new Error('Nenhum arquivo'));
    if (!/^image\/|^application\/pdf$/.test(file.type)) return Promise.reject(new Error('Use imagem ou PDF'));
    if (file.size > 10 * 1024 * 1024) return Promise.reject(new Error('Arquivo maior que 10 MB'));
    return H.lerArquivo(file).then(function (url) { return /^image\//.test(file.type) ? H.comprimir(url) : url; });
  }
  function partesDataUrl(url) { return { mime: url.slice(5, url.indexOf(';')), base64: url.slice(url.indexOf(',') + 1) }; }
  function lerComIA(tipo, file) {
    var folha = st.folha, alvo = st.f, iaTipo = tipo === 'voo' ? 'reserva' : tipo;
    st.iaLendo = tipo; APP.render();
    var dataUrl = null;
    return preparar(file).then(function (url) {
      dataUrl = url;
      if (APLICAR[tipo] && APLICAR[tipo].antes) APLICAR[tipo].antes(alvo, url);
      var p = partesDataUrl(url);
      return S.ia('ia_ler', { tipo: iaTipo, mime: p.mime, base64: p.base64, programas: nomesProgramas() });
    }).then(function (r) {
      st.iaLendo = null;
      if (APLICAR[tipo]) APLICAR[tipo](r.dados || {}, alvo, dataUrl);
      if (st.folha === folha) APP.render();
      H.toast('Preenchido pela IA — confira antes de salvar');
    }).catch(function (e) { st.iaLendo = null; APP.render(); H.toast(e.message || 'A IA não conseguiu ler'); });
  }
  H.lerComIA = lerComIA;
  H.aplicarIA = function (tipo, dados, f) { if (APLICAR[tipo]) APLICAR[tipo](dados || {}, f); };
  raiz.addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset && el.dataset.ia && el.files && el.files[0]) { e.stopImmediatePropagation(); lerComIA(el.dataset.ia, el.files[0]); el.value = ''; }
  }, true);
  function arquivoColado(e) {
    var itens = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < itens.length; i++) if (itens[i].kind === 'file') return itens[i].getAsFile();
    return null;
  }
  document.addEventListener('paste', function (e) {
    var arq = arquivoColado(e); if (!arq) return;
    if (st.folha && st.f && st.f._anexoMulti) return;   // compras: colar só guarda o arquivo; a IA lê quando você pedir (leva 9.2)
    var zona = st.folha ? document.querySelector('.folha [data-ia]') : null;
    if (zona) { e.preventDefault(); lerComIA(zona.dataset.ia, arq); return; }   // na folha com anexo, o anexo também é guardado (leva 4)
    if (!st.folha && /^(carteira|programa|vencimentos|programas)$/.test(st.tela)) {   // fora de folha: colar um print abre a leitura de extrato
      e.preventDefault();
      A.iaExtrato({ id: st.tela === 'programa' ? st.param : '' });
      setTimeout(function () { lerComIA('extrato', arq); }, 30);
    }
  });

  // ---- cartão: preenche e guarda a imagem como foto do cartão (miniatura leve, fica na planilha)
  function miniatura(url, largura) {
    return new Promise(function (ok) {
      if (!/^data:image\//.test(url)) { ok(''); return; }
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, largura / img.width), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        var q = 0.72, out = c.toDataURL('image/jpeg', q);
        while (out.length > 42000 && q > 0.3) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
        ok(out.length <= 42000 ? out : '');
      };
      img.onerror = function () { ok(''); };
      img.src = url;
    });
  }
  APLICAR.cartao = function (d, f) {
    if (d.nome) f.nome = String(d.nome).slice(0, 40);
    if (d.banco) f.banco = String(d.banco).slice(0, 30);
    if (d.final && /^\d{4}$/.test(String(d.final))) f.final = String(d.final);
    if (/^#[0-9a-f]{6}$/i.test(String(d.cor || '')) && !f.foto) f.cor = d.cor;
    var p = d.programa && E.casarPrograma(d.programa, H.programas());
    if (p) { f.programa_id = f.programa_id || p.id; if (d.cobranded) { f.cobranded = true; f.cobrand_programa_id = p.id; } }
  };
  APLICAR.cartao.antes = function (f, url) { miniatura(url, 520).then(function (m) { if (m) { f.foto = m; f._fotoNova = true; APP.render(); } }); };
  var folhaCartao = F.cartao;
  F.cartao = function () {
    var f = st.f, h = folhaCartao();
    var bloco = zonaIA('cartao', 'Cole a imagem do cartão (site do banco ou foto). A IA preenche nome, banco e programa; a imagem vira a foto do cartão.');
    if (f.foto) bloco += '<div class="aviso azul" style="padding:8px 12px"><span style="flex:1">' + (f._fotoNova ? 'Foto nova pronta. ' : '') + 'Se for foto do seu cartão físico, cubra o número antes — o app guarda só a imagem reduzida, na sua planilha.</span><button class="btn sec peq" style="height:32px;background:#fff" data-a="cartaoSemFoto">Tirar foto</button></div>';
    return depoisDoCab(h, bloco);
  };
  A.cartaoSemFoto = function () { st.f.foto = ''; st.f._fotoNova = false; APP.render(); };

  // ---- hotel, voo, voucher, compra
  function progComGanho(nome) { var p = nome && E.casarPrograma(nome, H.programas()); return p && E.num(p.ganho_pts) > 0 ? p : null; }
  APLICAR.reserva = function (d, f) {
    if (d.tipo === 'voo') H.toast('Parece um voo — use Mais › Voos');
    if (d.hotel) f.hotel = String(d.hotel).slice(0, 60);
    if (d.cidade) f.cidade = String(d.cidade).slice(0, 40);
    if (data(d.checkin)) f.checkin = d.checkin;
    if (data(d.checkout)) f.checkout = d.checkout;
    if (numero(d.valor) > 0) f.valor = String(numero(d.valor));
    if (/^(BRL|EUR|USD)$/.test(d.moeda)) f.moeda = d.moeda;
    var p = progComGanho(d.programa); if (p) f.programa_id = p.id;
    if (d.codigo) f.obs = 'Reserva ' + String(d.codigo).slice(0, 30);
  };
  APLICAR.voo = function (d, f) {
    if (d.hotel) f.hotel = String(d.hotel).slice(0, 40);
    if (d.cidade) f.cidade = String(d.cidade).slice(0, 40);
    if (data(d.checkin)) f.checkin = d.checkin;
    if (data(d.checkout)) f.checkout = d.checkout;
    if (numero(d.valor) > 0) f.valor = String(numero(d.valor));
    if (/^(BRL|EUR|USD)$/.test(d.moeda)) f.moeda = d.moeda;
    var p = d.programa && E.casarPrograma(d.programa, H.programas()); if (p) f.programa_id = p.id;
    if (d.codigo) f.obs = 'Localizador ' + String(d.codigo).slice(0, 20);
  };
  APLICAR.voucher = function (d, f) {
    if (d.emissor) f.emissor = String(d.emissor).slice(0, 40);
    if (d.descricao) f.descricao = String(d.descricao).slice(0, 80);
    if (d.tipo === 'pontos' || d.tipo === 'dinheiro') f.tipo = d.tipo;
    if (numero(d.valor) > 0) f.valor = String(numero(d.valor));
    if (d.moeda && /^[A-Z]{3}$/.test(d.moeda)) f.moeda = d.moeda;
    if (d.codigo) f.codigo = String(d.codigo).slice(0, 40);
    if (data(d.validade)) f.validade = d.validade;
  };
  APLICAR.compra = function (d, f) {
    if (d.loja) f.loja = String(d.loja).slice(0, 50);
    if (data(d.data)) f.data = d.data;
    if (numero(d.valor) > 0) f.valor = String(numero(d.valor));
    if (numero(d.pts_por_real) > 0) f.pts_por_real = String(numero(d.pts_por_real));
    if (data(d.prazo) && !E.num(f.dias_credito)) { f.modo = 'fixo'; f.prazo = d.prazo; }
    if (d.pedido) f.pedido = String(d.pedido).slice(0, 30);
    var p = d.programa && E.casarPrograma(d.programa, H.programas()); if (p) f.programa_id = p.id;
  };
  [['reserva', 'reserva', 'Cole o print ou PDF da confirmação da reserva'], ['voo', 'voo', 'Cole o print ou PDF do bilhete / itinerário'], ['voucher', 'voucher', 'Cole o print ou PDF do voucher']].forEach(function (x) {
    var anterior = F[x[0]];
    F[x[0]] = function () { return depoisDoCab(anterior(), zonaIA(x[1], x[2])); };
  });

  // ==================================================================== EXTRATO POR PRINT
  A.iaExtrato = function (d) {
    var conta = d && d.id ? porId('contas', d.id) : null;
    H.abrirFolha('iaExtrato', { membro_id: conta ? conta.membro_id : (filtroAtual() || (H.membros()[0] || {}).id), programa_id: conta ? conta.programa_id : '', dados: null, marcar: {}, ajustar: true });
  };
  APLICAR.extrato = function (d, f) {
    f.dados = d || {};
    if (!f.programa_id || d.programa) { var p = E.casarPrograma(d.programa, H.programas()); if (p) f.programa_id = p.id; }
    if (d.membro) { var m = H.membros().find(function (x) { return E.casarPrograma(d.membro, [{ nome: x.nome }]); }); if (m) f.membro_id = m.id; }
    f.marcar = {};
    var conta = H.contaDe(f.membro_id, f.programa_id), movs = conta ? S.db.movimentos.filter(function (m) { return m.conta_id === conta.id; }) : [];
    // corte: última vez que o saldo foi informado/conferido — o que é de antes já está no saldo
    var ultima = conta && E.valida(conta.conferido_em) ? conta.conferido_em : '';
    movs.forEach(function (m) { if (E.vivo(m) && (m.tipo === 'saldo_inicial' || m.origem === 'ajuste') && m.data > ultima) ultima = m.data; });
    (d.lancamentos || []).forEach(function (l, i) { f.marcar[i] = !!(E.valida(l.data) && numero(l.pontos) && !(conta && E.jaLancado(S.db.movimentos, conta.id, l)) && (!ultima || l.data > ultima)); });
  };
  function contaAtualExtrato(f) { return H.contaDe(f.membro_id, f.programa_id); }
  function saldoApp(conta) { if (!conta) return 0; var x = E.resumo(S.db, hoje()).contas.find(function (k) { return k.conta.id === conta.id; }); return x ? x.calc.saldo : 0; }
  F.iaExtrato = function () {
    var f = st.f, d = f.dados, h = H.cab('Ler extrato com IA');
    h += zonaIA('extrato', 'Cole o print da tela de saldo/extrato do programa (Ctrl+V) ou escolha imagem/PDF');
    h += '<div class="campo"><span class="lbl">De quem</span>' + H.chipsMembros(f.membro_id, 'iaExtMembro') + '</div>';
    h += '<div class="campo"><span class="lbl">Programa</span>' + H.gradeProgramas(f.programa_id, 'iaExtProg') + '</div>';
    if (!d) return h + '<p style="margin:0;font-size:12px;color:var(--cinza);line-height:1.5">Dica: fora desta janela, na Carteira, é só colar o print com Ctrl+V que ela abre sozinha.</p>';
    var conta = contaAtualExtrato(f), atual = saldoApp(conta), lanc = d.lancamentos || [];
    var marcados = lanc.filter(function (l, i) { return f.marcar[i]; });
    var depois = atual + marcados.reduce(function (s, l) { return s + sinalL(l) * Math.abs(numero(l.pontos)); }, 0);
    var saldoPrint = d.saldo == null ? null : numero(d.saldo), dif = saldoPrint == null ? 0 : saldoPrint - depois;
    h += '<section style="background:var(--fundo2);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:6px">' +
      '<div style="display:flex;justify-content:space-between"><span style="font-size:13px">Saldo no print' + (data(d.data_saldo) ? ' (' + E.dataBR(d.data_saldo) + ')' : '') + '</span><b class="num">' + (saldoPrint == null ? '—' : pts(saldoPrint)) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between"><span style="font-size:13px">Saldo no app' + (marcados.length ? ' + lançamentos marcados' : '') + '</span><b class="num">' + pts(depois) + '</b></div></section>';
    if (lanc.length) {
      h += '<div class="campo"><span class="lbl">Lançamentos lidos (' + lanc.length + ')</span><div class="lista" style="gap:0">' + lanc.map(function (l, i) {
        var s = sinalL(l), v = Math.abs(numero(l.pontos));
        return '<button class="linha" style="padding:8px 4px" data-a="iaExtMarcar" data-i="' + i + '"><span style="width:22px;height:22px;border-radius:7px;border:2px solid ' + (f.marcar[i] ? '#5F3DC4;background:#5F3DC4' : '#C9C4D6;background:#fff') + ';display:grid;place-items:center;flex:none">' + (f.marcar[i] ? ic('check', 14, '#fff', 3) : '') + '</span>' +
          '<span class="meio"><span class="n" style="font-size:13px">' + esc(l.descricao || (s > 0 ? 'Crédito' : 'Débito')) + '</span><span class="s">' + (E.valida(l.data) ? E.dataBR(l.data) : 'sem data') + (data(l.validade) ? ' · vence ' + E.dataBR(l.validade) : '') + '</span></span>' +
          '<span class="v num" style="color:' + (s > 0 ? 'var(--verde)' : '#C92A2A') + '">' + (s > 0 ? '+' : '−') + pts(v) + '</span></button>';
      }).join('') + '</div><span style="font-size:11.5px;color:var(--cinza);line-height:1.5">Desmarcados: já estão no app ou são de antes da última atualização do saldo.</span></div>';
    }
    if ((d.a_vencer || []).length) h += '<div class="aviso ambar" style="padding:8px 12px"><span>A vencer segundo o programa: ' + d.a_vencer.filter(function (v) { return numero(v.pontos); }).map(function (v) { return '<b class="num">' + pts(numero(v.pontos)) + '</b> em ' + (data(v.data) ? E.dataBR(v.data) : '?'); }).join(', ') + '</span></div>';
    if (saldoPrint != null) h += '<div class="trava"><span>Ajustar para bater com o print<small>' + (dif ? 'Lança um ajuste de ' + (dif > 0 ? '+' : '−') + pts(Math.abs(dif)) + ' e marca o saldo como conferido' : 'O saldo já bate — só marca como conferido') + '</small></span>' + sw('iaExtAjustar', f.ajustar, 'Ajustar saldo') + '</div>';
    h += '<button class="btn lin" data-a="iaExtSalvar"' + (f.programa_id ? '' : ' disabled') + '>' + (f.programa_id ? 'Importar' + (marcados.length ? ' ' + marcados.length + ' lançamento(s)' : '') + (f.ajustar && dif ? ' e ajustar' : '') : 'Escolha o programa') + '</button>';
    return h;
  };
  function sinalL(l) { return numero(l.pontos) < 0 || l.tipo === 'debito' || l.tipo === 'expirou' ? -1 : 1; }
  A.iaExtMembro = function (d) { st.f.membro_id = d.id; if (st.f.dados) APLICAR.extrato(st.f.dados, st.f); APP.render(); };
  A.iaExtProg = function (d) { st.f.programa_id = d.id; if (st.f.dados) { var dd = st.f.dados, prog = dd.programa; dd.programa = ''; APLICAR.extrato(dd, st.f); dd.programa = prog; } APP.render(); };
  A.iaExtMarcar = function (d) { st.f.marcar[d.i] = !st.f.marcar[d.i]; APP.render(); };
  A.iaExtAjustar = function () { st.f.ajustar = !st.f.ajustar; APP.render(); };
  A.iaExtSalvar = function () {
    var f = st.f, d = f.dados || {}; if (!f.programa_id) return;
    var conta = H.garantirConta(f.membro_id, f.programa_id), n = 0;
    (d.lancamentos || []).forEach(function (l, i) {
      if (!f.marcar[i] || !E.valida(l.data)) return;
      var s = sinalL(l), v = Math.abs(numero(l.pontos)); if (!v) return;
      var tipo = l.tipo === 'expirou' ? 'expirou' : s > 0 ? 'credito' : 'debito';
      S.salvar('movimentos', { id: S.novoId('mv'), conta_id: conta.id, data: l.data, tipo: tipo, pontos: v, origem: 'extrato', descricao: String(l.descricao || 'Importado do extrato').slice(0, 80), validade: data(l.validade), atividade: tipo !== 'expirou' });
      n++;
    });
    var saldoPrint = d.saldo == null ? null : numero(d.saldo), msg = n ? n + ' lançamento(s) importados' : 'Nada importado';
    if (saldoPrint != null && f.ajustar) {
      var dif = saldoPrint - saldoApp(conta), quando = data(d.data_saldo) || hoje();
      if (dif) { S.salvar('movimentos', { id: S.novoId('mv'), conta_id: conta.id, data: quando, tipo: dif > 0 ? 'credito' : 'debito', pontos: Math.abs(dif), origem: 'ajuste', descricao: 'Ajuste pelo extrato (IA)', atividade: false }); msg += ' · ajuste ' + (dif > 0 ? '+' : '−') + pts(Math.abs(dif)); }
      S.salvar('contas', Object.assign({}, porId('contas', conta.id), { conferido_em: quando }));
    }
    H.fecharFolha(); H.toast(msg);
  };
  // atalhos: no Mais, na conferência de saldo e no Lançar
  var folhaConferir = F.conferir;
  F.conferir = function () { return antesDoSalvar(folhaConferir(), 'conferirSalvar', '<button class="btn sec lin" style="margin-bottom:4px" data-a="iaExtratoDaConta" data-id="' + esc(st.f.conta_id) + '">' + ic('ia', 17) + ' Ler o print do extrato com IA</button>'); };
  A.iaExtratoDaConta = function (d) { H.fecharFolha(); setTimeout(function () { A.iaExtrato({ id: d.id }); }, 0); };

  // ==================================================================== GMAIL
  function pendentes() { return cfgJSON('gmail_pendentes', []); }
  T.gmail = function () {
    var l = pendentes(), u = cfgJSON('gmail_ultima', null);
    var h = '<main class="tela">' + topo('Reservas do Gmail', '<button class="btn peq" data-a="gmailBuscar"' + (st.gmailBuscando ? ' disabled' : '') + '>' + ic('email', 16, '#fff') + (st.gmailBuscando ? ' Buscando…' : ' Buscar') + '</button>');
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">A IA lê os e-mails de reservas (Accor, Airbnb, Booking, Hoteis.com, companhias aéreas) e vouchers dos últimos 60 dias. Cada e-mail é lido uma vez; você escolhe o que entra no app.' + (u ? ' Última busca: ' + E.dataBR(u.data) + '.' : '') + '</p>';
    if (!l.length) h += '<div class="vazio">' + ic('email', 40, '#B9A8F5', 1.5) + '<span>' + (u ? 'Nada novo encontrado.' : 'Toque em Buscar para procurar reservas e vouchers no seu Gmail.') + '</span></div>';
    l.forEach(function (x) {
      var icn = x.tipo === 'voo' ? 'aviao' : x.tipo === 'voucher' ? 'voucher' : 'hotel', cor = x.tipo === 'voo' ? '#1C7ED6' : x.tipo === 'voucher' ? '#7048E8' : '#F59F00';
      var linha2 = x.tipo === 'voucher' ? [x.emissor, x.valor ? (x.moeda || '') + ' ' + numero(x.valor).toLocaleString('pt-BR') : '', data(x.validade) ? 'vale até ' + E.dataBR(x.validade) : ''] : [x.cidade, data(x.checkin) ? E.dataBR(x.checkin) + (data(x.checkout) ? ' → ' + E.dataBR(x.checkout) : '') : '', x.valor ? (x.moeda || '') + ' ' + numero(x.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''];
      h += '<section class="cartao" style="gap:8px"><div style="display:flex;gap:10px;align-items:flex-start"><span class="tile" style="width:40px;height:40px;background:' + cor + ';color:#fff;flex:none">' + ic(icn, 20) + '</span><div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:800">' + esc(x.hotel || x.emissor || x.assunto || '') + '</div><div style="font-size:12px;color:var(--suave)">' + esc(linha2.filter(Boolean).join(' · ')) + '</div>' +
        '<div style="font-size:11.5px;color:var(--cinza);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ic('email', 12) + ' ' + esc(x.assunto || '') + ' · ' + E.dataBR(x.data_email) + '</div></div>' + (x.cancelada ? '<span class="badge" style="background:#FFE3E3;color:#A51111">cancelada</span>' : '') + '</div>' +
        '<div class="chips"><button class="btn peq" data-a="gmailUsar" data-id="' + esc(x.id) + '">Adicionar ' + (x.tipo === 'voo' ? 'voo' : x.tipo === 'voucher' ? 'voucher' : 'reserva') + '</button><button class="btn sec peq" data-a="gmailIgnorar" data-id="' + esc(x.id) + '">Ignorar</button></div></section>';
    });
    return h + '</main>';
  };
  A.gmailBuscar = function () {
    st.gmailBuscando = true; APP.render();
    var vistos = cfgJSON('gmail_vistos', []);
    S.ia('ia_gmail', { dias: 60, vistos: vistos }).then(function (r) {
      st.gmailBuscando = false;
      var ja = {}; pendentes().forEach(function (x) { ja[x.id] = 1; });
      var novos = (r.itens || []).filter(function (x) { return !ja[x.id]; });
      salvarCfgJSON('gmail_pendentes', pendentes().concat(novos).slice(-40));
      salvarCfgJSON('gmail_vistos', vistos.concat(r.lidos || []).slice(-400));
      salvarCfgJSON('gmail_ultima', { data: hoje() });
      APP.render(); H.toast(novos.length ? novos.length + ' item(ns) novo(s) do Gmail' : 'Nada novo no Gmail');
    }).catch(function (e) { st.gmailBuscando = false; APP.render(); H.toast(e.message || 'Falha ao buscar'); });
  };
  function tirarPendente(id) { salvarCfgJSON('gmail_pendentes', pendentes().filter(function (x) { return x.id !== id; })); }
  A.gmailIgnorar = function (d) { tirarPendente(d.id); APP.render(); };
  A.gmailUsar = function (d) {
    var x = pendentes().find(function (k) { return k.id === d.id; }); if (!x) return;
    if (x.tipo === 'voucher') { A.voucherEditar({ id: '' }); APLICAR.voucher(x, st.f); }
    else if (x.tipo === 'voo') { A.vooEditar({ id: '' }); APLICAR.voo(x, st.f); }
    else { A.reservaEditar({ id: '' }); APLICAR.reserva(x, st.f); }
    st.f._gmail = x.id; APP.render();
  };
  ['reservaSalvar', 'vooSalvar', 'voucherSalvar'].forEach(function (a) {
    var orig = A[a];
    A[a] = function () { var g = st.f && st.f._gmail; orig.apply(this, arguments); if (g && st.folha === null) { tirarPendente(g); } };
  });
  APP.gancho('carteira', function () {
    var n = pendentes().length; if (!n) return '';
    return '<button class="aviso azul" data-a="ir" data-t="gmail"><span class="tile" style="width:40px;height:40px;background:#5F3DC4;color:#fff">' + ic('email', 20) + '</span><span style="flex:1"><b>' + n + ' reserva(s)/voucher(s)</b> encontrados no Gmail esperando você revisar</span></button>';
  });

  // ==================================================================== LOGOS COM IA
  var telaProgs = T.programas;
  T.programas = function () {
    var h = telaProgs(), sem = H.programas().filter(function (p) { return !p.site; });
    if (!sem.length) return h;
    var b = '<button class="aviso azul" data-a="iaLogos"' + (st.iaLogos ? ' disabled' : '') + '><span class="tag" style="background:#5F3DC4">' + ic('ia', 14, '#fff', 2) + '</span><span>' + (st.iaLogos ? 'Buscando com IA…' : 'Buscar logos com IA para ' + sem.length + ' programa(s) sem site') + '</span></button>';
    return h.replace('<div class="lista">', b + '<div class="lista">');
  };
  A.iaLogos = function () {
    var sem = H.programas().filter(function (p) { return !p.site; }); if (!sem.length) return;
    st.iaLogos = true; APP.render();
    S.ia('ia_logos', { nomes: sem.map(function (p) { return p.nome; }) }).then(function (r) {
      st.iaLogos = false; var n = 0;
      (r.itens || []).forEach(function (x) {
        var p = sem.find(function (k) { return k.nome === x.nome; }); if (!p || !x.site || !/\./.test(x.site)) return;
        S.salvar('programas', Object.assign({}, p, { site: x.site, empresa: p.empresa || x.empresa || '' })); n++;
      });
      APP.render(); H.toast(n ? n + ' logo(s) encontrados' : 'A IA não achou os sites');
    }).catch(function (e) { st.iaLogos = false; APP.render(); H.toast(e.message || 'Falha'); });
  };

  // ==================================================================== CLUBE: UPGRADE / DOWNGRADE
  function proximoMes() { var d = E.addMeses(hoje().slice(0, 8) + '01', 1); return d.slice(0, 7); }
  function mesBR(ym) { var m = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']; return ym ? m[+ym.slice(5, 7) - 1] + '/' + ym.slice(0, 4) : ''; }
  var folhaClube = F.clube;
  F.clube = function () {
    var f = st.f, h = folhaClube();
    if (!f.id) return h;
    var l = E.planosDoClube(f), bloco = '';
    if (l.length > 1) bloco += '<section style="background:var(--fundo2);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:4px"><span class="lbl">Histórico de planos</span>' + l.map(function (p, i) {
      return '<div style="display:flex;justify-content:space-between;font-size:13px"><span>' + (i ? 'A partir de ' + mesBR(p.desde) : 'Desde ' + mesBR(p.desde)) + (p.nome ? ' · ' + esc(p.nome) : '') + '</span><b class="num">' + pts(p.pts_mes) + ' pts' + (E.num(p.valor_mes) ? ' · ' + brl(p.valor_mes) : '') + '</b></div>';
    }).join('') + '</section>';
    bloco += '<button class="btn sec lin" data-a="clubePlano">' + ic('transferir', 17) + ' Mudar de plano (upgrade / downgrade)</button>';
    if (H.sanfona) bloco = H.sanfona('clubePlanos', 'Plano', (l.length > 1 ? l.length + ' planos · ' : '') + 'upgrade / downgrade', bloco, false);
    return antesDoSalvar(h, 'clubeSalvar', bloco);
  };
  A.clubePlano = function () {
    var c = porId('clubes', st.f.id); if (!c) return;
    H.abrirFolha('clubePlano', { clube_id: c.id, desde: proximoMes(), pts_mes: String(c.pts_mes || ''), valor_mes: String(c.valor_mes || ''), nome: '' });
  };
  F.clubePlano = function () {
    var f = st.f, c = porId('clubes', f.clube_id), novo = Number(H.soDigitos(f.pts_mes)) || 0;
    var h = H.cab('Mudar de plano');
    h += '<p style="margin:0;font-size:14px"><b>' + esc(c ? c.nome : '') + '</b> · hoje ' + pts(c ? c.pts_mes : 0) + ' pts/mês' + (c && E.num(c.valor_mes) ? ' por ' + brl(c.valor_mes) : '') + '</p>';
    h += '<div class="lado">' + campo('cpq', 'Novos pontos por mês', inp('cpq', 'pts_mes', f.pts_mes, 'inputmode="numeric" data-live="1"')) + campo('cpv', 'Novo valor por mês (R$)', inp('cpv', 'valor_mes', f.valor_mes, 'type="number" step="0.01" inputmode="decimal"')) + '</div>';
    h += '<div class="lado">' + campo('cpd', 'Vale a partir do crédito de', inp('cpd', 'desde', f.desde, 'type="month" min="2000-01" max="2100-12"')) + campo('cpn', 'Nome do plano (opcional)', inp('cpn', 'nome', f.nome, 'type="text" maxlength="40" placeholder="ex.: Clube 5.000"')) + '</div>';
    if (c && novo) h += '<div class="aviso ' + (novo >= E.num(c.pts_mes) ? 'verde' : 'ambar') + '" style="padding:8px 12px"><span><b>' + (novo > E.num(c.pts_mes) ? 'Upgrade' : novo < E.num(c.pts_mes) ? 'Downgrade' : 'Mesmo plano') + '</b>: de ' + pts(c.pts_mes) + ' para ' + pts(novo) + ' pts/mês. A data de assinatura' + (E.valida(c.assinado_em) ? ' (' + E.dataBR(c.assinado_em) + ')' : '') + ', o tempo de clube e a contagem do bônus continuam os mesmos.</span></div>';
    h += '<span style="font-size:12px;color:var(--cinza);line-height:1.5">Se a mudança vale para um mês que já foi lançado, o crédito desse mês é corrigido.</span>';
    h += '<button class="btn lin" data-a="clubePlanoSalvar">Salvar mudança de plano</button>';
    return h;
  };
  A.clubePlanoSalvar = function () {
    var f = st.f, c = porId('clubes', f.clube_id), q = Number(H.soDigitos(f.pts_mes));
    if (!c || !(q > 0) || !/^\d{4}-\d{2}$/.test(String(f.desde || ''))) { H.toast('Informe pontos e o mês'); return; }
    var novo = Object.assign({}, c, E.mudarPlano(c, f.desde, { pts_mes: q, valor_mes: E.num(f.valor_mes), nome: String(f.nome || '').trim() || c.nome }));
    S.salvar('clubes', novo);
    // corrige créditos já lançados a partir do mês da mudança
    var n = 0;
    E.creditosDeClube(Object.assign({}, novo, { ativo: true }), hoje()).forEach(function (cr) {
      if (cr.data.slice(0, 7) < f.desde) return;
      var m = porId('movimentos', cr.id);
      if (m && E.vivo(m) && (E.num(m.pontos) !== cr.pontos || E.num(m.valor_pago) !== cr.valor)) { S.salvar('movimentos', Object.assign({}, m, { pontos: cr.pontos, valor_pago: cr.valor || '' })); n++; }
    });
    H.fecharFolha(); H.toast('Plano alterado' + (n ? ' · ' + n + ' crédito(s) corrigidos' : ''));
  };
  // editar pontos/valor direto no clube corrige o plano em vigor (não cria histórico)
  var clubeSalvar = A.clubeSalvar;
  A.clubeSalvar = function () {
    var f = st.f, id = f.id, l = id ? E.planosDoClube(f) : [];
    clubeSalvar.apply(this, arguments);
    if (l.length < 2) return;
    var c = porId('clubes', id); if (!c) return;
    var ult = l[l.length - 1];
    if (E.num(ult.pts_mes) !== E.num(c.pts_mes) || E.num(ult.valor_mes) !== E.num(c.valor_mes) || (ult.nome || '') !== (c.nome || '')) {
      ult.pts_mes = E.num(c.pts_mes); ult.valor_mes = E.num(c.valor_mes); ult.nome = c.nome || '';
      S.salvar('clubes', Object.assign({}, c, { planos: JSON.stringify(l) }));
    }
  };
  var telaClubes = T.clubes;
  T.clubes = function () {
    var h = telaClubes();
    vivos('clubes').forEach(function (c) {
      var l = E.planosDoClube(c); if (l.length < 2) return;
      var ult = l[l.length - 1], ant = l[l.length - 2], tag = (E.num(ult.pts_mes) >= E.num(ant.pts_mes) ? 'upgrade' : 'downgrade') + ' em ' + mesBR(ult.desde);
      var alvo = '<button class="linha" data-a="clubeEditar" data-id="' + esc(c.id) + '">';
      var i = h.indexOf(alvo); if (i < 0) return;
      var j = h.indexOf('</span>', h.indexOf('class="s"', i));
      if (j > 0) h = h.slice(0, j) + ' · ' + tag + h.slice(j);
    });
    return h;
  };

  // ==================================================================== MAIS
  APP.gancho('mais', function () {
    function item(t, a, icn, bg, fg, nome, sub) { return '<button class="linha" data-a="' + a + '"' + (t ? ' data-t="' + t + '"' : '') + '><div class="tile" style="width:40px;height:40px;background:' + bg + ';color:' + fg + '">' + ic(icn, 20) + '</div><span class="meio"><span class="n">' + nome + '</span><span class="s">' + sub + '</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>'; }
    var n = pendentes().length;
    return item('', 'iaExtrato', 'ia', 'var(--roxo-claro)', 'var(--roxo)', 'Ler extrato com IA', 'cole o print do saldo e o app atualiza') +
      item('gmail', 'ir', 'email', 'var(--roxo-claro)', 'var(--roxo)', 'Reservas do Gmail', n ? n + ' esperando revisão' : 'a IA procura reservas e vouchers');
  });
})();
