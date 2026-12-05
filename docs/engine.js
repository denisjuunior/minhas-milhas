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
  function valida(iso) { return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')); }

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
      clube: bool(prog.regra_clube)
    };
  }

  function statusAtivo(conta, hoje) { return !!(conta && valida(conta.status_ate) && conta.status_ate >= hoje); }
  function clubeAtivo(conta) { return !!(conta && bool(conta.clube_ativo)); }

  /* Por que um crédito novo (lançado em `data`) vence quando vence. */
  function explicar(prog, cfg, conta, data, hoje) {
    var r = regra(prog, cfg);
    hoje = hoje || hojeISO();
    data = data || hoje;
    if (r.clube && clubeAtivo(conta)) return { venc: null, motivo: 'clube', texto: 'Não vence enquanto o clube estiver ativo.' };
    if (r.status && statusAtivo(conta, hoje)) return { venc: null, motivo: 'status', texto: 'Não vence: status ativo até ' + dataBR(conta.status_ate) + '.' };
    if (r.renova) {
      var v = addMeses(data, r.mesesRenova);
      return { venc: v, motivo: 'atividade', texto: 'Renova o saldo todo: ' + r.mesesRenova + ' meses após a última atividade (' + dataBR(v) + ').' };
    }
    var venc = addMeses(data, r.meses);
    return { venc: venc, motivo: r.proprio ? 'programa' : 'padrao', texto: 'Vence em ' + r.meses + ' meses' + (r.proprio ? '' : ' (padrão)') + ' — ' + dataBR(venc) + '.' };
  }

  function ordenarMovs(movs) {
    return movs.filter(vivo).slice().sort(function (a, b) {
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
          venc: valida(m.validade) ? m.validade : addMeses(m.data, r.meses),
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
    if (r.clube && clubeAtivo(contaReg)) protegido = 'clube';
    else if (r.status && statusAtivo(contaReg, hoje)) protegido = 'status';

    var vencRenova = (r.renova && ultima) ? addMeses(ultima, r.mesesRenova) : null;

    var abertos = lotes.filter(function (l) { return l.restante > 0; }).map(function (l) {
      var venc = l.venc, motivo = l.fixa ? 'informada' : (r.proprio ? 'programa' : 'padrao');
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
    var valor = num(reserva.valor);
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
    return { valorConvertido: v, base: base, bonus: bonus, bonusPct: bonusPct, total: base + bonus, statusPts: base, nivel: nivel ? nivel.nome : '' };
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
          var t = Math.floor(de * prop), bo = Math.floor(de * prop * b / 100);
          item.transferido += t; item.bonus += bo;
          item.origens.push({ membro_id: mid, origem_id: r.origem_id, saldo: de, proporcao: prop, bonusPct: b, recebe: t + bo });
        });
      });
      item.total = item.proprio + item.transferido + item.bonus;
      if (item.total > 0) out.push(item);
    });
    return out.sort(function (a, b) { return b.total - a.total; });
  }

  function indexar(lista) { var o = {}; (lista || []).filter(vivo).forEach(function (r) { o[r.id] = r; }); return o; }
  function configObj(rows) { var o = {}; (rows || []).filter(vivo).forEach(function (r) { o[r.id] = r.valor; }); return o; }

  function fmtPts(n) {
    n = Math.round(num(n));
    var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (n < 0 ? '−' : '') + s;
  }

  return {
    hojeISO: hojeISO, addMeses: addMeses, addDias: addDias, diasEntre: diasEntre, dataBR: dataBR, valida: valida,
    regra: regra, explicar: explicar, conta: conta, resumo: resumo, vencimentos: vencimentos,
    indexar: indexar, configObj: configObj, fmtPts: fmtPts, bool: bool, num: num, vivo: vivo,
    niveis: niveis, nivelDaConta: nivelDaConta, progressoNivel: progressoNivel, previsaoReserva: previsaoReserva, noites: noites,
    inicioPeriodo: inicioPeriodo, vipSaldo: vipSaldo, bonusRota: bonusRota, potencial: potencial,
    ENTRADAS: ENTRADAS, SAIDAS: SAIDAS
  };
});
