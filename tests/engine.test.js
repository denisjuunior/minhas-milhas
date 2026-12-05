const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');

const cfg = { meses_padrao: 24 };
const mov = (o) => Object.assign({ id: Math.random().toString(36).slice(2), conta_id: 'c1', origem: 'cartao', criado_em: o.data + 'T10:00:00' }, o);

test('addMeses respeita fim de mês e ano bissexto', () => {
  assert.equal(E.addMeses('2026-01-31', 1), '2026-02-28');
  assert.equal(E.addMeses('2024-02-29', 12), '2025-02-28');
  assert.equal(E.addMeses('2026-12-04', 24), '2028-12-04');
  assert.equal(E.addMeses('2026-11-30', 3), '2027-02-28');
});

test('padrão: 2.000 pts vencem em 24 meses', () => {
  const r = E.conta([mov({ data: '2026-12-04', tipo: 'credito', pontos: 2000 })], {}, {}, cfg, '2026-12-04');
  assert.equal(r.saldo, 2000);
  assert.equal(r.lotes.length, 1);
  assert.equal(r.lotes[0].venc, '2028-12-04');
  assert.equal(r.lotes[0].motivo, 'padrao');
  assert.deepEqual(r.proximo, { venc: '2028-12-04', pontos: 2000 });
});

test('padrão configurável muda o prazo', () => {
  const r = E.conta([mov({ data: '2026-12-04', tipo: 'credito', pontos: 100 })], {}, {}, { meses_padrao: 18 }, '2026-12-04');
  assert.equal(r.lotes[0].venc, '2028-06-04');
});

test('prazo próprio do programa vence o padrão', () => {
  const r = E.conta([mov({ data: '2026-01-10', tipo: 'credito', pontos: 500 })], {}, { regra_meses: 36 }, cfg, '2026-12-04');
  assert.equal(r.lotes[0].venc, '2029-01-10');
  assert.equal(r.lotes[0].motivo, 'programa');
});

test('saída consome primeiro o lote que vence antes (FIFO por vencimento)', () => {
  const movs = [
    mov({ data: '2025-01-01', tipo: 'credito', pontos: 1000 }),
    mov({ data: '2026-01-01', tipo: 'credito', pontos: 3000 }),
    mov({ data: '2026-06-01', tipo: 'debito', pontos: 1500 })
  ];
  const r = E.conta(movs, {}, {}, cfg, '2026-12-04');
  assert.equal(r.saldo, 2500);
  assert.equal(r.lotes.length, 1);
  assert.equal(r.lotes[0].restante, 2500);
  assert.equal(r.lotes[0].venc, '2028-01-01');
});

test('validade informada (do extrato) é respeitada e consumida na ordem certa', () => {
  const movs = [
    mov({ data: '2026-12-01', tipo: 'saldo_inicial', pontos: 5000, validade: '2027-02-02' }),
    mov({ data: '2026-12-01', tipo: 'saldo_inicial', pontos: 7000, validade: '2027-10-01' }),
    mov({ data: '2026-12-03', tipo: 'debito', pontos: 1000 })
  ];
  const r = E.conta(movs, {}, {}, cfg, '2026-12-04');
  assert.equal(r.saldo, 11000);
  assert.equal(r.lotes[0].venc, '2027-02-02');
  assert.equal(r.lotes[0].restante, 4000);
  assert.equal(r.lotes[0].motivo, 'informada');
  assert.equal(r.lotes[0].inicial, true);
});

test('LATAM: status ativo — nada vence; status vencido volta ao normal', () => {
  const prog = { regra_status: true };
  const movs = [mov({ data: '2026-01-01', tipo: 'credito', pontos: 37000 })];
  const ativo = E.conta(movs, { status_ate: '2027-03-31' }, prog, cfg, '2026-12-04');
  assert.equal(ativo.protegido, 'status');
  assert.equal(ativo.lotes[0].venc, null);
  assert.equal(ativo.proximo, null);
  const caiu = E.conta(movs, { status_ate: '2026-06-30' }, prog, cfg, '2026-12-04');
  assert.equal(caiu.protegido, null);
  assert.equal(caiu.lotes[0].venc, '2028-01-01');
});

test('Accor: saldo todo renova 12 meses após a última atividade', () => {
  const prog = { regra_renova: true, regra_meses_renova: 12 };
  const movs = [
    mov({ data: '2025-03-01', tipo: 'credito', pontos: 8000 }),
    mov({ data: '2026-02-26', tipo: 'credito', pontos: 3000 })
  ];
  const r = E.conta(movs, {}, prog, cfg, '2026-12-04');
  assert.equal(r.lotes.length, 2);
  r.lotes.forEach(l => { assert.equal(l.venc, '2027-02-26'); assert.equal(l.motivo, 'atividade'); });
  assert.deepEqual(r.proximo, { venc: '2027-02-26', pontos: 11000 });
});

test('Accor: “última estadia” informada na conta conta como atividade', () => {
  const prog = { regra_renova: true, regra_meses_renova: 12 };
  const movs = [mov({ data: '2026-12-01', tipo: 'saldo_inicial', pontos: 19100 })];
  const r = E.conta(movs, { ultima_atividade: '2026-02-26' }, prog, cfg, '2026-12-04');
  assert.equal(r.lotes[0].venc, '2027-02-26');
});

test('Livelo: clube ativo interrompe o vencimento só daquele membro', () => {
  const prog = { regra_clube: true };
  const movs = [mov({ data: '2024-12-27', tipo: 'credito', pontos: 12400 })];
  const eu = E.conta(movs, { clube_ativo: true }, prog, cfg, '2026-12-04');
  assert.equal(eu.lotes[0].venc, null);
  assert.equal(eu.protegido, 'clube');
  const mae = E.conta(movs, { clube_ativo: false }, prog, cfg, '2026-12-04');
  assert.equal(mae.lotes[0].venc, '2026-12-27');
  assert.equal(mae.proximo.pontos, 12400);
});

test('lote vencido é sinalizado e “expirou” zera o lote', () => {
  const movs = [mov({ data: '2024-01-01', tipo: 'credito', pontos: 400 })];
  const r1 = E.conta(movs, {}, {}, cfg, '2026-12-04');
  assert.equal(r1.vencidos, 400);
  assert.equal(r1.lotes[0].vencido, true);
  const r2 = E.conta(movs.concat(mov({ data: '2026-01-01', tipo: 'expirou', pontos: 400 })), {}, {}, cfg, '2026-12-04');
  assert.equal(r2.saldo, 0);
  assert.equal(r2.lotes.length, 0);
  assert.equal(r2.vencidos, 0);
});

test('excluídos não contam', () => {
  const r = E.conta([mov({ data: '2026-01-01', tipo: 'credito', pontos: 400, excluido: true })], {}, {}, cfg, '2026-12-04');
  assert.equal(r.saldo, 0);
});

test('explicar() dá o texto da regra para a tela de lançar', () => {
  assert.match(E.explicar({}, cfg, {}, '2026-12-04', '2026-12-04').texto, /24 meses \(padrão\) — 04\/12\/2028/);
  assert.equal(E.explicar({ regra_clube: true }, cfg, { clube_ativo: 'TRUE' }, '2026-12-04', '2026-12-04').motivo, 'clube');
  assert.equal(E.explicar({ regra_status: true }, cfg, { status_ate: '2027-03-31' }, '2026-12-04', '2026-12-04').motivo, 'status');
  assert.equal(E.explicar({ regra_renova: true }, cfg, {}, '2026-12-04', '2026-12-04').venc, '2027-12-04');
});

test('resumo() + vencimentos() juntam a família', () => {
  const db = {
    membros: [{ id: 'eu', nome: 'Eu' }, { id: 'mae', nome: 'Mãe' }],
    programas: [{ id: 'lv', nome: 'Livelo', regra_clube: true }, { id: 'es', nome: 'Esfera' }],
    contas: [
      { id: 'c1', membro_id: 'eu', programa_id: 'lv', clube_ativo: true },
      { id: 'c2', membro_id: 'mae', programa_id: 'lv', clube_ativo: false },
      { id: 'c3', membro_id: 'eu', programa_id: 'es' }
    ],
    movimentos: [
      mov({ conta_id: 'c1', data: '2025-01-01', tipo: 'credito', pontos: 98200 }),
      mov({ conta_id: 'c2', data: '2024-12-27', tipo: 'credito', pontos: 12400 }),
      mov({ conta_id: 'c3', data: '2025-02-02', tipo: 'credito', pontos: 5000 })
    ],
    config: [{ id: 'meses_padrao', valor: 24 }]
  };
  const res = E.resumo(db, '2026-12-04');
  assert.equal(res.contas.length, 3);
  const v = E.vencimentos(res, 90);
  assert.equal(v.length, 2);
  assert.equal(v[0].membro.nome, 'Mãe');
  assert.equal(v[0].dias, 23);
  assert.equal(v[1].venc, '2027-02-02');
  assert.equal(E.vencimentos(res, 90, 'eu').length, 1);
});

test('fmtPts usa ponto de milhar', () => {
  assert.equal(E.fmtPts(388950), '388.950');
  assert.equal(E.fmtPts(-400), '−400');
});
