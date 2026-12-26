const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');
const mov = (id, conta, pts, extra) => Object.assign({ id, conta_id: conta, data: '2026-12-01', tipo: 'credito', pontos: pts, criado_em: '2026-12-01T10:00:00Z' }, extra || {});

function db() {
  return {
    membros: [{ id: 'eu', nome: 'Eu' }, { id: 'mae', nome: 'Mãe' }],
    programas: [{ id: 'lv' }, { id: 'az' }, { id: 'es' }, { id: 'sm' }],
    contas: [{ id: 'c1', membro_id: 'eu', programa_id: 'lv' }, { id: 'c2', membro_id: 'eu', programa_id: 'az' }, { id: 'c3', membro_id: 'eu', programa_id: 'es' }, { id: 'c4', membro_id: 'mae', programa_id: 'lv' }],
    movimentos: [mov('a', 'c1', 240000), mov('b', 'c2', 10000), mov('c', 'c3', 50000), mov('d', 'c4', 16000)],
    config: [], cartoes: []
  };
}
const ROTAS = [
  { id: 'r1', origem_id: 'lv', destino_id: 'az', proporcao: 1, bonus_atual: 100, bonus_ate: '2099-01-01' },
  { id: 'r2', origem_id: 'lv', destino_id: 'sm', proporcao: 1, bonus_atual: 70 },
  { id: 'r3', origem_id: 'es', destino_id: 'az', proporcao: 1, bonus_atual: 0, bonus_max: 80 }
];

test('potencial total: cada origem vai pelo melhor caminho, sem contar o mesmo ponto duas vezes', () => {
  const res = E.resumo(db(), '2026-12-05');
  const t = E.potencialTotal(res, ROTAS, 'atual');
  assert.equal(t.real, 316000);
  assert.equal(t.ganho, 240000 + 16000);    // Livelo eu e mãe com 100%; Esfera sem promo
  assert.equal(t.potencial, 572000);
  assert.equal(E.potencialTotal(res, ROTAS, 'melhor').ganho, 256000 + 40000);
  assert.equal(E.potencialTotal(res, ROTAS, 'nenhum').ganho, 0);
  assert.equal(E.potencialTotal(res, ROTAS, 'atual', 'mae').potencial, 32000);
});

test('última atualização: maior entre conferido e lançamentos', () => {
  assert.equal(E.ultimaAtualizacao({ conferido_em: '2026-11-01' }, [mov('x', 'c', 1, { criado_em: '2026-10-01T10:00:00Z', data: '2026-10-01' })]), '2026-11-01');
  assert.equal(E.ultimaAtualizacao({}, [mov('x', 'c', 1, { criado_em: '2026-12-03T10:00:00Z' })]), '2026-12-03');
  assert.equal(E.ultimaAtualizacao({}, []), null);
});

test('clube: um crédito por mês a partir do início, só depois do dia, id fixo', () => {
  const c = { id: 'k1', ativo: true, dia: 12, pts_mes: 2000, valor_mes: 69.9, inicio: '2026-09-15' };
  const l = E.creditosDeClube(c, '2026-12-05');
  assert.deepEqual(l.map(x => x.data), ['2026-10-12', '2026-11-12']);
  assert.equal(l[0].id, 'clb_k1_202610');
  assert.equal(E.creditosDeClube(c, '2026-12-12').length, 3);
  assert.equal(E.creditosDeClube(Object.assign({}, c, { ativo: false }), '2026-12-12').length, 0);
  assert.equal(E.creditosDeClube(Object.assign({}, c, { inicio: '2026-09-01' }), '2026-09-30')[0].data, '2026-09-12');
  assert.equal(E.creditosDeClube(Object.assign({}, c, { dia: 31 }), '2027-02-28').pop().data, '2027-02-28');
});

test('custo do milheiro: anuidade + clube + compras ÷ pontos ganhos (sem saldo inicial e sem transferência)', () => {
  const d = db();
  d.movimentos = [
    mov('i', 'c1', 200000, { tipo: 'saldo_inicial', data: '2026-01-01' }),
    mov('k1', 'c1', 2000, { origem: 'clube', valor_pago: 69.9, data: '2026-10-12' }),
    mov('k2', 'c1', 2000, { origem: 'clube', valor_pago: 69.9, data: '2026-11-12' }),
    mov('cart', 'c1', 46000, { origem: 'cartao', data: '2026-06-01' }),
    mov('t', 'c2', 50000, { origem: 'transferencia', data: '2026-11-20' }),
    mov('tb', 'c2', 50000, { origem: 'bonus_transf', data: '2026-11-20' }),
    mov('velho', 'c1', 9999, { origem: 'cartao', data: '2025-01-01' })
  ];
  d.cartoes = [{ id: 'x', membro_id: 'eu', anuidade: 1380 }];
  const c = E.custoMilheiro(d, '2026-12-05');
  assert.equal(c.pontos, 2000 + 2000 + 46000 + 50000);
  assert.equal(Math.round(c.total * 100) / 100, 1519.8);
  assert.equal(Math.round(c.porMilheiro * 100) / 100, 15.2);
  assert.equal(E.custoMilheiro(d, '2026-12-05', 'mae').porMilheiro, null);
});

test('transferência: base, bônus e proporção', () => {
  assert.deepEqual(E.calcularTransferencia(50000, 1, 80), { sai: 50000, base: 50000, bonus: 40000, total: 90000 });
  assert.deepEqual(E.calcularTransferencia(10000, 0.5, 100), { sai: 10000, base: 5000, bonus: 5000, total: 10000 });
});

test('regra "nunca vence": nenhum lote vence, mesmo sem clube ou status', () => {
  const r = E.conta([{ id: 'a', data: '2020-01-01', tipo: 'credito', pontos: 1528 }], {}, { regra_nunca: true }, { meses_padrao: 24 }, '2026-12-05');
  assert.equal(r.protegido, 'nunca');
  assert.equal(r.lotes[0].venc, null);
  assert.equal(r.vencidos, 0);
  assert.equal(E.explicar({ regra_nunca: 'TRUE' }, {}, {}, '2026-12-05', '2026-12-05').motivo, 'nunca');
});

test('divisão: clube ALL Signature 50% com o Acácio — pontos e custo', () => {
  const d = {
    membros: [{ id: 'eu', nome: 'Eu' }, { id: 'ac', nome: 'Acácio' }],
    programas: [{ id: 'all' }], contas: [{ id: 'c1', membro_id: 'eu', programa_id: 'all' }],
    movimentos: [
      { id: 'i', conta_id: 'c1', data: '2026-01-01', tipo: 'saldo_inicial', pontos: 10000 },
      { id: 'k1', conta_id: 'c1', data: '2026-10-05', tipo: 'credito', pontos: 3000, origem: 'clube', valor_pago: 300, divide_com: 'ac', divide_pct: 50, criado_em: '2026-10-05' },
      { id: 'h1', conta_id: 'c1', data: '2026-11-05', tipo: 'credito', pontos: 1001, origem: 'atividade', divide_com: 'ac', divide_pct: 50, criado_em: '2026-11-05' }
    ], config: [], cartoes: []
  };
  const res = E.resumo(d, '2026-12-05');
  assert.deepEqual(E.partesDivididas(d.movimentos), { ac: 1500 + 500 });
  const eu = E.visaoMembro(res, d, 'eu'); const ac = E.visaoMembro(res, d, 'ac');
  assert.equal(eu[0].calc.saldo, 14001 - 2000);
  assert.equal(ac[0].calc.saldo, 2000);
  assert.equal(ac[0].naContaDe.nome, 'Eu');
  assert.equal(E.custoMilheiro(d, '2026-12-05', 'ac').clubes, 150);
  assert.equal(E.custoMilheiro(d, '2026-12-05', 'ac').pontos, 2000);
  assert.equal(E.custoMilheiro(d, '2026-12-05', 'eu').pontos, 2001);
  assert.equal(E.custoMilheiro(d, '2026-12-05').pontos, 4001);
});

test('datas: aceita 1990–2100 e recusa ano incompleto', () => {
  assert.equal(E.valida('2027-03-10'), true);
  assert.equal(E.valida('0002-03-10'), false);
  assert.equal(E.valida('0202-03-10'), false);
  assert.equal(E.valida('20270-03-10'), false);
  assert.equal(E.valida('2027-13-01'), false);
  assert.equal(E.valida(''), false);
});

test('vínculo Accor → Qatar: previsão no parceiro e só enquanto ativo', () => {
  const vs = [{ id: 'v', membro_id: 'eu', programa_id: 'all', parceiro_id: 'qr', pts_por_10: 5, moeda: 'EUR', ativo: true, desde: '2026-12-01' },
              { id: 'w', membro_id: 'eu', programa_id: 'all', parceiro_id: 'az', pts_por_10: 2, ativo: false }];
  assert.equal(E.vinculosAtivos(vs, 'eu', 'all', '2027-01-10').length, 1);
  assert.equal(E.vinculosAtivos(vs, 'eu', 'all', '2026-11-01').length, 0);
  assert.equal(E.previsaoParceiro({ valor: 1260, moeda: 'BRL', cambio: 6.3 }, { ganho_moeda: 'EUR' }, vs[0]), 100);
});

test('leva 4: reserva de R$ 500 com R$ 242 pagos com 2.000 pontos pontua só sobre R$ 258', () => {
  const ACC = { ganho_moeda: 'EUR', ganho_pts: 25, niveis: JSON.stringify([{ nome: 'Classic', bonus: 0, min: 0 }]) };
  const r = { valor: 500, valor_pontos: 242, pts_usados: 2000, moeda: 'BRL', cambio: 6 };
  const p = E.previsaoReserva(r, ACC, {});
  assert.equal(Math.round(p.valorConvertido * 100) / 100, 43);
  assert.equal(p.total, 107);
  assert.equal(E.valorDoMilheiroUsado(r), 121);
  assert.equal(E.previsaoParceiro(r, ACC, { pts_por_10: 10, moeda: 'EUR' }), 43);
});
test('leva 4: compra bonificada pendente, atrasada e creditada', () => {
  assert.equal(E.situacaoCompra({ prazo: '2027-01-27' }, '2026-12-05'), 'pendente');
  assert.equal(E.situacaoCompra({ prazo: '2026-12-01' }, '2026-12-05'), 'atrasada');
  assert.equal(E.situacaoCompra({ prazo: '2026-12-01', situacao: 'creditada' }, '2026-12-05'), 'creditada');
  assert.equal(E.ptsCompra({ valor: 420, pts_por_real: 30 }), 12600);
});

test('clube: bônus a cada quadrimestre (Accor dobra) e 80% todo mês (Azul)', () => {
  const accor = { id: 'a', ativo: true, pts_mes: 1000, dia: 15, inicio: '2026-01-01', assinado_em: '2025-10-10', bonus_pct: 100, bonus_cada: 4 };
  const cr = E.creditosDeClube(accor, '2026-12-20');
  // assinou em out/2025: completa 4 meses em fev, jun e out (mesmos meses das Experiências Absolute)
  assert.deepEqual(cr.filter(c => c.bonus).map(c => c.data), ['2026-02-15', '2026-06-15', '2026-10-15']);
  assert.equal(cr.find(c => c.data === '2026-06-15').pontos, 2000);
  const azul = { id: 'z', ativo: true, pts_mes: 10000, dia: 5, inicio: '2026-10-01', bonus_pct: 80, bonus_cada: 1, bonus_ate: '2026-11-30' };
  assert.deepEqual(E.creditosDeClube(azul, '2026-12-20').map(c => c.pontos), [18000, 18000, 10000]);
});
test('clube cancelado: lança só até o cancelamento e calcula a volta em 12 meses', () => {
  const c = { id: 'c', ativo: false, cancelado_em: '2026-08-20', pts_mes: 2000, dia: 10, inicio: '2026-06-01', assinado_em: '2025-03-10' };
  assert.deepEqual(E.creditosDeClube(c, '2026-12-05').map(x => x.data), ['2026-06-10', '2026-07-10', '2026-08-10']);
  const t = E.tempoClube(c, '2026-12-05');
  assert.equal(t.texto, '1 ano e 5 meses');
  assert.equal(t.voltaEm, '2027-08-20');
  assert.equal(t.podeVoltar, false);
  assert.equal(E.tempoClube({ ativo: true, assinado_em: '2026-11-01' }, '2026-12-05').texto, '1 mês');
  assert.deepEqual(E.creditosDeClube({ id: 'p', ativo: false, pts_mes: 1, dia: 1, inicio: '2026-01-01' }, '2026-12-05'), []);
});
test('extrato: saldo anterior, saldo corrente e totais do período', () => {
  const db = { programas: [{ id: 'p', nome: 'Livelo' }], membros: [{ id: 'm', nome: 'Eu' }, { id: 'n', nome: 'Mãe' }], config: [],
    contas: [{ id: 'c', membro_id: 'm', programa_id: 'p' }, { id: 'd', membro_id: 'n', programa_id: 'p' }],
    movimentos: [mov('1', 'c', 1000, { data: '2025-01-01', tipo: 'saldo_inicial' }), mov('2', 'c', 500, { data: '2026-03-01' }), mov('3', 'c', 200, { data: '2026-04-01', tipo: 'debito' }), mov('4', 'c', 9, { data: '2027-01-01' }), mov('5', 'd', 70, { data: '2026-05-01' })] };
  const x = E.extrato(db, { de: '2026-01-01', ate: '2026-12-31' }, '2026-12-05');
  assert.equal(x.contas.length, 2);
  const eu = x.contas.find(c => c.membro.id === 'm');
  assert.equal(eu.anterior, 1000); assert.deepEqual(eu.linhas.map(l => l.saldo), [1500, 1300]);
  assert.equal(eu.entradas, 500); assert.equal(eu.saidas, 200); assert.equal(x.total, 1370);
  assert.equal(E.extrato(db, { membro: 'n', de: '2026-01-01', ate: '2026-12-31' }, '2026-12-05').total, 70);
});

test('leva 5: upgrade/downgrade de clube mantém a assinatura e usa o plano de cada mês', () => {
  const c = { id: 'k', ativo: true, pts_mes: 10000, valor_mes: 200, dia: 15, inicio: '2026-09-01', assinado_em: '2025-09-10', nome: 'Clube 10k', bonus_pct: 100, bonus_cada: 4 };
  const up = Object.assign({}, c, E.mudarPlano(c, '2026-11', { pts_mes: 18000, valor_mes: 309.6, nome: 'Clube 18k' }));
  assert.equal(up.pts_mes, 18000); assert.equal(up.assinado_em, '2025-09-10');
  const cr = E.creditosDeClube(up, '2026-12-20');
  assert.deepEqual(cr.map(x => x.base), [10000, 10000, 18000, 18000]);
  assert.deepEqual(cr.map(x => x.valor), [200, 200, 309.6, 309.6]);
  // bônus continua contado da assinatura (set/25): jan, mai e set → set/26 dobra; dez/26 não
  assert.equal(cr.find(x => x.data === '2026-09-15').pontos, 20000);
  assert.equal(cr.find(x => x.data === '2026-12-15').pontos, 18000);
  const down = Object.assign({}, up, E.mudarPlano(up, '2027-01', { pts_mes: 5000, valor_mes: 99 }));
  assert.deepEqual(E.planosDoClube(down).map(p => p.desde + ':' + p.pts_mes), ['2026-09:10000', '2026-11:18000', '2027-01:5000']);
  assert.equal(E.tempoClube(down, '2026-12-05').texto, '1 ano e 2 meses');
  // refazer a mudança no mesmo mês substitui
  const re = Object.assign({}, down, E.mudarPlano(down, '2026-11', { pts_mes: 20000, valor_mes: 350 }));
  assert.deepEqual(E.planosDoClube(re).map(p => p.desde + ':' + p.pts_mes), ['2026-09:10000', '2026-11:20000']);
});
test('leva 5: casar programa lido pela IA e detectar lançamento repetido', () => {
  const progs = [{ id: 'a', nome: 'Accor ALL', empresa: 'Accor', site: 'all.accor.com' }, { id: 'z', nome: 'TudoAzul', empresa: 'Azul', site: 'voeazul.com.br' }, { id: 'l', nome: 'Livelo' }, { id: 'u', nome: 'Uau', empresa: 'Caixa' }];
  assert.equal(E.casarPrograma('ALL - Accor Live Limitless', progs).id, 'a');
  assert.equal(E.casarPrograma('Azul Fidelidade', progs).id, 'z');
  assert.equal(E.casarPrograma('LIVELO', progs).id, 'l');
  assert.equal(E.casarPrograma('Caixa', progs).id, 'u');
  assert.equal(E.casarPrograma('Smiles', progs), null);
  const movs = [mov('1', 'c', 2000, { data: '2026-12-01' }), mov('2', 'c', 500, { data: '2026-12-02', tipo: 'debito' })];
  assert.equal(E.jaLancado(movs, 'c', { data: '2026-12-02', pontos: 2000 }), true);
  assert.equal(E.jaLancado(movs, 'c', { data: '2026-12-02', pontos: -500 }), true);
  assert.equal(E.jaLancado(movs, 'c', { data: '2026-12-02', pontos: 500 }), false);
  assert.equal(E.jaLancado(movs, 'x', { data: '2026-12-01', pontos: 2000 }), false);
});

test('leva 6: compra — prazo após a entrega, aguardando entrega, crédito a menor com tolerância de 10 pts', () => {
  const c = { loja: 'Centauro', pedido: 'CT1', data: '2026-10-01', valor: 500, pts_por_real: 6, dias_credito: 30, situacao: 'pendente' };
  assert.equal(E.situacaoCompra(c, '2026-12-05'), 'aguardando_entrega');
  assert.equal(E.compraAberta('aguardando_entrega'), true);
  const e = Object.assign({}, c, { data_entrega: '2026-10-05' });
  assert.equal(E.prazoCompra(e), '2026-11-04');
  assert.equal(E.situacaoCompra(e, '2026-11-04'), 'pendente');
  assert.equal(E.situacaoCompra(e, '2026-11-05'), 'atrasada');
  assert.equal(E.precisaReclamar(e, '2026-11-05'), true);
  const cr = (n) => Object.assign({}, e, { situacao: 'creditada', pts_recebidos: n });
  assert.equal(E.situacaoCompra(cr(2990)), 'creditada');
  assert.equal(E.situacaoCompra(cr(2989)), 'a_menor');
  assert.equal(E.situacaoCompra(Object.assign({}, e, { situacao: 'creditada' })), 'creditada');
  const r = E.reclamacaoCompra(cr(2500), { programa: 'Livelo', titular: 'Denilson', hoje: '2026-12-05', dataCredito: '2026-11-03' });
  assert.match(r.assunto, /creditados a menor — compra na Centauro \(pedido CT1\)/);
  assert.match(r.texto, /Diferença a creditar: 500 pontos/);
  assert.match(r.texto, /Pontos creditados: 2\.500 em 03\/11\/2026/);
  assert.match(r.texto, /Denilson$/);
  const a = E.reclamacaoCompra(e, { programa: 'Livelo', hoje: '2026-12-05' });
  assert.match(a.texto, /nenhum ponto creditado/); assert.match(a.texto, /04\/11\/2026 \(30 dias após a entrega\)/);
});
test('leva 6: promoções da IA atualizam o bônus dos caminhos e o potencial', () => {
  const progs = [{ id: 'p_livelo', nome: 'Livelo' }, { id: 'p_smiles', nome: 'Smiles', empresa: 'GOL' }, { id: 'p_azul', nome: 'TudoAzul', empresa: 'Azul' }, { id: 'p_esfera', nome: 'Esfera' }];
  const rotas = [{ id: 'r1', origem_id: 'p_livelo', destino_id: 'p_smiles', proporcao: 1, bonus_atual: 0, bonus_max: 80 }, { id: 'r2', origem_id: 'p_esfera', destino_id: 'p_azul', proporcao: 1, bonus_atual: 0, bonus_max: 0 }];
  const promos = [
    { origem: 'Livelo', destino: 'Smiles', bonus_pct: 100, inicio: '2026-12-01', fim: '2026-12-08', condicao: '100% Clube Smiles' },
    { origem: 'Esfera', destino: 'Azul Fidelidade', bonus_pct: 90, inicio: '2026-12-10', fim: '2026-12-15' },
    { origem: 'Esfera', destino: 'TudoAzul', bonus_pct: 120, inicio: '2026-06-01', fim: '2026-06-05' },
    { origem: 'Livelo', destino: 'Smiles', bonus_pct: 50, inicio: '2024-01-01', fim: '2024-01-05' },
    { origem: 'Livelo', destino: 'LATAM Pass', bonus_pct: 30, inicio: '2026-12-02', fim: '2026-12-06' }];
  const x = E.promocoesParaRotas(promos, rotas, progs, '2026-12-05');
  assert.equal(x.vigentes.length, 2); assert.equal(x.proximas.length, 1); assert.equal(x.anteriores.length, 1);
  assert.equal(x.vigentes.find(v => v.promo.destino === 'LATAM Pass').rota, null);
  const a1 = x.atualizacoes.find(u => u.rota.id === 'r1').mudancas;
  assert.deepEqual(a1, { bonus_max: 100, bonus_atual: 100, bonus_ate: '2026-12-08' });
  const a2 = x.atualizacoes.find(u => u.rota.id === 'r2').mudancas;
  assert.deepEqual(a2, { bonus_max: 120 });
  const r1 = Object.assign({}, rotas[0], a1);
  assert.equal(E.bonusRota(r1, 'atual', '2026-12-05'), 100);
  assert.equal(E.bonusRota(r1, 'atual', '2026-12-09'), 0);
});

test('leva 6: voucher usado aos poucos e viabilidade de emissão', () => {
  const v = { valor: 300, usos: JSON.stringify([{ id: 'a', data: '2026-12-01', valor: 120.5 }, { id: 'b', data: '2026-11-01', valor: 79.5 }]) };
  const s = E.saldoVoucher(v);
  assert.equal(s.usado, 200); assert.equal(s.saldo, 100); assert.deepEqual(s.usos.map(u => u.id), ['b', 'a']);
  assert.equal(E.saldoVoucher({ valor: 50, usos: 'lixo' }).saldo, 50);
  const db = { programas: [{ id: 'p_livelo', nome: 'Livelo' }, { id: 'p_smiles', nome: 'Smiles' }], membros: [{ id: 'm', nome: 'Eu' }], config: [],
    contas: [{ id: 'c1', membro_id: 'm', programa_id: 'p_livelo' }, { id: 'c2', membro_id: 'm', programa_id: 'p_smiles' }],
    movimentos: [mov('1', 'c1', 100000), mov('2', 'c2', 30000)] };
  const res = E.resumo(db, '2026-12-05');
  const rotas = [{ id: 'r', origem_id: 'p_livelo', destino_id: 'p_smiles', proporcao: 1, bonus_atual: 100, bonus_ate: '2026-12-31' }];
  const a = E.viabilidadeEmissao(150000, 'p_smiles', res, rotas);
  assert.equal(a.proprio, 30000); assert.equal(a.comTransferencias, 230000); assert.equal(a.da, true); assert.equal(a.daSoComSaldo, false);
  const b = E.viabilidadeEmissao(300000, 'p_smiles', res, rotas);
  assert.equal(b.falta, 70000);
  assert.equal(E.viabilidadeEmissao(20000, 'p_smiles', res, []).daSoComSaldo, true);
});

test('leva 6.2: catálogo de caminhos casa com os programas cadastrados', () => {
  const progs = [['p_livelo', 'Livelo'], ['p_esfera', 'Esfera'], ['p_smiles', 'Smiles', 'GOL'], ['p_latam', 'LATAM Pass', 'LATAM'], ['p_azul', 'TudoAzul', 'Azul'], ['p_accor', 'Accor ALL', 'Accor'],
    ['q', 'Qatar Airways', 'Qatar Airways · Privilege Club'], ['aa', 'Aadvantage', 'American Airlines'], ['u', 'Uau', 'Caixa Economica Federal'], ['mp', 'MileagePlus', 'United Airlines'], ['tap', 'TAP Miles&Go', 'TAP'], ['ac', 'Aeroplan', 'Air Canada']]
    .map(x => ({ id: x[0], nome: x[1], empresa: x[2] || '' }));
  const r = E.rotasSugeridas(progs, [{ id: 'x', origem_id: 'p_livelo', destino_id: 'p_smiles', proporcao: 1 }]);
  const k = r.map(x => x.origem.id + '>' + x.destino.id);
  assert.equal(r.length, 23);
  assert.ok(k.includes('u>tap') && k.includes('p_accor>q') && k.includes('p_livelo>mp') && k.includes('p_esfera>tap'));
  assert.ok(!k.some(x => x.split('>').some(i => i === 'aa' || i === 'ac')), 'Aadvantage/Aeroplan não têm parceiros no catálogo');
  assert.equal(r.find(x => x.origem.id === 'p_livelo' && x.destino.id === 'p_smiles').existe, true);
  assert.equal(E.fmtProporcao(r.find(x => x.destino.id === 'q').proporcao), '1,33 : 1');
  assert.equal(E.fmtProporcao(1), '1 : 1'); assert.equal(E.fmtProporcao(1 / 3.5), '3,5 : 1');
  const tr = E.calcularTransferencia ? E.calcularTransferencia(7000, 1 / 3.5, 0) : null;
  if (tr) assert.equal(tr.base, 2000);
});

test('leva 7.1: promoção na reserva — multiplica a base ou soma pontos', () => {
  const prog = { ganho_moeda: 'EUR', ganho_pts: 25, niveis: JSON.stringify([{ nome: 'Classic', min: 0, bonus: 0 }, { nome: 'Gold', min: 7000, bonus: 48 }]) };
  const r = { valor: 100, moeda: 'EUR', pts_por_10: 25 };
  assert.equal(E.previsaoReserva(r, prog, {}).total, 250);
  const m = E.previsaoReserva(Object.assign({}, r, { promo_tipo: 'mult', promo_valor: 4 }), prog, { status_nivel: 'Gold' });
  assert.equal(m.base, 250); assert.equal(m.bonus, 120); assert.equal(m.promo, 750); assert.equal(m.total, 1120); assert.equal(m.statusPts, 250);
  assert.equal(E.previsaoReserva(Object.assign({}, r, { promo_tipo: 'fixo', promo_valor: 2000 }), prog, {}).total, 2250);
  assert.equal(E.previsaoReserva(Object.assign({}, r, { promo_tipo: 'mult', promo_valor: 1 }), prog, {}).total, 250);
});

test('leva 8.1: experiências do clube — nível 1, 2, 3, validade de 12 meses e prazo de desistência', () => {
  const c = { id: 'k', ben_nome: 'Experiência Absolute', ben_cada: 4, ben_validade: 12, ben_niveis: 3, assinado_em: '2025-10-10' };
  const l = E.beneficiosClube(c, '2026-12-06');
  assert.deepEqual(l.map(x => x.liberado + ':' + x.nivel + ':' + x.situacao), ['2026-02-10:1:disponivel', '2026-06-10:2:disponivel', '2026-10-10:3:disponivel']);
  assert.equal(l[1].vence, '2027-06-10'); assert.deepEqual(l.proximo, { liberado: '2027-02-10', nivel: 3 });
  assert.equal(E.beneficiosClube(c, '2027-02-11')[0].situacao, 'perdido');
  const ag = Object.assign({}, c, { ben_usos: JSON.stringify({ ben_k_202606: { agendado_em: '2026-12-06', data_exp: '2026-12-20', obs: 'Jantar' }, ben_k_202602: { usado_em: '2026-03-01' } }) });
  const m = E.beneficiosClube(ag, '2026-12-06');
  assert.equal(m[0].situacao, 'usado'); assert.equal(m[1].situacao, 'agendado');
  assert.equal(m[1].desistir_ate, '2026-12-13'); assert.equal(m[1].pode_desistir, true);
  const perto = E.beneficiosClube(Object.assign({}, c, { ben_usos: JSON.stringify({ ben_k_202606: { agendado_em: '2026-12-06', data_exp: '2026-12-08' } }) }), '2026-12-06')[1];
  assert.equal(perto.desistir_ate, '2026-12-05'); assert.equal(perto.pode_desistir, false);   // menos de 72 h antes
  assert.equal(E.beneficiosClube(Object.assign({}, c, { cancelado_em: '2026-07-01' }), '2026-12-06').length, 2);
  assert.deepEqual(E.beneficiosClube({ id: 'x', assinado_em: '2025-01-01' }, '2026-12-06'), []);
});

test('leva 8.3: vencimento em data fixa anual (Stix: tudo vence em 01/09, usar até 31/08)', () => {
  const stix = { id: 'p_stix', nome: 'Stix', regra_data_fixa: '09-01', regra_meses: 24, regra_renova: true };
  assert.equal(E.mmdd('01/09'), '09-01'); assert.equal(E.mmdd('09-01'), '09-01'); assert.equal(E.mmdd('32/01'), null); assert.equal(E.mmdd(''), null);
  assert.equal(E.vencDataFixa('2026-03-10', '09-01'), '2026-08-31');
  assert.equal(E.vencDataFixa('2026-08-31', '09-01'), '2026-08-31');
  assert.equal(E.vencDataFixa('2026-09-01', '09-01'), '2027-08-31');
  assert.equal(E.vencDataFixa('2026-12-06', '09-01'), '2027-08-31');
  const movs = [{ id: 'a', conta_id: 'c', data: '2026-02-01', tipo: 'credito', pontos: 1000 }, { id: 'b', conta_id: 'c', data: '2026-10-05', tipo: 'credito', pontos: 500 },
    { id: 'x', conta_id: 'c', data: '2026-11-01', tipo: 'debito', pontos: 200, atividade: true }];
  const c = E.conta(movs, { id: 'c', ultima_atividade: '2026-11-01' }, stix, {}, '2026-12-06');
  assert.equal(c.saldo, 1300);
  assert.equal(c.vencidos, 800);   // o de fevereiro venceu em 01/09/2026 (o débito consome o lote mais antigo)
  assert.deepEqual(c.lotes.filter(l => !l.vencido).map(l => [l.venc, l.restante, l.motivo]), [['2027-08-31', 500, 'anual']]);
  assert.equal(c.proximo.venc, '2027-08-31');
  const ex = E.explicar(stix, {}, {}, '2026-12-06', '2026-12-06');
  assert.equal(ex.venc, '2027-08-31'); assert.match(ex.texto, /01\/09.*31\/08\/2027/);
  // validade informada no lançamento continua valendo
  const c2 = E.conta([{ id: 'v', data: '2026-10-01', tipo: 'credito', pontos: 10, validade: '2027-01-15' }], {}, stix, {}, '2026-12-06');
  assert.equal(c2.lotes[0].venc, '2027-01-15');
  // clube/nunca ainda protegem
  assert.equal(E.conta(movs, {}, Object.assign({}, stix, { regra_nunca: true }), {}, '2026-12-06').proximo, null);
});

test('leva 9: oportunidades de um plano de viagem (notícias, promoções e assentos)', () => {
  const progs = [{ id: 'p_qatar', nome: 'Qatar Privilege Club', empresa: 'Qatar Airways' }, { id: 'p_smiles', nome: 'Smiles', empresa: 'GOL' }];
  const plano = { palavras: 'China, Pequim, Doha', milhas_max: 90000,
    resultado: JSON.stringify({ alternativas: [{ programa: 'Qatar Privilege Club', milhas_por_pessoa: 85000 }] }),
    award: JSON.stringify({ em: '2026-12-06T10:00:00Z', itens: [{ data: '2027-10-05', programa: 'Qatar Privilege Club', cabine: 'executiva', milhas: 85000 }, { data: '2027-10-07', programa: 'Smiles', cabine: 'executiva', milhas: 150000 }, { data: '2026-11-01', programa: 'Smiles', milhas: 1000 }] }) };
  const ctx = { hoje: '2026-12-06', programas: progs,
    noticias: [{ titulo: 'Executiva para Pequim com 70 mil milhas', data: '2026-12-01' }, { titulo: 'Promoção para Lisboa', data: '2026-12-01' }, { titulo: 'Voos para a China', data: '2026-09-01' }, { titulo: 'Achinado', data: '2026-12-05' }],
    promocoes: [{ id: 'a', origem: 'Livelo', destino: 'Qatar', destino_id: 'p_qatar', bonus_pct: 30, fim: '2026-12-20' }, { id: 'b', destino_id: 'p_smiles', bonus_pct: 100, fim: '2026-12-20' }, { id: 'c', destino_id: 'p_qatar', bonus_pct: 30, fim: '2026-11-01' }] };
  const o = E.oportunidadesPlano(plano, ctx);
  assert.deepEqual(o.noticias.map(n => n.titulo), ['Executiva para Pequim com 70 mil milhas']);   // antiga (>30 dias) e “Achinado” ficam de fora
  assert.deepEqual(o.promocoes.map(p => p.id), ['a']);
  assert.deepEqual(o.awards.map(a => a.milhas), [85000]);   // acima do limite e data passada ficam de fora
  assert.equal(o.total, 3);
  assert.equal(E.oportunidadesPlano({}, ctx).total, 0);
});


test('leva 9.1: bônus e Experiência Absolute caem no mesmo dia (ALL Signature: fev, jun e out)', () => {
  const c = { id: 'all', ativo: true, pts_mes: 5000, dia: 25, inicio: '2026-12-25', assinado_em: '2024-10-25', bonus_pct: 100, bonus_cada: 4,
    ben_nome: 'Experiência Absolute', ben_cada: 4, ben_validade: 12, ben_niveis: 3 };
  const cr = E.creditosDeClube(c, '2027-12-31').filter(x => x.bonus).map(x => x.data);
  assert.deepEqual(cr, ['2027-02-25', '2027-06-25', '2027-10-25']);
  const b = E.beneficiosClube(c, '2027-12-31').map(x => x.liberado);
  ['2027-02-25', '2027-06-25', '2027-10-25'].forEach(d => assert.ok(b.indexOf(d) >= 0, d));
  assert.equal(b[0], '2025-02-25');
  // 1º mês informado à mão vale para os dois
  const m = Object.assign({}, c, { ciclo_ref: '2025-03' });
  assert.deepEqual(E.creditosDeClube(m, '2027-12-31').filter(x => x.bonus).map(x => x.data), ['2027-03-25', '2027-07-25', '2027-11-25']);
  assert.equal(E.beneficiosClube(m, '2027-12-31')[0].liberado, '2025-03-25');
  // dia do crédito 31: benefício no mesmo dia que o crédito (limitado a 28)
  assert.equal(E.beneficiosClube(Object.assign({}, c, { dia: 31 }), '2025-03-31')[0].liberado, '2025-02-28');
  assert.equal(E.cicloClube({ assinado_em: '2026-03-10' }, 1), 2026 * 12 + 2);   // todo mês: já no mês da assinatura
});

test('leva 9.2: compra com crédito parcial espera o prazo; reclamação com protocolo e prazo de solução', () => {
  const c = { loja: 'Adcos', valor: 211.99, pts_por_real: 10, prazo: '2026-12-22', situacao: 'creditada', pts_recebidos: 212, pedido: 'v58' };
  assert.equal(E.situacaoCompra(c, '2026-12-06'), 'parcial');           // ainda no prazo: espera
  assert.equal(E.precisaReclamar(c, '2026-12-06'), false);
  assert.equal(E.compraAberta('parcial'), true); assert.equal(E.faltaCompra(c), 1907);
  assert.equal(E.situacaoCompra(c, '2026-12-23'), 'a_menor');            // prazo passou: reclamar
  assert.equal(E.precisaReclamar(c, '2026-12-23'), true);
  const r = Object.assign({}, c, { rec_em: '2026-12-23', rec_protocolo: 'ABC123', rec_prazo: '2027-01-05' });
  assert.equal(E.situacaoCompra(r, '2026-12-30'), 'reclamada'); assert.equal(E.precisaReclamar(r, '2026-12-30'), false);
  assert.equal(E.situacaoCompra(r, '2027-01-06'), 'reclamacao_vencida'); assert.equal(E.precisaReclamar(r, '2027-01-06'), true);
  const t = E.reclamacaoCompra(r, { programa: 'Livelo', hoje: '2027-01-06' });
  assert.match(t.assunto, /Reclamação não resolvida \(protocolo ABC123\)/);
  assert.match(t.texto, /protocolo ABC123, com prazo de solução até 05\/01\/2027, e o problema não foi resolvido/);
  assert.match(t.texto, /1\.907 pontos restantes/);
  // o resto caiu: creditada
  assert.equal(E.situacaoCompra(Object.assign({}, r, { pts_recebidos: 2119 }), '2027-01-06'), 'creditada');
  // não creditada e reclamada antes do prazo de solução
  const nada = { valor: 100, pts_por_real: 5, prazo: '2026-12-01', rec_em: '2026-12-02', rec_prazo: '2026-12-10' };
  assert.equal(E.situacaoCompra(nada, '2026-12-05'), 'reclamada'); assert.equal(E.faltaCompra(nada), 500);
});

test('leva 9.4: lançamento com data anterior ao saldo inicial não soma (já está dentro dele)', () => {
  const movs = [
    { id: 'si', conta_id: 'c', data: '2026-12-05', tipo: 'saldo_inicial', pontos: 243965, criado_em: '2026-12-05T10:00:00Z' },
    { id: 'velho', conta_id: 'c', data: '2026-11-27', tipo: 'credito', pontos: 212, criado_em: '2026-12-06T10:00:00Z' },
    { id: 'deb', conta_id: 'c', data: '2026-11-30', tipo: 'debito', pontos: 1000 },
    { id: 'novo', conta_id: 'c', data: '2026-12-06', tipo: 'credito', pontos: 100 },
    { id: 'mesmoDia', conta_id: 'c', data: '2026-12-05', tipo: 'credito', pontos: 10 },
    { id: 'outra', conta_id: 'd', data: '2026-11-27', tipo: 'credito', pontos: 50 }];
  const c = E.conta(movs.filter(m => m.conta_id === 'c'), {}, {}, {}, '2026-12-06');
  assert.equal(c.saldo, 243965 + 100 + 10);
  const cortes = E.cortesSaldoInicial(movs);
  assert.equal(cortes.c, '2026-12-05'); assert.equal(cortes.d, undefined);
  assert.equal(E.antesDoSaldoInicial(movs[1], cortes), true); assert.equal(E.antesDoSaldoInicial(movs[5], cortes), false);
  // saldo inicial novo substitui o antigo
  const de2 = movs.concat([{ id: 'si2', conta_id: 'c', data: '2026-12-10', tipo: 'saldo_inicial', pontos: 250000 }]);
  assert.equal(E.conta(de2.filter(m => m.conta_id === 'c'), {}, {}, {}, '2026-12-12').saldo, 250000);
  // extrato segue a mesma regra
  const db = { programas: [{ id: 'p', nome: 'Livelo' }], membros: [{ id: 'm', nome: 'Eu' }], contas: [{ id: 'c', membro_id: 'm', programa_id: 'p' }], movimentos: movs.filter(m => m.conta_id === 'c') };
  assert.equal(E.extrato(db, { de: '2026-11-01', ate: '2026-12-31' }, '2026-12-06').total, 243965 + 110);
  // divisão de pontos também ignora o que é anterior
  assert.deepEqual(E.partesDivididas([{ conta_id: 'c', data: '2026-11-01', tipo: 'credito', pontos: 1000, divide_com: 'a', divide_pct: 50 }, { conta_id: 'c', data: '2026-12-01', tipo: 'saldo_inicial', pontos: 10 }]), {});
});

test('leva 9.6: anuidade com desconto ou isenção entra no custo do milheiro pelo valor pago', () => {
  assert.equal(E.anuidadeEfetiva({ anuidade: 1200 }), 1200);
  assert.equal(E.anuidadeEfetiva({ anuidade: 1200, anuidade_tipo: 'isenta' }, '2026-12-06'), 0);
  assert.equal(E.anuidadeEfetiva({ anuidade: 1200, anuidade_tipo: 'desconto', anuidade_desc: 50 }, '2026-12-06'), 600);
  assert.equal(E.anuidadeEfetiva({ anuidade: 1200, anuidade_tipo: 'isenta', anuidade_ate: '2026-12-01' }, '2026-12-06'), 1200);   // venceu a isenção
  assert.equal(E.anuidadeEfetiva({ anuidade: 1200, anuidade_tipo: 'isenta', anuidade_ate: '2027-12-01' }, '2026-12-06'), 0);
  const db = { cartoes: [{ id: 'a', anuidade: 1200, anuidade_tipo: 'desconto', anuidade_desc: 50 }, { id: 'b', anuidade: 600, anuidade_tipo: 'isenta' }], clubes: [], compras: [], movimentos: [], contas: [], programas: [] };
  assert.equal(E.custoMilheiro(db, '2026-12-06').anuidades, 600);
});


test('leva 9.7: anuidade entra mês a mês — desde o início no app, até o cancelamento', () => {
  const base = () => ({ membros: [{ id: 'eu' }], programas: [{ id: 'p' }], contas: [{ id: 'c1', membro_id: 'eu', programa_id: 'p' }], clubes: [], compras: [],
    movimentos: [mov('i', 'c1', 243965, { tipo: 'saldo_inicial', data: '2026-12-05' }), mov('a', 'c1', 212, { data: '2026-12-06' })], cartoes: [] });
  // começou a usar o app em dezembro: 1 mês de anuidade (R$ 276/ano = 23/mês), não o ano todo
  let d = base(); d.cartoes = [{ id: 'k', membro_id: 'eu', nome: 'Black', anuidade: 276 }];
  let c = E.custoMilheiro(d, '2026-12-06');
  assert.equal(c.anuidades, 23); assert.equal(c.cartoes[0].meses, 1); assert.equal(c.cartoes[0].mensal, 23);
  // 6 meses depois: 7 meses (dez a jun)
  d.movimentos.push(mov('b', 'c1', 1000, { data: '2027-06-10' }));
  assert.equal(E.custoMilheiro(d, '2027-06-15').anuidades, 161);
  // cancelou em fev/27: para de contar
  d.cartoes[0].cancelado_em = '2027-02-10';
  c = E.custoMilheiro(d, '2027-06-15');
  assert.equal(c.anuidades, 69); assert.equal(c.cartoes[0].cancelado, true);
  // sem saldo inicial e sem data: no máximo 12 meses
  d = base(); d.movimentos = []; d.cartoes = [{ id: 'k', membro_id: 'eu', anuidade: 1200 }];
  assert.equal(E.custoMilheiro(d, '2026-12-06').anuidades, 1200);
  // paga anuidade desde (cartão novo em set/27)
  d = base(); d.cartoes = [{ id: 'k', membro_id: 'eu', anuidade: 1200, anuidade_inicio: '2027-09-20' }];
  assert.equal(E.custoMilheiro(d, '2027-12-01').anuidades, 400);
});

test('leva 9.10: anuidade com meta de gasto no mês — paga num mês, isento no outro', () => {
  const c = { id: 'k', membro_id: 'eu', nome: 'Bradesco Visa Infinite', anuidade: 1260, anuidade_tipo: 'meta',
    anuidade_faixas: JSON.stringify([{ gasto: 10000, desconto: 100 }, { gasto: 5000, desconto: 50 }]), gastos: JSON.stringify({ '2026-10': 12000, '2026-11': 6000, '2026-12': 2000 }) };
  assert.equal(E.parcelaAnuidade(c), 105);
  assert.deepEqual(E.anuidadeDoMes(c, '2026-10'), { valor: 0, desconto: 100, gasto: 12000, informado: true });
  assert.equal(E.anuidadeDoMes(c, '2026-11').valor, 52.5);
  assert.equal(E.anuidadeDoMes(c, '2026-12').valor, 105);
  assert.deepEqual(E.anuidadeDoMes(c, '2027-01'), { valor: 105, desconto: 0, gasto: null, informado: false });   // sem gasto informado: conta a parcela cheia
  assert.equal(E.anuidadeDoMes(Object.assign({}, c, { anuidade_mensal: 90 }), '2026-11').valor, 45);
  const db = { membros: [{ id: 'eu' }], programas: [{ id: 'p' }], contas: [{ id: 'c1', membro_id: 'eu', programa_id: 'p' }], clubes: [], compras: [], cartoes: [c],
    movimentos: [mov('i', 'c1', 1000, { tipo: 'saldo_inicial', data: '2026-10-01' }), mov('a', 'c1', 5000, { data: '2026-12-06' })] };
  const r = E.custoMilheiro(db, '2026-12-07');
  assert.equal(r.anuidades, 157.5);   // out isento + nov 52,50 + dez 105
  assert.equal(r.cartoes[0].isentos, 1); assert.equal(r.cartoes[0].meta, true); assert.equal(r.cartoes[0].semGasto, 0);
});

test('leva 9.15: conta dividida — parte no saldo inicial, reserva paga com pontos meio a meio e ganhos divididos só se quiser', () => {
  const ms = [
    mov('si', 'c1', 7000, { tipo: 'saldo_inicial', data: '2026-12-01' }),
    mov('sp', 'c1', 5000, { tipo: 'saldo_inicial', data: '2026-12-01', origem: 'parte', divide_com: 'ac', divide_pts: 5000 }),
    mov('cl', 'c1', 2000, { data: '2026-12-02', origem: 'clube', divide_com: 'ac', divide_pct: 50 }),
    mov('rs', 'c1', 2000, { tipo: 'debito', data: '2026-12-03', origem: 'resgate', divide_com: 'ac', divide_pts: 1000 }),
    mov('es', 'c1', 800, { data: '2026-12-04', origem: 'atividade' })];
  assert.equal(E.parteMov(ms[1]), 5000); assert.equal(E.parteMov(ms[2]), 1000); assert.equal(E.parteMov(ms[3]), 1000); assert.equal(E.parteMov(ms[4]), 0);
  assert.equal(E.parteMov({ divide_com: 'ac', pontos: 300, divide_pts: 900 }), 300);   // nunca mais que o lançamento
  assert.deepEqual(E.partesDivididas(ms), { ac: 5000 });   // 5.000 + 1.000 do clube − 1.000 da reserva
  const db = { membros: [{ id: 'eu', nome: 'Eu' }, { id: 'ac', nome: 'Acácio' }], programas: [{ id: 'p' }], contas: [{ id: 'c1', membro_id: 'eu', programa_id: 'p' }], movimentos: ms };
  const res = E.resumo(db, '2026-12-07');
  assert.equal(res.contas[0].calc.saldo, 12800);
  const eu = E.visaoMembro(res, db, 'eu'), ac = E.visaoMembro(res, db, 'ac');
  assert.equal(eu[0].calc.saldo, 7800); assert.equal(ac[0].calc.saldo, 5000); assert.equal(ac[0].naContaDe.id, 'eu');
});

test('leva 9.15: extrato da pessoa traz a parte dela guardada na conta de outro (prestação de contas)', () => {
  const ms = [
    mov('si', 'c1', 7000, { tipo: 'saldo_inicial', data: '2026-12-01' }),
    mov('sp', 'c1', 5000, { tipo: 'saldo_inicial', data: '2026-12-01', origem: 'parte', divide_com: 'ac', divide_pts: 5000, descricao: 'Saldo inicial — parte de Acácio' }),
    mov('cl', 'c1', 2000, { data: '2026-12-02', origem: 'clube', divide_com: 'ac', divide_pct: 50, valor_pago: 200 }),
    mov('rs', 'c1', 2000, { tipo: 'debito', data: '2026-12-03', origem: 'resgate', divide_com: 'ac', divide_pts: 1000 }),
    mov('es', 'c1', 800, { data: '2026-12-04', origem: 'atividade' })];
  const db = { membros: [{ id: 'eu', nome: 'Eu' }, { id: 'ac', nome: 'Acácio' }], programas: [{ id: 'p', nome: 'Accor' }], contas: [{ id: 'c1', membro_id: 'eu', programa_id: 'p' }], movimentos: ms, config: [] };
  const r = E.extrato(db, { membro: 'ac' }, '2026-12-07');
  assert.equal(r.contas.length, 1); const c = r.contas[0];
  assert.equal(c.naContaDe.id, 'eu'); assert.equal(c.membro.id, 'ac');
  assert.deepEqual(c.linhas.map(l => [l.entrada, l.saida, l.saldo]), [[5000, 0, 5000], [1000, 0, 6000], [0, 1000, 5000]]);
  assert.equal(c.linhas[1].valor_pago, 100); assert.equal(c.final, 5000);
  const r2 = E.extrato(db, { membro: 'ac', de: '2026-12-03' }, '2026-12-07');
  assert.equal(r2.contas[0].anterior, 6000); assert.equal(r2.contas[0].linhas.length, 1);
});

test('leva 9.18: prazo tirado do texto e notícias repetidas juntadas', () => {
  assert.equal(E.fimDoTexto('Bônus de até 100% até 7 de dezembro', '2026-12-05'), '2026-12-07');
  assert.equal(E.fimDoTexto('Promoção válida até 20/12', '2026-12-12'), '2026-12-20');
  assert.equal(E.fimDoTexto('Reserve até o dia 20 e ganhe 5 mil pontos', '2026-12-12'), '2026-12-20');
  assert.equal(E.fimDoTexto('Transferências até domingo (14/12)', '2026-12-12'), '2026-12-14');
  assert.equal(E.fimDoTexto('Vale até 10 de janeiro', '2026-12-28'), '2027-01-10');
  assert.equal(E.fimDoTexto('Termina em 05/01/2027', '2026-12-28'), '2027-01-05');
  assert.equal(E.fimDoTexto('Livelo dá 100% de bônus para a Smiles', '2026-12-12'), '');
  const a = { titulo: 'Transfira pontos do Uau Caixa com até 100% de bônus para o Azul Fidelidade', data: '2026-12-11', fonte: 'https://a/1', fonte_nome: 'Pontos pra Voar' };
  const b = { titulo: 'Azul Fidelidade oferece até 100% de bônus nas transferências do Uau Caixa', data: '2026-12-11', fonte: 'https://b/2', fonte_nome: 'Passageiro de Primeira' };
  const c = { titulo: 'Azul Fidelidade oferece até 80% de bônus nas transferências do Uau Caixa', data: '2026-12-11', fonte: 'https://c/3' };
  const d = { titulo: 'LATAM tem passagens nacionais a partir de 4.841 milhas', data: '2026-12-12', fonte: 'https://d/4' };
  assert.equal(E.mesmaNoticia(a, b), true); assert.equal(E.mesmaNoticia(b, c), false); assert.equal(E.mesmaNoticia(a, d), false);
  const j = E.juntarNoticias([a, b, d]);
  assert.equal(j.length, 2); assert.deepEqual(j[0].tambem_em, ['Passageiro de Primeira']);
  // promoção sem fim: usa o prazo do texto
  const r = E.promocoesParaRotas([{ origem: 'Livelo', destino: 'Smiles', bonus_pct: 100, inicio: '2026-12-01', fim: '', condicao: 'até 20/12' }], [], [{ id: 'l', nome: 'Livelo' }, { id: 's', nome: 'Smiles' }], '2026-12-12');
  assert.equal(r.vigentes.length, 1); assert.equal(r.vigentes[0].fimEstimado, '2026-12-20');
});

test('leva 9.19: promoções imperdíveis (fora da curva)', () => {
  const futuro = '2099-12-31';
  assert.match(E.ehImperdivel({ tipo: 'promocao', titulo: 'ALL Accor lança promoção com 5.000 pontos bônus e sem estadia mínima', resumo: 'Faça uma reserva até 20/12' }), /5\.000 pontos extras/);
  assert.match(E.ehImperdivel({ tipo: 'promocao', titulo: 'Ganhe 10 mil milhas extras na primeira viagem' }), /10\.000/);
  assert.match(E.ehImperdivel({ tipo: 'transferencia', titulo: 'Livelo → Smiles', bonus_pct: 100 }), /100% de bônus/);
  assert.equal(E.ehImperdivel({ tipo: 'transferencia', titulo: 'Esfera → TudoAzul', bonus_pct: 60 }), '');
  assert.match(E.ehImperdivel({ tipo: 'promocao', titulo: 'Compra de pontos Livelo com 100% de bônus' }), /compra de pontos/);
  assert.match(E.ehImperdivel({ tipo: 'resgate', titulo: 'Executiva para Paris', pontos: 70000, valor_reais: 9800 }, 25), /R\$ 140/);
  assert.equal(E.ehImperdivel({ tipo: 'resgate', titulo: 'Voos nacionais a partir de 5 mil milhas Smiles', pontos: 5100, valor_reais: 120 }, 25), '');
  assert.equal(E.ehImperdivel({ tipo: 'noticia', titulo: 'Smiles anuncia novas regras para 2027' }), '');
  assert.match(E.ehImperdivel({ tipo: 'noticia', titulo: 'qualquer', imperdivel: true, imperdivel_motivo: 'IA: preço histórico' }), /IA/);
  assert.equal(E.ehImperdivel({ tipo: 'transferencia', bonus_pct: 120, validade: '2020-01-01' }), '');   // já acabou
  assert.match(E.ehImperdivel({ tipo: 'transferencia', bonus_pct: 120, validade: futuro }), /120%/);
});

test('leva 11.8: cartão que pontua em 2 programas, com taxa nacional, internacional e na parceira (Horizon)', () => {
  const E = require('../docs/engine.js');
  const horizon = { id: 'k1', nome: 'Bradesco Horizon', membro_id: 'm', programa_id: 'p_united', pts_por_dolar: 0.5,
    pontuacao: JSON.stringify([{ programa_id: 'p_united', nac: 0.5, int: 1, parceiro: 'United', par: 1 }, { programa_id: 'p_marriott', nac: 1, int: 2, parceiro: 'Marriott', par: 2 }]) };
  const simples = { id: 'k2', nome: 'Azul', membro_id: 'm', programa_id: 'p_azul', pts_por_dolar: 2.5 };
  assert.equal(E.pontuacaoCartao(horizon).length, 2);
  assert.deepEqual(E.pontuacaoCartao(simples), [{ programa_id: 'p_azul', nac: 2.5, int: 0, parceiro: '', par: 0 }]);
  assert.deepEqual(E.pontosCompra(horizon, 1000, 'nacional').map(x => x.pontos), [500, 1000]);
  assert.deepEqual(E.pontosCompra(horizon, 1000, 'internacional').map(x => x.pontos), [1000, 2000]);
  assert.deepEqual(E.pontosCompra(simples, 1000, 'internacional').map(x => x.pontos), [2500]);   // sem taxa internacional, vale a nacional
  const r = E.melhorCartao([horizon, simples], 5500, 5.5, 'm', 'internacional');
  assert.equal(r[0].cartao.id, 'k1'); assert.equal(r[0].pontos, 3000); assert.equal(r[1].pontos, 2500);
  const n = E.melhorCartao([horizon, simples], 5500, 5.5, 'm');
  assert.equal(n[0].cartao.id, 'k2'); assert.equal(n[1].pontos, 1500);
});
