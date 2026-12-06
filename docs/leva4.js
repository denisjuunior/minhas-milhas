/* Minhas Milhas — leva 4: anexos (print/PDF com Ctrl+V) na pasta do Drive, compras bonificadas,
   reserva paga em parte com pontos, reservas de voo com previsão e programas vinculados. */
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
  function opProgs() { return H.programas().map(function (p) { return [p.id, p.nome + (p.empresa ? ' · ' + p.empresa : '')]; }); }
  function brl(n) { return 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dinheiro(n, moeda) { try { return Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: moeda || 'BRL' }); } catch (e) { return (moeda || '') + ' ' + n; } }
  function confirmar(id) { if (st.confirmar !== id) { st.confirmar = id; APP.render(); return false; } st.confirmar = null; return true; }
  function item(t, icn, bg, fg, nome, sub) { return '<button class="linha" data-a="ir" data-t="' + t + '"><div class="tile" style="width:40px;height:40px;background:' + bg + ';color:' + fg + '">' + ic(icn, 20) + '</div><span class="meio"><span class="n">' + nome + '</span><span class="s">' + sub + '</span></span>' + ic('seta', 18, '#ADB5BD') + '</button>'; }
  /* Insere um trecho de HTML antes do botão principal de salvar da folha. */
  function antesDoSalvar(html, acao, bloco) {
    var alvo = '<button class="btn lin" data-a="' + acao + '"';
    return html.indexOf(alvo) >= 0 ? html.replace(alvo, bloco + alvo) : html + bloco;
  }

  // ==================================================================== ANEXOS (print / PDF → Drive)
  function anexoObj(v) { if (!v) return null; if (typeof v === 'object') return v; try { return JSON.parse(v); } catch (e) { return null; } }
  function linkAnexo(v, rot) {
    var a = anexoObj(v); if (!a || !a.url) return '';
    return '<a class="badge" style="background:var(--roxo-claro);color:var(--roxo);text-decoration:none;display:inline-flex;align-items:center;gap:4px" href="' + esc(a.url) + '" target="_blank" rel="noopener">' + ic('anexo', 12) + esc(rot || 'anexo') + '</a>';
  }
  H.linkAnexo = linkAnexo; H.lerArquivo = function (f) { return lerArquivo(f); }; H.comprimir = function (u) { return comprimir(u); };
  function campoAnexo(rotulo, pasta) {
    st.f._pastaAnexo = pasta;
    var a = anexoObj(st.f.anexo);
    var h = '';
    if (a && a.url) h += '<div class="aviso verde" style="padding:8px 12px">' + ic('anexo', 18) + '<a href="' + esc(a.url) + '" target="_blank" rel="noopener" style="flex:1;color:inherit;font-weight:700;word-break:break-all">' + esc(a.nome || 'anexo') + '</a><button class="btn sec peq" style="height:32px;background:#fff" data-a="anexoTirar">Tirar</button></div>';
    else h += '<label style="position:relative;display:flex;align-items:center;gap:10px;border:1.5px dashed var(--roxo-borda);background:#F7F4FF;border-radius:14px;padding:12px;cursor:pointer;font-size:13px">' + ic('anexo', 20, '#5F3DC4') +
      '<span style="flex:1">' + (st.anexoEnviando ? '<b>Enviando para o Drive…</b>' : '<b>Cole aqui (Ctrl+V)</b> ou toque para escolher print/PDF') + '</span>' +
      '<input type="file" accept="image/*,application/pdf" data-anexo="' + esc(pasta) + '" style="position:absolute;width:1px;height:1px;opacity:0" aria-label="' + esc(rotulo) + '"></label>';
    var resumo = st.anexoEnviando ? 'enviando…' : a && a.url ? esc(a.nome || '1 arquivo') : 'nenhum · Ctrl+V cola aqui';
    return H.sanfona ? H.sanfona('anexo', rotulo, resumo, h, !!st.anexoEnviando) : '<div class="campo"><span class="lbl">' + rotulo + '</span>' + h + '</div>';
  }
  A.anexoTirar = function () { st.f.anexo = ''; APP.render(); };
  function lerArquivo(file) {
    return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = function () { erro(new Error('Não consegui ler o arquivo.')); }; r.readAsDataURL(file); });
  }
  function comprimir(dataUrl) {
    // imagens grandes viram JPEG de até 1800 px (prints de celular ficam com ~300 KB)
    return new Promise(function (ok) {
      var img = new Image();
      img.onload = function () {
        var max = 1800, w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
        if (k === 1 && dataUrl.length < 1500000) { ok(dataUrl); return; }
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = function () { ok(dataUrl); };
      img.src = dataUrl;
    });
  }
  function nomeAnexo(pasta) {
    var f = st.f, base = { promocoes: 'Promoção', transferencias: 'Transferência', vouchers: 'Voucher ' + (f.emissor || ''), reservas: 'Reserva ' + (f.hotel || ''), compras: 'Compra ' + (f.loja || '') }[pasta] || 'Anexo';
    return (base.trim() + ' ' + hoje()).trim();
  }
  function enviar(file, pasta) {
    if (!file) return;
    if (!/^image\/|^application\/pdf$/.test(file.type)) { H.toast('Use imagem ou PDF'); return; }
    if (file.size > 10 * 1024 * 1024) { H.toast('Arquivo maior que 10 MB'); return; }
    var folhaAtual = st.folha, alvo = st.f;
    st.anexoEnviando = true; APP.render();
    lerArquivo(file).then(function (url) { return /^image\//.test(file.type) ? comprimir(url) : url; }).then(function (url) {
      var mime = url.slice(5, url.indexOf(';')), b64 = url.slice(url.indexOf(',') + 1);
      return S.upload(pasta, nomeAnexo(pasta), mime, b64);
    }).then(function (a) {
      st.anexoEnviando = false;
      alvo.anexo = JSON.stringify({ id: a.id, url: a.url, nome: a.nome });
      if (st.folha === folhaAtual) APP.render();
      H.toast('Anexo guardado no Drive');
    }).catch(function (e) { st.anexoEnviando = false; APP.render(); H.toast(e.message || 'Falha ao enviar'); });
  }
  document.getElementById('app').addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset && el.dataset.anexo && el.files && el.files[0]) enviar(el.files[0], el.dataset.anexo);
  });
  document.addEventListener('paste', function (e) {
    if (!st.folha || !st.f || !st.f._pastaAnexo || !document.querySelector('[data-anexo]')) return;
    var itens = (e.clipboardData && e.clipboardData.items) || [], arq = null;
    for (var i = 0; i < itens.length; i++) if (itens[i].kind === 'file') { arq = itens[i].getAsFile(); break; }
    if (!arq) return;          // texto colado num campo continua normal
    e.preventDefault();
    enviar(arq, st.f._pastaAnexo);
  });

  /* Liga anexo a uma folha existente: mostra o campo e grava no registro depois de salvar. */
  function comAnexo(folha, acaoSalvar, tabela, pasta, rotulo, depois) {
    var folhaOriginal = F[folha], salvarOriginal = A[acaoSalvar];
    F[folha] = function () { return antesDoSalvar(folhaOriginal(), acaoSalvar, campoAnexo(rotulo, pasta)); };
    A[acaoSalvar] = function () {
      var f = st.f, anexo = f.anexo || '', id = f.id, antes = (S.db[tabela] || []).length;
      salvarOriginal.apply(this, arguments);
      var rec = id ? porId(tabela, id) : ((S.db[tabela] || []).length > antes ? S.db[tabela][S.db[tabela].length - 1] : null);
      if (!rec) return;
      if (String(rec.anexo || '') !== String(anexo)) rec = S.salvar(tabela, Object.assign({}, rec, { anexo: anexo }));
      if (depois) depois(rec, f);
    };
  }

  // ==================================================================== COMPRAS BONIFICADAS
  /* Regras por loja (ex.: Centauro credita 30 dias após a entrega) ficam guardadas em config "lojas"
     e voltam sozinhas na próxima compra na mesma loja. */
  function chaveLoja(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function regrasLojas() { var r = porId('config', 'lojas'); try { return r && E.vivo(r) ? JSON.parse(r.valor) || {} : {}; } catch (e) { return {}; } }
  function regraDaLoja(nome) { return regrasLojas()[chaveLoja(nome)] || null; }
  H.regraDaLoja = regraDaLoja;
  function nomeTitular(m) { var n = m && m.nome; return !n || /^eu$/i.test(n) ? ((window.MM_CONFIG || {}).NOME || n || '') : n; }
  function rotuloSituacao(c, hj) {
    var s = E.situacaoCompra(c, hj), pz = E.prazoCompra(c);
    return { pendente: [pz ? 'faltam ' + Math.max(0, E.diasEntre(hj, pz)) + 'd' : 'pendente', 'var(--azul-claro)', 'var(--azul)'], aguardando_entrega: ['aguardando entrega', 'var(--ambar-claro)', 'var(--ambar)'],
      atrasada: ['prazo passou', '#FFE3E3', '#A51111'], creditada: ['creditada', 'var(--verde-claro)', 'var(--verde)'], a_menor: ['creditada a menor', '#FFE3E3', '#A51111'], cancelada: ['cancelada', '#F1F3F5', '#868E96'] }[s];
  }
  T.compras = function () {
    var f = filtroAtual(), hj = hoje();
    var lista = vivos('compras').filter(function (c) { return !f || c.membro_id === f; }).sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    var abertas = lista.filter(function (c) { return E.compraAberta(E.situacaoCompra(c, hj)); });
    var receber = abertas.reduce(function (s, c) { return s + E.ptsCompra(c); }, 0);
    var reclamar = lista.filter(function (c) { return E.precisaReclamar(c, hj); }).length;
    var h = '<main class="tela">' + topo('Compras bonificadas', '<button class="btn peq" data-a="compraEditar" data-id="">+ Nova</button>') + chipsFiltro();
    h += '<section class="total" style="background:#D6336C"><div><div class="k" style="color:#FFD6E4">A receber</div><div class="v num">' + pts(receber) + '</div><div style="font-size:13px;color:#FFD6E4">' + abertas.length + ' compra(s) esperando crédito' + (reclamar ? ' · ' + reclamar + ' para reclamar' : '') + '</div></div></section>';
    if (!lista.length) h += '<div class="vazio">' + ic('sacola', 40, '#F3A2C0', 1.5) + '<span>Comprou pelo shopping de pontos (Livelo, Esfera, Smiles…)? Registre aqui com o print, o prazo e a promessa de pontos.</span></div>';
    lista.forEach(function (c) {
      var p = H.programa(c.programa_id), m = H.membro(c.membro_id), s = E.situacaoCompra(c, hj), n = E.ptsCompra(c), tag = rotuloSituacao(c, hj), pz = E.prazoCompra(c);
      var pct = pz && c.data ? Math.max(0, Math.min(100, Math.round(E.diasEntre(c.data, hj) / Math.max(1, E.diasEntre(c.data, pz)) * 100))) : 0;
      h += '<section class="cartao" style="gap:8px"><div class="topo" style="align-items:flex-start;gap:10px"><div style="display:flex;gap:10px;align-items:center">' + (p ? H.tile(p, 40, 11) : '') + '<div><div style="font-size:15px;font-weight:800">' + esc(c.loja || 'Compra') + (c.pedido ? ' <span style="font-weight:500;color:var(--cinza);font-size:12px">#' + esc(c.pedido) + '</span>' : '') + '</div><div style="font-size:12px;color:var(--cinza)">' + esc(m ? m.nome : '') + ' · ' + esc(p ? p.nome : '') + ' · ' + brl(c.valor) + (E.num(c.pts_por_real) ? ' × ' + String(c.pts_por_real).replace('.', ',') + ' pts/R$' : '') + '</div></div></div><span class="num" style="font-size:16px;font-weight:800;white-space:nowrap">+' + pts(n) + '</span></div>' +
        '<div style="font-size:12px;color:var(--cinza)">Compra ' + E.dataBR(c.data) + (E.valida(c.data_entrega) ? ' · entregue ' + E.dataBR(c.data_entrega) : '') + (pz ? ' · creditar até ' + E.dataBR(pz) : E.num(c.dias_credito) ? ' · credita ' + E.num(c.dias_credito) + ' dias após a entrega' : '') + (s === 'a_menor' || (s === 'creditada' && c.pts_recebidos !== '' && c.pts_recebidos != null) ? ' · caíram ' + pts(c.pts_recebidos) : '') + '</div>' +
        (s === 'pendente' || s === 'atrasada' ? '<div style="height:6px;border-radius:3px;background:#F0EEF5;overflow:hidden"><i style="display:block;height:100%;width:' + pct + '%;background:' + (s === 'atrasada' ? '#C92A2A' : '#5F3DC4') + '"></i></div>' : '') +
        '<div class="chips" style="align-items:center"><span class="badge" style="background:' + tag[1] + ';color:' + tag[2] + '">' + tag[0] + '</span>' + linkAnexo(c.anexo, 'print') +
        (s === 'aguardando_entrega' ? '<button class="btn peq" style="margin-left:auto" data-a="compraEntregue" data-id="' + esc(c.id) + '">Pedido entregue</button>' : '') +
        (s === 'pendente' || s === 'atrasada' ? '<button class="btn peq" style="margin-left:auto;background:var(--verde)" data-a="compraCreditar" data-id="' + esc(c.id) + '">Pontos caíram</button>' : '') +
        '<button class="icone" style="width:36px;height:36px" data-a="compraEditar" data-id="' + esc(c.id) + '" aria-label="Editar">' + ic('editar', 16) + '</button></div>' +
        (s === 'atrasada' || s === 'a_menor' ? '<div class="aviso vermelho" style="padding:8px 12px"><span style="flex:1">' + (s === 'atrasada' ? 'O prazo passou e os pontos não caíram.' : 'Caíram ' + pts(c.pts_recebidos) + ' de ' + pts(n) + ' — faltam ' + pts(n - E.num(c.pts_recebidos)) + '.') + '</span><button class="btn peq" style="background:#C92A2A;height:34px" data-a="compraReclamar" data-id="' + esc(c.id) + '">Reclamação pronta</button></div>' : '') + '</section>';
    });
    return h + '</main>';
  };
  F.compra = function () {
    var f = st.f, novo = !f.id, prev = Math.floor(E.num(f.valor) * E.num(f.pts_por_real)), regra = regraDaLoja(f.loja);
    var h = H.cab(novo ? 'Nova compra bonificada' : 'Editar compra');
    var lojas = Object.keys(regrasLojas()).map(function (k) { return regrasLojas()[k].loja; });
    h += '<div class="lado">' + campo('cl', 'Loja', inp('cl', 'loja', f.loja, 'type="text" maxlength="50" list="lojasConhecidas" autocomplete="off" placeholder="ex.: Centauro"') + '<datalist id="lojasConhecidas">' + lojas.map(function (l) { return '<option value="' + esc(l) + '">'; }).join('') + '</datalist>') + campo('cm', 'De quem', sel('cm', 'membro_id', opMembros(), f.membro_id)) + '</div>';
    if (regra && f._regra === chaveLoja(f.loja)) h += '<div class="aviso azul" style="padding:8px 12px"><span>Regra guardada da ' + esc(regra.loja) + ': credita <b>' + regra.dias_credito + ' dias após a entrega</b>' + (regra.pts_por_real ? ' · ' + String(regra.pts_por_real).replace('.', ',') + ' pts/R$ na última compra' : '') + '.</span></div>';
    h += '<div class="campo"><span class="lbl">Programa</span>' + H.gradeProgramas(f.programa_id, 'compraProg') + '</div>';
    h += '<div class="lado">' + campo('cv', 'Valor da compra (R$)', inp('cv', 'valor', f.valor, 'type="number" step="0.01" min="0" inputmode="decimal" data-live="1"')) + campo('cp', 'Pontos por real prometidos', inp('cp', 'pts_por_real', f.pts_por_real, 'type="number" step="0.5" min="0" inputmode="decimal" data-live="1" placeholder="ex.: 6"')) + '</div>';
    h += '<div class="cinza" style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:13px">Pontos prometidos</span><b class="num" style="font-size:20px;color:#A61E4D">' + pts(prev) + '</b></div>';
    h += '<div class="lado">' + campo('cd', 'Data da compra', inp('cd', 'data', f.data, 'type="date"')) + campo('cpe', 'Nº do pedido', inp('cpe', 'pedido', f.pedido, 'type="text" maxlength="30" placeholder="para a reclamação"')) + '</div>';
    h += '<div class="campo"><span class="lbl">Quando os pontos caem</span><div class="chips"><button class="chip ' + (f.modo !== 'fixo' ? 'on' : '') + '" data-a="compraModo" data-v="entrega">Dias após a entrega</button><button class="chip ' + (f.modo === 'fixo' ? 'on' : '') + '" data-a="compraModo" data-v="fixo">Data fixa</button></div></div>';
    if (f.modo === 'fixo') h += campo('cz', 'Prazo para creditar', inp('cz', 'prazo', f.prazo, 'type="date"'));
    else {
      h += '<div class="lado">' + campo('cdc', 'Credita quantos dias após a entrega', inp('cdc', 'dias_credito', f.dias_credito, 'inputmode="numeric" maxlength="3" data-live="1" placeholder="ex.: 30"')) + campo('cen', 'Data da entrega', inp('cen', 'data_entrega', f.data_entrega, 'type="date"')) + '</div>';
      var pz = E.prazoCompra({ dias_credito: H.soDigitos(f.dias_credito), data_entrega: f.data_entrega });
      h += '<span style="font-size:12px;color:var(--cinza);line-height:1.5;margin-top:-6px">' + (pz ? 'Os pontos devem cair até <b>' + E.dataBR(pz) + '</b>.' : 'Deixe a entrega vazia até o pedido chegar — depois é só tocar em “Pedido entregue”.') + ' O prazo fica guardado para as próximas compras nessa loja.</span>';
    }
    h += campo('co', 'Observações', inp('co', 'obs', f.obs, 'type="text" maxlength="160" placeholder="ex.: link afiliado Livelo"'));
    h += '<button class="btn lin" data-a="compraSalvar">Salvar compra</button>';
    if (!novo) h += '<div class="chips"><button class="btn sec peq" data-a="compraCancelar">' + (f.situacao === 'cancelada' ? 'Reativar' : 'Marcar como cancelada') + '</button><button class="btn perigo peq" data-a="compraExcluir">' + (st.confirmar === f.id ? 'Toque de novo' : 'Excluir') + '</button></div>';
    return h;
  };
  /* Ao escolher uma loja conhecida, aplica a regra guardada (prazo após entrega, programa, pts/R$). */
  function aplicarRegraLoja(f) {
    var k = chaveLoja(f.loja), r = regrasLojas()[k];
    if (!r || f._regra === k) return;
    f._regra = k; f.modo = 'entrega'; f.dias_credito = String(r.dias_credito || '');
    if (r.programa_id && H.programa(r.programa_id) && !f._progEscolhido) f.programa_id = r.programa_id;
    if (r.pts_por_real && !f.pts_por_real) f.pts_por_real = String(r.pts_por_real);
  }
  var renderAntes = F.compra;
  F.compra = function () { if (st.f && st.f.loja) aplicarRegraLoja(st.f); return renderAntes(); };
  // loja conhecida: aplica a regra sem redesenhar no meio da digitação (redesenha quando sair dos campos)
  document.getElementById('app').addEventListener('change', function (e) {
    if (st.folha !== 'compra' || e.target.id !== 'cl') return;
    var antes = st.f._regra; aplicarRegraLoja(st.f);
    if (st.f._regra === antes) return;
    setTimeout(function () { var a = document.activeElement; if (!a || !/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) APP.render(); else pendente = true; }, 0);
  });
  var pendente = false;
  document.getElementById('app').addEventListener('focusout', function (e) {
    if (!pendente || st.folha !== 'compra') return;
    var r = e.relatedTarget; if (r && /^(INPUT|SELECT|TEXTAREA)$/.test(r.tagName)) return;
    pendente = false; setTimeout(APP.render, 0);
  });
  A.compraModo = function (d) { st.f.modo = d.v; APP.render(); };
  A.compraProg = function (d) { st.f.programa_id = d.id; st.f._progEscolhido = true; APP.render(); };
  A.compraEditar = function (d) {
    var c = d.id ? porId('compras', d.id) : null;
    var lv = H.programas().find(function (p) { return /livelo/i.test(p.nome); }) || H.programas()[0] || {};
    st.verTodosProgs = false;
    if (c) { var f0 = Object.assign({}, c, { modo: E.num(c.dias_credito) > 0 ? 'entrega' : (c.prazo ? 'fixo' : 'entrega'), _regra: chaveLoja(c.loja), _progEscolhido: true }); H.abrirFolha('compra', f0); return; }
    H.abrirFolha('compra', { loja: '', membro_id: filtroAtual() || (H.membros()[0] || {}).id, programa_id: lv.id, valor: '', pts_por_real: '', data: hoje(), pedido: '', modo: 'entrega', dias_credito: '', data_entrega: '', prazo: E.addDias(hoje(), 45), obs: '', situacao: 'pendente', anexo: '' });
  };
  A.compraSalvar = function () {
    var f = st.f;
    if (!String(f.loja || '').trim() || !(E.num(f.valor) > 0) || !E.valida(f.data)) { H.toast('Informe loja, valor e data'); return; }
    var porEntrega = f.modo !== 'fixo', dias = porEntrega ? Number(H.soDigitos(f.dias_credito)) || 0 : 0;
    if (porEntrega && !dias) { H.toast('Informe em quantos dias após a entrega os pontos caem'); return; }
    var rec = { id: f.id || S.novoId('cb'), membro_id: f.membro_id, programa_id: f.programa_id, loja: String(f.loja).trim(), data: f.data, valor: E.num(f.valor), pts_por_real: E.num(f.pts_por_real) || '',
      pts_previstos: Math.floor(E.num(f.valor) * E.num(f.pts_por_real)) || '', pedido: String(f.pedido || '').trim(), dias_credito: dias || '', data_entrega: porEntrega && E.valida(f.data_entrega) ? f.data_entrega : '',
      situacao: f.situacao || 'pendente', mov_id: f.mov_id || '', obs: String(f.obs || '').trim() };
    rec.prazo = porEntrega ? E.prazoCompra(rec) : (E.valida(f.prazo) ? f.prazo : '');
    S.salvar('compras', rec);
    if (porEntrega) { var r = regrasLojas(); r[chaveLoja(rec.loja)] = { loja: rec.loja, dias_credito: dias, programa_id: rec.programa_id, pts_por_real: rec.pts_por_real || '' }; S.salvar('config', { id: 'lojas', valor: JSON.stringify(r) }); }
    H.fecharFolha(); H.toast('Compra registrada');
  };
  A.compraCancelar = function () { var c = porId('compras', st.f.id); if (c) S.salvar('compras', Object.assign({}, c, { situacao: c.situacao === 'cancelada' ? 'pendente' : 'cancelada' })); H.fecharFolha(); };
  A.compraExcluir = function () { if (!confirmar(st.f.id)) return; S.excluir('compras', st.f.id); H.fecharFolha(); H.toast('Compra excluída'); };
  comAnexo('compra', 'compraSalvar', 'compras', 'compras', 'Print da compra / da promessa de pontos');
  // pedido entregue: só a data
  F.compraEntrega = function () {
    var f = st.f, c = porId('compras', f.compra_id), pz = c ? E.prazoCompra(Object.assign({}, c, { data_entrega: f.data_entrega })) : '';
    return H.cab('Pedido entregue') + '<p style="margin:0;font-size:14px"><b>' + esc(c ? c.loja : '') + '</b> · credita ' + (c ? E.num(c.dias_credito) : '') + ' dias após a entrega</p>' +
      campo('cee', 'Data da entrega', inp('cee', 'data_entrega', f.data_entrega, 'type="date" data-r="1"')) +
      (pz ? '<div class="aviso azul" style="padding:8px 12px"><span>Os pontos devem cair até <b>' + E.dataBR(pz) + '</b>.</span></div>' : '') +
      '<button class="btn lin" data-a="compraEntregaSalvar">Salvar entrega</button>';
  };
  A.compraEntregue = function (d) { H.abrirFolha('compraEntrega', { compra_id: d.id, data_entrega: hoje() }); };
  A.compraEntregaSalvar = function () {
    var f = st.f, c = porId('compras', f.compra_id); if (!c || !E.valida(f.data_entrega)) { H.toast('Informe a data da entrega'); return; }
    var novo = Object.assign({}, c, { data_entrega: f.data_entrega }); novo.prazo = E.prazoCompra(novo);
    S.salvar('compras', novo); H.fecharFolha(); H.toast('Entrega registrada · pontos até ' + E.dataBR(novo.prazo));
  };
  F.compraCredito = function () {
    var f = st.f, c = porId('compras', f.compra_id), p = c && H.programa(c.programa_id), q = Number(f.qtd || 0), falta = f.prometido - q;
    var h = H.cab('Pontos da compra');
    h += '<p style="margin:0;font-size:14px"><b>' + esc(c ? c.loja : '') + '</b> · ' + esc(p ? p.nome : '') + '</p>';
    h += '<div class="campo"><label class="lbl" for="ccq">Pontos que caíram</label><div class="valor"><input id="ccq" inputmode="numeric" data-f="qtd" value="' + esc(f.qtd ? pts(f.qtd) : '') + '"><span style="font-size:13px;color:var(--cinza)">pts</span></div><span style="font-size:12px;color:var(--cinza)">Prometido: ' + pts(f.prometido) + '</span></div>';
    if (q > 0 && falta > 10) h += '<div class="aviso ambar" style="padding:8px 12px"><span>Vieram <b>' + pts(falta) + ' pontos a menos</b> que o prometido — depois de lançar, a compra fica marcada “a menor” com a reclamação pronta.</span></div>';
    h += campo('ccd', 'Data do crédito', inp('ccd', 'data', f.data, 'type="date"'));
    h += '<button class="btn lin" data-a="compraCreditoSalvar">Lançar' + (p ? ' em ' + esc(p.nome) : '') + '</button>';
    return h;
  };
  A.compraCreditar = function (d) { var c = porId('compras', d.id); if (!c) return; H.abrirFolha('compraCredito', { compra_id: c.id, qtd: String(E.ptsCompra(c) || ''), prometido: E.ptsCompra(c), data: hoje() }); };
  document.getElementById('app').addEventListener('input', function (e) { if (st.folha === 'compraCredito' && e.target.id === 'ccq') { clearTimeout(tCc); tCc = setTimeout(APP.render, 600); } });
  var tCc = null;
  A.compraCreditoSalvar = function () {
    var f = st.f, c = porId('compras', f.compra_id), q = Number(f.qtd || 0);
    if (!c || !(q > 0) || !E.valida(f.data)) { H.toast('Informe os pontos'); return; }
    var conta = H.garantirConta(c.membro_id, c.programa_id);
    var mv = S.salvar('movimentos', { id: S.novoId('mv'), conta_id: conta.id, data: f.data, tipo: 'credito', pontos: q, origem: 'bonus', descricao: 'Compra ' + c.loja, atividade: true });
    var novo = S.salvar('compras', Object.assign({}, c, { situacao: 'creditada', mov_id: mv.id, pts_recebidos: q }));
    H.fecharFolha(); H.toast('+' + pts(q) + ' pts lançados' + (E.situacaoCompra(novo, hoje()) === 'a_menor' ? ' · veio a menor, reclamação pronta' : ''));
  };
  // reclamação pronta
  F.reclamacao = function () {
    var f = st.f, c = porId('compras', f.compra_id); if (!c) return H.cab('Reclamação');
    var p = H.programa(c.programa_id), mv = c.mov_id && porId('movimentos', c.mov_id), a = anexoObj(c.anexo);
    var r = E.reclamacaoCompra(c, { programa: p ? p.nome : '', titular: nomeTitular(H.membro(c.membro_id)), hoje: hoje(), dataCredito: mv ? mv.data : '', anexo: a && a.url });
    st.f._texto = r.texto; st.f._assunto = r.assunto;
    var h = H.cab('Reclamação pronta');
    h += '<p style="margin:0;font-size:13px;color:var(--suave);line-height:1.5">Copie e envie pelo chat/SAC do ' + esc(p ? p.nome : 'programa') + ' (ou da loja). Anote o protocolo nas observações da compra.</p>';
    h += campo('rcA', 'Assunto', '<input id="rcA" readonly value="' + esc(r.assunto) + '">');
    h += '<div class="campo"><label class="lbl" for="rcT">Texto</label><textarea id="rcT" readonly rows="16" style="width:100%;box-sizing:border-box;border:1.5px solid var(--borda,#E4E0EC);border-radius:14px;padding:12px;font:inherit;font-size:13px;line-height:1.5;resize:vertical">' + esc(r.texto) + '</textarea></div>';
    h += '<div class="lado"><button class="btn lin" data-a="reclamacaoCopiar">' + ic('copiar', 17, '#fff') + ' Copiar texto</button><a class="btn sec lin" style="text-decoration:none;display:flex;align-items:center;justify-content:center" href="mailto:?subject=' + encodeURIComponent(r.assunto) + '&body=' + encodeURIComponent(r.texto) + '">' + ic('abrir', 17) + ' Abrir no e-mail</a></div>';
    return h;
  };
  A.compraReclamar = function (d) { H.abrirFolha('reclamacao', { compra_id: d.id }); };
  A.reclamacaoCopiar = function () {
    var t = (st.f._assunto ? st.f._assunto + '\n\n' : '') + (st.f._texto || '');
    var feito = function () { H.toast('Reclamação copiada'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(feito, function () { copiarVelho(t); feito(); });
    else { copiarVelho(t); feito(); }
  };
  function copiarVelho(t) { var x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); } catch (e) {} x.remove(); }
  APP.gancho('carteira', function (ctx) {
    var f = ctx.filtro, hj = hoje();
    var abertas = vivos('compras').filter(function (c) { return E.compraAberta(E.situacaoCompra(c, hj)) && (!f || c.membro_id === f); });
    var recl = vivos('compras').filter(function (c) { return E.precisaReclamar(c, hj) && (!f || c.membro_id === f); }).length;
    if (!abertas.length && !recl) return '';
    return '<button class="aviso ' + (recl ? 'vermelho' : 'azul') + '" data-a="ir" data-t="compras"><span class="tile" style="width:40px;height:40px;background:#D6336C;color:#fff">' + ic('sacola', 20) + '</span><span style="flex:1"><b class="num">' + pts(abertas.reduce(function (s, c) { return s + E.ptsCompra(c); }, 0)) + '</b> pts a receber de compras' + (recl ? '<br><b>' + recl + ' para reclamar</b>' : '') + '</span></button>';
  });

  // ==================================================================== ANEXOS nas telas que já existem
  comAnexo('rota', 'rotaSalvar', 'rotas', 'promocoes', 'Print da promoção ou regulamento');
  comAnexo('transferir', 'trSalvar', 'transferencias', 'promocoes', 'Print da promoção ou regulamento', function (t, f) {
    // se o caminho ainda não tem print da promoção, guarda este nele também
    var r = porId('rotas', f.rota_id); if (r && t.anexo && !r.anexo) S.salvar('rotas', Object.assign({}, r, { anexo: t.anexo }));
  });
  var trOriginal = A.transferir;
  A.transferir = function (d) { trOriginal(d); var r = porId('rotas', st.f.rota_id); if (r && r.anexo && E.bonusRota(r, 'atual', hoje())) { st.f.anexo = r.anexo; APP.render(); } };
  comAnexo('voucher', 'voucherSalvar', 'vouchers', 'vouchers', 'Print ou PDF do voucher');

  // links de anexo nas listas
  var telaRotas = T.rotas;
  T.rotas = function () {
    var h = telaRotas();
    vivos('rotas').forEach(function (r) { if (!r.anexo) return; var o = H.programa(r.origem_id), d = H.programa(r.destino_id); if (!o || !d) return;
      var alvo = esc(o.nome) + ' → ' + esc(d.nome) + '</span>'; h = h.replace(alvo, alvo.replace('</span>', ' <span style="display:inline-flex;vertical-align:middle;color:var(--roxo)">' + ic('anexo', 14) + '</span></span>')); });
    return h;
  };
  var telaVouchers = T.vouchers;
  T.vouchers = function () {
    var h = telaVouchers();
    vivos('vouchers').forEach(function (v) { if (!v.anexo) return; var b = '<button class="btn sec peq" data-a="voucherEditar" data-id="' + esc(v.id) + '">'; h = h.replace(b, linkAnexo(v.anexo, 'print do voucher') + b); });
    return h;
  };

  // ==================================================================== RESERVA DE HOTEL PAGA EM PARTE COM PONTOS
  var folhaReserva = F.reserva;
  F.reserva = function () {
    var f = st.f, html = folhaReserva();
    if (f.comPontos === undefined) f.comPontos = E.num(f.pts_usados) > 0;
    var p = H.programa(f.programa_id), moeda = f.moeda || 'BRL';
    var bloco = '<div class="trava"><span>Paguei parte com pontos<small>Ex.: diária de R$ 500, R$ 242 pagos com 2.000 pontos — só o resto pontua</small></span>' + sw('reservaComPontos', f.comPontos, 'Paguei parte com pontos') + '</div>';
    if (f.comPontos) {
      bloco += '<div class="lado">' + campo('rpu', 'Pontos usados', inp('rpu', 'pts_usados', f.pts_usados, 'inputmode="numeric" data-live="1" placeholder="2000"')) + campo('rpv', 'Valor abatido (' + esc(moeda) + ')', inp('rpv', 'valor_pontos', f.valor_pontos, 'type="number" step="0.01" min="0" inputmode="decimal" data-live="1" placeholder="242"')) + '</div>';
      var vm = E.valorDoMilheiroUsado(f), custo = E.custoMilheiro(S.db, hoje()).porMilheiro;
      if (vm) bloco += '<div class="aviso ' + (custo && vm < custo ? 'ambar' : 'verde') + '" style="padding:8px 12px"><span>Cada 1.000 pts valeram <b>' + dinheiro(vm, moeda) + '</b>' + (custo && moeda === 'BRL' ? (vm >= custo ? ' — acima do seu custo (' + brl(custo) + '), bom uso.' : ' — abaixo do seu custo (' + brl(custo) + ').') : '.') + ' Pontua sobre ' + dinheiro(Math.max(0, E.num(f.valor) - E.num(f.valor_pontos)), moeda) + ' pagos em dinheiro.</span></div>';
      if (f.descontar === undefined || f.descontar === '') f.descontar = f.descontar === '' ? false : !f.id;
      if (p) bloco += '<div class="trava"><span>Descontar ' + (E.num(f.pts_usados) ? pts(f.pts_usados) + ' pts' : 'os pontos') + ' do saldo de ' + esc(p.nome) + '<small>' + (f.descontar ? 'Saem de ' + esc((H.membro(f.membro_id) || {}).nome || '') + ' como resgate ao salvar.' : 'Desligado: os pontos já tinham saído do saldo que você informou (reserva antiga).') + '</small></span>' + sw('reservaDescontar', f.descontar, 'Descontar do saldo') + '</div>';
    }
    var alvo = '<div class="campo"><span class="lbl">Categoria do hotel';
    return html.indexOf(alvo) >= 0 ? html.replace(alvo, bloco + alvo) : antesDoSalvar(html, 'reservaSalvar', bloco);
  };
  A.reservaDescontar = function () { st.f.descontar = !st.f.descontar; APP.render(); };
  A.reservaComPontos = function () { st.f.comPontos = !st.f.comPontos; if (!st.f.comPontos) { st.f.pts_usados = ''; st.f.valor_pontos = ''; } APP.render(); };
  var reservaSalvar = A.reservaSalvar;
  A.reservaSalvar = function () {
    var f = st.f, id = f.id, antes = S.db.reservas.length;
    var usados = f.comPontos ? Math.floor(E.num(f.pts_usados)) : 0, abatido = f.comPontos ? E.num(f.valor_pontos) : 0;
    var descontar = usados > 0 && (f.descontar === undefined ? !id : !!f.descontar);
    reservaSalvar.apply(this, arguments);
    var r = id ? porId('reservas', id) : (S.db.reservas.length > antes ? S.db.reservas[S.db.reservas.length - 1] : null);
    if (!r) return;
    var p = H.programa(r.programa_id), conta = H.contaDe(r.membro_id, r.programa_id) || {};
    var novo = Object.assign({}, r, { tipo: r.tipo || 'hotel', pts_usados: usados || '', valor_pontos: abatido || '', descontar: descontar });
    var pv = E.previsaoReserva(novo, p, conta);
    novo.pts_previstos = pv.total; novo.status_pts_previstos = pv.statusPts;
    // resgate dos pontos usados na reserva
    var mov = r.mov_resgate && porId('movimentos', r.mov_resgate);
    if (descontar) {
      var c = H.garantirConta(r.membro_id, r.programa_id);
      var m = S.salvar('movimentos', Object.assign({}, mov || { id: S.novoId('mv'), data: hoje() }, { conta_id: c.id, tipo: 'debito', pontos: usados, origem: 'resgate', descricao: 'Reserva ' + (r.hotel || '') + ' (pago com pontos)', atividade: true, excluido: false }));
      novo.mov_resgate = m.id;
    } else if (mov && E.vivo(mov)) { S.excluir('movimentos', mov.id); novo.mov_resgate = ''; }
    S.salvar('reservas', novo);
  };
  comAnexo('reserva', 'reservaSalvar', 'reservas', 'reservas', 'Comprovante da reserva (opcional)');
  var telaReservas = T.reservas;
  T.reservas = function () {
    var h = telaReservas();
    vivos('reservas').forEach(function (r) {
      if (r.tipo === 'voo') return;
      var extra = (E.num(r.pts_usados) ? '<span class="badge" style="background:var(--ambar-claro);color:var(--ambar)">−' + pts(r.pts_usados) + ' pts usados</span>' : '') + linkAnexo(r.anexo, 'comprovante');
      if (!extra) return;
      var b = '<button class="btn sec peq" data-a="reservaEditar" data-id="' + esc(r.id) + '">';
      h = h.replace(b, extra + b);
    });
    return h;
  };

  // ==================================================================== RESERVAS DE VOO
  function voos() { return vivos('reservas').filter(function (r) { return r.tipo === 'voo'; }); }
  function moedaVinculos(r) { var v = E.vinculosAtivos(S.db.vinculos, r.membro_id, r.programa_id, r.checkin)[0]; return (v && v.moeda) || 'USD'; }
  T.voos = function () {
    var f = filtroAtual(), hj = hoje();
    var lista = voos().filter(function (r) { return !f || r.membro_id === f; }).sort(function (a, b) { return a.checkin < b.checkin ? 1 : -1; });
    var h = '<main class="tela">' + topo('Voos', '<button class="btn peq" data-a="vooEditar" data-id="">+ Novo</button>') + chipsFiltro();
    h += '<p style="margin:0;font-size:13px;line-height:1.5;color:var(--suave)">Cadastre o voo, as milhas que ele deve render e o app soma os programas vinculados (ex.: voando Qatar, a Accor dá 1 ponto a cada US$ 2).</p>';
    if (!lista.length) h += '<div class="vazio">' + ic('aviao', 40, '#9AC2EE', 1.5) + '<span>Nenhum voo cadastrado.</span></div>';
    lista.forEach(function (r) {
      var p = H.programa(r.programa_id), m = H.membro(r.membro_id), vs = E.vinculosAtivos(S.db.vinculos, r.membro_id, r.programa_id, r.checkin), passou = (r.checkout || r.checkin) <= hj;
      var parc = vs.map(function (v) { var pa = H.programa(v.parceiro_id); return '+' + pts(E.previsaoParceiro(r, p || {}, v)) + ' ' + esc(pa ? pa.nome : ''); }).join(' · ');
      var sit = r.situacao === 'creditada' ? ['creditado', 'var(--verde-claro)', 'var(--verde)'] : r.situacao === 'cancelada' ? ['cancelado', '#FFE3E3', '#A51111'] : passou ? ['conferir crédito', 'var(--ambar-claro)', 'var(--ambar)'] : ['previsto', 'var(--azul-claro)', 'var(--azul)'];
      h += '<section class="cartao" style="gap:8px"><div class="topo" style="align-items:flex-start"><div style="display:flex;gap:10px;align-items:center">' + (p ? H.tile(p, 38, 11) : '') + '<div><div style="font-size:15px;font-weight:800">' + esc(r.cidade || 'Voo') + '</div><div style="font-size:12px;color:var(--cinza)">' + esc(r.hotel || '') + (r.hotel ? ' · ' : '') + E.dataBR(r.checkin) + (r.checkout ? ' → ' + E.dataBR(r.checkout) : '') + ' · ' + esc(m ? m.nome : '') + '</div></div></div><span class="badge" style="background:' + sit[1] + ';color:' + sit[2] + '">' + sit[0] + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:12px;color:var(--suave)">' + (parc ? 'e ' + parc : '') + '</span><span class="num" style="font-size:20px;font-weight:800">' + pts(E.num(r.pts_manual)) + (p ? ' ' + esc(p.nome) : '') + '</span></div>' +
        '<div class="chips">' + linkAnexo(r.anexo, 'bilhete') + (r.situacao !== 'creditada' && r.situacao !== 'cancelada' ? '<button class="btn peq ' + (passou ? '' : 'sec') + '" data-a="vooCreditar" data-id="' + esc(r.id) + '">' + (passou ? 'Milhas caíram' : 'Já creditou?') + '</button>' : '') + '<button class="btn sec peq" data-a="vooEditar" data-id="' + esc(r.id) + '">' + ic('editar', 15) + ' Editar</button></div></section>';
    });
    return h + '</main>';
  };
  F.voo = function () {
    var f = st.f, novo = !f.id, p = H.programa(f.programa_id);
    var vs = E.vinculosAtivos(S.db.vinculos, f.membro_id, f.programa_id, f.checkin || hoje()), mv = moedaVinculos(f);
    var h = H.cab(novo ? 'Novo voo' : 'Editar voo');
    h += '<div class="lado">' + campo('vqm', 'Quem voa', sel('vqm', 'membro_id', opMembros(), f.membro_id, 'data-r="1"')) + campo('vqp', 'Acumula milhas em', sel('vqp', 'programa_id', opProgs(), f.programa_id, 'data-r="1"')) + '</div>';
    h += '<div class="lado">' + campo('vqc', 'Companhia / voo', inp('vqc', 'hotel', f.hotel, 'type="text" maxlength="40" placeholder="ex.: Qatar QR 774"')) + campo('vqt', 'Trecho', inp('vqt', 'cidade', f.cidade, 'type="text" maxlength="40" placeholder="ex.: GRU → DOH → PVG"')) + '</div>';
    h += '<div class="lado">' + campo('vqi', 'Ida', inp('vqi', 'checkin', f.checkin, 'type="date" data-r="1"')) + campo('vqv', 'Volta (opcional)', inp('vqv', 'checkout', f.checkout, 'type="date"')) + '</div>';
    h += '<div class="lado">' + campo('vqa', 'Valor pago', inp('vqa', 'valor', f.valor, 'type="number" step="0.01" min="0" inputmode="decimal" data-live="1"')) + campo('vqmo', 'Moeda', sel('vqmo', 'moeda', [['BRL', 'Real (R$)'], ['USD', 'Dólar (US$)'], ['EUR', 'Euro (€)']], f.moeda, 'data-r="1"')) + '</div>';
    if (vs.length && (f.moeda || 'BRL') !== mv) h += campo('vqx', 'Câmbio: 1 ' + mv + ' = quantos ' + (f.moeda === 'EUR' ? '€' : f.moeda === 'USD' ? 'US$' : 'R$') + '?', inp('vqx', 'cambio', f.cambio, 'type="number" step="0.01" min="0" inputmode="decimal" data-live="1" placeholder="ex.: 5,40"'));
    h += campo('vqn', 'Milhas que o voo deve render em ' + esc(p ? p.nome : 'no programa'), inp('vqn', 'pts_manual', f.pts_manual, 'inputmode="numeric" data-live="1" placeholder="veja na reserva ou no simulador da cia"'));
    if (vs.length) h += '<section style="background:var(--fundo2);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:6px"><span class="lbl">Também pontua (programas vinculados)</span>' + vs.map(function (v) {
      var pa = H.programa(v.parceiro_id), n = E.previsaoParceiro(f, p || {}, v);
      return '<div style="display:flex;justify-content:space-between;align-items:center;font-size:14px"><span style="display:flex;gap:8px;align-items:center">' + (pa ? H.tile(pa, 28, 9) : '') + esc(pa ? pa.nome : '?') + '</span><b class="num">+' + pts(n) + ' pts</b></div>';
    }).join('') + '</section>';
    else if (p) h += '<p style="margin:0;font-size:12px;color:var(--cinza)">Para somar outro programa (ex.: Qatar → Accor), vincule em Programas › ' + esc(p.nome) + '.</p>';
    h += '<button class="btn lin" data-a="vooSalvar">Salvar voo</button>';
    if (!novo) h += '<div class="chips"><button class="btn sec peq" data-a="vooCancelar">' + (f.situacao === 'cancelada' ? 'Reativar' : 'Marcar como cancelado') + '</button><button class="btn perigo peq" data-a="vooExcluir">' + (st.confirmar === f.id ? 'Toque de novo' : 'Excluir') + '</button></div>';
    return h;
  };
  A.vooEditar = function (d) {
    var r = d.id ? porId('reservas', d.id) : null;
    var q = H.programas().find(function (p) { return /qatar|privilege/i.test(p.nome); }) || H.programas()[0] || {};
    H.abrirFolha('voo', r ? Object.assign({}, r) : { tipo: 'voo', membro_id: filtroAtual() || (H.membros()[0] || {}).id, programa_id: q.id, hotel: '', cidade: '', checkin: hoje(), checkout: '', valor: '', moeda: 'BRL', cambio: E.configObj(S.db.config).cambio_usd || '', pts_manual: '', situacao: 'prevista', anexo: '' });
  };
  A.vooSalvar = function () {
    var f = st.f; if (!E.valida(f.checkin)) { H.toast('Informe a data da ida'); return; }
    S.salvar('reservas', { id: f.id || S.novoId('vo'), tipo: 'voo', membro_id: f.membro_id, programa_id: f.programa_id, hotel: String(f.hotel || '').trim(), cidade: String(f.cidade || '').trim(), checkin: f.checkin, checkout: E.valida(f.checkout) ? f.checkout : '',
      valor: E.num(f.valor) || '', moeda: f.moeda || 'BRL', cambio: E.num(f.cambio) || '', pts_manual: Math.floor(E.num(f.pts_manual)) || '', pts_previstos: Math.floor(E.num(f.pts_manual)) || '', situacao: f.situacao || 'prevista', mov_id: f.mov_id || '', obs: f.obs || '' });
    if (E.num(f.cambio) && f.moeda === 'BRL') S.salvar('config', { id: 'cambio_usd', valor: String(f.cambio) });
    H.fecharFolha(); H.toast('Voo salvo');
  };
  comAnexo('voo', 'vooSalvar', 'reservas', 'reservas', 'Bilhete / comprovante (opcional)');
  A.vooCancelar = function () { var r = porId('reservas', st.f.id); if (r) S.salvar('reservas', Object.assign({}, r, { situacao: r.situacao === 'cancelada' ? 'prevista' : 'cancelada' })); H.fecharFolha(); };
  A.vooExcluir = function () { if (!confirmar(st.f.id)) return; S.excluir('reservas', st.f.id); H.fecharFolha(); };
  F.vooCredito = function () {
    var f = st.f, r = porId('reservas', f.reserva_id), p = r && H.programa(r.programa_id);
    var vs = r ? E.vinculosAtivos(S.db.vinculos, r.membro_id, r.programa_id, r.checkin) : [];
    var h = H.cab('Milhas do voo');
    h += '<p style="margin:0;font-size:14px"><b>' + esc(r ? (r.cidade || r.hotel) : '') + '</b></p>';
    h += campo('vcq', 'Caiu em ' + esc(p ? p.nome : ''), '<input id="vcq" inputmode="numeric" data-f="qtd" value="' + esc(f.qtd ? pts(f.qtd) : '') + '">');
    vs.forEach(function (v) { var pa = H.programa(v.parceiro_id); h += campo('vcp_' + v.id, 'Também caiu em ' + esc(pa ? pa.nome : '?'), '<input id="vcp_' + esc(v.id) + '" inputmode="numeric" data-f="parc_' + esc(v.id) + '" value="' + esc(f['parc_' + v.id] || '') + '">'); });
    h += campo('vcd', 'Data do crédito', inp('vcd', 'data', f.data, 'type="date"'));
    h += '<button class="btn lin" data-a="vooCreditoSalvar">Lançar</button>';
    return h;
  };
  A.vooCreditar = function (d) {
    var r = porId('reservas', d.id); if (!r) return;
    var p = H.programa(r.programa_id) || {}, f = { reserva_id: r.id, qtd: String(E.num(r.pts_manual) || ''), data: (r.checkout || r.checkin) <= hoje() ? (r.checkout || r.checkin) : hoje() };
    E.vinculosAtivos(S.db.vinculos, r.membro_id, r.programa_id, r.checkin).forEach(function (v) { f['parc_' + v.id] = String(E.previsaoParceiro(r, p, v) || ''); });
    H.abrirFolha('vooCredito', f);
  };
  A.vooCreditoSalvar = function () {
    var f = st.f, r = porId('reservas', f.reserva_id); if (!r || !E.valida(f.data)) return;
    var q = Number(String(f.qtd || '').replace(/\D/g, '')), n = 0, mvId = '';
    if (q > 0) { var c = H.garantirConta(r.membro_id, r.programa_id); mvId = S.salvar('movimentos', { id: S.novoId('mv'), conta_id: c.id, data: f.data, tipo: 'credito', pontos: q, origem: 'atividade', descricao: 'Voo ' + (r.cidade || r.hotel || ''), atividade: true }).id; n++; }
    E.vinculosAtivos(S.db.vinculos, r.membro_id, r.programa_id, r.checkin).forEach(function (v) {
      var x = Number(String(f['parc_' + v.id] || '').replace(/\D/g, '')); if (!(x > 0)) return;
      var c2 = H.garantirConta(v.membro_id, v.parceiro_id);
      S.salvar('movimentos', { id: S.novoId('mv'), conta_id: c2.id, data: f.data, tipo: 'credito', pontos: x, origem: 'parceiro', descricao: 'Voo ' + (r.cidade || r.hotel || '') + ' (vínculo)', atividade: true }); n++;
    });
    if (!n) { H.toast('Informe as milhas'); return; }
    S.salvar('reservas', Object.assign({}, r, { situacao: 'creditada', mov_id: mvId }));
    H.fecharFolha(); H.toast('Crédito lançado em ' + n + ' programa(s)');
  };


  // ==================================================================== MÁSCARAS: pontos 0.000 e valores 0.000,00
  /* Pontos mostram 18.000. Valores funcionam como no app do banco: os números entram pela direita
     (digite 30960 → 309,60), sem precisar digitar a vírgula. Por baixo fica o número puro (18000 / 309.6). */
  var MASK_BRL = { valor: 1, valor_mes: 1, valor_pago: 1, valor_pontos: 1, anuidade: 1, uso_valor: 1 };
  var MASK_PTS = { pts_mes: 1, pts_usados: 1, pts_manual: 1 };
  function tipoMascara(el) {
    if (!el.dataset || !el.dataset.f || el.dataset.c || el.tagName !== 'INPUT') return '';
    var k = el.dataset.f;
    if (/^parc_/.test(k)) return 'pts';
    if ((k === 'valor' || k === 'uso_valor') && st.f && st.f.tipo === 'pontos') return 'pts';
    return MASK_BRL[k] ? 'brl' : MASK_PTS[k] ? 'pts' : '';
  }
  function soDig(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
  function milhar(d) { return d ? d.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''; }
  function brlDeNumero(v) { if (v === '' || v == null || !isFinite(Number(v))) return ''; return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  /* Lê o que está no campo como centavos (estilo caixa eletrônico). */
  function lerBRL(txt) {
    var d = soDig(txt).replace(/^0+(?=\d)/, '');
    if (!d || /^0+$/.test(d)) return { canon: '', tela: '' };
    var cent = Number(d); return { canon: String(cent / 100), tela: brlDeNumero(cent / 100) };
  }
  H.lerBRL = lerBRL; H.brlDeNumero = brlDeNumero;
  function prepararMascaras(raiz) {
    Array.prototype.forEach.call(raiz.querySelectorAll('input[data-f]'), function (el) {
      if (el.dataset.mk) return;
      var m = tipoMascara(el); if (!m) return;
      el.dataset.mk = m; el.type = 'text'; el.removeAttribute('step'); el.removeAttribute('min');
      el.setAttribute('inputmode', m === 'brl' ? 'decimal' : 'numeric'); el.setAttribute('autocomplete', 'off');
      if (m === 'brl') { el.value = brlDeNumero(el.value); if (!el.placeholder || /^\d/.test(el.placeholder)) el.placeholder = '0,00'; }
      else { el.value = milhar(soDig(el.value)); if (/^\d+$/.test(el.placeholder || '')) el.placeholder = milhar(el.placeholder); }
    });
  }
  var raizApp = document.getElementById('app'), tMask = null;
  new MutationObserver(function () { prepararMascaras(raizApp); }).observe(raizApp, { childList: true, subtree: true });
  prepararMascaras(raizApp);
  raizApp.addEventListener('input', function (e) {
    var el = e.target; if (!el.dataset || !el.dataset.mk) return;
    e.stopImmediatePropagation();
    var r = el.dataset.mk === 'brl' ? lerBRL(el.value) : { canon: soDig(el.value).replace(/^0+(?=\d)/, ''), tela: milhar(soDig(el.value)) };
    if (el.value !== r.tela) { el.value = r.tela; try { el.setSelectionRange(r.tela.length, r.tela.length); } catch (x) {} }
    if (st.f) st.f[el.dataset.f] = r.canon;
    if (el.dataset.live) { clearTimeout(tMask); tMask = setTimeout(APP.render, 500); }
  }, true);
  raizApp.addEventListener('change', function (e) {
    var el = e.target; if (!el.dataset || !el.dataset.mk) return;
    e.stopImmediatePropagation();
    if (el.dataset.r) APP.render();
  }, true);
  raizApp.addEventListener('focusout', function (e) {
    var el = e.target; if (!el.dataset || el.dataset.mk !== 'brl' || !el.value) return;
    var n = st.f && st.f[el.dataset.f]; if (n !== '' && n != null) el.value = brlDeNumero(n);
  }, true);

  // ==================================================================== EXTRATO EM PDF
  function periodoPreset(nome) {
    var hj = hoje();
    if (nome === 'ano') return { de: hj.slice(0, 4) + '-01-01', ate: hj };
    if (nome === '12m') return { de: E.addDias(E.addMeses(hj, -12), 1), ate: hj };
    if (nome === 'mes') return { de: hj.slice(0, 8) + '01', ate: hj };
    if (nome === 'tudo') return { de: '', ate: hj };
    return null;
  }
  function ext() { if (!st.ext) st.ext = Object.assign({ preset: '12m', programa: '' }, periodoPreset('12m')); return st.ext; }
  var NOME_ORIGEM = { cartao: 'Cartão', clube: 'Clube', compra: 'Compra de pontos', bonus: 'Bônus', transferencia: 'Transferência', atividade: 'Estadia / voo', resgate: 'Resgate', parceiro: 'Parceiro', ajuste: 'Ajuste' };
  function rotuloMov(l) {
    if (l.tipo === 'saldo_inicial') return 'Saldo informado';
    if (l.tipo === 'expirou') return 'Pontos expirados';
    var o = NOME_ORIGEM[l.origem] || (l.tipo === 'debito' ? 'Saída' : 'Crédito');
    return l.descricao && l.descricao !== o ? o + ' · ' + l.descricao : o;
  }
  T.extrato = function () {
    var x = ext(), f = filtroAtual(), m = f && H.membro(f);
    var r = E.extrato(S.db, { membro: f, programa: x.programa, de: x.de, ate: x.ate }, hoje());
    var h = '<main class="tela">' + topo('Extrato', '<button class="btn peq" data-a="extratoPdf"' + (r.contas.length ? '' : ' disabled') + '>' + ic('extrato', 16, '#fff') + ' Baixar PDF</button>');
    h += '<div class="no-print" style="display:flex;flex-direction:column;gap:10px">' + chipsFiltro() +
      '<div class="chips">' + [['mes', 'Este mês'], ['ano', 'Este ano'], ['12m', '12 meses'], ['tudo', 'Tudo'], ['outro', 'Escolher datas']].map(function (o) { return '<button class="chip ' + (x.preset === o[0] ? 'on' : '') + '" data-a="extratoPeriodo" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lado">' + campo('exp', 'Programa', '<select id="exp" data-ext="programa"><option value="">Todos os programas</option>' + H.programas().map(function (p) { return '<option value="' + esc(p.id) + '"' + (x.programa === p.id ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select>') +
      (x.preset === 'outro' ? '<div class="lado">' + campo('exde', 'De', '<input id="exde" type="date" data-ext="de" value="' + esc(x.de) + '">') + campo('exate', 'Até', '<input id="exate" type="date" data-ext="ate" value="' + esc(x.ate) + '">') + '</div>' : '<div></div>') + '</div></div>';
    h += docExtrato(r, m);
    return h + '</main>';
  };
  function docExtrato(r, m) {
    var cor = '#5F3DC4';
    var periodo = (r.de > '1900-01-01' ? E.dataBR(r.de) : 'início') + ' a ' + E.dataBR(r.ate);
    var h = '<article class="doc-extrato">';
    h += '<header class="dx-cab"><div class="dx-marca"><span class="dx-logo">' + ic('carteira', 22, '#fff') + '</span><div><b>Minhas Milhas</b><span>Extrato de pontos e milhas</span></div></div>' +
      '<div class="dx-meta"><b>' + esc(m ? m.nome : 'Família') + '</b><span>' + periodo + '</span><span>Emitido em ' + E.dataBR(hoje()) + '</span></div></header>';
    h += '<section class="dx-resumo"><div><span>Saldo no fim do período</span><b class="num">' + pts(r.total) + '</b></div><div><span>Entradas</span><b class="num" style="color:#2B8A3E">+' + pts(r.entradas) + '</b></div><div><span>Saídas</span><b class="num" style="color:#C92A2A">−' + pts(r.saidas) + '</b></div><div><span>Contas</span><b class="num">' + r.contas.length + '</b></div></section>';
    if (!r.contas.length) return h + '<div class="vazio">' + ic('extrato', 40, '#C5B8F5', 1.5) + '<span>Nenhum lançamento nesse filtro.</span></div></article>';
    r.contas.forEach(function (c) {
      var p = c.programa, pc = p.cor || cor;
      h += '<section class="dx-conta" style="--pc:' + esc(pc) + '"><div class="dx-conta-cab"><div style="display:flex;gap:10px;align-items:center">' + H.tile(p, 34, 10) + '<div><b>' + esc(p.nome) + (p.empresa ? ' <small>· ' + esc(p.empresa) + '</small>' : '') + '</b><span>' + esc(c.membro.nome) + (c.conta && c.conta.numero ? ' · nº ' + esc(c.conta.numero) : '') + '</span></div></div><div class="dx-final"><span>Saldo</span><b class="num">' + pts(c.final) + '</b></div></div>';
      h += '<table class="dx-tab"><thead><tr><th>Data</th><th>Lançamento</th><th class="n">Entrada</th><th class="n">Saída</th><th class="n">Saldo</th></tr></thead><tbody>';
      h += '<tr class="dx-ant"><td>' + (r.de > '1900-01-01' ? E.dataBR(E.addDias(r.de, -1)) : '') + '</td><td>Saldo anterior</td><td></td><td></td><td class="n num">' + pts(c.anterior) + '</td></tr>';
      c.linhas.forEach(function (l) {
        var div = l.divide_com && H.membro(l.divide_com) ? ' <small>(' + l.divide_pct + '% de ' + esc(H.membro(l.divide_com).nome) + ')</small>' : '';
        h += '<tr><td>' + E.dataBR(l.data) + '</td><td>' + esc(rotuloMov(l)) + div + (l.valor_pago ? ' <small>· pago ' + brl(l.valor_pago) + '</small>' : '') + '</td><td class="n num ent">' + (l.entrada ? '+' + pts(l.entrada) : '') + '</td><td class="n num sai">' + (l.saida ? '−' + pts(l.saida) : '') + '</td><td class="n num">' + pts(l.saldo) + '</td></tr>';
      });
      h += '</tbody><tfoot><tr><td></td><td>Totais do período</td><td class="n num ent">+' + pts(c.entradas) + '</td><td class="n num sai">−' + pts(c.saidas) + '</td><td class="n num"><b>' + pts(c.final) + '</b></td></tr></tfoot></table>';
      var notas = [];
      if (c.protegido) notas.push({ nunca: 'Pontos não vencem', clube: 'Vencimento suspenso pelo clube', status: 'Vencimento suspenso pelo status' }[c.protegido] || '');
      if (c.aVencer.length) notas.push('A vencer em até 90 dias: ' + c.aVencer.map(function (v) { return pts(v.pontos) + ' em ' + E.dataBR(v.venc); }).join(', '));
      if (c.vencidos) notas.push(pts(c.vencidos) + ' pts com prazo vencido — confira no programa e lance a expiração');
      if (notas.length) h += '<p class="dx-nota">' + notas.map(esc).join(' · ') + '</p>';
      h += '</section>';
    });
    h += '<footer class="dx-rodape">Gerado pelo app Minhas Milhas em ' + E.dataBR(hoje()) + '. Saldos calculados a partir dos lançamentos registrados; confira sempre o extrato oficial de cada programa.</footer>';
    return h + '</article>';
  }
  A.extratoPeriodo = function (d) { var x = ext(); x.preset = d.v; var p = periodoPreset(d.v); if (p) { x.de = p.de; x.ate = p.ate; } APP.render(); };
  raizApp.addEventListener('change', function (e) {
    var el = e.target; if (!el.dataset || !el.dataset.ext) return;
    e.stopImmediatePropagation();
    if (el.type === 'date' && el.value && !E.valida(el.value)) { H.toast('Data inválida'); return; }
    ext()[el.dataset.ext] = el.value; APP.render();
  }, true);
  A.extratoPdf = function () {
    var x = ext(), f = filtroAtual(), m = f && H.membro(f), p = x.programa && H.programa(x.programa);
    var titulo = document.title;
    document.title = ['Extrato Minhas Milhas', m ? m.nome : 'Familia', p ? p.nome : '', (x.de ? x.de : 'inicio') + ' a ' + x.ate].filter(Boolean).join(' - ');
    document.body.classList.add('imprimindo');
    var fim = function () { document.body.classList.remove('imprimindo'); document.title = titulo; window.removeEventListener('afterprint', fim); };
    window.addEventListener('afterprint', fim);
    setTimeout(function () { window.print(); setTimeout(fim, 1500); }, 60);
  };
  (function estiloExtrato() {
    var css = '.doc-extrato{background:#fff;border:1px solid #EEECF3;border-radius:20px;padding:22px;display:flex;flex-direction:column;gap:16px;font-size:13px;color:#17151F}' +
      '.dx-cab{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:14px;border-bottom:2px solid #5F3DC4}' +
      '.dx-marca{display:flex;gap:10px;align-items:center}.dx-marca b{display:block;font-size:17px;font-weight:800}.dx-marca span,.dx-meta span{display:block;font-size:12px;color:#6B6880}' +
      '.dx-logo{width:38px;height:38px;border-radius:11px;background:#5F3DC4;display:grid;place-items:center}.dx-meta{text-align:right}.dx-meta b{font-size:15px}' +
      '.dx-resumo{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.dx-resumo div{background:#F7F4FF;border-radius:12px;padding:10px 12px}.dx-resumo span{display:block;font-size:11px;color:#6B6880;text-transform:uppercase;letter-spacing:.04em}.dx-resumo b{font-size:17px;font-weight:800}' +
      '.dx-conta{border:1px solid #EEECF3;border-left:4px solid var(--pc);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;break-inside:avoid-page}' +
      '.dx-conta-cab{display:flex;justify-content:space-between;align-items:center}.dx-conta-cab b{font-size:15px}.dx-conta-cab small{font-weight:500;color:#868E96}.dx-conta-cab span{display:block;font-size:12px;color:#6B6880}.dx-final{text-align:right}.dx-final b{font-size:18px}' +
      '.dx-tab{width:100%;border-collapse:collapse;font-size:12px}.dx-tab th{text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.04em;color:#6B6880;border-bottom:1px solid #DEDAE8;padding:6px 4px}.dx-tab td{padding:6px 4px;border-bottom:1px solid #F1EFF5;vertical-align:top}' +
      '.dx-tab .n{text-align:right;white-space:nowrap}.dx-tab .ent{color:#2B8A3E}.dx-tab .sai{color:#C92A2A}.dx-tab small{color:#868E96}.dx-ant td{color:#6B6880;font-style:italic}.dx-tab tfoot td{font-weight:700;border-bottom:0;border-top:1.5px solid #DEDAE8}' +
      '.dx-nota{margin:0;font-size:11.5px;color:#8F5E00;background:#FFF6E0;border-radius:8px;padding:6px 10px}.dx-rodape{font-size:10.5px;color:#868E96;border-top:1px solid #EEECF3;padding-top:10px}' +
      '@media (max-width:620px){.dx-resumo{grid-template-columns:repeat(2,1fr)}.doc-extrato{padding:14px}.dx-tab th:nth-child(1),.dx-tab td:nth-child(1){white-space:nowrap}}' +
      '@media print{@page{size:A4;margin:12mm}html,body{background:#fff!important}body.imprimindo *{-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      'body.imprimindo #app>*:not(main),body.imprimindo .nav,body.imprimindo .toast,body.imprimindo .folha,body.imprimindo .fundo,body.imprimindo main>*:not(.doc-extrato){display:none!important}' +
      'body.imprimindo #app,body.imprimindo main{display:block!important;margin:0!important;padding:0!important;max-width:none!important;width:auto!important;grid-template-columns:none!important}' +
      'body.imprimindo .doc-extrato{border:0;border-radius:0;padding:0}body.imprimindo .dx-resumo{grid-template-columns:repeat(4,1fr)}body.imprimindo .dx-tab thead{display:table-header-group}body.imprimindo .dx-tab tr{break-inside:avoid}}';
    var el = document.createElement('style'); el.textContent = css; document.head.appendChild(el);
  })();

  // ==================================================================== MAIS
  APP.gancho('mais', function () {
    var abertas = vivos('compras').filter(function (c) { return E.compraAberta(E.situacaoCompra(c, hoje())); }).length;
    return item('compras', 'sacola', 'var(--rosa-claro)', 'var(--rosa)', 'Compras bonificadas', abertas + ' esperando crédito') +
      item('voos', 'aviao', 'var(--azul-claro)', 'var(--azul)', 'Voos', voos().length + ' voo(s)') +
      item('extrato', 'extrato', 'var(--roxo-claro)', 'var(--roxo)', 'Extrato em PDF', 'por pessoa, programa e período');
  });
})();
