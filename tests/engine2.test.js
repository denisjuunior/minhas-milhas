const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');

const ACCOR = { id: 'p_accor', ganho_moeda: 'EUR', ganho_pts: 25,
  niveis: JSON.stringify([{ nome: 'Classic', bonus: 0, min: 0 }, { nome: 'Silver', bonus: 24, min: 2000 }, { nome: 'Gold', bonus: 48, min: 7000 }, { nome: 'Platinum', bonus: 76, min: 14000 }, { nome: 'Diamond', bonus: 100, min: 26000 }]) };

test('níveis: lê JSON, usa o primeiro se a conta não tiver nível', () => {
  assert.equal(E.niveis(ACCOR).length, 5);
  assert.equal(E.nivelDaConta(ACCOR, {}).nome, 'Classic');
  assert.equal(E.nivelDaConta(ACCOR, { status_nivel: 'Gold' }).bonus, 48);
  assert.equal(E.nivelDaConta({}, {}), null);
  assert.deepEqual(E.niveis({ niveis: 'quebrado{' }), []);
});

test('progresso de status: quanto falta para o próximo nível', () => {
  const p = E.progressoNivel(ACCOR, { status_nivel: 'Silver', status_pontos: 5000 });
  assert.equal(p.proximo.nome, 'Gold');
  assert.equal(p.falta, 2000);
  assert.equal(p.pct, 71);
  const comReserva = E.progressoNivel(ACCOR, { status_pontos: 5000 }, 2500);
  assert.equal(comReserva.proximo.nome, 'Platinum');
  assert.equal(comReserva.alcancadoPorPontos.nome, 'Gold');
});

test('quem já é Gold mira o Platinum, mesmo com poucos pontos de status no ano', () => {
  const p = E.progressoNivel(ACCOR, { status_nivel: 'Gold', status_pontos: 6000 });
  assert.equal(p.proximo.nome, 'Platinum');
  assert.equal(p.falta, 8000);
  assert.equal(E.progressoNivel(ACCOR, { status_nivel: 'Diamond', status_pontos: 30000 }).proximo, null);
});

test('reserva em euro: 25 pts por €10, bônus do Gold 48%', () => {
  const r = E.previsaoReserva({ valor: 400, moeda: 'EUR' }, ACCOR, { status_nivel: 'Gold' });
  assert.equal(r.base, 1000);
  assert.equal(r.bonus, 480);
  assert.equal(r.total, 1480);
  assert.equal(r.statusPts, 1000);
});

test('reserva em reais convertida pelo câmbio; categoria 12,5 por €10', () => {
  const r = E.previsaoReserva({ valor: 1260, moeda: 'BRL', cambio: 6.3, pts_por_10: 12.5 }, ACCOR, { status_nivel: 'Diamond' });
  assert.equal(Math.round(r.valorConvertido), 200);
  assert.equal(r.base, 250);
  assert.equal(r.total, 500);
});

test('reserva em reais sem câmbio não inventa pontos', () => {
  assert.equal(E.previsaoReserva({ valor: 1000, moeda: 'BRL' }, ACCOR, {}).total, 0);
});

test('noites entre check-in e check-out', () => {
  assert.equal(E.noites('2027-03-10', '2027-03-14'), 4);
  assert.equal(E.noites('', '2027-03-14'), 0);
});

test('VIP: período anual a partir do dia de renovação, conta convidados', () => {
  const vip = { id: 'v1', acessos_ano: 6, renova: '01-01' };
  const usos = [
    { vip_id: 'v1', data: '2026-03-01', pessoas: 2 },
    { vip_id: 'v1', data: '2026-11-20', pessoas: 1 },
    { vip_id: 'v1', data: '2025-12-30', pessoas: 1 },
    { vip_id: 'v2', data: '2026-05-01', pessoas: 1 },
    { vip_id: 'v1', data: '2026-06-01', pessoas: 1, excluido: true }
  ];
  const s = E.vipSaldo(vip, usos, '2026-12-05');
  assert.equal(s.inicio, '2026-01-01');
  assert.equal(s.usados, 3);
  assert.equal(s.restantes, 3);
  assert.equal(s.renovaEm, '2027-01-01');
  assert.equal(s.usos[0].data, '2026-11-20');
});

test('VIP: renovação no meio do ano e acesso ilimitado', () => {
  assert.equal(E.inicioPeriodo('07-15', '2026-03-01'), '2025-07-15');
  assert.equal(E.inicioPeriodo('07-15', '2026-08-01'), '2026-07-15');
  const s = E.vipSaldo({ id: 'pp', acessos_ano: '' }, [{ vip_id: 'pp', data: '2026-02-01' }], '2026-12-05');
  assert.equal(s.ilimitado, true);
  assert.equal(s.restantes, null);
  assert.equal(s.usados, 1);
});

function dbBase() {
  const mov = (id, conta, pts) => ({ id, conta_id: conta, data: '2026-12-01', tipo: 'credito', pontos: pts, criado_em: '2026-12-01T10:00' });
  return {
    membros: [{ id: 'eu', nome: 'Eu' }, { id: 'mae', nome: 'Mãe' }],
    programas: [{ id: 'lv', nome: 'Livelo' }, { id: 'az', nome: 'TudoAzul' }, { id: 'es', nome: 'Esfera' }, { id: 'sm', nome: 'Smiles' }],
    contas: [
      { id: 'c1', membro_id: 'eu', programa_id: 'lv' }, { id: 'c2', membro_id: 'eu', programa_id: 'az' },
      { id: 'c3', membro_id: 'mae', programa_id: 'lv' }, { id: 'c4', membro_id: 'eu', programa_id: 'es' }
    ],
    movimentos: [mov('m1', 'c1', 240000), mov('m2', 'c2', 10000), mov('m3', 'c3', 40000), mov('m4', 'c4', 50000)],
    config: []
  };
}
const ROTAS = [
  { id: 'r1', origem_id: 'lv', destino_id: 'az', proporcao: 1, bonus_atual: 100, bonus_ate: '2026-12-31', bonus_max: 100 },
  { id: 'r2', origem_id: 'es', destino_id: 'az', proporcao: 1, bonus_atual: 0, bonus_max: 80 },
  { id: 'r3', origem_id: 'lv', destino_id: 'sm', proporcao: 1, bonus_atual: 70, bonus_ate: '2026-11-30', bonus_max: 90 }
];

test('potencial: 240 mil Livelo com 100% viram 480 mil na Azul (o exemplo do Denilson)', () => {
  const res = E.resumo(dbBase(), '2026-12-05');
  const eu = E.potencial(res, [ROTAS[0]], 'atual', 'eu');
  const az = eu.find(x => x.programa_id === 'az');
  assert.equal(az.proprio, 10000);
  assert.equal(az.transferido, 240000);
  assert.equal(az.bonus, 240000);
  assert.equal(az.total, 490000);
});

test('potencial: cenários sem bônus / atual / melhor já visto; promo vencida não conta', () => {
  const res = E.resumo(dbBase(), '2026-12-05');
  const semB = E.potencial(res, ROTAS, 'nenhum').find(x => x.programa_id === 'az');
  assert.equal(semB.total, 10000 + 240000 + 40000 + 50000);
  const atual = E.potencial(res, ROTAS, 'atual').find(x => x.programa_id === 'az');
  assert.equal(atual.bonus, 280000);          // Livelo eu+mãe com 100%, Esfera sem promo
  const sm = E.potencial(res, ROTAS, 'atual').find(x => x.programa_id === 'sm');
  assert.equal(sm.bonus, 0);                  // promo da Smiles venceu em 30/11
  const melhor = E.potencial(res, ROTAS, 'melhor').find(x => x.programa_id === 'sm');
  assert.equal(melhor.bonus, Math.floor(280000 * 0.9));
  const melhorAz = E.potencial(res, ROTAS, 'melhor').find(x => x.programa_id === 'az');
  assert.equal(melhorAz.bonus, 280000 + 40000);
});

test('potencial: proporção diferente de 1:1', () => {
  const res = E.resumo(dbBase(), '2026-12-05');
  const r = E.potencial(res, [{ id: 'x', origem_id: 'es', destino_id: 'sm', proporcao: 0.5 }], 'nenhum', 'eu');
  assert.equal(r[0].transferido, 25000);
});
