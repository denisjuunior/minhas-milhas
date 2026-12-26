/* Minhas Milhas — motor de saldo e vencimento (puro, sem tela).
   Usado pelo app no navegador e pelos testes no Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MMEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ENTRADAS = { credito: 1, saldo_inicial: 1 };
  var SAIDAS = { debito: 1, expirou: 1 };

  // ---------- datas (sempre 'AAAA-MM-DD', sem fuso) ----------
  function hojeISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function partes(iso) { var p = String(iso).split('-'); return [+p[0], +p[1], +p[2]]; }
  function utc(iso) { var p = partes(iso); return Date.UTC(p[0], p[1] - 1, p[2]); }
  function isoDeUTC(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addMeses(iso, n) {
    var p = partes(iso);
    var alvo = new Date(Date.UTC(p[0], p[1] - 1 + n, 1));
    var ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
    alvo.setUTCDate(Math.min(p[2], ultimo));
    return isoDeUTC(alvo.getTime());
  }
  function addDias(iso, n) { return isoDeUTC(utc(iso) + n * 86400000); }
  function diasEntre(a, b) { return Math.round((utc(b) - utc(a)) / 86400000); }
  function dataBR(iso) { if (!iso) return ''; var p = partes(iso); return pad(p[2]) + '/' + pad(p[1]) + '/' + p[0]; }
  function valida(iso) {
    var t = String(iso || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
    var y = +t.slice(0, 4), m = +t.slice(5, 7), d = +t.slice(8, 10);
    return y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
  }

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function bool(v) { return v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1'; }
  function sinal(m) { return ENTRADAS[m.tipo] ? 1 : SAIDAS[m.tipo] ? -1 : 0; }
  function vivo(r) { return r && !bool(r.excluido); }

  // ---------- regras ----------
  function mesesPadrao(cfg) { var n = num(cfg && cfg.meses_padrao); return n > 0 ? n : 24; }

  function regra(prog, cfg) {
    prog = prog || {};
    var meses = num(prog.regra_meses);
    return {
      meses: meses > 0 ? meses : mesesPadrao(cfg),
      proprio: meses > 0,
      renova: bool(prog.regra_renova),
      mesesRenova: num(prog.regra_meses_renova) > 0 ? num(prog.regra_meses_renova) : 12,
      status: bool(prog.regra_status),
      clube: bool(prog.regra_clube),
      nunca: bool(prog.regra_nunca),
      dataFixa: mmdd(prog.regra_data_fixa)
    };
  }

  /* Data fixa anual (ex.: Stix '09-01'): todo o saldo vence nesse dia; o último dia para usar é a véspera. */
  function mmdd(v) {
    var m = String(v || '').trim().match(/^(\d{1,2})[-\/](\d{1,2})$/); if (!m) return null;
    var a = Number(m[1]), b = Number(m[2]), mes, dia;
    if (String(v).indexOf('/') >= 0) { dia = a; mes = b; } else { mes = a; dia = b; }
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
    return (mes < 10 ? '0' : '') + mes + '-' + (dia < 10 ? '0' : '') + dia;
  }
  function vencDataFixa(data, md) {
    var y = Number(String(data).slice(0, 4)), alvo = y + '-' + md;
    if (!valida(alvo)) alvo = y + '-' + md.slice(0, 3) + '28';
    if (alvo <= data) { alvo = (y + 1) + '-' + md; if (!valida(alvo)) alvo = (y + 1) + '-' + md.slice(0, 3) + '28'; }
    return addDias(alvo, -1);
  }

  function statusAtivo(conta, hoje) { return !!(conta && valida(conta.status_ate) && conta.status_ate >= hoje); }
  function clubeAtivo(conta) { return !!(conta && bool(conta.clube_ativo)); }

  /* Por que um crédito novo (lançado em `data`) vence quando vence. */
  function explicar(prog, cfg, conta, data, hoje) {
    var r = regra(prog, cfg);
    hoje = hoje || hojeISO();
    data = data || hoje;
    if (r.nunca) return { venc: null, motivo: 'nunca', texto: 'Os pontos deste programa não vencem.' };
    if (r.clube && clubeAtivo(conta)) return { venc: null, motivo: 'clube', texto: 'Não vence enquanto o clube estiver ativo.' };
    if (r.status && statusAtivo(conta, hoje)) return { venc: null, motivo: 'status', texto: 'Não vence: status ativo até ' + dataBR(conta.status_ate) + '.' };
    if (r.dataFixa) {
      var vf = vencDataFixa(data, r.dataFixa);
      return { venc: vf, motivo: 'anual', texto: 'Todo o saldo vence todo ano em ' + r.dataFixa.slice(3) + '/' + r.dataFixa.slice(0, 2) + ': use até ' + dataBR(vf) + '.' };
    }
    if (r.renova) {
      var v = addMeses(data, r.mesesRenova);
      return { venc: v, motivo: 'atividade', texto: 'Renova o saldo todo: ' + r.mesesRenova + ' meses após a última atividade (' + dataBR(v) + ').' };
    }
    var venc = addMeses(data, r.meses);
    return { venc: venc, motivo: r.proprio ? 'programa' : 'padrao', texto: 'Vence em ' + r.meses + ' meses' + (r.proprio ? '' : ' (padrão)') + ' — ' + dataBR(venc) + '.' };
  }

  /* Saldo inicial é uma foto do saldo naquele dia: tudo o que tem data ANTES dele (créditos, débitos, saldos iniciais antigos)
     já está dentro dele e não soma de novo. Vale por conta. */
  function cortesSaldoInicial(movs) {
    var c = {};
    (movs || []).forEach(function (m) { if (vivo(m) && m.tipo === 'saldo_inicial' && valida(m.data) && (!c[m.conta_id] || m.data > c[m.conta_id])) c[m.conta_id] = m.data; });
    return c;
  }
  function antesDoSaldoInicial(m, cortes) { var k = cortes[m.conta_id]; return !!(k && valida(m.data) && m.data < k); }
  function semAntigos(movs) { var c = cortesSaldoInicial(movs); return (movs || []).filter(function (m) { return !antesDoSaldoInicial(m, c); }); }
  function ordenarMovs(movs) {
    return semAntigos(movs.filter(vivo)).slice().sort(function (a, b) {
      if (a.data !== b.data) return a.data < b.data ? -1 : 1;
      var ca = a.criado_em || '', cb = b.criado_em || '';
      return ca < cb ? -1 : ca > cb ? 1 : 0;
    });
  }

  /* Calcula saldo e lotes de UMA conta (membro × programa). */
  function conta(movs, contaReg, prog, cfg, hoje) {
    hoje = hoje || hojeISO();
    var r = regra(prog, cfg);
    var lista = ordenarMovs(movs || []);
    var lotes = [], saldo = 0, ultima = valida(contaReg && contaReg.ultima_atividade) ? contaReg.ultima_atividade : null;

    lista.forEach(function (m) {
      var pts = Math.abs(num(m.pontos));
      saldo += sinal(m) * pts;
      if (ENTRADAS[m.tipo]) {
        lotes.push({
          id: m.id, data: m.data, pontos: pts, restante: pts,
          venc: valida(m.validade) ? m.validade : r.dataFixa ? vencDataFixa(m.data, r.dataFixa) : addMeses(m.data, r.meses),
          fixa: valida(m.validade), inicial: m.tipo === 'saldo_inicial', origem: m.origem || ''
        });
        if (m.tipo === 'credito' && m.atividade !== false && m.atividade !== 'false' && m.atividade !== 'FALSE') {
          if (!ultima || m.data > ultima) ultima = m.data;
        }
      } else if (SAIDAS[m.tipo]) {
        var falta = pts;
        lotes.filter(function (l) { return l.restante > 0; })
          .sort(function (a, b) { return a.venc < b.venc ? -1 : a.venc > b.venc ? 1 : (a.data < b.data ? -1 : 1); })
          .forEach(function (l) { if (falta <= 0) return; var t = Math.min(l.restante, falta); l.restante -= t; falta -= t; });
        if (m.tipo === 'debito' && bool(m.atividade)) { if (!ultima || m.data > ultima) ultima = m.data; }
      }
    });

    var protegido = null;
    if (r.nunca) protegido = 'nunca';
    else if (r.clube && clubeAtivo(contaReg)) protegido = 'clube';
    else if (r.status && statusAtivo(contaReg, hoje)) protegido = 'status';

    var vencRenova = (r.renova && !r.dataFixa && ultima) ? addMeses(ultima, r.mesesRenova) : null;

    var abertos = lotes.filter(function (l) { return l.restante > 0; }).map(function (l) {
      var venc = l.venc, motivo = l.fixa ? 'informada' : r.dataFixa ? 'anual' : (r.proprio ? 'programa' : 'padrao');
      if (vencRenova && (!l.fixa || vencRenova > l.venc)) { venc = vencRenova; motivo = 'atividade'; }
      if (protegido) { venc = null; motivo = protegido; }
      return { id: l.id, data: l.data, pontos: l.pontos, restante: l.restante, venc: venc, motivo: motivo, inicial: l.inicial, vencido: !!(venc && venc < hoje) };
    }).sort(function (a, b) {
      if (!a.venc) return 1; if (!b.venc) return -1;
      return a.venc < b.venc ? -1 : a.venc > b.venc ? 1 : 0;
    });

    var prox = null;
    abertos.forEach(function (l) {
      if (!l.venc || l.vencido) return;
      if (!prox || l.venc < prox.venc) prox = { venc: l.venc, pontos: 0 };
      if (l.venc === prox.venc) prox.pontos += l.restante;
    });
    var vencidos = abertos.filter(function (l) { return l.vencido; }).reduce(function (s, l) { return s + l.restante; }, 0);

    return { saldo: saldo, lotes: abertos, proximo: prox, vencidos: vencidos, protegido: protegido, ultimaAtividade: ultima, regra: r };
  }

  /* Visão geral: por conta, por programa, por membro. */
  function resumo(db, hoje) {
    hoje = hoje || hojeISO();
    var cfg = configObj(db.config);
    var progs = indexar(db.programas), membros = indexar(db.membros);
    var movsPorConta = {};
    (db.movimentos || []).filter(vivo).forEach(function (m) { (movsPorConta[m.conta_id] = movsPorConta[m.conta_id] || []).push(m); });
    var contas = (db.contas || []).filter(vivo).filter(function (c) { return progs[c.programa_id] && membros[c.membro_id]; }).map(function (c) {
      var calc = conta(movsPorConta[c.id] || [], c, progs[c.programa_id], cfg, hoje);
      return { conta: c, programa: progs[c.programa_id], membro: membros[c.membro_id], calc: calc };
    });
    return { contas: contas, cfg: cfg, hoje: hoje };
  }

  /* Lotes que vencem até `dias` à frente (e os já vencidos), de todas as contas. */
  function vencimentos(res, dias, filtroMembro) {
    var limite = addDias(res.hoje, dias);
    var out = [];
    res.contas.forEach(function (x) {
      if (filtroMembro && x.membro.id !== filtroMembro) return;
      x.calc.lotes.forEach(function (l) {
        if (l.venc && l.venc <= limite) out.push({ conta: x.conta, programa: x.programa, membro: x.membro, venc: l.venc, pontos: l.restante, vencido: l.vencido, motivo: l.motivo, dias: diasEntre(res.hoje, l.venc) });
      });
    });
    // agrupa mesmo dia/conta
    var agrup = {};
    out.forEach(function (v) { var k = v.conta.id + '|' + v.venc; if (agrup[k]) agrup[k].pontos += v.pontos; else agrup[k] = v; });
    return Object.keys(agrup).map(function (k) { return agrup[k]; }).sort(function (a, b) { return a.venc < b.venc ? -1 : a.venc > b.venc ? 1 : 0; });
  }


  // =====================================================================
  // LEVA 2 — status, reservas, sala VIP, potencial com transferência
  // =====================================================================

  /* Níveis do programa: JSON [{nome, bonus (%), min (pontos de status)}] */
  function niveis(prog) {
    var v = prog && prog.niveis;
    if (!v) return [];
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return []; } }
    return (Array.isArray(v) ? v : []).filter(function (n) { return n && n.nome; }).map(function (n) {
      return { nome: String(n.nome), bonus: num(n.bonus), min: num(n.min) };
    });
  }
  function nivelDaConta(prog, conta) {
    var ns = niveis(prog);
    if (!ns.length) return null;
    var nome = conta && conta.status_nivel;
    var achou = ns.filter(function (n) { return n.nome === nome; })[0];
    return achou || ns[0];
  }
  /* Próximo nível por pontos de status (o que falta). */
  function progressoNivel(prog, conta, extra) {
    var ns = niveis(prog).slice().sort(function (a, b) { return a.min - b.min; });
    if (!ns.length) return null;
    var atual = nivelDaConta(prog, conta);
    var pts = num(conta && conta.status_pontos) + num(extra);
    var idxAtual = atual ? ns.map(function (n) { return n.nome; }).indexOf(atual.nome) : -1;
    var prox = ns.filter(function (n, i) { return i > idxAtual && n.min > pts && n.min > 0; })[0] || null;
    var alcancado = ns.filter(function (n) { return n.min <= pts; }).pop() || ns[0];
    return { atual: atual, pontos: pts, proximo: prox, falta: prox ? prox.min - pts : 0,
      pct: prox ? Math.max(0, Math.min(100, Math.round(pts / prox.min * 100))) : 100, alcancadoPorPontos: alcancado };
  }

  /* Valor da reserva convertido para a moeda de ganho do programa (ex.: EUR).
     cambio = quanto 1 unidade da moeda do programa vale na moeda da reserva (ex.: 1 EUR = 6,30 BRL). */
  function valorNaMoedaDoPrograma(reserva, prog) {
    var moedaProg = (prog && prog.ganho_moeda) || 'EUR';
    // pontua só sobre o que foi pago em dinheiro (parte paga com pontos não pontua)
    var valor = Math.max(0, num(reserva.valor) - num(reserva.valor_pontos));
    if (!valor) return 0;
    if ((reserva.moeda || moedaProg) === moedaProg) return valor;
    var c = num(reserva.cambio);
    return c > 0 ? valor / c : 0;
  }

  /* Previsão de pontos de uma reserva de hotel conforme o status. */
  function previsaoReserva(reserva, prog, conta) {
    var base10 = num(reserva.pts_por_10) || num(prog && prog.ganho_pts) || 0;
    var v = valorNaMoedaDoPrograma(reserva, prog);
    var nivel = nivelDaConta(prog, Object.assign({}, conta || {}, reserva.status_nivel ? { status_nivel: reserva.status_nivel } : {}));
    var bonusPct = nivel ? nivel.bonus : 0;
    var base = Math.floor(v / 10 * base10);
    var bonus = Math.floor(base * bonusPct / 100);
    // promoção da reserva (ex.: Black Friday "4x os pontos reservando pelo app" ou "+2.000 pontos")
    var promo = 0, tipo = reserva.promo_tipo;
    if (tipo === 'mult' && num(reserva.promo_valor) > 1) promo = Math.floor(base * (num(reserva.promo_valor) - 1));
    else if (tipo === 'fixo' && num(reserva.promo_valor) > 0) promo = Math.floor(num(reserva.promo_valor));
    return { valorConvertido: v, base: base, bonus: bonus, bonusPct: bonusPct, promo: promo, total: base + bonus + promo, statusPts: base, nivel: nivel ? nivel.nome : '' };
  }

  function noites(checkin, checkout) { return (valida(checkin) && valida(checkout)) ? Math.max(0, diasEntre(checkin, checkout)) : 0; }

  /* Sala VIP: início do período atual (renovação anual no dia/mês informado, padrão 01-01). */
  function inicioPeriodo(renova, hoje) {
    var md = /^\d{2}-\d{2}$/.test(String(renova || '')) ? renova : '01-01';
    var ano = +hoje.slice(0, 4);
    var cand = ano + '-' + md;
    if (!valida(cand)) cand = ano + '-' + md.slice(0, 3) + '28';
    if (cand > hoje) cand = (ano - 1) + '-' + md;
    return cand;
  }
  function vipSaldo(vip, usos, hoje) {
    hoje = hoje || hojeISO();
    var ini = inicioPeriodo(vip.renova, hoje);
    var fim = addDias(addMeses(ini, 12), -1);
    var doPeriodo = (usos || []).filter(function (u) { return vivo(u) && u.vip_id === vip.id && u.data >= ini && u.data <= hoje; })
      .sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    var usados = doPeriodo.reduce(function (s, u) { return s + Math.max(1, num(u.pessoas) || 1); }, 0);
    var total = num(vip.acessos_ano);
    return { inicio: ini, renovaEm: addDias(fim, 1), usados: usados, total: total, ilimitado: !(total > 0), restantes: total > 0 ? Math.max(0, total - usados) : null, usos: doPeriodo };
  }

  /* Bônus de uma rota conforme o cenário: 'nenhum' | 'atual' | 'melhor'. */
  function bonusRota(rota, cenario, hoje) {
    if (cenario === 'nenhum') return 0;
    var atual = (num(rota.bonus_atual) > 0 && (!valida(rota.bonus_ate) || rota.bonus_ate >= hoje)) ? num(rota.bonus_atual) : 0;
    if (cenario === 'melhor') return Math.max(atual, num(rota.bonus_max));
    return atual;
  }

  /* Saldo projetado: para cada programa de destino, quanto cada pessoa teria
     se mandasse para ele tudo o que pode transferir (cada barra é um cenário isolado). */
  function potencial(res, rotas, cenario, filtroMembro) {
    var hoje = res.hoje;
    var saldo = {};          // membro|programa -> saldo
    var membros = {}, progs = {};
    res.contas.forEach(function (x) {
      if (filtroMembro && x.membro.id !== filtroMembro) return;
      saldo[x.membro.id + '|' + x.programa.id] = (saldo[x.membro.id + '|' + x.programa.id] || 0) + Math.max(0, x.calc.saldo);
      membros[x.membro.id] = x.membro; progs[x.programa.id] = x.programa;
    });
    var rs = (rotas || []).filter(vivo);
    var destinos = {};
    rs.forEach(function (r) { destinos[r.destino_id] = 1; });
    var out = [];
    Object.keys(destinos).forEach(function (did) {
      var item = { programa_id: did, proprio: 0, transferido: 0, bonus: 0, total: 0, origens: [] };
      Object.keys(membros).forEach(function (mid) {
        item.proprio += saldo[mid + '|' + did] || 0;
        rs.filter(function (r) { return r.destino_id === did; }).forEach(function (r) {
          var de = saldo[mid + '|' + r.origem_id] || 0;
          if (!de) return;
          var prop = num(r.proporcao) > 0 ? num(r.proporcao) : 1;
          var b = bonusRota(r, cenario, hoje);
          var t = Math.floor(de * prop + 1e-6), bo = Math.floor(de * prop * b / 100 + 1e-6);
          item.transferido += t; item.bonus += bo;
          item.origens.push({ membro_id: mid, origem_id: r.origem_id, saldo: de, proporcao: prop, bonusPct: b, recebe: t + bo });
        });
      });
      item.total = item.proprio + item.transferido + item.bonus;
      if (item.total > 0) out.push(item);
    });
    return out.sort(function (a, b) { return b.total - a.total; });
  }



  /* Divisão de pontos (ex.: clube ALL Signature dividido com outra pessoa).
     Os pontos ficam na conta do titular; aqui se calcula quanto é de cada um. */
  /* Leva 9.15: a parte de outra pessoa num lançamento — em pontos fixos (divide_pts) ou em % (divide_pct). */
  function parteMov(m) {
    if (!m || !m.divide_com) return 0;
    var p = Math.abs(num(m.pontos)), fx = num(m.divide_pts);
    if (fx > 0) return Math.min(Math.floor(fx), p);
    var pct = num(m.divide_pct); return pct > 0 ? Math.floor(p * Math.min(100, pct) / 100) : 0;
  }
  /* Entradas divididas somam na parte da pessoa; saídas divididas (ex.: reserva paga com pontos, metade de cada um) descontam dela. */
  function partesDivididas(movs) {
    var partes = {};
    semAntigos((movs || []).filter(vivo)).forEach(function (m) {
      var v = parteMov(m); if (!v) return;
      if (m.tipo === 'credito' || m.tipo === 'saldo_inicial') partes[m.divide_com] = (partes[m.divide_com] || 0) + v;
      else if (m.tipo === 'debito' || m.tipo === 'expirou') partes[m.divide_com] = (partes[m.divide_com] || 0) - v;
    });
    return partes;
  }
  /* Visão de uma pessoa: a parte dela nas próprias contas + o que é dela em contas de outros. */
  function visaoMembro(res, db, membroId) {
    var movsPorConta = {};
    (db.movimentos || []).filter(vivo).forEach(function (m) { (movsPorConta[m.conta_id] = movsPorConta[m.conta_id] || []).push(m); });
    var out = [];
    res.contas.forEach(function (x) {
      var partes = partesDivididas(movsPorConta[x.conta.id]);
      var dosOutros = Object.keys(partes).reduce(function (s, k) { return s + (k === x.membro.id ? 0 : partes[k]); }, 0);
      if (x.membro.id === membroId) out.push(Object.assign({}, x, { calc: Object.assign({}, x.calc, { saldo: x.calc.saldo - dosOutros }), partesOutros: dosOutros, partes: partes }));
      else if (partes[membroId]) out.push(Object.assign({}, x, { calc: Object.assign({}, x.calc, { saldo: partes[membroId] }), naContaDe: x.membro, partes: partes }));
    });
    return out;
  }


  /* Programas vinculados (ex.: Accor + Qatar): a mesma estadia pontua também no parceiro. */
  function vinculosAtivos(vinculos, membroId, programaId, data) {
    return (vinculos || []).filter(function (v) {
      return vivo(v) && bool(v.ativo) && v.membro_id === membroId && v.programa_id === programaId && (!valida(v.desde) || !data || v.desde <= data);
    });
  }
  function previsaoParceiro(reserva, prog, vinculo) {
    var v = valorNaMoedaDoPrograma(reserva, Object.assign({}, prog, { ganho_moeda: vinculo.moeda || (prog && prog.ganho_moeda) || 'EUR' }));
    return Math.floor(v / 10 * num(vinculo.pts_por_10));
  }

  // =====================================================================
  // LEVA 3 — potencial total, última atualização, clubes, custo, transferências
  // =====================================================================

  /* Total "potencial": saldo real + o ganho de mandar cada saldo de origem pelo melhor caminho disponível. */
  function potencialTotal(res, rotas, cenario, filtroMembro) {
    var hoje = res.hoje, real = 0, ganho = 0, saldo = {};
    res.contas.forEach(function (x) {
      if (filtroMembro && x.membro.id !== filtroMembro) return;
      real += x.calc.saldo;
      saldo[x.membro.id + '|' + x.programa.id] = (saldo[x.membro.id + '|' + x.programa.id] || 0) + Math.max(0, x.calc.saldo);
    });
    var rs = (rotas || []).filter(vivo), porOrigem = {};
    rs.forEach(function (r) { (porOrigem[r.origem_id] = porOrigem[r.origem_id] || []).push(r); });
    Object.keys(saldo).forEach(function (k) {
      var p = k.split('|'), de = saldo[k], melhor = 0;
      (porOrigem[p[1]] || []).forEach(function (r) {
        var prop = num(r.proporcao) > 0 ? num(r.proporcao) : 1;
        var chega = Math.floor(de * prop + 1e-6) + Math.floor(de * prop * bonusRota(r, cenario, hoje) / 100 + 1e-6);
        if (chega - de > melhor) melhor = chega - de;
      });
      ganho += melhor;
    });
    return { real: real, potencial: real + ganho, ganho: ganho };
  }

  /* Quando o saldo de uma conta foi atualizado pela última vez (conferido ou lançamento). */
  function ultimaAtualizacao(contaReg, movs) {
    var u = valida(contaReg && contaReg.conferido_em) ? contaReg.conferido_em : '';
    (movs || []).forEach(function (m) {
      if (!vivo(m)) return;
      var d = String(m.criado_em || '').slice(0, 10);
      if (!valida(d)) d = m.data;
      if (valida(d) && d > u) u = d;
    });
    return u || null;
  }

  /* Clubes: lista os créditos mensais que já deveriam existir (id fixo por clube e mês, sem duplicar). */
  /* Créditos mensais de um clube, de "inicio" até hoje (ou até o cancelamento).
     Bônus periódico: bonus_pct a cada bonus_cada meses contados da assinatura (ex.: Accor dobra a cada 4 meses = 100% a cada 4;
     Azul 80% todo mês = 80% a cada 1), opcionalmente só até bonus_ate. */
  /* Anuidade que você paga de fato: cheia, com desconto (%) ou isenta — desconto/isenção valem até anuidade_ate (vazio = sem prazo). */
  /* Leva 9.10: isenção por meta de gasto no mês (ex.: R$ 5 mil → 50%, R$ 10 mil → 100%).
     anuidade_faixas: JSON [{gasto, desconto}], gastos: JSON {"AAAA-MM": valor}, anuidade_mensal: parcela (vazio = anuidade/12). */
  function faixasAnuidade(c) {
    var l = c && c.anuidade_faixas; if (typeof l === 'string') { try { l = JSON.parse(l || '[]'); } catch (e) { l = []; } }
    return (Array.isArray(l) ? l : []).map(function (f) { return { gasto: num(f.gasto), desconto: Math.min(100, num(f.desconto)) }; }).filter(function (f) { return f.gasto > 0 && f.desconto > 0; }).sort(function (a, b) { return a.gasto - b.gasto; });
  }
  function gastosCartao(c) { var g = c && c.gastos; if (typeof g === 'string') { try { g = JSON.parse(g || '{}'); } catch (e) { g = {}; } } return g && typeof g === 'object' ? g : {}; }
  function parcelaAnuidade(c) { return num(c && c.anuidade_mensal) || Math.round(num(c && c.anuidade) / 12 * 100) / 100; }
  /* O que a anuidade custou num mês ("AAAA-MM"): {valor, desconto, gasto, informado} */
  function anuidadeDoMes(c, ym) {
    if (c && c.anuidade_tipo === 'meta') {
      var parc = parcelaAnuidade(c), g = gastosCartao(c)[ym], informado = g !== undefined && g !== '' && g !== null;
      var desc = 0; if (informado) faixasAnuidade(c).forEach(function (f) { if (num(g) >= f.gasto) desc = f.desconto; });
      return { valor: Math.round(parc * (1 - desc / 100) * 100) / 100, desconto: desc, gasto: informado ? num(g) : null, informado: informado };
    }
    return { valor: Math.round(anuidadeEfetiva(c, ym + '-15') / 12 * 100) / 100, desconto: 0, gasto: null, informado: true };
  }
  function anuidadeEfetiva(c, hoje) {
    var cheia = num(c && c.anuidade), tipo = c && c.anuidade_tipo;
    if (!cheia || !tipo || tipo === 'cheia') return cheia;
    if (valida(c.anuidade_ate) && c.anuidade_ate < (hoje || hojeISO())) return cheia;
    if (tipo === 'isenta') return 0;
    if (tipo === 'meta') return Math.round(parcelaAnuidade(c) * 12 * 100) / 100;
    if (tipo === 'desconto') return Math.max(0, Math.round(cheia * (1 - Math.min(100, num(c.anuidade_desc)) / 100) * 100) / 100);
    return cheia;
  }
  /* Ciclo do clube: mês (índice ano*12+mês) do 1º bônus / 1ª liberação de benefício.
     ciclo_ref "AAAA-MM" informado manda; senão, completa `cada` meses depois da assinatura (ex.: assinou em out → fev, jun, out).
     Bônus todo mês (cada = 1) começa no próprio mês da assinatura. */
  function idxMes(ym) { return +String(ym).slice(0, 4) * 12 + (+String(ym).slice(5, 7) - 1); }
  function cicloClube(clube, cada) {
    if (/^\d{4}-\d{2}$/.test(String(clube.ciclo_ref || ''))) return idxMes(clube.ciclo_ref);
    var ref = valida(clube.assinado_em) ? clube.assinado_em : (valida(clube.inicio) ? clube.inicio : hojeISO());
    return idxMes(ref) + (cada > 1 ? cada : 0);
  }
  function mesDeIdx(i) { var y = Math.floor(i / 12), m = i % 12 + 1; return y + '-' + pad(m); }
  function diaNoMes(ym, dia) { var ult = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(); return ym + '-' + pad(Math.min(dia, ult)); }
  function creditosDeClube(clube, hoje) {
    if (!vivo(clube)) return [];
    var cancel = valida(clube.cancelado_em) ? clube.cancelado_em : '';
    if (!bool(clube.ativo) && !cancel) return [];
    var limite = cancel && cancel < hoje ? cancel : hoje;
    var dia = Math.min(28, Math.max(1, num(clube.dia) || 1));
    var ini = valida(clube.inicio) ? clube.inicio : hoje;
    var ref = valida(clube.assinado_em) ? clube.assinado_em : ini;
    var refMes = +ref.slice(0, 4) * 12 + (+ref.slice(5, 7) - 1);
    var pct = num(clube.bonus_pct), cada = Math.max(1, Math.floor(num(clube.bonus_cada) || 1));
    var ancora = cicloClube(clube, cada);
    var y = +ini.slice(0, 4), m = +ini.slice(5, 7), out = [], guard = 0;
    while (guard++ < 240) {
      var data = y + '-' + pad(m) + '-' + pad(dia);
      if (data > limite) break;
      if (data >= ini) {
        var plano = planoDoMes(clube, y + '-' + pad(m)), base = num(plano.pts_mes), k = y * 12 + (m - 1) - refMes + 1, bonus = 0, off = y * 12 + (m - 1) - ancora;
        if (pct > 0 && off >= 0 && off % cada === 0 && (!valida(clube.bonus_ate) || data <= clube.bonus_ate)) bonus = Math.floor(base * pct / 100);
        out.push({ id: 'clb_' + clube.id + '_' + y + pad(m), data: data, pontos: base + bonus, base: base, bonus: bonus, mes: k, valor: num(plano.valor_mes), plano: plano.nome || '' });
      }
      m++; if (m > 12) { m = 1; y++; }
    }
    return out;
  }
  /* Planos de um clube (upgrade/downgrade). planos = JSON [{desde:'AAAA-MM', pts_mes, valor_mes, nome}].
     Cada mês usa o último plano que começou até ele; sem histórico vale o plano atual do clube. */
  function planosDoClube(clube) {
    var l = clube && clube.planos; if (typeof l === 'string') { try { l = JSON.parse(l || '[]'); } catch (e) { l = []; } }
    return (Array.isArray(l) ? l : []).filter(function (p) { return p && /^\d{4}-\d{2}$/.test(p.desde); }).sort(function (a, b) { return a.desde < b.desde ? -1 : 1; });
  }
  function planoDoMes(clube, ym) {
    var atual = { desde: '', pts_mes: clube.pts_mes, valor_mes: clube.valor_mes, nome: clube.nome };
    var l = planosDoClube(clube), escolhido = null;
    l.forEach(function (p) { if (p.desde <= ym) escolhido = p; });
    if (!escolhido) return l.length ? l[0] : atual;
    return escolhido;
  }
  /* Muda o plano a partir de um mês, guardando o histórico. Devolve os campos novos do clube. */
  function mudarPlano(clube, desde, novo) {
    var l = planosDoClube(clube);
    if (!l.length) l.push({ desde: String(clube.inicio || clube.assinado_em || desde).slice(0, 7), pts_mes: num(clube.pts_mes), valor_mes: num(clube.valor_mes), nome: clube.nome || '' });
    l = l.filter(function (p) { return p.desde < desde; });
    l.push({ desde: desde, pts_mes: num(novo.pts_mes), valor_mes: num(novo.valor_mes), nome: novo.nome || clube.nome || '' });
    var atual = l[l.length - 1];
    return { planos: JSON.stringify(l), pts_mes: atual.pts_mes, valor_mes: atual.valor_mes || '', nome: atual.nome };
  }

  /* Tempo de clube: desde a assinatura até hoje (ou o cancelamento) e quando pode voltar com promoção de retorno. */
  function tempoClube(clube, hoje) {
    hoje = hoje || hojeISO();
    var ini = valida(clube.assinado_em) ? clube.assinado_em : (valida(clube.inicio) ? clube.inicio : '');
    var cancel = valida(clube.cancelado_em) ? clube.cancelado_em : '';
    var fim = cancel && cancel < hoje ? cancel : hoje;
    var meses = 0;
    if (ini && ini <= fim) { meses = (+fim.slice(0, 4) - +ini.slice(0, 4)) * 12 + (+fim.slice(5, 7) - +ini.slice(5, 7)); if (+fim.slice(8, 10) < +ini.slice(8, 10)) meses--; meses = Math.max(0, meses); }
    var a = Math.floor(meses / 12), r = meses % 12;
    var texto = !ini ? '' : (a ? a + (a === 1 ? ' ano' : ' anos') : '') + (a && r ? ' e ' : '') + (r || !a ? r + (r === 1 ? ' mês' : ' meses') : '');
    var volta = cancel ? addMeses(cancel, num(clube.volta_meses) || 12) : '';
    return { inicio: ini, fim: fim, cancelado: cancel, meses: meses, texto: texto, voltaEm: volta, podeVoltar: !!volta && volta <= hoje };
  }

  /* Custo do milheiro nos últimos 12 meses. Saldo inicial e transferências (parte sem bônus) não contam como pontos ganhos. */
  function custoMilheiro(db, hoje, filtroMembro) {
    hoje = hoje || hojeISO();
    var ini = addMeses(hoje, -12);
    var contas = indexar(db.contas);
    var anuidades = 0, clubes = 0, compras = 0, pontos = 0, detalhe = [];
    // leva 9.7: anuidade entra mês a mês (1/12 do valor pago naquele mês), só nos meses em que o cartão existiu e já era acompanhado no app
    var movsVivos = (db.movimentos || []).filter(vivo), cortes = cortesSaldoInicial(movsVivos);
    var inicioApp = {};   // por pessoa: o primeiro saldo inicial (início do acompanhamento)
    Object.keys(cortes).forEach(function (cid) { var ct = contas[cid]; if (ct && (!inicioApp[ct.membro_id] || cortes[cid] < inicioApp[ct.membro_id])) inicioApp[ct.membro_id] = cortes[cid]; });
    (db.cartoes || []).filter(vivo).forEach(function (c) {
      if (filtroMembro && c.membro_id !== filtroMembro) return;
      var de = [ini, valida(c.anuidade_inicio) ? c.anuidade_inicio : '', inicioApp[c.membro_id] || ''].filter(Boolean).sort().pop();
      var ate = valida(c.cancelado_em) && c.cancelado_em < hoje ? c.cancelado_em : hoje;
      var valor = 0, meses = 0;
      // do mês mais recente para trás, no máximo 12 meses
      var isentos = 0, semGasto = 0;
      for (var m = ate.slice(0, 7); m >= de.slice(0, 7) && meses < 12; m = addMeses(m + '-01', -1).slice(0, 7)) {
        if (c.anuidade_tipo === 'meta') { var am = anuidadeDoMes(c, m); valor += am.valor; if (am.desconto >= 100) isentos++; if (!am.informado) semGasto++; }
        else valor += anuidadeEfetiva(c, m === de.slice(0, 7) ? de : m + '-01') / 12;
        meses++;
      }
      valor = Math.round(valor * 100) / 100;
      anuidades += valor;
      if (num(c.anuidade) || num(c.anuidade_mensal)) detalhe.push({ id: c.id, nome: c.nome, meses: meses, valor: valor, mensal: c.anuidade_tipo === 'meta' ? parcelaAnuidade(c) : Math.round(anuidadeEfetiva(c, hoje) / 12 * 100) / 100,
        meta: c.anuidade_tipo === 'meta', isentos: isentos, semGasto: semGasto, cancelado: valida(c.cancelado_em) && c.cancelado_em <= hoje });
    });
    semAntigos(movsVivos).forEach(function (m) {
      var c = contas[m.conta_id]; if (!c) return;
      if (m.data < ini || m.data > hoje || m.tipo !== 'credito') return;
      var parteOutro = parteMov(m), pct = num(m.pontos) > 0 ? parteOutro / num(m.pontos) : 0, fator = 1;
      if (filtroMembro) {
        if (c.membro_id === filtroMembro) fator = 1 - pct;
        else if (m.divide_com === filtroMembro) fator = pct;
        else return;
      }
      var ptsAqui = !filtroMembro ? num(m.pontos) : (c.membro_id === filtroMembro ? num(m.pontos) - parteOutro : parteOutro);
      if (m.origem !== 'transferencia') pontos += ptsAqui;
      if (m.origem === 'clube') clubes += num(m.valor_pago) * fator; else compras += num(m.valor_pago) * fator;
    });
    var total = anuidades + clubes + compras;
    return { inicio: ini, anuidades: Math.round(anuidades * 100) / 100, cartoes: detalhe, clubes: clubes, compras: compras, total: total, pontos: pontos, porMilheiro: pontos > 0 ? total / (pontos / 1000) : null };
  }

  /* Transferência: o que sai, o que chega e o bônus. */
  function calcularTransferencia(pontos, proporcao, bonusPct) {
    var p = num(proporcao) > 0 ? num(proporcao) : 1, q = Math.max(0, Math.floor(num(pontos)));
    var base = Math.floor(q * p + 1e-6), bonus = Math.floor(base * num(bonusPct) / 100 + 1e-6);
    return { sai: q, base: base, bonus: bonus, total: base + bonus };
  }


  // =====================================================================
  // LEVA 4 — compras bonificadas, pagamento com pontos
  // =====================================================================
  /* Quanto valeu cada 1.000 pontos usados para pagar parte de uma reserva (na moeda da reserva). */
  function valorDoMilheiroUsado(reserva) {
    var p = num(reserva.pts_usados), v = num(reserva.valor_pontos);
    return p > 0 && v > 0 ? v / p * 1000 : null;
  }
  var TOLERANCIA_COMPRA = 10;   // creditado até 10 pts abaixo do prometido não gera reclamação
  /* Prazo do crédito: "X dias depois da entrega" (regra da loja) ou data fixa. */
  function prazoCompra(c) {
    if (num(c.dias_credito) > 0) return valida(c.data_entrega) ? addDias(c.data_entrega, num(c.dias_credito)) : '';
    return valida(c.prazo) ? c.prazo : '';
  }
  /* pendente | aguardando_entrega | atrasada | creditada | a_menor | cancelada */
  /* Situação da compra.
     parcial: caiu só parte dos pontos, mas o prazo ainda não acabou — espera, não reclama.
     a_menor / atrasada: prazo passou → hora de reclamar.
     reclamada: já reclamou (protocolo) e está no prazo de solução; reclamacao_vencida: o prazo de solução passou sem resolver. */
  function situacaoCompra(c, hoje) {
    hoje = hoje || hojeISO();
    if (c.situacao === 'cancelada') return 'cancelada';
    var pz = prazoCompra(c), s;
    if (c.situacao === 'creditada') {
      var rec = c.pts_recebidos === '' || c.pts_recebidos == null ? null : num(c.pts_recebidos);
      if (!(rec !== null && rec < ptsCompra(c) - TOLERANCIA_COMPRA)) return 'creditada';
      s = pz && pz >= hoje ? 'parcial' : 'a_menor';
    } else if (num(c.dias_credito) > 0 && !valida(c.data_entrega)) return 'aguardando_entrega';
    else s = pz && pz < hoje ? 'atrasada' : 'pendente';
    if ((s === 'a_menor' || s === 'atrasada') && valida(c.rec_em)) return valida(c.rec_prazo) && c.rec_prazo < hoje ? 'reclamacao_vencida' : 'reclamada';
    return s;
  }
  function compraAberta(s) { return s === 'pendente' || s === 'atrasada' || s === 'aguardando_entrega' || s === 'parcial' || s === 'a_menor' || s === 'reclamada' || s === 'reclamacao_vencida'; }
  function precisaReclamar(c, hoje) { var s = situacaoCompra(c, hoje); return s === 'atrasada' || s === 'a_menor' || s === 'reclamacao_vencida'; }
  /* Pontos que ainda faltam cair (o prometido menos o que já caiu). */
  function faltaCompra(c) { var rec = c.situacao === 'creditada' ? num(c.pts_recebidos) : 0; return Math.max(0, ptsCompra(c) - rec); }
  /* Texto pronto de reclamação para o programa (atraso ou crédito a menor). */
  function reclamacaoCompra(c, ctx) {
    ctx = ctx || {};
    var hoje = ctx.hoje || hojeISO(), s = situacaoCompra(c, hoje), prog = ctx.programa || 'programa', loja = c.loja || 'loja parceira';
    var prometido = ptsCompra(c), rec = num(c.pts_recebidos), falta = Math.max(0, prometido - rec), pz = prazoCompra(c);
    var f = function (n) { return fmtPts(n); };
    var real = function (v) { return 'R$ ' + Number(num(v)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
    var menor = c.situacao === 'creditada';
    var assunto = (valida(c.rec_em) ? 'Reclamação não resolvida' + (c.rec_protocolo ? ' (protocolo ' + c.rec_protocolo + ')' : '') + ' — ' : '') + (menor ? 'Pontos creditados a menor' : 'Pontos não creditados') + ' — compra na ' + loja + (c.pedido ? ' (pedido ' + c.pedido + ')' : '');
    var l = ['Olá, equipe ' + prog + '.', '',
      'Fiz uma compra na loja parceira ' + loja + ' pela parceria do programa ' + prog + (num(c.pts_por_real) ? ', com a oferta de ' + String(num(c.pts_por_real)).replace('.', ',') + ' pontos por real gasto' : '') + '. ' +
      (menor ? 'Os pontos foram creditados, mas em quantidade menor do que a prometida.' : 'O prazo informado para o crédito já passou e os pontos não foram creditados.'), '',
      'Dados da compra:'];
    if (c.pedido) l.push('• Número do pedido: ' + c.pedido);
    l.push('• Data da compra: ' + dataBR(c.data));
    if (valida(c.data_entrega)) l.push('• Data da entrega: ' + dataBR(c.data_entrega));
    l.push('• Valor da compra: ' + real(c.valor));
    l.push('• Pontos prometidos: ' + f(prometido));
    if (pz) l.push('• Prazo para o crédito: ' + dataBR(pz) + (num(c.dias_credito) ? ' (' + num(c.dias_credito) + ' dias após a entrega)' : ''));
    if (menor) { l.push('• Pontos creditados: ' + f(rec) + (ctx.dataCredito ? ' em ' + dataBR(ctx.dataCredito) : '')); l.push('• Diferença a creditar: ' + f(falta) + ' pontos'); }
    else l.push('• Situação em ' + dataBR(hoje) + ': nenhum ponto creditado');
    if (valida(c.rec_em)) {
      l.push('', 'Já fiz esta reclamação em ' + dataBR(c.rec_em) + (c.rec_protocolo ? ', protocolo ' + c.rec_protocolo : '') + (valida(c.rec_prazo) ? ', com prazo de solução até ' + dataBR(c.rec_prazo) : '') + ', e o problema ' + (valida(c.rec_prazo) && c.rec_prazo < hoje ? 'não foi resolvido dentro desse prazo.' : 'ainda não foi resolvido.'));
    }
    l.push('', 'Peço, por gentileza, a verificação e o crédito ' + (menor ? 'dos ' + f(falta) + ' pontos restantes' : 'dos ' + f(prometido) + ' pontos') + ' na minha conta. ' +
      (ctx.anexo ? (String(ctx.anexo).indexOf(' , ') > 0 ? 'O comprovante da compra e os prints da oferta estão nestes links: ' : 'O comprovante da compra e o print da oferta estão neste link: ') + ctx.anexo : 'Posso enviar o comprovante da compra e o print da oferta, se necessário.'));
    l.push('', 'Fico no aguardo do retorno com o número de protocolo.', '', 'Atenciosamente,', ctx.titular || '');
    return { assunto: assunto, texto: l.join('\n').replace(/\n+$/, ''), situacao: s, falta: menor ? falta : prometido };
  }
  function ptsCompra(c) { return num(c.pts_previstos) || Math.floor(num(c.valor) * num(c.pts_por_real)); }

  /* Extrato de pontos por conta num período: saldo anterior, lançamentos com saldo corrente, totais e o que vence em seguida. */
  function extrato(db, filtro, hoje) {
    hoje = hoje || hojeISO(); filtro = filtro || {};
    var de = valida(filtro.de) ? filtro.de : '1900-01-01', ate = valida(filtro.ate) ? filtro.ate : hoje;
    var progs = indexar(db.programas), membros = indexar(db.membros), cfg = configObj(db.config), porConta = {};
    (db.movimentos || []).filter(vivo).forEach(function (m) { (porConta[m.conta_id] = porConta[m.conta_id] || []).push(m); });
    var contas = (db.contas || []).filter(vivo).filter(function (c) {
      return progs[c.programa_id] && membros[c.membro_id] && (!filtro.membro || c.membro_id === filtro.membro) && (!filtro.programa || c.programa_id === filtro.programa);
    }).map(function (c) {
      var movs = ordenarMovs(porConta[c.id] || []), anterior = 0, entradas = 0, saidas = 0, linhas = [];
      movs.forEach(function (m) {
        var v = Math.abs(num(m.pontos)) * sinal(m);
        if (m.data < de) { anterior += v; return; }
        if (m.data > ate) return;
        if (v >= 0) entradas += v; else saidas -= v;
        linhas.push({ data: m.data, tipo: m.tipo, origem: m.origem || '', descricao: m.descricao || '', pontos: Math.abs(num(m.pontos)), entrada: v >= 0 ? v : 0, saida: v < 0 ? -v : 0, saldo: 0, divide_com: m.divide_com || '', divide_pct: num(m.divide_pct), divide_pts: num(m.divide_pts), parte: parteMov(m), valor_pago: num(m.valor_pago) });
      });
      var corr = anterior; linhas.forEach(function (l) { corr += l.entrada - l.saida; l.saldo = corr; });
      var calc = conta((porConta[c.id] || []).filter(function (m) { return m.data <= ate; }), c, progs[c.programa_id], cfg, ate);
      var limite = addDias(ate, 90);
      var aVencer = calc.lotes.filter(function (l) { return l.venc && !l.vencido && l.venc <= limite; }).map(function (l) { return { venc: l.venc, pontos: l.restante }; });
      return { conta: c, programa: progs[c.programa_id], membro: membros[c.membro_id], anterior: anterior, entradas: entradas, saidas: saidas, final: corr, linhas: linhas, aVencer: aVencer, vencidos: calc.vencidos, protegido: calc.protegido };
    }).filter(function (x) { return x.linhas.length || x.anterior || x.final; });
    // leva 9.15: extrato de uma pessoa inclui a parte dela guardada na conta de outra (ex.: Acácio na Accor do Denilson) — para prestar contas
    if (filtro.membro && membros[filtro.membro]) (db.contas || []).filter(vivo).forEach(function (c) {
      if (c.membro_id === filtro.membro || !progs[c.programa_id] || (filtro.programa && c.programa_id !== filtro.programa)) return;
      var movs = ordenarMovs(porConta[c.id] || []).filter(function (m) { return m.divide_com === filtro.membro && parteMov(m); });
      if (!movs.length) return;
      var anterior = 0, entradas = 0, saidas = 0, linhas = [];
      movs.forEach(function (m) {
        var parte = parteMov(m), v = (m.tipo === 'credito' || m.tipo === 'saldo_inicial') ? parte : (m.tipo === 'debito' || m.tipo === 'expirou') ? -parte : 0;
        if (!v) return;
        if (m.data < de) { anterior += v; return; }
        if (m.data > ate) return;
        if (v >= 0) entradas += v; else saidas -= v;
        linhas.push({ data: m.data, tipo: m.tipo, origem: m.origem || '', descricao: m.descricao || '', pontos: Math.abs(num(m.pontos)), entrada: v >= 0 ? v : 0, saida: v < 0 ? -v : 0, saldo: 0,
          divide_com: '', total_lancamento: Math.abs(num(m.pontos)), parte: parte, valor_pago: m.valor_pago && num(m.pontos) ? num(m.valor_pago) * parte / num(m.pontos) : 0 });
      });
      var corr = anterior; linhas.forEach(function (l) { corr += l.entrada - l.saida; l.saldo = corr; });
      if (linhas.length || anterior || corr) contas.push({ conta: c, programa: progs[c.programa_id], membro: membros[filtro.membro], naContaDe: membros[c.membro_id], anterior: anterior, entradas: entradas, saidas: saidas, final: corr, linhas: linhas, aVencer: [], vencidos: 0, protegido: '' });
    });
    contas.sort(function (a, b) { return String(a.membro.nome).localeCompare(String(b.membro.nome)) || String(a.programa.nome).localeCompare(String(b.programa.nome)) || (a.naContaDe ? 1 : 0) - (b.naContaDe ? 1 : 0); });
    return { de: de, ate: ate, contas: contas, total: contas.reduce(function (s, x) { return s + x.final; }, 0), entradas: contas.reduce(function (s, x) { return s + x.entradas; }, 0), saidas: contas.reduce(function (s, x) { return s + x.saidas; }, 0) };
  }

  // =====================================================================
  // LEVA 5 — apoio à leitura pela IA
  // =====================================================================
  function semAcento(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  /* Acha o programa cadastrado que corresponde ao nome lido pela IA (ex.: "Accor Live Limitless" → Accor ALL). */
  function casarPrograma(nome, programas) {
    var n = semAcento(nome); if (!n) return null;
    var lista = (programas || []).filter(vivo), melhor = null, nota = 0;
    lista.forEach(function (p) {
      var cands = [p.nome, p.empresa, p.codigo, String(p.site || '').split('.')[0]].map(semAcento).filter(Boolean), s = 0;
      cands.forEach(function (c) {
        if (c === n) s = Math.max(s, 100);
        else if (c.length >= 4 && n.length >= 4 && (n.indexOf(c) >= 0 || c.indexOf(n) >= 0)) s = Math.max(s, 60 + Math.min(c.length, n.length));
        else {
          var pal = c.split(' ').filter(function (w) { return w.length > 2 && n.split(' ').indexOf(w) >= 0; }); if (pal.length) s = Math.max(s, 30 + pal.length * 10);
          var dentro = n.split(' ').filter(function (w) { return w.length >= 4 && c.indexOf(w) >= 0; }); if (dentro.length) s = Math.max(s, 45 + dentro.length * 5);   // "Azul Fidelidade" → "TudoAzul"
        }
      });
      if (s > nota) { nota = s; melhor = p; }
    });
    return nota >= 40 ? melhor : null;
  }
  /* Um lançamento lido no extrato já existe no app? (mesma conta, mesma data ±1 dia e mesmos pontos) */
  function jaLancado(movs, contaId, l) {
    var p = Math.abs(num(l.pontos)), sinalL = num(l.pontos) < 0 || l.tipo === 'debito' || l.tipo === 'expirou' ? -1 : 1;
    return (movs || []).some(function (m) {
      return vivo(m) && m.conta_id === contaId && Math.abs(num(m.pontos)) === p && sinal(m) === sinalL && valida(m.data) && valida(l.data) && Math.abs(diasEntre(m.data, l.data)) <= 1;
    });
  }

  /* Promoções de transferência encontradas pela IA → caminhos cadastrados.
     Em vigor: começou (ou sem início) e termina hoje ou depois. Atualiza bônus atual/validade e o melhor bônus dos últimos 12 meses. */
  /* Leva 9.18: prazo escrito no texto ("até 7 de dezembro", "até 20/12", "até dia 20") → AAAA-MM-DD. ref = data da matéria. */
  var MESES_PT = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
  function fimDoTexto(texto, ref) {
    var t = String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); ref = valida(ref) ? ref : hojeISO();
    var ry = Number(ref.slice(0, 4)), rm = Number(ref.slice(5, 7)), rd = Number(ref.slice(8, 10)), d, m, y, x;
    var monta = function (dd, mm, yy) {
      if (!(dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12)) return '';
      yy = yy ? (yy < 100 ? 2000 + yy : yy) : (mm < rm - 1 ? ry + 1 : ry);   // dezembro → janeiro vira o ano
      var iso = yy + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
      return valida(iso) ? iso : '';
    };
    var pre = '(?:ate|termina(?:m)?(?: em| no dia)?|encerra(?:m)?(?: em| no dia)?|validas? ate|valido ate|vale ate|prazo(?: final)?:?)\\s+(?:o\\s+)?(?:dia\\s+)?(?:[a-z\\-]+\\s*,?\\s*\\(?)?';
    if ((x = new RegExp(pre + '(\\d{1,2})\\s+de\\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*(?:\\s+de\\s+(\\d{4}))?').exec(t))) return monta(Number(x[1]), MESES_PT[x[2]], x[3] ? Number(x[3]) : 0);
    if ((x = new RegExp(pre + '(\\d{1,2})[\\/.](\\d{1,2})(?:[\\/.](\\d{2,4}))?').exec(t))) return monta(Number(x[1]), Number(x[2]), x[3] ? Number(x[3]) : 0);
    if ((x = new RegExp('(?:ate|termina em|encerra em)\\s+(?:o\\s+)?dia\\s+(\\d{1,2})\\b').exec(t))) { d = Number(x[1]); m = d >= rd ? rm : rm % 12 + 1; y = d >= rd || rm < 12 ? ry : ry + 1; return monta(d, m, y); }
    return '';
  }
  /* Leva 9.18: a mesma notícia publicada por vários sites. Compara as palavras importantes do título (e números/percentuais). */
  var PARADAS = ' a o as os de da do das dos e em no na nos nas por para com sem um uma que se ao aos the of to in on for and with by at from is are is up ate ja mais ou seu sua seus suas pelo pela '.split(' ').reduce(function (o, w) { if (w) o[w] = 1; return o; }, {});
  function palavrasNoticia(x) {
    return String((x && x.titulo) || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%\s]/g, ' ').split(/\s+/)
      .filter(function (w) { return w && !PARADAS[w] && (w.length > 2 || /\d/.test(w)); });
  }
  function mesmaNoticia(a, b) {
    if (!a || !b) return false;
    if (a.fonte && b.fonte && a.fonte === b.fonte) return true;
    var pa = palavrasNoticia(a), pb = palavrasNoticia(b); if (pa.length < 3 || pb.length < 3) return false;
    var A = {}, comum = 0; pa.forEach(function (w) { A[w] = 1; }); var B = {}; pb.forEach(function (w) { if (!B[w]) { B[w] = 1; if (A[w]) comum++; } });
    var nums = function (l) { return l.filter(function (w) { return /\d/.test(w); }).sort().join(','); };
    var na = nums(pa), nb = nums(pb); if (na && nb && na !== nb) return false;   // 5 mil pts ≠ 10 mil pts
    var uniao = Object.keys(A).length + Object.keys(B).length - comum;
    var dias = valida(a.data) && valida(b.data) ? Math.abs(diasEntre(a.data, b.data)) : 0;
    return dias <= 5 && (comum / uniao >= 0.5 || (comum >= 4 && comum / Math.min(Object.keys(A).length, Object.keys(B).length) >= 0.75));
  }
  /* junta as repetidas: fica a primeira (mais nova/da lista), e as outras viram "também em" */
  function juntarNoticias(lista) {
    var out = [];
    (lista || []).forEach(function (x) {
      var igual = out.find(function (y) { return mesmaNoticia(y, x); });
      if (!igual) { out.push(Object.assign({}, x)); return; }
      var tb = igual.tambem_em || [];
      if (x.fonte_nome && x.fonte_nome !== igual.fonte_nome && tb.indexOf(x.fonte_nome) < 0) tb.push(x.fonte_nome);
      igual.tambem_em = tb.slice(0, 5);
      if (!igual.validade && x.validade) igual.validade = x.validade;
      if ((!igual.programas || !igual.programas.length) && x.programas) igual.programas = x.programas;
    });
    return out;
  }
  /* Leva 9.19: oferta fora da curva ("imperdível") → motivo curto, ou '' se não é.
     Ex.: 5 mil pontos extras por uma reserva; transferência com 100%+ de bônus; compra de pontos pela metade; resgate valendo o dobro do seu custo. */
  function numeroPontos(t) {   // "5.000 pontos", "5 mil pontos", "10k miles" → maior número de pontos citado como bônus
    var maior = 0, re = /(\d{1,3}(?:[.\s]\d{3})+|\d+(?:[.,]\d+)?\s*(?:mil|k)|\d{4,6})\s*(?:pontos|pts|milhas|miles|points)/g, m;
    while ((m = re.exec(t))) {
      var v = m[1].replace(/\s/g, ''), n = /mil|k/.test(v) ? parseFloat(v.replace(',', '.')) * 1000 : Number(v.replace(/[.\s]/g, ''));
      if (n > maior) maior = n;
    }
    return maior;
  }
  function ehImperdivel(x, custo, usd) {
    if (!x || (x.validade && x.validade < hojeISO())) return '';
    var t = (String(x.titulo || '') + ' ' + String(x.resumo || '')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (x.imperdivel === true || x.imperdivel === 'true') return x.imperdivel_motivo || 'oferta fora da curva';
    var pct = num(x.bonus_pct), m;
    if (!pct && (m = /(\d{2,3})\s*%\s*(?:de\s*)?(?:bonus|extras?|a mais)/.exec(t))) pct = Number(m[1]);
    if (x.tipo === 'transferencia' && pct >= 100) return pct + '% de bônus na transferência';
    if (/compr(?:a|ar)\s+(?:de\s+)?(?:pontos|milhas)/.test(t) && (pct >= 100 || /(?:50|60|70)\s*%\s*(?:de\s*)?desconto|metade do preco/.test(t))) return 'compra de pontos muito barata';
    var extra = numeroPontos(t);
    if (extra >= 5000 && /(bonus|extras?|ganh|gratis|de presente|a mais)/.test(t) && /(reserva|estadia|diaria|hospedagem|cadastr|compra|voo|viagem|cart[ao]|assinatura)/.test(t)) return fmtMil(extra) + ' pontos extras numa ação só';
    if (x.pontos && (x.valor_reais || (x.valor_usd && usd))) {
      var mil = (num(x.valor_reais) || num(x.valor_usd) * usd) / num(x.pontos) * 1000;
      if (mil >= 40 && (!custo || mil >= custo * 2)) return 'resgate valendo R$ ' + mil.toFixed(0) + ' por 1.000 pts';
    }
    if (x.tipo === 'status' && /\bmatch\b|desafio|challenge/.test(t) && /(diamante|platin|gold|ouro|black|elite)/.test(t)) return 'status alto por match/desafio';
    return '';
  }
  function fmtMil(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function promocoesParaRotas(promos, rotas, programas, hoje) {
    hoje = hoje || hojeISO();
    var ini12 = addMeses(hoje, -12), out = { vigentes: [], proximas: [], anteriores: [], atualizacoes: [] }, porRota = {};
    var rs = (rotas || []).filter(vivo);
    (promos || []).forEach(function (p) {
      var o = casarPrograma(p.origem, programas), d = casarPrograma(p.destino, programas);
      var rota = o && d ? rs.find(function (r) { return r.origem_id === o.id && r.destino_id === d.id; }) : null;
      var item = { promo: p, rota: rota || null, origem: o || null, destino: d || null };
      var inicio = valida(p.inicio) ? p.inicio : '', fim = valida(p.fim) ? p.fim : fimDoTexto([p.condicao, p.titulo].join(' '), inicio || hoje);
      if (fim && !valida(p.fim)) item.fimEstimado = fim;
      if (inicio && inicio > hoje) out.proximas.push(item);
      else if (fim && fim >= hoje) out.vigentes.push(item);
      else if (!fim && inicio && diasEntre(inicio, hoje) <= 7) out.vigentes.push(item);   // sem data de fim, começou nesta semana
      else if ((fim || inicio) && (fim || inicio) >= ini12) out.anteriores.push(item);
      else return;
      if (rota) (porRota[rota.id] = porRota[rota.id] || { rota: rota, itens: [] }).itens.push(item);
    });
    Object.keys(porRota).forEach(function (id) {
      var g = porRota[id], r = g.rota, mud = {};
      var melhor = g.itens.reduce(function (m, x) { return Math.max(m, num(x.promo.bonus_pct)); }, 0);
      if (melhor > num(r.bonus_max)) mud.bonus_max = melhor;
      var vig = g.itens.filter(function (x) { return out.vigentes.indexOf(x) >= 0; }).sort(function (a, b) { return num(b.promo.bonus_pct) - num(a.promo.bonus_pct); })[0];
      if (vig) {
        var atual = bonusRota(r, 'atual', hoje), fim = valida(vig.promo.fim) ? vig.promo.fim : vig.fimEstimado || addDias(hoje, 3);
        if (num(vig.promo.bonus_pct) !== atual || (r.bonus_ate || '') !== fim) { mud.bonus_atual = num(vig.promo.bonus_pct); mud.bonus_ate = fim; }
      }
      if (Object.keys(mud).length) out.atualizacoes.push({ rota: r, mudancas: mud });
    });
    var ord = function (a, b) { return num(b.promo.bonus_pct) - num(a.promo.bonus_pct); };
    out.vigentes.sort(ord); out.proximas.sort(function (a, b) { return a.promo.inicio < b.promo.inicio ? -1 : 1; });
    out.anteriores.sort(function (a, b) { return (b.promo.fim || b.promo.inicio) < (a.promo.fim || a.promo.inicio) ? -1 : 1; });
    return out;
  }

  /* Dá para emitir? Saldo no programa, quanto chega com transferências (bônus em vigor) e quanto falta. */
  function viabilidadeEmissao(necessario, programaId, res, rotas, filtroMembro) {
    var proprio = 0;
    (res.contas || []).forEach(function (x) { if (x.programa.id === programaId && (!filtroMembro || x.membro.id === filtroMembro)) proprio += x.calc.saldo; });
    var pot = potencial(res, rotas, 'atual', filtroMembro).find(function (p) { return p.programa_id === programaId; });
    var total = Math.max(proprio, pot ? pot.total : 0);
    return { necessario: necessario, proprio: proprio, comTransferencias: total, falta: Math.max(0, necessario - total), daSoComSaldo: proprio >= necessario, da: total >= necessario,
      origens: pot ? pot.origens.filter(function (o) { return o.recebe > 0; }) : [] };
  }

  /* Voucher usado aos poucos (vale-compras): usos = JSON [{id, data, valor, descricao}]. */
  function usosVoucher(v) { var l = v && v.usos; if (typeof l === 'string') { try { l = JSON.parse(l || '[]'); } catch (e) { l = []; } } return Array.isArray(l) ? l : []; }
  function saldoVoucher(v) {
    var usos = usosVoucher(v).filter(function (u) { return num(u.valor) > 0; }).sort(function (a, b) { return a.data < b.data ? -1 : 1; });
    var usado = Math.round(usos.reduce(function (s, u) { return s + num(u.valor); }, 0) * 100) / 100, total = num(v.valor);
    return { total: total, usado: usado, saldo: Math.max(0, Math.round((total - usado) * 100) / 100), usos: usos };
  }

  /* Caminhos de transferência conhecidos no Brasil (paridade padrão, sem bônus) — conferidos em set–dez/2026
     nas páginas dos programas e em guias (Livelo, Esfera, Uau CAIXA, ALL Accor). [origem, destino, pontos enviados para 1 recebido]. */
  var CATALOGO_ROTAS = [
    ['Livelo', 'Azul Fidelidade', 1], ['Livelo', 'LATAM Pass', 1], ['Livelo', 'Smiles', 1], ['Livelo', 'ALL Accor', 3.5], ['Livelo', 'MileagePlus', 4],
    ['Livelo', 'Iberia Plus', 3.5], ['Livelo', 'British Airways Club', 3.5], ['Livelo', 'Flying Blue', 3.5], ['Livelo', 'ConnectMiles', 3], ['Livelo', 'Aeromexico Rewards', 3.5], ['Livelo', 'Etihad Guest', 4.5],
    ['Esfera', 'Azul Fidelidade', 1], ['Esfera', 'LATAM Pass', 1], ['Esfera', 'Smiles', 1], ['Esfera', 'TAP Miles&Go', 2.7], ['Esfera', 'ALL Accor', 3.5],
    ['Esfera', 'Iberia Plus', 2], ['Esfera', 'Flying Blue', 3.5], ['Esfera', 'ConnectMiles', 3], ['Esfera', 'Aeromexico Rewards', 3.5], ['Esfera', 'Turkish Miles&Smiles', 4.5],
    ['Uau Caixa', 'Azul Fidelidade', 1], ['Uau Caixa', 'LATAM Pass', 1], ['Uau Caixa', 'Smiles', 1], ['Uau Caixa', 'TAP Miles&Go', 2],
    ['ALL Accor', 'Azul Fidelidade', 2], ['ALL Accor', 'Smiles', 2], ['ALL Accor', 'TAP Miles&Go', 2], ['ALL Accor', 'MileagePlus', 2], ['ALL Accor', 'Qatar Privilege Club', 2000 / 1500],
    ['ALL Accor', 'Flying Blue', 1], ['ALL Accor', 'Emirates Skywards', 2], ['ALL Accor', 'Iberia Plus', 2],
    ['Azul Fidelidade', 'ALL Accor', 11.25], ['Smiles', 'ALL Accor', 8], ['LATAM Pass', 'ALL Accor', 6], ['Qatar Privilege Club', 'ALL Accor', 3.5]
  ];
  /* Como cada programa do catálogo pode estar cadastrado no app (nome ou companhia). */
  var APELIDOS_CATALOGO = {
    'Livelo': ['livelo'], 'Esfera': ['esfera'], 'Uau Caixa': ['uau', 'uau caixa', 'caixa'], 'Azul Fidelidade': ['azul fidelidade', 'tudoazul', 'tudo azul', 'azul'],
    'LATAM Pass': ['latam pass', 'latam'], 'Smiles': ['smiles'], 'ALL Accor': ['accor all', 'all accor', 'accor', 'accor live limitless', 'all'],
    'MileagePlus': ['mileageplus', 'mileage plus', 'united'], 'Qatar Privilege Club': ['qatar', 'qatar airways', 'privilege club', 'qatar privilege club'],
    'TAP Miles&Go': ['tap miles go', 'tap milesgo', 'miles go', 'tap'], 'Iberia Plus': ['iberia', 'iberia plus', 'iberia club'], 'British Airways Club': ['british airways', 'executive club', 'british airways club'],
    'Flying Blue': ['flying blue', 'air france klm'], 'ConnectMiles': ['connectmiles', 'copa'], 'Aeromexico Rewards': ['aeromexico', 'club premier'], 'Etihad Guest': ['etihad'],
    'Turkish Miles&Smiles': ['turkish', 'miles smiles'], 'Emirates Skywards': ['emirates', 'skywards']
  };
  function programaDoCatalogo(nome, programas) {
    var al = APELIDOS_CATALOGO[nome] || [semAcento(nome)];
    var ps = (programas || []).filter(vivo);
    for (var i = 0; i < ps.length; i++) {
      var n = semAcento(ps[i].nome), e = semAcento(ps[i].empresa).split(' ')[0] === '' ? '' : semAcento(ps[i].empresa);
      if (al.indexOf(n) >= 0 || al.some(function (a) { return a.length >= 5 && (n.indexOf(a) >= 0 || (e && e.split(' ').slice(0, 2).join(' ') === a)); })) return ps[i];
    }
    for (var j = 0; j < ps.length; j++) { var em = semAcento(ps[j].empresa); if (em && al.indexOf(em) >= 0) return ps[j]; }
    return null;
  }
  /* Caminhos do catálogo entre programas que você tem cadastrados e que ainda não existem no app. */
  function rotasSugeridas(programas, rotas) {
    var rs = (rotas || []).filter(vivo), out = [], vistos = {};
    CATALOGO_ROTAS.forEach(function (c) {
      var o = programaDoCatalogo(c[0], programas), d = programaDoCatalogo(c[1], programas);
      if (!o || !d || o.id === d.id) return;
      var k = o.id + '>' + d.id; if (vistos[k]) return; vistos[k] = 1;
      var existe = rs.some(function (r) { return r.origem_id === o.id && r.destino_id === d.id; });
      out.push({ origem: o, destino: d, envia: c[2], proporcao: Math.round(1 / c[2] * 1e10) / 1e10, existe: existe });
    });
    return out;
  }
  /* 3,5 : 1 (envia 3,5 para receber 1) ou 1 : 1 */
  function fmtProporcao(p) { p = num(p) || 1; var br = function (n) { return String(Math.round(n * 100) / 100).replace('.', ','); }; return p >= 1 ? '1 : ' + br(p) : br(1 / p) + ' : 1'; }

  // =====================================================================
  // LEVA 7 — metas de viagem e qual cartão usar
  // =====================================================================
  /* Meta: { pontos (total necessário), programa_id, membro_id }. Com bônus em vigor e sem bônus — se só a promoção fecha a conta, avisa. */
  function progressoMeta(meta, res, rotas, hoje) {
    var alvo = Math.max(0, num(meta.pontos)), f = meta.membro_id || '';
    var v = viabilidadeEmissao(alvo, meta.programa_id, res, rotas, f);
    var semBonus = potencial(res, rotas, 'nenhum', f).find(function (p) { return p.programa_id === meta.programa_id; });
    var totalSem = Math.max(v.proprio, semBonus ? semBonus.total : 0);
    var pct = alvo ? Math.min(100, Math.round(v.comTransferencias / alvo * 100)) : 0;
    var dias = valida(meta.data_alvo) ? diasEntre(hoje || hojeISO(), meta.data_alvo) : null;
    return { alvo: alvo, proprio: v.proprio, comTransferencias: v.comTransferencias, semBonus: totalSem, falta: v.falta, pct: pct, pctSaldo: alvo ? Math.min(100, Math.round(v.proprio / alvo * 100)) : 0,
      da: v.da, daSoComSaldo: v.daSoComSaldo, promoFecha: v.da && totalSem < alvo, dias: dias, origens: v.origens };
  }
  /* Leva 11.8: pontuação do cartão por programa — compras nacionais, internacionais e na parceira (ex.: Horizon:
     MileagePlus 0,5 / 1 / 1 na United + Marriott 1 / 2 / 2 na Marriott). Campo "pontuacao" (JSON); sem ele, usa programa_id + pts_por_dolar. */
  function pontuacaoCartao(c) {
    var l = [];
    try { l = typeof c.pontuacao === 'string' ? (c.pontuacao ? JSON.parse(c.pontuacao) : []) : (c.pontuacao || []); } catch (e) { l = []; }
    l = (Array.isArray(l) ? l : []).map(function (x) { return { programa_id: String(x.programa_id || ''), nac: num(x.nac), int: num(x.int), parceiro: String(x.parceiro || ''), par: num(x.par) }; })
      .filter(function (x) { return x.nac > 0 || x.int > 0 || x.par > 0; });
    if (!l.length && num(c.pts_por_dolar) > 0) l = [{ programa_id: c.programa_id || '', nac: num(c.pts_por_dolar), int: 0, parceiro: '', par: 0 }];
    return l;
  }
  /* tipo: 'nacional' | 'internacional' | 'parceiro'. Sem taxa internacional, vale a nacional; sem taxa na parceira, vale a internacional. */
  function taxaPontuacao(x, tipo) {
    if (tipo === 'parceiro') return x.par || x.int || x.nac;
    if (tipo === 'internacional') return x.int || x.nac;
    return x.nac;
  }
  function pontosCompra(c, usd, tipo) {
    return pontuacaoCartao(c).map(function (x) { var t = taxaPontuacao(x, tipo); return { programa_id: x.programa_id, taxa: t, parceiro: x.parceiro, pontos: Math.floor(num(usd) * t + 1e-6) }; })
      .filter(function (x) { return x.taxa > 0; });
  }
  /* Qual cartão rende mais numa compra: pontos = valor em US$ × pontos por dólar (somando os programas do cartão). */
  function melhorCartao(cartoes, valorBRL, cotacaoUSD, membroId, tipo) {
    var usd = num(valorBRL) / (num(cotacaoUSD) > 0 ? num(cotacaoUSD) : 5.5);
    return (cartoes || []).filter(vivo).filter(function (c) {
      return pontuacaoCartao(c).length && (!membroId || c.membro_id === membroId || String(c.adicionais || '').split(',').indexOf(membroId) >= 0);
    }).map(function (c) {
      var pp = pontosCompra(c, usd, tipo || 'nacional');
      return { cartao: c, porPrograma: pp, pontos: pp.reduce(function (t, x) { return t + x.pontos; }, 0), programa_id: (pp[0] || {}).programa_id || c.programa_id || '' };
    }).filter(function (x) { return x.porPrograma.length; }).sort(function (a, b) { return b.pontos - a.pontos; });
  }

  /* Benefícios periódicos do clube (ex.: ALL Signature — Experiência Absolute a cada 4 meses, níveis 1→2→3, vale 12 meses).
     clube: ben_nome, ben_cada (meses), ben_validade (meses), ben_niveis (0 = sem níveis), ben_usos (JSON {id: {usado_em, obs}}). */
  function beneficiosClube(clube, hoje) {
    hoje = hoje || hojeISO();
    var cada = Math.floor(num(clube.ben_cada)), val = Math.floor(num(clube.ben_validade)) || 12, niv = Math.floor(num(clube.ben_niveis));
    var ini = valida(clube.assinado_em) ? clube.assinado_em : (valida(clube.inicio) ? clube.inicio : '');
    if (!clube.ben_nome || cada < 1 || !ini) return [];
    var fim = valida(clube.cancelado_em) && clube.cancelado_em < hoje ? clube.cancelado_em : hoje;
    var usos = clube.ben_usos; if (typeof usos === 'string') { try { usos = JSON.parse(usos || '{}'); } catch (e) { usos = {}; } } usos = usos || {};
    var out = [];
    // libera no mesmo dia do crédito do clube (junto com o bônus); sem dia informado, usa o dia da assinatura
    var diaLib = num(clube.dia) ? Math.min(28, Math.max(1, Math.floor(num(clube.dia)))) : +ini.slice(8, 10);
    var ancora = cicloClube(Object.assign({}, clube, { assinado_em: ini }), cada);
    var libDe = function (k) { return diaNoMes(mesDeIdx(ancora + (k - 1) * cada), diaLib); };
    for (var k = 1; k <= 60; k++) {
      var lib = libDe(k); if (lib > fim) break;
      var id = 'ben_' + clube.id + '_' + lib.slice(0, 7).replace('-', ''), u = usos[id] || null, vence = addMeses(lib, val);
      var cancelado = valida(clube.cancelado_em) && clube.cancelado_em <= hoje;
      // agendada: conta como usada; dá para desistir sem perder até 7 dias após agendar E até 72 h antes da data (termos ALL Signature)
      var dataExp = u && valida(u.data_exp) ? u.data_exp : '', agend = u && valida(u.agendado_em) ? u.agendado_em : (u ? u.usado_em : '');
      var desistir = dataExp && agend ? [addDias(agend, 7), addDias(dataExp, -3)].sort()[0] : '';
      out.push({ id: id, n: k, nivel: niv > 0 ? Math.min(k, niv) : 0, nome: clube.ben_nome, liberado: lib, vence: vence, usado: !!u, usado_em: u ? (dataExp || u.usado_em || '') : '', agendado_em: agend || '', data_exp: dataExp, obs: u ? u.obs || '' : '',
        desistir_ate: desistir, pode_desistir: !!desistir && hoje <= desistir,
        situacao: u ? (dataExp && dataExp >= hoje ? 'agendado' : 'usado') : (vence < hoje || cancelado) ? 'perdido' : 'disponivel', dias: diasEntre(hoje, vence) });
    }
    var prox = libDe(out.length + 1);
    out.proximo = !valida(clube.cancelado_em) ? { liberado: prox, nivel: niv > 0 ? Math.min(out.length + 1, niv) : 0 } : null;
    return out;
  }

  function indexar(lista) { var o = {}; (lista || []).filter(vivo).forEach(function (r) { o[r.id] = r; }); return o; }
  function configObj(rows) { var o = {}; (rows || []).filter(vivo).forEach(function (r) { o[r.id] = r.valor; }); return o; }

  function fmtPts(n) {
    n = Math.round(num(n));
    var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (n < 0 ? '−' : '') + s;
  }


  /* Leva 9: oportunidades para um plano de viagem guardado.
     plano: { palavras: "China, Pequim, Xangai", resultado: {alternativas:[{programa}]}, award: {em, itens:[{data, programa, cabine, milhas, ...}]}, milhas_max }
     ctx: { noticias: [{titulo, resumo, data, fonte, tipo}], promocoes: linhas da tabela, programas, hoje } */
  function palavrasPlano(plano) {
    return String(plano && plano.palavras || '').split(/[,;\n]+/).map(function (x) { return semAcento(x); }).filter(function (x) { return x.length >= 3; });
  }
  function jsonSeguro(v, padrao) { if (v && typeof v === 'object') return v; try { return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function oportunidadesPlano(plano, ctx) {
    ctx = ctx || {}; var hoje = ctx.hoje || hojeISO();
    var pal = palavrasPlano(plano), res = jsonSeguro(plano && plano.resultado, {}) || {};
    var progs = (ctx.programas || []).filter(vivo), idsPlano = {};
    (res.alternativas || []).forEach(function (a) { var p = casarPrograma(a.programa, progs); if (p) idsPlano[p.id] = p.nome; });
    var noticias = pal.length ? (ctx.noticias || []).filter(function (n) {
      if (n.data && diasEntre(n.data, hoje) > 30) return false;
      if (n.validade && valida(n.validade) && n.validade < hoje) return false;
      var t = ' ' + semAcento((n.titulo || '') + ' ' + (n.resumo || '')) + ' ';
      return pal.some(function (w) { return t.indexOf(' ' + w) >= 0; });
    }).slice(0, 6) : [];
    var promocoes = (ctx.promocoes || []).filter(function (p) {
      if (!vivo(p) || !(num(p.bonus_pct) > 0)) return false;
      if (p.fim && p.fim < hoje) return false;
      if (p.inicio && p.inicio > addDias(hoje, 15)) return false;
      if (!p.fim && p.encontrada_em && diasEntre(p.encontrada_em, hoje) > 20) return false;
      return !!idsPlano[p.destino_id] || (!p.destino_id && Object.keys(idsPlano).some(function (id) { return semAcento(p.destino).indexOf(semAcento(idsPlano[id])) >= 0; }));
    }).slice(0, 6);
    var aw = jsonSeguro(plano && plano.award, null), max = num(plano && plano.milhas_max);
    var awards = aw && aw.itens ? aw.itens.filter(function (x) { return x.data >= hoje && (!max || num(x.milhas) <= max); })
      .sort(function (a, b) { return num(a.milhas) - num(b.milhas) || (a.data < b.data ? -1 : 1); }).slice(0, 8) : [];
    return { noticias: noticias, promocoes: promocoes, awards: awards, award_em: aw ? aw.em || '' : '', total: noticias.length + promocoes.length + awards.length };
  }

  return {
    hojeISO: hojeISO, addMeses: addMeses, addDias: addDias, diasEntre: diasEntre, dataBR: dataBR, valida: valida,
    oportunidadesPlano: oportunidadesPlano, palavrasPlano: palavrasPlano, cicloClube: cicloClube, anuidadeEfetiva: anuidadeEfetiva, anuidadeDoMes: anuidadeDoMes, faixasAnuidade: faixasAnuidade, gastosCartao: gastosCartao, parcelaAnuidade: parcelaAnuidade, cortesSaldoInicial: cortesSaldoInicial, antesDoSaldoInicial: antesDoSaldoInicial, regra: regra, explicar: explicar, vencDataFixa: vencDataFixa, mmdd: mmdd, conta: conta, resumo: resumo, vencimentos: vencimentos,
    indexar: indexar, configObj: configObj, fmtPts: fmtPts, bool: bool, num: num, vivo: vivo,
    niveis: niveis, nivelDaConta: nivelDaConta, progressoNivel: progressoNivel, previsaoReserva: previsaoReserva, noites: noites,
    inicioPeriodo: inicioPeriodo, vipSaldo: vipSaldo, pontuacaoCartao: pontuacaoCartao, pontosCompra: pontosCompra, taxaPontuacao: taxaPontuacao, bonusRota: bonusRota, potencial: potencial,
    potencialTotal: potencialTotal, valorDoMilheiroUsado: valorDoMilheiroUsado, situacaoCompra: situacaoCompra, faltaCompra: faltaCompra, prazoCompra: prazoCompra, compraAberta: compraAberta, precisaReclamar: precisaReclamar, reclamacaoCompra: reclamacaoCompra, ptsCompra: ptsCompra, vinculosAtivos: vinculosAtivos, previsaoParceiro: previsaoParceiro, partesDivididas: partesDivididas, parteMov: parteMov, fimDoTexto: fimDoTexto, mesmaNoticia: mesmaNoticia, juntarNoticias: juntarNoticias, ehImperdivel: ehImperdivel, visaoMembro: visaoMembro, ultimaAtualizacao: ultimaAtualizacao, creditosDeClube: creditosDeClube, tempoClube: tempoClube, extrato: extrato, planosDoClube: planosDoClube, planoDoMes: planoDoMes, mudarPlano: mudarPlano, casarPrograma: casarPrograma, promocoesParaRotas: promocoesParaRotas, viabilidadeEmissao: viabilidadeEmissao, usosVoucher: usosVoucher, rotasSugeridas: rotasSugeridas, progressoMeta: progressoMeta, beneficiosClube: beneficiosClube, melhorCartao: melhorCartao, fmtProporcao: fmtProporcao, CATALOGO_ROTAS: CATALOGO_ROTAS, saldoVoucher: saldoVoucher, jaLancado: jaLancado, custoMilheiro: custoMilheiro, calcularTransferencia: calcularTransferencia,
    ENTRADAS: ENTRADAS, SAIDAS: SAIDAS
  };
});
