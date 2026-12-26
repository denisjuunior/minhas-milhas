// Testa o Code.gs no Node com imitações simples dos serviços do Google.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

function criarAmbiente(opts = {}) {
  const props = Object.assign({ CLIENT_ID: 'cid.apps.googleusercontent.com', EMAILS_PERMITIDOS: 'denilson@exemplo.com, outro@exemplo.com' }, opts.props || {});
  const cacheMem = {};
  const fetches = [];
  class Range {
    constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
    getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) { const v = (this.sh.data[this.r - 1 + i] || [])[this.c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; }
    setValues(v) { v.forEach(row => row.forEach(x => { if (typeof x === 'string' && x.length > 50000) throw new Error('A entrada contém mais que o limite máximo de 50000 caracteres em uma única célula.'); })); v.forEach((row, i) => { const ri = this.r - 1 + i; this.sh.data[ri] = this.sh.data[ri] || []; row.forEach((x, j) => { this.sh.data[ri][this.c - 1 + j] = x; }); }); this.sh.writes++; return this; }
    setFontWeight() { return this; } setBackground() { return this; } setNumberFormat() { return this; }
  }
  class Sheet {
    constructor(name) { this.name = name; this.data = []; this.writes = 0; }
    getLastRow() { let n = 0; this.data.forEach((r, i) => { if (r && r.some(x => x !== '' && x !== undefined)) n = i + 1; }); return n; }
    getMaxRows() { return 1000; }
    getRange(r, c, nr = 1, nc = 1) { return new Range(this, r, c, nr, nc); }
    setFrozenRows() {}
  }
  const sheets = {};
  const ctxDrive = { arquivos: [], pastas: {} };
  function pastaFake(nome) {
    return { getName: () => nome, getFiles: () => { const l = ctxDrive.arquivos.filter(a => a.pasta === nome).map(a => ({ getName: () => a.nome, setTrashed: (v) => { a.lixo = v; } })); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; },
      getFoldersByName: (n) => { const k = nome + '/' + n; const ex = ctxDrive.pastas[k]; return { hasNext: () => !!ex, next: () => ex }; },
      createFolder: (n) => { const f = pastaFake(nome + '/' + n); ctxDrive.pastas[nome + '/' + n] = f; return f; },
      createFile: (blob) => { const a = { id: 'f' + ctxDrive.arquivos.length, pasta: nome, nome: blob.nome, mime: blob.mime, bytes: blob.bytes }; ctxDrive.arquivos.push(a); return { getId: () => a.id, getUrl: () => 'https://drive.google.com/file/d/' + a.id + '/view', getName: () => a.nome }; } };
  }
  const ss = {
    getId: () => 'ss1', getUrl: () => 'https://docs.google.com/ss1',
    getSheetByName: n => sheets[n] || null,
    insertSheet: n => (sheets[n] = new Sheet(n)),
    getSheets: () => Object.values(sheets), deleteSheet: s => delete sheets[s.name]
  };
  const ctx = {
    console,
    LanguageApp: { translate: (t, de, para) => { ctx.__traduzidos = (ctx.__traduzidos || 0) + 1; return 'PT: ' + t; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
    CacheService: { getScriptCache: () => ({ get: k => cacheMem[k] || null, put: (k, v) => { cacheMem[k] = v; } }) },
    Utilities: {
      base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'), base64Encode: b => Buffer.from(b).toString('base64'),
      computeDigest: (_, s) => require('crypto').createHash('sha256').update(s).digest(),
      DigestAlgorithm: { SHA_256: 'sha256' }, getUuid: () => require('crypto').randomUUID(),
      formatDate: (d, tz, f) => f.includes('HH') ? d.toISOString() : d.toISOString().slice(0, 10),
      base64Decode: (b) => Buffer.from(b, 'base64'),
      newBlob: (bytes, mime, nome) => ({ bytes, mime, nome }), sleep: () => {}
    },
    UrlFetchApp: { fetchAll: (reqs) => { ctx.__fetchAll = (ctx.__fetchAll || 0) + 1; ctx.__urls = reqs.map(r => r.url); return reqs.map(r => { const k = Object.keys(opts.feeds || {}).find(k => r.url.indexOf(k) >= 0);
        return k ? { getResponseCode: () => 200, getContentText: () => opts.feeds[k] } : { getResponseCode: () => 404, getContentText: () => '' }; }); },
      fetch: (url, o) => { fetches.push(url);
      if (opts.paginas && opts.paginas[url]) { const pg = opts.paginas[url]; return { getResponseCode: () => pg.codigo, getContentText: () => pg.texto || '',
        getBlob: () => ({ getContentType: () => pg.imagem || 'text/html', getBytes: () => new Array(pg.tamanho || 4).fill(7) }) }; }
      if (/seats\.aero/.test(url)) { ctx.__seats = (ctx.__seats || []).concat([{ url, chave: o.headers['Partner-Authorization'] }]); const r = opts.seats || { data: [] }; return { getResponseCode: () => r.codigo || 200, getContentText: () => JSON.stringify(r) }; }
      if (/api\.anthropic\.com/.test(url) && opts.claudeSeq) { const corpo = JSON.parse(o.payload); ctx.__claude.push({ corpo }); const passo = opts.claudeSeq[Math.min(ctx.__claude.length - 1, opts.claudeSeq.length - 1)];
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ stop_reason: passo.stop, content: [{ type: 'text', text: passo.text }] }) }; }
      if (/api\.anthropic\.com/.test(url)) { const corpo = JSON.parse(o.payload); ctx.__claude.push({ corpo, chave: o.headers['x-api-key'], versao: o.headers['anthropic-version'] });
        const r = opts.claude; if (r === 'sem_credito') return { getResponseCode: () => 400, getContentText: () => JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }) };
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ content: [{ type: 'text', text: 'Vou pesquisar.' }, { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'x' } },
          { type: 'web_search_tool_result', tool_use_id: 's1', content: [{ type: 'web_search_result', url: 'https://pp.com/a', title: 'PP' }] },
          { type: 'text', text: 'Resultado:\n```json\n' + JSON.stringify(r || {}) + '\n```', citations: [{ type: 'web_search_result_location', url: 'https://pp.com/a', title: 'PP' }] }] }) }; }
      if (/generativelanguage.*models\?/.test(url)) { ctx.__listas = (ctx.__listas || 0) + 1; const ms = opts.modelos || ['gemini-3.5-flash', 'gemini-3.6-flash', 'gemini-3.6-flash-lite', 'gemini-3.1-pro', 'gemini-3.7-flash-preview'];
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ models: ms.map(n => ({ name: 'models/' + n, supportedGenerationMethods: ['generateContent'] })) }) }; }
      if (/generativelanguage/.test(url)) { const corpo = JSON.parse(o.payload);
        if (opts.limitados && opts.limitados.some(m => url.indexOf('/models/' + m + ':') >= 0)) { ctx.__gemini.push({ url, corpo }); return { getResponseCode: () => 429, getContentText: () => 'quota' }; }
        if (opts.aposentados && opts.aposentados.some(m => url.indexOf('/models/' + m + ':') >= 0)) { ctx.__gemini.push({ url, corpo, chave: o.headers['x-goog-api-key'] }); return { getResponseCode: () => 404, getContentText: () => '{"error":{"code":404}}' }; } ctx.__gemini.push({ url, corpo, chave: o.headers['x-goog-api-key'] });
        const r = typeof opts.gemini === 'function' ? opts.gemini(corpo) : (opts.gemini || {});
        const prefixo = r.__prefixo || ''; const fontes = r.__fontes; delete r.__prefixo; delete r.__fontes;
        return { getResponseCode: () => r.codigo || 200, getContentText: () => r.codigo ? 'erro' : JSON.stringify({ candidates: [{ content: { parts: [{ text: prefixo + '```json\n' + JSON.stringify(r) + '\n```' }] }, groundingMetadata: fontes ? { groundingChunks: fontes.map(f => ({ web: f })) } : undefined }] }) }; }
      const tok = decodeURIComponent(url.split('id_token=')[1]); const info = opts.tokens && opts.tokens[tok]; return { getResponseCode: () => info ? 200 : 400, getContentText: () => JSON.stringify(info || {}) }; } },
    SpreadsheetApp: { create: () => ss, openById: () => ss },
    DriveApp: { getFolderById: (id) => { ctxDrive.pai = id; return pastaFake('PAI'); },
      getFileById: (id) => ({ makeCopy: (nome, pasta) => { const a = { id: 'f' + ctxDrive.arquivos.length, pasta: pasta.getName(), nome }; ctxDrive.arquivos.push(a); return { getId: () => a.id }; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    Logger: { log(m) { if (process.env.DBG) console.log('LOG', m); } },
    GmailApp: { getInboxUnreadCount: () => 3, search: (q) => { ctx.__gmailQ = q; return (opts.emails || []).map(m => ({ getMessages: () => [{ getId: () => m.id, getSubject: () => m.assunto, getFrom: () => m.de, getDate: () => new Date(m.data + 'T12:00:00Z'), getPlainBody: () => m.texto }] })); } }
  };
  ctx.__gemini = []; ctx.__claude = [];
  ctx.__emails = []; ctx.__gatilhos = [];
  ctx.MailApp = { sendEmail: (o) => ctx.__emails.push(o) };
  ctx.ScriptApp = { getProjectTriggers: () => ctx.__gatilhos, deleteTrigger: (t) => { ctx.__gatilhos = ctx.__gatilhos.filter(x => x !== t); },
    newTrigger: (f) => { const t = { f, getHandlerFunction: () => f }; const b = { timeBased: () => b, everyDays: () => b, everyHours: (n) => { t.horas = n; return b; }, atHour: (h) => { t.h = h; return b; }, inTimezone: (z) => { t.tz = z; return b; }, create: () => { ctx.__gatilhos.push(t); return t; } }; return b; } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../gas/Engine.gs'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../gas/Code.gs'), 'utf8'), ctx);
  const futuro = Math.floor(Date.now() / 1000) + 3600;
  ctx.__props = props; ctx.__sheets = sheets; ctx.__drive = ctxDrive; ctx.__fetches = fetches; ctx.__futuro = futuro;
  ctx.post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).s);
  return ctx;
}
const tokOk = (fut) => ({ 'T-OK': { aud: 'cid.apps.googleusercontent.com', email: 'Denilson@exemplo.com', email_verified: 'true', exp: String(fut) },
  'T-OUTRO-APP': { aud: 'outro', email: 'denilson@exemplo.com', email_verified: 'true', exp: String(fut) },
  'T-ESTRANHO': { aud: 'cid.apps.googleusercontent.com', email: 'x@y.com', email_verified: 'true', exp: String(fut) } });

function amb(extra) { const fut = Math.floor(Date.now() / 1000) + 3600; return criarAmbiente(Object.assign({ tokens: tokOk(fut) }, extra || {})); }

test('setup cria abas, cabeçalhos e dados iniciais', () => {
  const g = amb();
  g.setup();
  assert.deepEqual(Object.keys(g.__sheets).sort(), ['Cartoes', 'Clubes', 'Cofre', 'Compras_Bonificadas', 'Config', 'Contas', 'Membros', 'Metas', 'Movimentos', 'Planos_Viagem', 'Programas', 'Promocoes', 'Reservas', 'SalaVIP', 'SalaVIP_Usos', 'Transferencias', 'Transferencias_Feitas', 'Vinculos', 'Vouchers']);
  assert.equal(g.__sheets.Membros.data[0][0], 'id');
  const r = g.post({ token: 'T-OK', acao: 'pull' });
  assert.equal(r.ok, true);
  assert.equal(r.dados.membros.length, 2);
  assert.equal(r.dados.programas.length, 6);
  const accor = r.dados.programas.find(p => p.id === 'p_accor');
  assert.equal(accor.regra_renova, true);
  assert.equal(accor.regra_meses_renova, 12);
  assert.equal(r.dados.programas.find(p => p.id === 'p_livelo').regra_clube, true);
  assert.equal(r.dados.config[0].valor, '24');
  g.setup(); // rodar de novo não duplica
  assert.equal(g.post({ token: 'T-OK', acao: 'pull' }).dados.membros.length, 2);
});

test('login: sem token, outro app, e-mail não permitido', () => {
  const g = amb(); g.setup();
  assert.equal(g.post({ acao: 'pull' }).erro, 'sem_login');
  assert.equal(g.post({ token: 'T-RUIM', acao: 'pull' }).erro, 'login_invalido');
  assert.equal(g.post({ token: 'T-OUTRO-APP', acao: 'pull' }).erro, 'login_invalido');
  assert.equal(g.post({ token: 'T-ESTRANHO', acao: 'pull' }).erro, 'sem_permissao');
  assert.equal(g.post({ token: 'T-OK', acao: 'ping' }).email, 'denilson@exemplo.com');
});

test('login fica em cache (não consulta o Google toda vez)', () => {
  const g = amb(); g.setup();
  g.post({ token: 'T-OK', acao: 'ping' }); g.post({ token: 'T-OK', acao: 'ping' }); g.post({ token: 'T-OK', acao: 'ping' });
  assert.equal(g.__fetches.length, 1);
});

test('push grava, pull devolve só o que mudou depois de “desde”', () => {
  const g = amb(); g.setup();
  const desde = new Date(Date.now() + 1000).toISOString();
  const t1 = new Date(Date.now() + 5000).toISOString();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'contas', registro: { id: 'c1', membro_id: 'm_eu', programa_id: 'p_livelo', clube_ativo: true, atualizado_em: t1 } },
    { tabela: 'movimentos', registro: { id: 'mv1', conta_id: 'c1', data: '2026-12-04', tipo: 'credito', pontos: 2000, origem: 'cartao', atividade: true, criado_em: t1, atualizado_em: t1 } }
  ] });
  assert.equal(r.ok, true); assert.equal(r.gravados, 2);
  const p = g.post({ token: 'T-OK', acao: 'pull', desde });
  assert.equal(p.dados.contas.length, 1);
  assert.equal(p.dados.contas[0].clube_ativo, true);
  assert.equal(p.dados.movimentos[0].pontos, 2000);
  assert.equal(p.dados.movimentos[0].data, '2026-12-04');
  assert.equal(p.dados.membros.length, 0); // não mudou depois de "desde"
});

test('última alteração vence; versão antiga é ignorada', () => {
  const g = amb(); g.setup();
  const ins = (nome, ts) => g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'membros', registro: { id: 'm_x', nome, atualizado_em: ts } }] });
  ins('Primeiro', '2026-12-04T10:00:00.000Z');
  ins('Novo', '2026-12-04T12:00:00.000Z');
  const velho = ins('Velho', '2026-12-04T11:00:00.000Z');
  assert.equal(velho.ignorados, 1);
  const m = g.post({ token: 'T-OK', acao: 'pull' }).dados.membros.filter(x => x.id === 'm_x');
  assert.equal(m.length, 1);
  assert.equal(m[0].nome, 'Novo');
});

test('mesmo id duas vezes no mesmo envio não duplica linha', () => {
  const g = amb(); g.setup();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'membros', registro: { id: 'm_y', nome: 'A', atualizado_em: '2026-12-04T10:00:00.000Z' } },
    { tabela: 'membros', registro: { id: 'm_y', nome: 'B', atualizado_em: '2026-12-04T10:00:01.000Z' } }
  ] });
  const m = g.post({ token: 'T-OK', acao: 'pull' }).dados.membros.filter(x => x.id === 'm_y');
  assert.equal(m.length, 1); assert.equal(m[0].nome, 'B');
});

test('validação recusa movimento inválido e não grava nada do lote', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'membros', registro: { id: 'm_z', nome: 'Z', atualizado_em: '2026-12-04T10:00:00.000Z' } },
    { tabela: 'movimentos', registro: { id: 'mv9', conta_id: 'c1', data: '04/12/2026', tipo: 'credito', pontos: 10, atualizado_em: '2026-12-04T10:00:00.000Z' } }
  ] });
  assert.equal(r.ok, false); assert.equal(r.erro, 'registro_invalido');
  assert.equal(g.post({ token: 'T-OK', acao: 'pull' }).dados.membros.filter(x => x.id === 'm_z').length, 0);
  assert.equal(g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'senhas', registro: { id: 'a', atualizado_em: 'x' } }] }).erro, 'tabela_invalida');
});

test('ação desconhecida e doGet', () => {
  const g = amb(); g.setup();
  assert.equal(g.post({ token: 'T-OK', acao: 'apagar_tudo' }).erro, 'acao_invalida');
  assert.equal(JSON.parse(g.doGet().s).ok, true);
});

// ---------------------------------------------------------------- leva 2
test('leva 2: setup cria as abas novas e semeia Accor + transferências', () => {
  const g = amb(); g.setup();
  ['Cartoes', 'SalaVIP', 'SalaVIP_Usos', 'Reservas', 'Transferencias', 'Cofre'].forEach(n => assert.ok(g.__sheets[n], 'falta aba ' + n));
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  const accor = d.programas.find(p => p.id === 'p_accor');
  assert.equal(JSON.parse(accor.niveis)[3].bonus, 76);
  assert.equal(accor.ganho_pts, 25);
  assert.equal(d.rotas.length, 6);
  assert.equal(d.rotas.find(r => r.id === 'r_livelo_azul').proporcao, 1);
});

test('leva 2: migração de planilha da leva 1 mantém dados e acrescenta colunas', () => {
  const g = amb();
  // simula planilha da leva 1: cabeçalho antigo de Programas e Contas
  g.setup();
  const sh = g.__sheets.Programas;
  const antigos = ['id', 'codigo', 'nome', 'tipo', 'cor', 'regra_meses', 'regra_renova', 'regra_meses_renova', 'regra_status', 'regra_clube', 'regulamento', 'ordem', 'atualizado_em', 'excluido'];
  sh.data.forEach(r => { r.length = antigos.length; });
  sh.data[0] = antigos.slice();
  const accorLinha = sh.data.findIndex(r => r[0] === 'p_accor');
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'membros', registro: { id: 'm_x', nome: 'Pai', atualizado_em: new Date(Date.now() + 1000).toISOString() } }] });
  g.setup();
  assert.equal(sh.data[0].length, 22);  // + logo (leva 6), regra_data_fixa (leva 8.3)
  assert.equal(sh.data[0][14], 'niveis');
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.ok(d.membros.find(m => m.nome === 'Pai'));
  assert.ok(JSON.parse(d.programas.find(p => p.id === 'p_accor').niveis).length === 5);
  assert.ok(accorLinha > 0);
});

test('leva 2: cabeçalho fora de ordem é recusado no setup', () => {
  const g = amb(); g.setup();
  g.__sheets.Contas.data[0][2] = 'mexido';
  assert.throws(() => g.setup(), /Não mexa na ordem/);
});

test('leva 2: grava VIP, usos, cartão co-branded, reserva e cofre', () => {
  const g = amb(); g.setup();
  const t = new Date(Date.now() + 1000).toISOString();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'cartoes', registro: { id: 'k1', nome: 'Azul Infinite', membro_id: 'm_eu', programa_id: 'p_azul', cobranded: true, cobrand_programa_id: 'p_azul', pts_por_dolar: 2.5, atualizado_em: t } },
    { tabela: 'vip', registro: { id: 'v1', nome: 'Priority Pass', membro_id: 'm_eu', acessos_ano: 4, convidados: 1, renova: '01-01', atualizado_em: t } },
    { tabela: 'vip_usos', registro: { id: 'u1', vip_id: 'v1', data: '2026-12-05', local: 'GRU T3', pessoas: 2, atualizado_em: t } },
    { tabela: 'reservas', registro: { id: 'h1', membro_id: 'm_eu', programa_id: 'p_accor', hotel: 'Novotel', checkin: '2027-01-10', checkout: '2027-01-12', valor: 1260, moeda: 'BRL', cambio: 6.3, pts_por_10: 25, situacao: 'prevista', pts_previstos: 740, atualizado_em: t } },
    { tabela: 'cofre', registro: { id: 'x1', dados: 'v1.AAAA.BBBB', atualizado_em: t } }
  ] });
  assert.equal(r.ok, true, r.mensagem);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(d.cartoes[0].cobranded, true);
  assert.equal(d.cartoes[0].pts_por_dolar, 2.5);
  assert.equal(d.vip_usos[0].pessoas, 2);
  assert.equal(d.reservas[0].cambio, 6.3);
  assert.equal(d.cofre[0].dados, 'v1.AAAA.BBBB');
});

test('leva 2: data inválida em reserva é recusada', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'reservas', registro: { id: 'h2', checkin: '10/01/2027', atualizado_em: new Date().toISOString() } }] });
  assert.equal(r.erro, 'registro_invalido');
});

// ---------------------------------------------------------------- leva 3
test('leva 3: abas Clubes e Transferencias_Feitas; colunas empresa/site e conferido_em', () => {
  const g = amb(); g.setup();
  assert.ok(g.__sheets.Clubes && g.__sheets.Transferencias_Feitas);
  assert.equal(g.__sheets.Programas.data[0][17], 'empresa');
  assert.equal(g.__sheets.Contas.data[0][11], 'conferido_em');
  const t = new Date(Date.now() + 1000).toISOString();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'programas', registro: { id: 'p_aeroplan', nome: 'Aeroplan', empresa: 'Air Canada', site: 'aircanada.com', atualizado_em: t } },
    { tabela: 'clubes', registro: { id: 'k1', nome: 'Clube Livelo', membro_id: 'm_eu', programa_id: 'p_livelo', pts_mes: 2000, dia: 12, valor_mes: 69.9, inicio: '2026-09-01', ativo: true, atualizado_em: t } },
    { tabela: 'transferencias', registro: { id: 't1', membro_id: 'm_eu', origem_id: 'p_livelo', destino_id: 'p_azul', data: '2026-12-05', pontos: 50000, proporcao: 1, bonus_pct: 100, recebido_base: 50000, recebido_bonus: 50000, atualizado_em: t } },
    { tabela: 'contas', registro: { id: 'c1', membro_id: 'm_eu', programa_id: 'p_livelo', conferido_em: '2026-12-05', atualizado_em: t } }
  ] });
  assert.equal(r.ok, true, r.mensagem);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(d.programas.find(p => p.id === 'p_aeroplan').empresa, 'Air Canada');
  assert.equal(d.clubes[0].ativo, true);
  assert.equal(d.clubes[0].valor_mes, 69.9);
  assert.equal(d.transferencias[0].bonus_pct, 100);
  assert.equal(d.contas[0].conferido_em, '2026-12-05');
});

test('leva 3: voucher em dólar canadense e regra nunca vence', () => {
  const g = amb(); g.setup();
  const t = new Date(Date.now() + 1000).toISOString();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'vouchers', registro: { id: 'v1', membro_id: 'm_eu', emissor: 'Air Canada', tipo: 'dinheiro', valor: 250.5, moeda: 'CAD', codigo: 'AC-123', validade: '2027-06-30', situacao: 'ativo', atualizado_em: t } },
    { tabela: 'programas', registro: { id: 'p_united', nome: 'MileagePlus', empresa: 'United Airlines', regra_nunca: true, atualizado_em: t } }
  ] });
  assert.equal(r.ok, true, r.mensagem);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(d.vouchers[0].valor, 250.5);
  assert.equal(d.vouchers[0].moeda, 'CAD');
  assert.equal(d.programas.find(p => p.id === 'p_united').regra_nunca, true);
});

test('leva 3: vínculo Accor → Qatar', () => {
  const g = amb(); g.setup();
  const t = new Date(Date.now() + 1000).toISOString();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'vinculos', registro: { id: 'vq', membro_id: 'm_eu', programa_id: 'p_accor', parceiro_id: 'p_qatar', pts_por_10: 5, moeda: 'EUR', ativo: true, desde: '2026-12-01', atualizado_em: t } }] });
  assert.equal(r.ok, true, r.mensagem);
  const v = g.post({ token: 'T-OK', acao: 'pull' }).dados.vinculos[0];
  assert.equal(v.pts_por_10, 5); assert.equal(v.ativo, true);
});

// ---------------------------------------------------------------- leva 4
test('leva 4: upload de print vai para Minhas Milhas › subpasta na pasta PAI', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'upload', pasta: 'promocoes', nome: 'Promo Livelo Azul 100%', mime: 'image/png', base64: Buffer.from('PNGDATA').toString('base64') });
  assert.equal(r.ok, true, r.mensagem);
  assert.match(r.anexo.url, /drive.google.com/);
  assert.equal(g.__drive.pai, '1CfjmoAD1jhO4AkQg8-Pp08c0Jq5-796y');
  const a = g.__drive.arquivos[0];
  assert.equal(a.pasta, 'PAI/Minhas Milhas/Promoções e regulamentos');
  assert.equal(a.nome, 'Promo Livelo Azul 100%.png');
  g.post({ token: 'T-OK', acao: 'upload', pasta: 'promocoes', nome: 'x', mime: 'application/pdf', base64: 'QQ==' });
  assert.equal(Object.keys(g.__drive.pastas).filter(k => k.endsWith('Promoções e regulamentos')).length, 1); // não duplica pasta
});
test('leva 4: upload recusa tipo estranho e exige login', () => {
  const g = amb(); g.setup();
  assert.equal(g.post({ token: 'T-OK', acao: 'upload', pasta: 'x', nome: 'a.exe', mime: 'application/x-msdownload', base64: 'QQ==' }).erro, 'anexo_invalido');
  assert.equal(g.post({ acao: 'upload', pasta: 'x', nome: 'a.png', mime: 'image/png', base64: 'QQ==' }).erro, 'sem_login');
});
test('leva 4: compra bonificada e reserva paga com pontos', () => {
  const g = amb(); g.setup();
  const t = new Date(Date.now() + 1000).toISOString();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'compras', registro: { id: 'b1', membro_id: 'm_eu', programa_id: 'p_livelo', loja: 'Netshoes', data: '2026-11-28', valor: 420, pts_por_real: 30, pts_previstos: 12600, prazo: '2027-01-27', situacao: 'pendente', anexo: '{"url":"x"}', atualizado_em: t } },
    { tabela: 'reservas', registro: { id: 'h9', tipo: 'hotel', membro_id: 'm_eu', programa_id: 'p_accor', checkin: '2027-01-10', checkout: '2027-01-11', valor: 500, moeda: 'BRL', cambio: 6.3, pts_usados: 2000, valor_pontos: 242, atualizado_em: t } }
  ] });
  assert.equal(r.ok, true, r.mensagem);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(d.compras[0].pts_por_real, 30);
  assert.equal(d.compras[0].prazo, '2027-01-27');
  assert.equal(d.reservas[0].valor_pontos, 242);
});

test('leva 5: IA lê extrato e cartão (sem nunca devolver número completo)', () => {
  const g = amb({ props: { GEMINI_KEY: 'k123' }, gemini: (corpo) => /cartão de crédito/.test(corpo.contents[0].parts[1].text)
    ? { nome: 'Azul Itaú Infinite', banco: 'Itaú', final: '4111 1111 1111 1234', cor: '#0A3D91', cobranded: true, programa: 'TudoAzul' }
    : { programa: 'Livelo', saldo: 245300, data_saldo: '2026-12-05', lancamentos: [{ data: '2026-12-01', descricao: 'Clube', pontos: 2000, tipo: 'credito' }] } });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_ler', tipo: 'extrato', mime: 'image/png', base64: 'aGVsbG8=', programas: ['Livelo', 'Esfera'] });
  assert.equal(r.ok, true); assert.equal(r.dados.saldo, 245300); assert.equal(r.dados.lancamentos.length, 1);
  const chamada = g.__gemini[0];
  assert.equal(chamada.chave, 'k123');
  assert.match(chamada.url, /gemini-3\.6-flash:generateContent$/);  // descobriu o Flash estável mais novo
  assert.equal(chamada.corpo.contents[0].parts[0].inline_data.mime_type, 'image/png');
  assert.match(chamada.corpo.contents[0].parts[1].text, /Livelo, Esfera/);
  assert.equal(chamada.corpo.generationConfig.responseMimeType, 'application/json');
  const c = g.post({ token: 'T-OK', acao: 'ia_ler', tipo: 'cartao', mime: 'image/jpeg', base64: 'aGVsbG8=', programas: [] });
  assert.equal(c.dados.final, '1234');
  assert.equal(g.post({ token: 'T-OK', acao: 'ia_ler', tipo: 'cartao', mime: 'text/html', base64: 'aGVsbG8=' }).erro, 'anexo_invalido');
  assert.equal(g.post({ acao: 'ia_ler', tipo: 'cartao', mime: 'image/png', base64: 'aGVsbG8=' }).erro, 'sem_login');
});

test('leva 5: IA sem chave, com limite e modelo configurável', () => {
  const g = amb(); g.setup();
  assert.equal(g.post({ token: 'T-OK', acao: 'ia_ler', tipo: 'voucher', mime: 'image/png', base64: 'aGVsbG8=' }).erro, 'sem_ia');
  const g2 = amb({ props: { GEMINI_KEY: 'k', GEMINI_MODELO: 'gemini-3-flash' }, gemini: { codigo: 429 } }); g2.setup();
  assert.equal(g2.post({ token: 'T-OK', acao: 'ia_ler', tipo: 'voucher', mime: 'image/png', base64: 'aGVsbG8=' }).erro, 'ia_limite');
  assert.match(g2.__gemini[0].url, /gemini-3-flash/);
});

test('leva 5: Gmail — lê só e-mails novos e devolve reservas e vouchers', () => {
  const emails = [
    { id: 'e1', assunto: 'Sua reserva no Novotel está confirmada', de: 'all@accor.com', data: '2026-11-20', texto: 'Reserva 123 Novotel Paris check-in 10/03/2027 ...' },
    { id: 'e2', assunto: 'Voucher Air Canada', de: 'noreply@aircanada.ca', data: '2026-11-21', texto: 'Your travel voucher CAD 300 ...' },
    { id: 'e3', assunto: 'Ofertas imperdíveis', de: 'promo@booking.com', data: '2026-11-22', texto: 'promo' },
    { id: 'e4', assunto: 'Já visto', de: 'x@airbnb.com', data: '2026-11-01', texto: 'antigo' }
  ];
  const g = amb({ props: { GEMINI_KEY: 'k' }, emails, gemini: (corpo) => ({ itens: [
    { id: 'e1', tipo: 'hotel', hotel: 'Novotel Paris', cidade: 'Paris', checkin: '2027-03-10', checkout: '2027-03-12', valor: 300, moeda: 'EUR', programa: 'Accor ALL' },
    { id: 'e2', tipo: 'voucher', emissor: 'Air Canada', valor: 300, moeda: 'CAD', validade: '2027-11-21' },
    { id: 'e3', tipo: 'nada' }, { id: 'zz', tipo: 'hotel' }] }) });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_gmail', dias: 90, vistos: ['e4'] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.itens.map(x => x.id), ['e1', 'e2']);
  assert.equal(r.itens[0].assunto, 'Sua reserva no Novotel está confirmada');
  assert.deepEqual(r.lidos, ['e1', 'e2', 'e3']);
  assert.match(g.__gmailQ, /newer_than:90d$/);
  assert.doesNotMatch(g.__gemini[0].corpo.contents[0].parts[0].text, /antigo/);
});

test('leva 5: IA descobre site e companhia para logos', () => {
  const g = amb({ props: { GEMINI_KEY: 'k' }, gemini: { itens: [{ nome: 'Aeroplan', empresa: 'Air Canada', site: 'https://www.aircanada.com/aeroplan' }] } }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_logos', nomes: ['Aeroplan'] });
  assert.deepEqual(JSON.parse(JSON.stringify(r.itens)), [{ nome: 'Aeroplan', empresa: 'Air Canada', site: 'www.aircanada.com' }]);
});

test('leva 5: colunas novas (foto do cartão, planos do clube) no fim', () => {
  const g = amb(); g.setup();
  const cab = g.__sheets.Cartoes.data[0]; assert.equal(cab[15], 'foto'); assert.ok(cab.indexOf('vip_renova') > 15); assert.equal(cab[cab.length - 1], 'pontuacao'); assert.equal(cab[cab.length - 7], 'gastos');
  const cc = g.__sheets.Clubes.data[0]; assert.ok(cc.indexOf('planos') > 0); assert.ok(cc.indexOf('ben_usos') > 0); assert.equal(cc[cc.length - 1], 'ciclo_ref');
});

test('leva 6: modelo aposentado (404) — descobre o Flash atual sozinho e guarda', () => {
  const g = amb({ props: { GEMINI_KEY: 'k', GEMINI_MODELO: 'gemini-2.5-flash' }, aposentados: ['gemini-2.5-flash'], modelos: ['gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.8-flash-lite'], gemini: { emissor: 'Air Canada' } });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_ler', tipo: 'voucher', mime: 'image/png', base64: 'aGVsbG8=' });
  assert.equal(r.ok, true); assert.equal(r.dados.emissor, 'Air Canada');
  assert.match(g.__gemini[0].url, /gemini-2\.5-flash/);
  assert.match(g.__gemini[1].url, /gemini-3\.8-flash:/);
  assert.equal(g.__props.GEMINI_MODELO_AUTO, 'gemini-3.8-flash');
  const g2 = amb({ props: { GEMINI_KEY: 'k' }, gemini: { emissor: 'x' } }); g2.setup();
  g2.post({ token: 'T-OK', acao: 'ia_ler', tipo: 'voucher', mime: 'image/png', base64: 'aGVsbG8=' });
  g2.post({ token: 'T-OK', acao: 'ia_ler', tipo: 'voucher', mime: 'image/png', base64: 'aGVsbG8=' });
  assert.equal(g2.__listas, 1);   // descobre uma vez e reaproveita
});

test('leva 6: promoções de transferência — IA com pesquisa Google', () => {
  const g = amb({ props: { GEMINI_KEY: 'k' }, gemini: () => ({ __prefixo: 'Encontrei estas promoções:\n', __fontes: [{ uri: 'https://passageirodeprimeira.com/x', title: 'PP' }],
    promocoes: [{ origem: 'Livelo', destino: 'Smiles', bonus_pct: 100, inicio: '2026-12-01', fim: '2026-12-08', condicao: 'Clube', fonte: 'https://smiles.com.br/promo' },
      { origem: 'Esfera', destino: 'Azul', bonus_pct: 0 }, { origem: 'X', destino: 'Y', bonus_pct: 50, inicio: '01/12/2026', fonte: 'javascript:alert(1)' }] }) });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_promocoes', hoje: '2026-12-05', rotas: ['Livelo → Smiles'], programas: ['Livelo', 'Smiles'] });
  assert.equal(r.ok, true);
  assert.equal(r.promocoes.length, 2);
  assert.equal(r.promocoes[0].fim, '2026-12-08');
  assert.equal(r.promocoes[1].inicio, ''); assert.equal(r.promocoes[1].fonte, '');
  assert.equal(r.fontes[0].url, 'https://passageirodeprimeira.com/x');
  const corpo = g.__gemini[0].corpo;
  assert.deepEqual(JSON.parse(JSON.stringify(corpo.tools)), [{ google_search: {} }]);
  assert.equal(corpo.generationConfig.responseMimeType, undefined);
  assert.match(corpo.contents[0].parts[0].text, /Livelo → Smiles/);
});
test('leva 6: cotação do dia pelo servidor', () => {
  const g = amb(); g.setup();
  const orig = g.UrlFetchApp.fetch;
  g.UrlFetchApp.fetch = (url, o) => /awesomeapi/.test(url) ? { getResponseCode: () => 200, getContentText: () => JSON.stringify({ EURBRL: { bid: '6.31' }, USDBRL: { bid: '5.42' } }) } : orig(url, o);
  const r = g.post({ token: 'T-OK', acao: 'cotacoes' });
  assert.equal(r.cotacoes.EUR, 6.31); assert.equal(r.cotacoes.USD, 5.42);
});

test('leva 6: planejar viagem e regra da loja com pesquisa', () => {
  const g = amb({ props: { GEMINI_KEY: 'k' }, gemini: (corpo) => /regra de pontuação da loja/.test(corpo.contents[0].parts[0].text)
    ? { loja: 'Centauro', dias_credito: 30, base: 'entrega', pts_por_real: 6, condicoes: 'até 30 dias após a entrega', fonte: 'https://livelo.com.br/centauro' }
    : { resumo: 'Qatar via Doha é a melhor', alternativas: [{ titulo: 'Qatar com stopover', classe: 'executiva', programa: 'Qatar Privilege Club', itinerario: ['GRU-DOH', 'DOH-PVG'], trecho: 'ida e volta', milhas_por_pessoa: 160000, taxas: 'US$ 300' },
      { titulo: 'sem programa', classe: 'economica', milhas_por_pessoa: 50000 }, { titulo: 'x', classe: 'luxo', programa: 'Smiles', milhas_por_pessoa: '90000' }], dicas: ['Livelo → Qatar em promoção'] } });
  g.setup();
  const v = g.post({ token: 'T-OK', acao: 'ia_viagem', pedido: 'China com parada', pessoas: 2, classes: ['executiva', 'hack'], carteira: [{ programa: 'Livelo', saldo: 300000, potencial: 300000 }], rotas: ['Livelo → Qatar 1:1'] });
  assert.equal(v.ok, true); assert.equal(v.alternativas.length, 2);
  assert.equal(v.alternativas[1].classe, 'economica'); assert.equal(v.alternativas[1].milhas_por_pessoa, 90000);
  const txt = g.__gemini[0].corpo.contents[0].parts[0].text;
  assert.match(txt, /Classes desejadas: executiva\./); assert.match(txt, /Livelo: 300000 pts/);
  assert.equal(g.post({ token: 'T-OK', acao: 'ia_viagem', pedido: ' ' }).erro, 'ia_viagem');
  const l = g.post({ token: 'T-OK', acao: 'ia_loja', loja: 'Centauro', programa: 'Livelo' });
  assert.deepEqual(JSON.parse(JSON.stringify(l.regra)), { loja: 'Centauro', dias_credito: 30, base: 'entrega', pts_por_real: 6, condicoes: 'até 30 dias após a entrega', fonte: 'https://livelo.com.br/centauro' });
});

test('leva 6.2: novidades das milhas e caminhos de transferência pela IA', () => {
  const g = amb({ props: { GEMINI_KEY: 'k' }, gemini: (corpo) => /NOVIDADES/.test(corpo.contents[0].parts[0].text)
    ? { itens: [{ tipo: 'resgate', titulo: 'Executiva para Lisboa por 80 mil', resumo: 'TAP', programas: ['TAP Miles&Go'], data: '2026-12-01', valor_reais: 10000, pontos: 80000, classe: 'executiva', fonte: 'https://x.com/a' },
      { tipo: 'xyz', titulo: 'Outra', fonte: 'ftp://nao' }, { resumo: 'sem título' }] }
    : { rotas: [{ origem: 'Livelo', destino: 'Smiles', envia: 1, recebe: 1 }, { origem: 'Livelo', destino: 'Accor', envia: 3.5, recebe: 1, minimo: 7000 }, { origem: 'A', destino: 'B', envia: 0, recebe: 1 }] } });
  g.setup();
  const n = g.post({ token: 'T-OK', acao: 'ia_noticias', programas: ['Livelo', 'TAP Miles&Go'] });
  assert.equal(n.itens.length, 2); assert.equal(n.itens[0].pontos, 80000); assert.equal(n.itens[1].tipo, 'noticia'); assert.equal(n.itens[1].fonte, '');
  assert.deepEqual(JSON.parse(JSON.stringify(g.__gemini[0].corpo.tools)), [{ google_search: {} }]);
  const r = g.post({ token: 'T-OK', acao: 'ia_rotas', programas: ['Livelo', 'Smiles', 'Accor ALL'] });
  assert.equal(r.rotas.length, 2); assert.equal(r.rotas[1].minimo, 7000);
  assert.equal(g.post({ token: 'T-OK', acao: 'ia_rotas', programas: ['Livelo'] }).erro, 'ia_rotas');
});

test('leva 7: Engine.gs é a mesma cópia do motor do app', () => {
  assert.equal(fs.readFileSync(path.join(__dirname, '../gas/Engine.gs'), 'utf8'), fs.readFileSync(path.join(__dirname, '../docs/engine.js'), 'utf8'));
});

test('leva 7: acesso do Acácio — só a parte dele e só leitura', () => {
  const fut = Math.floor(Date.now() / 1000) + 3600;
  const tokens = Object.assign(tokOk(fut), { 'T-ACA': { aud: 'cid.apps.googleusercontent.com', email: 'acacio@exemplo.com', email_verified: 'true', exp: String(fut) } });
  const g = criarAmbiente({ tokens }); g.setup();
  assert.equal(g.post({ token: 'T-ACA', acao: 'pull' }).erro, 'sem_permissao');
  const t = new Date(Date.now() + 5000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'membros', registro: { id: 'm_aca', nome: 'Acácio', email: 'Acacio@exemplo.com', acesso: 'leitura', atualizado_em: t } },
    { tabela: 'contas', registro: { id: 'c_eu', membro_id: 'm_eu', programa_id: 'p_accor', atualizado_em: t } },
    { tabela: 'contas', registro: { id: 'c_aca', membro_id: 'm_aca', programa_id: 'p_livelo', atualizado_em: t } },
    { tabela: 'movimentos', registro: { id: 'mv1', conta_id: 'c_eu', data: '2026-12-01', tipo: 'credito', pontos: 9000, origem: 'clube', divide_com: 'm_aca', divide_pct: 50, atualizado_em: t } },
    { tabela: 'movimentos', registro: { id: 'mv2', conta_id: 'c_eu', data: '2026-12-02', tipo: 'credito', pontos: 1000, origem: 'cartao', atualizado_em: t } },
    { tabela: 'movimentos', registro: { id: 'mv3', conta_id: 'c_aca', data: '2026-12-02', tipo: 'credito', pontos: 500, origem: 'cartao', atualizado_em: t } },
    { tabela: 'cofre', registro: { id: 'cf1', dados: 'xyz', atualizado_em: t } }] });
  const r = g.post({ token: 'T-ACA', acao: 'pull' });
  assert.equal(r.ok, true); assert.equal(r.papel, 'membro'); assert.equal(r.membro_id, 'm_aca');
  assert.deepEqual(r.dados.movimentos.map(m => m.id).sort(), ['mv1', 'mv3']);
  assert.deepEqual(r.dados.contas.map(c => c.id).sort(), ['c_aca', 'c_eu']);
  assert.equal(r.dados.cofre.length, 0);
  assert.equal(r.dados.membros.find(m => m.id === 'm_eu').email, '');
  assert.equal(g.post({ token: 'T-ACA', acao: 'push', ops: [] }).erro, 'somente_leitura');
  assert.equal(g.post({ token: 'T-ACA', acao: 'ia_ler' }).erro, 'somente_leitura');
  assert.equal(g.post({ token: 'T-ACA', acao: 'ping' }).papel, 'membro');
  assert.equal(g.post({ token: 'T-OK', acao: 'pull' }).papel, 'admin');
});

test('leva 7: resumo diário por e-mail, rico em HTML, e gatilho das 7h', () => {
  const g = amb(); g.setup();
  assert.equal(g.__gatilhos.length, 3); assert.equal(g.__gatilhos[0].h, 7); assert.equal(g.__gatilhos[0].tz, 'America/Sao_Paulo'); assert.equal(g.__gatilhos[1].horas, 4); assert.equal(g.__gatilhos[2].f, 'resumoTarde'); assert.equal(g.__gatilhos[2].h, 17);
  g.instalarGatilhos(); assert.equal(g.__gatilhos.length, 3);
  const hoje = g.hojeSP_(), t = new Date(Date.now() + 5000).toISOString();
  const addD = (n) => { const d = new Date(hoje + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'contas', registro: { id: 'c1', membro_id: 'm_eu', programa_id: 'p_smiles', atualizado_em: t } },
    { tabela: 'movimentos', registro: { id: 'm1', conta_id: 'c1', data: addD(-700), tipo: 'credito', pontos: 12000, origem: 'cartao', atualizado_em: t } },
    { tabela: 'promocoes', registro: { id: 'pm1', origem: 'Livelo', destino: 'Smiles', bonus_pct: 100, inicio: addD(-2), fim: addD(3), condicao: 'Clube <b>', atualizado_em: t } },
    { tabela: 'compras', registro: { id: 'cb1', membro_id: 'm_eu', programa_id: 'p_livelo', loja: 'Centauro', data: addD(-60), valor: 500, pts_por_real: 6, dias_credito: 30, data_entrega: addD(-50), situacao: 'pendente', atualizado_em: t } },
    { tabela: 'metas', registro: { id: 'mt1', titulo: 'China 2027', membro_id: '', programa_id: 'p_smiles', pontos: 20000, atualizado_em: t } }] });
  const assunto = g.resumoDiario();
  assert.equal(g.__emails.length, 1);
  const e = g.__emails[0];
  assert.equal(e.to, 'denn.junior@gmail.com'); assert.equal(e.name, 'Minhas Milhas'); assert.equal(e.subject, assunto);
  assert.match(e.subject, /vencem nos próximos 30 dias/);
  assert.match(e.htmlBody, /<!DOCTYPE html>/); assert.match(e.htmlBody, /Pontos vencendo/);
  assert.match(e.htmlBody, /Promoções de transferência/); assert.match(e.htmlBody, /\+100%/);
  assert.match(e.htmlBody, /Centauro/); assert.match(e.htmlBody, /reclamação está pronta/);
  assert.match(e.htmlBody, /China 2027/); assert.match(e.htmlBody, /Abrir o Minhas Milhas/);
  assert.doesNotMatch(e.htmlBody, /Clube <b>/);   // texto escapado
  g.__props.EMAIL_RESUMO = 'outro@exemplo.com'; g.resumoDiario(); assert.equal(g.__emails[1].to, 'outro@exemplo.com');
});

test('leva 7: backup mensal guarda cópia da planilha e mantém as 12 mais recentes', () => {
  const g = amb(); g.setup();
  for (let i = 0; i < 14; i++) { g.__drive.arquivos.push({ id: 'x' + i, pasta: 'PAI/Minhas Milhas/Backups', nome: 'Minhas Milhas — backup 2025-' + String(i % 12 + 1).padStart(2, '0') + '-' + String(i).padStart(2, '0') }); }
  g.backupMensal_();
  const bks = g.__drive.arquivos.filter(a => a.pasta === 'PAI/Minhas Milhas/Backups');
  assert.equal(bks.filter(a => !a.lixo).length, 12);
  assert.ok(bks.some(a => a.nome === 'Minhas Milhas — backup ' + g.hojeSP_() && !a.lixo));
});

test('leva 7.1: pesquisa com cota esgotada tenta outros modelos Flash e guarda o que funcionou', () => {
  const g = amb({ props: { GEMINI_KEY: 'k', GEMINI_MODELO: 'gemini-3.6-flash' }, limitados: ['gemini-3.6-flash'], modelos: ['gemini-3.6-flash', 'gemini-3.6-flash-lite', 'gemini-3.5-flash'], gemini: { promocoes: [] } });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_promocoes', rotas: [], programas: ['Livelo'] });
  assert.equal(r.ok, true);
  assert.equal(g.__props.GEMINI_MODELO_BUSCA, 'gemini-3.6-flash-lite');
  g.__gemini.length = 0;
  g.post({ token: 'T-OK', acao: 'ia_promocoes', rotas: [], programas: ['Livelo'] });
  assert.match(g.__gemini[0].url, /gemini-3\.6-flash-lite:/);   // próxima pesquisa já vai direto no que funcionou
  const g2 = amb({ props: { GEMINI_KEY: 'k' }, limitados: ['gemini-3.6-flash', 'gemini-3.6-flash-lite', 'gemini-3.5-flash'], modelos: ['gemini-3.6-flash', 'gemini-3.6-flash-lite', 'gemini-3.5-flash'], gemini: {} });
  g2.setup();
  const e = g2.post({ token: 'T-OK', acao: 'ia_noticias', programas: ['Livelo'] });
  assert.equal(e.erro, 'ia_limite_busca'); assert.match(e.mensagem, /faturamento/);
});

test('leva 7.1: Claude pago para consulta ampla, Gemini grátis como reserva', () => {
  const promo = { promocoes: [{ origem: 'Livelo', destino: 'Smiles', bonus_pct: 100, inicio: '2026-12-01', fim: '2026-12-08' }] };
  const g = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk-ant' }, claude: promo, gemini: { promocoes: [] } }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_promocoes', rotas: [], programas: ['Livelo'], amplo: true });
  assert.equal(r.provedor, 'claude'); assert.equal(r.promocoes.length, 1); assert.equal(r.fontes[0].url, 'https://pp.com/a');
  const c = g.__claude[0];
  assert.equal(c.chave, 'sk-ant'); assert.equal(c.versao, '2023-06-01'); assert.equal(c.corpo.model, 'claude-sonnet-5-5');
  assert.equal(c.corpo.tools[0].type, 'web_search_20250305');
  assert.equal(g.__gemini.length, 0);
  assert.equal(Object.keys(g.__props).filter(k => /^CLAUDE_USO_/.test(k)).map(k => g.__props[k])[0], '1');
  // busca automática (não ampla): Gemini primeiro
  const a = g.post({ token: 'T-OK', acao: 'ia_promocoes', rotas: [], programas: ['Livelo'] });
  assert.equal(a.provedor, 'gemini'); assert.equal(g.__claude.length, 1);
  // sem crédito no Claude: cai no Gemini
  const g2 = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk-ant' }, claude: 'sem_credito', gemini: promo }); g2.setup();
  const b = g2.post({ token: 'T-OK', acao: 'ia_promocoes', rotas: [], programas: ['Livelo'], amplo: true });
  assert.equal(b.ok, true); assert.equal(b.provedor, 'gemini'); assert.equal(b.promocoes.length, 1);
  // Gemini sem cota na busca automática: usa o Claude
  const g3 = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk-ant' }, claude: promo, limitados: ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.6-flash-lite', 'gemini-3.1-pro'] }); g3.setup();
  assert.equal(g3.post({ token: 'T-OK', acao: 'ia_promocoes', rotas: [], programas: ['Livelo'] }).provedor, 'claude');
  // trava de gasto do mês
  const g4 = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk-ant', CLAUDE_LIMITE_MES: '0' }, claude: promo, gemini: promo }); g4.setup();
  assert.equal(g4.post({ token: 'T-OK', acao: 'ia_promocoes', rotas: [], programas: ['Livelo'], amplo: true }).provedor, 'gemini'); assert.equal(g4.__claude.length, 0);
  // sem chave do Claude: só Gemini, como antes
  const g5 = amb({ props: { GEMINI_KEY: 'k' }, gemini: promo }); g5.setup();
  assert.equal(g5.post({ token: 'T-OK', acao: 'ia_noticias', programas: [], amplo: true }).provedor, 'gemini');
});

test('leva 8: novidades por RSS (português e inglês), organizadas pelo Gemini sem pesquisa', () => {
  const hoje = new Date().toISOString().slice(0, 10);
  const rss = (itens) => '<?xml version="1.0"?><rss><channel>' + itens.map(i => '<item><title><![CDATA[' + i[0] + ']]></title><link>' + i[1] + '</link><pubDate>' + new Date().toUTCString() + '</pubDate><description><![CDATA[<p>' + i[2] + '</p>]]></description></item>').join('') + '</channel></rss>';
  const feeds = {
    'passageirodeprimeira.com': rss([['Livelo dá 100% de bônus para a Smiles', 'https://pp.com/livelo-smiles', 'Até 08/12 para clientes Clube.'], ['Riyadh Air revela cabines', 'https://pp.com/riyadh', 'Aviação.']]),
    'onemileatatime.com': '<feed><entry><title>AAdvantage business class sweet spot to Asia &amp; more</title><link href="https://omaat.com/aa"/><updated>' + new Date().toISOString() + '</updated><summary>Fly JAL business for 60k miles.</summary></entry></feed>'
  };
  const g = amb({ props: { GEMINI_KEY: 'k' }, feeds, gemini: (corpo) => {
    const t = corpo.contents[0].parts[0].text;
    assert.match(t, /MAXIMIZAR/); assert.equal(corpo.tools, undefined);   // sem pesquisa no Google
    const id = (s) => Number((t.match(new RegExp('\\[(\\d+)\\][^\\n]*' + s)) || [])[1]);
    return { itens: [
      { id: id('Livelo dá 100%'), util: true, tipo: 'transferencia', titulo: 'Livelo → Smiles com 100%', resumo: 'Clube', programas: ['Livelo', 'Smiles'], origem: 'Livelo', destino: 'Smiles', bonus_pct: 100, fim: '2026-12-08' },
      { id: id('AAdvantage business'), util: true, tipo: 'resgate', titulo: 'Executiva para a Ásia por 60 mil AAdvantage', resumo: 'JAL', programas: ['AAdvantage'], pontos: 60000, valor_usd: 4500, classe: 'executiva' },
      { id: id('Riyadh'), util: false }] };
  } });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'noticias_rss', programas: ['Livelo', 'Smiles', 'Aadvantage'] });
  assert.equal(r.ok, true); assert.equal(r.provedor, 'rss'); assert.equal(r.organizado, true);
  assert.equal(r.itens.length, 2);
  const aa = r.itens.find(x => x.tipo === 'resgate');
  assert.equal(aa.idioma, 'en'); assert.equal(aa.fonte, 'https://omaat.com/aa'); assert.equal(aa.valor_usd, 4500);
  assert.equal(r.promocoes.length, 1); assert.equal(r.promocoes[0].bonus_pct, 100); assert.equal(r.promocoes[0].fonte, 'https://pp.com/livelo-smiles');
  assert.ok(r.fontes.find(f => f.nome === 'Passageiro de Primeira').ok); assert.ok(!r.fontes.find(f => f.nome === 'Melhores Destinos').ok);
  assert.equal(g.__gemini.length, 1);
  g.post({ token: 'T-OK', acao: 'noticias_rss', programas: ['Livelo', 'Smiles', 'Aadvantage'] }); assert.equal(g.__fetchAll, 1);   // feeds guardados por 1 h
  // sem IA (sem chave): ainda traz as matérias de milhas, com tipo aproximado
  const g2 = amb({ feeds }); g2.setup();
  const r2 = g2.post({ token: 'T-OK', acao: 'noticias_rss', programas: [] });
  assert.equal(r2.organizado, false); assert.ok(r2.itens.some(x => x.tipo === 'transferencia')); assert.ok(r2.itens.some(x => x.tipo === 'resgate'));
});

test('leva 8.1: buscas nos sites usam os programas cadastrados e o e-mail lembra os benefícios do clube', () => {
  const g = amb({ props: {}, feeds: {} }); g.setup();
  const f = g.feedsDosProgramas_(['Livelo', 'Iberia Plus', 'Avios']);
  assert.equal(f.length, 2); assert.match(f[0][1], /%22Iberia\+Plus%22/); assert.equal(f[1][2], 'en');
  g.post({ token: 'T-OK', acao: 'noticias_rss', programas: ['Iberia Plus'] });
  assert.ok(g.__drive !== undefined);
  const hoje = g.hojeSP_(), t = new Date(Date.now() + 5000).toISOString();
  const addM = (n) => { const d = new Date(hoje + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
  // nível 1 vence daqui a ~15 dias, qualquer que seja a data de hoje (antes dependia do dia em que o teste rodava)
  let base = g.MMEngine.addDias(hoje, 15); while (Number(base.slice(8, 10)) > 28) base = g.MMEngine.addDias(base, -1);
  const diaBase = Number(base.slice(8, 10)), assinado = (() => { const d = new Date(base + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 16); return d.toISOString().slice(0, 10); })();
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'clubes', registro: { id: 'kb', nome: 'ALL Signature', membro_id: 'm_eu', programa_id: 'p_accor', pts_mes: 1000, dia: diaBase, inicio: hoje, ativo: true, assinado_em: assinado, ben_nome: 'Experiência Absolute', ben_cada: 4, ben_validade: 12, ben_niveis: 3, atualizado_em: t } }] });
  g.resumoDiario();
  const html = g.__emails[0].htmlBody;
  assert.match(html, /Benefícios do clube para usar/); assert.match(html, /nível 3/);
  assert.match(g.__emails[0].subject, /benefício do clube/i);   // o nível 1 vence em menos de 30 dias
});

test('leva 8.2: IA pesquisa as salas VIP do cartão (salas próprias + programas) por aeroporto', () => {
  const resp = { resumo: 'Centurion ilimitada', beneficios: [{ nome: 'The Centurion Lounge', acessos_ano: null, acompanhantes: '2' }, { nome: 'Priority Pass', acessos_ano: 0, acompanhantes: '' }],
    salas: [{ beneficio: 'The Centurion Lounge', aeroporto: 'gru', cidade: 'Guarulhos', pais: 'Brasil', sala: 'The Centurion Lounge', terminal: 'T3' },
            { beneficio: 'Priority Pass', aeroporto: 'LIS-1', cidade: 'Lisboa', pais: 'Portugal', sala: 'ANA Lounge' }, { aeroporto: 'XXX' }, { sala: 'sem aeroporto' }] };
  const g = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk-ant' }, claude: resp }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_salas', cartao: 'Amex Platinum', banco: 'Bradesco', acessos: ['Priority Pass ilimitado'], amplo: true });
  assert.equal(r.ok, true); assert.equal(r.provedor, 'claude');
  assert.equal(r.salas.length, 2); assert.equal(r.salas[0].aeroporto, 'GRU'); assert.equal(r.salas[1].aeroporto, 'LIS');
  assert.equal(r.beneficios[0].acessos_ano, ''); assert.equal(r.fontes[0].url, 'https://pp.com/a');
  const prompt = JSON.stringify(g.__claude[0].corpo);
  assert.ok(/Amex Platinum/.test(prompt) && /Bradesco/.test(prompt) && /Priority Pass ilimitado/.test(prompt) && /Centurion/.test(prompt));
  assert.equal(g.post({ token: 'T-OK', acao: 'ia_salas', cartao: '' }).erro, 'ia_salas');
  // sem Claude: Gemini responde
  const g2 = amb({ props: { GEMINI_KEY: 'k' }, gemini: resp }); g2.setup();
  assert.equal(g2.post({ token: 'T-OK', acao: 'ia_salas', cartao: 'LATAM Pass Black' }).provedor, 'gemini');
  // colunas novas no fim
  { const cc = g.__sheets.Cartoes.data[0]; assert.ok(cc.indexOf('vip_salas') === cc.indexOf('vip_extras') + 1 && cc.indexOf('vip_extras') > 15); }
  assert.equal(g.__sheets.SalaVIP.data[0].slice(-1)[0], 'cartao_item');
});

test('leva 8.3: data fixa de vencimento e número no programa ficam como texto', () => {
  const g = amb(); g.setup();
  assert.equal(g.__sheets.Programas.data[0].slice(-1)[0], 'regra_data_fixa');
  assert.equal(g.__sheets.Contas.data[0].slice(-1)[0], 'numero');
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'programas', registro: { id: 'p_stix', codigo: 'ST', nome: 'Stix', tipo: 'outro', cor: '#000', regra_data_fixa: '09-01', ordem: 9, atualizado_em: new Date(Date.now() + 5000).toISOString() } },
    { tabela: 'contas', registro: { id: 'c_stix', membro_id: 'm_eu', programa_id: 'p_stix', numero: '000123456789', atualizado_em: new Date(Date.now() + 5000).toISOString() } }] });
  assert.equal(r.ok, true, JSON.stringify(r));
  const p = g.__sheets.Programas.data.find(l => l[0] === 'p_stix'), cab = g.__sheets.Programas.data[0];
  assert.equal(p[cab.indexOf('regra_data_fixa')], '09-01');
  const c = g.__sheets.Contas.data.find(l => l[0] === 'c_stix'), cc = g.__sheets.Contas.data[0];
  assert.equal(c[cc.indexOf('numero')], '000123456789');
});


test('leva 9: o servidor guarda o plano da viagem (com rota e palavras) e registra a consulta', () => {
  const resp = { resumo: 'Vá de Qatar', alternativas: [{ titulo: 'Qatar executiva', classe: 'executiva', programa: 'Qatar Privilege Club', milhas_por_pessoa: 85000, itinerario: ['GRU-DOH', 'DOH-PEK'] }],
    rota: { origem_iata: 'gru', destinos_iata: ['PEK', 'pvg', 'XX'], janela_inicio: '2027-10-01', janela_fim: 'outubro' }, palavras: ['China', 'Pequim', 'Doha'] };
  const g = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk-ant' }, claude: resp }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_viagem', amplo: true, id: 'vg_teste', pedido: 'China em outubro', classes: ['executiva'], pessoas: 2 });
  assert.equal(r.ok, true); assert.equal(r.guardado, true);
  const p = g.post({ token: 'T-OK', acao: 'pull', desde: '' }).dados.planos.find(x => x.id === 'vg_teste');
  assert.ok(p, 'plano gravado na aba Planos_Viagem');
  assert.equal(p.iata_origem, 'GRU'); assert.equal(p.iata_destino, 'PEK,PVG'); assert.equal(p.janela_ini, '2027-10-01'); assert.equal(p.janela_fim, '');
  assert.equal(p.palavras, 'China, Pequim, Doha'); assert.equal(p.acompanhar, true); assert.equal(p.pessoas, 2);
  assert.equal(JSON.parse(p.resultado).alternativas[0].milhas_por_pessoa, 85000);
  const u = g.post({ token: 'T-OK', acao: 'ia_uso' });
  assert.equal(u.claude.usado, 1); assert.equal(u.claude.ativo, true); assert.equal(u.seats, false);
  assert.equal(u.log[0].acao, 'ia_viagem'); assert.equal(u.log[0].provedor, 'claude'); assert.equal(u.log[0].ok, true);
});

test('leva 9: Claude em partes (pause_turn) continua e conta uma consulta só; JSON com vírgula sobrando é aceito', () => {
  const final = 'Achei:\n```json\n{"resumo":"ok","alternativas":[{"programa":"Smiles","classe":"economica","milhas_por_pessoa":50000,},]}\n```';
  const g = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk-ant' }, claudeSeq: [{ stop: 'pause_turn', text: 'pesquisando…' }, { stop: 'end_turn', text: final }] }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_viagem', amplo: true, id: 'vg2', pedido: 'Lisboa' });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.alternativas.length, 1);
  assert.equal(g.__claude.length, 2); assert.equal(g.__claude[1].corpo.messages.length, 2);   // reenviou com o que já tinha
  assert.equal(g.post({ token: 'T-OK', acao: 'ia_uso' }).claude.usado, 1);
  // resposta cortada: erro claro, registrado no histórico como falha (e cai no Gemini)
  const g2 = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk-ant' }, claudeSeq: [{ stop: 'max_tokens', text: '{"resumo": "cortad' }], gemini: { codigo: 500 } }); g2.setup();
  const r2 = g2.post({ token: 'T-OK', acao: 'ia_viagem', amplo: true, pedido: 'Lisboa' });
  assert.equal(r2.ok, false);
  const log = g2.post({ token: 'T-OK', acao: 'ia_uso' }).log;
  assert.ok(log.some(x => x.provedor === 'claude' && !x.ok && /cortada/.test(x.msg)), JSON.stringify(log));
});

test('leva 9: assentos com milhas pelo seats.aero (chave opcional) e oportunidades no e-mail', () => {
  const seats = { data: [
    { Date: '2027-10-05', Source: 'qatar', Route: { OriginAirport: 'GRU', DestinationAirport: 'PEK' }, JAvailable: true, JMileageCost: '85000', JRemainingSeats: 2, JDirect: false, JAirlines: 'QR', YAvailable: true, YMileageCost: '40000' },
    { Date: '2027-10-07', Source: 'smiles', Route: { OriginAirport: 'GRU', DestinationAirport: 'PVG' }, JAvailable: true, JMileageCost: '150000', JRemainingSeats: 1, JAirlines: 'ET' },
    { Date: '2027-10-08', Source: 'american', Route: { OriginAirport: 'GRU', DestinationAirport: 'PEK' }, JAvailable: false, JMileageCost: '0' }] };
  const g0 = amb({ props: { GEMINI_KEY: 'k' } }); g0.setup();
  assert.equal(g0.post({ token: 'T-OK', acao: 'award_busca', origem: 'GRU', destino: 'PEK' }).erro, 'sem_seats');
  const g = amb({ props: { GEMINI_KEY: 'k', SEATS_AERO_KEY: 'pro_abc' }, seats }); g.setup();
  assert.equal(g.post({ token: 'T-OK', acao: 'award_busca', origem: 'G', destino: 'PEK' }).erro, 'award_busca');
  const r = g.post({ token: 'T-OK', acao: 'award_busca', origem: 'gru', destino: 'PEK, pvg', ini: '2027-10-01', fim: '2027-10-31', cabines: ['executiva'], programas: ['qatar', 'smiles', 'hack'] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.itens.map(x => [x.programa, x.milhas, x.destino]), [['Qatar Privilege Club', 85000, 'PEK'], ['Smiles', 150000, 'PVG']]);
  const q = g.__seats[0];
  assert.equal(q.chave, 'pro_abc');
  assert.match(q.url, /origin_airport=GRU&destination_airport=PEK%2CPVG/); assert.match(q.url, /cabins=business/); assert.match(q.url, /start_date=2027-10-01&end_date=2027-10-31/); assert.match(q.url, /sources=qatar%2Csmiles/);
  // plano acompanhado: e-mail das 7h confere os assentos e mostra a oportunidade
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'programas', registro: { id: 'p_qatar', codigo: 'QR', nome: 'Qatar Privilege Club', tipo: 'aereo', cor: '#5C0632', ordem: 30, atualizado_em: new Date(Date.now() + 5000).toISOString() } },
    { tabela: 'planos', registro: { id: 'pl1', pedido: 'China em outubro', data: '2026-12-06', acompanhar: true, palavras: 'China', iata_origem: 'GRU', iata_destino: 'PEK,PVG', janela_ini: '2027-10-01', janela_fim: '2027-10-31', cabine: 'executiva', milhas_max: 100000,
      resultado: JSON.stringify({ alternativas: [{ programa: 'Qatar Privilege Club', classe: 'executiva', milhas_por_pessoa: 85000 }] }), atualizado_em: new Date(Date.now() + 5000).toISOString() } }] });
  const assunto = g.resumoDiario();
  assert.match(assunto, /oportunidade/i);
  const mail = g.__emails[g.__emails.length - 1].htmlBody;
  assert.match(mail, />Oportunidades</); assert.match(mail, /85\.000/); assert.ok(!/150\.000/.test(mail), 'acima do limite de milhas não entra');
  const p = g.post({ token: 'T-OK', acao: 'pull', desde: '' }).dados.planos.find(x => x.id === 'pl1');
  assert.equal(JSON.parse(p.award).itens.length, 2); assert.ok(p.award_em);
  // award_plano pelo app
  const ap = g.post({ token: 'T-OK', acao: 'award_plano', id: 'pl1' });
  assert.equal(ap.ok, true); assert.equal(ap.itens.length, 2);
});

test('leva 9.6: cartão a partir do link (texto + foto da página) e colunas da anuidade', () => {
  const html = '<html><head><meta property="og:image" content="/img/logo-banco.png"><title>Cartão Azul Infinite</title></head><body>' +
    '<img src="https://cdn.banco.com/cartoes/azul-infinite-frente.png" alt="Cartão Azul Infinite"><p>' + 'Anuidade de R$ 1.200 isenta com gasto de R$ 5 mil por mês. Acumule 3,5 pontos por dólar no TudoAzul. LoungeKey com 4 acessos. '.repeat(6) + '</p></body></html>';
  const resp = { nome: 'Azul Itaucard Infinite', banco: 'Itaú', programa: 'TudoAzul', pts_por_dolar: '3,5', cobranded: true, anuidade: 1200, anuidade_tipo: 'isenta', anuidade_cond: 'gasto de R$ 5 mil/mês',
    sala_vip: { programa: 'LoungeKey', acessos_ano: 4 }, salas_proprias: [], beneficios: ['Seguro viagem'], imagem: 'https://cdn.banco.com/cartoes/azul-infinite-frente.png' };
  const g = amb({ props: { GEMINI_KEY: 'k' }, gemini: resp, paginas: { 'https://www.itau.com.br/cartoes/azul': { codigo: 200, texto: html }, 'https://cdn.banco.com/cartoes/azul-infinite-frente.png': { codigo: 200, imagem: 'image/png' } } }); g.setup();
  assert.equal(g.post({ token: 'T-OK', acao: 'ia_cartao', url: 'nada' }).erro, 'ia_cartao');
  const r = g.post({ token: 'T-OK', acao: 'ia_cartao', url: 'https://www.itau.com.br/cartoes/azul' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.dados.nome, 'Azul Itaucard Infinite'); assert.equal(r.dados.pts_por_dolar, 3.5); assert.equal(r.dados.anuidade_tipo, 'isenta'); assert.equal(r.dados.vip_programa, 'LoungeKey'); assert.equal(r.dados.vip_acessos, 4);
  assert.match(r.foto || '', /^data:image\/png;base64,/); assert.equal(r.via_pesquisa, false);
  // site bloqueado: pesquisa (sem foto)
  const g2 = amb({ props: { GEMINI_KEY: 'k' }, gemini: resp, paginas: { 'https://www.itau.com.br/cartoes/azul': { codigo: 403, texto: '' } } }); g2.setup();
  const r2 = g2.post({ token: 'T-OK', acao: 'ia_cartao', url: 'https://www.itau.com.br/cartoes/azul', amplo: false });
  assert.equal(r2.ok, true, JSON.stringify(r2)); assert.equal(r2.via_pesquisa, true); assert.equal(r2.dados.nome, 'Azul Itaucard Infinite');
  assert.deepEqual(g.__sheets.Cartoes.data[0].slice(-16, -6), ['link', 'anuidade_tipo', 'anuidade_desc', 'anuidade_cond', 'anuidade_ate', 'anuidade_inicio', 'cancelado_em', 'anuidade_mensal', 'anuidade_faixas', 'gastos']);
});


test('leva 9.9: Acácio lança os próprios pontos e cartões; o dono não vê as contas dele (só o que dividiu)', () => {
  const fut = Math.floor(Date.now() / 1000) + 3600;
  const tokens = Object.assign(tokOk(fut), { 'T-ACA': { aud: 'cid.apps.googleusercontent.com', email: 'acacio@exemplo.com', email_verified: 'true', exp: String(fut) } });
  const g = criarAmbiente({ tokens }); g.setup();
  const t = () => new Date(Date.now() + 5000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'membros', registro: { id: 'm_aca', nome: 'Acácio', email: 'acacio@exemplo.com', acesso: 'proprio', privado: true, atualizado_em: t() } },
    { tabela: 'contas', registro: { id: 'c_eu', membro_id: 'm_eu', programa_id: 'p_accor', atualizado_em: t() } },
    { tabela: 'movimentos', registro: { id: 'mv_clube', conta_id: 'c_eu', data: '2026-12-01', tipo: 'credito', pontos: 9000, origem: 'clube', divide_com: 'm_aca', divide_pct: 50, atualizado_em: t() } },
    { tabela: 'movimentos', registro: { id: 'mv_meu', conta_id: 'c_eu', data: '2026-12-02', tipo: 'credito', pontos: 1000, origem: 'cartao', atualizado_em: t() } }] });
  const p0 = g.post({ token: 'T-ACA', acao: 'ping' });
  assert.equal(p0.papel, 'membro'); assert.equal(p0.acesso, 'proprio');
  // Acácio grava o que é dele; o que é do Denilson é ignorado (sem travar)
  const r = g.post({ token: 'T-ACA', acao: 'push', ops: [
    { tabela: 'contas', registro: { id: 'c_aca', membro_id: 'm_aca', programa_id: 'p_livelo', atualizado_em: t() } },
    { tabela: 'movimentos', registro: { id: 'mv_aca', conta_id: 'c_aca', data: '2026-12-05', tipo: 'saldo_inicial', pontos: 30000, atualizado_em: t() } },
    { tabela: 'cartoes', registro: { id: 'k_aca', membro_id: 'm_aca', nome: 'Nubank Ultravioleta', atualizado_em: t() } },
    { tabela: 'movimentos', registro: { id: 'mv_meu', conta_id: 'c_eu', data: '2026-12-02', tipo: 'credito', pontos: 1, atualizado_em: t() } },
    { tabela: 'contas', registro: { id: 'c_eu', membro_id: 'm_aca', programa_id: 'p_accor', atualizado_em: t() } },
    { tabela: 'cartoes', registro: { id: 'k_eu', membro_id: 'm_eu', nome: 'do Denilson', atualizado_em: t() } },
    { tabela: 'config', registro: { id: 'favoritos', valor: '[]', atualizado_em: t() } },
    { tabela: 'membros', registro: { id: 'm_aca', nome: 'Acácio', privado: false, atualizado_em: t() } }] });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.gravados, 3);
  const dono = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(dono.movimentos.find(m => m.id === 'mv_meu').pontos, 1000, 'não mexeu no que é do dono');
  assert.equal(dono.contas.find(c => c.id === 'c_eu').membro_id, 'm_eu');
  assert.ok(!dono.contas.some(c => c.id === 'c_aca') && !dono.movimentos.some(m => m.id === 'mv_aca') && !dono.cartoes.some(c => c.id === 'k_aca'), 'o dono não vê as contas/cartões do Acácio');
  assert.ok(dono.movimentos.some(m => m.id === 'mv_clube'), 'o que foi dividido continua com o dono');
  assert.equal(dono.membros.find(m => m.id === 'm_aca').privado, true);
  const dele = g.post({ token: 'T-ACA', acao: 'pull' }).dados;
  assert.deepEqual(dele.movimentos.map(m => m.id).sort(), ['mv_aca', 'mv_clube']);
  assert.deepEqual(dele.cartoes.map(c => c.id), ['k_aca']);
  assert.equal(g.post({ token: 'T-ACA', acao: 'ia_promocoes' }).erro, 'somente_leitura');
  assert.equal(g.post({ token: 'T-ACA', acao: 'ia_cartao', url: 'x' }).erro, 'ia_cartao');   // cartão pelo link: liberado
});


test('leva 9.9: foto do cartão vem da página da fonte quando o site do banco não mostra', () => {
  const resp = { nome: 'Bradesco Visa Infinite', banco: 'Bradesco', programa: 'Livelo', anuidade: 1260, anuidade_tipo: 'desconto' };
  const g = amb({ props: { GEMINI_KEY: 'k', ANTHROPIC_KEY: 'sk' }, claude: resp, paginas: {
    'https://soliciteseucartao.bradesco/home/cartoes/cartao-visa-infinite': { codigo: 200, texto: '<html><body><div id="root"></div><script>app()</script></body></html>' },
    'https://pp.com/a': { codigo: 200, texto: '<html><head><meta property="og:image" content="https://img.pp.com/visa-infinite.jpg"></head></html>' },
    'https://img.pp.com/visa-infinite.jpg': { codigo: 200, imagem: 'image/jpeg', tamanho: 5000 } } }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'ia_cartao', url: 'https://soliciteseucartao.bradesco/home/cartoes/cartao-visa-infinite', amplo: true });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.equal(r.via_pesquisa, true); assert.equal(r.dados.nome, 'Bradesco Visa Infinite');
  assert.match(r.foto || '', /^data:image\/jpeg;base64,/);
});

test('leva 9.10: novidades lêem a lista atual do site (wp-json), sem cache, e põem as de hoje em português primeiro', () => {
  const agora = new Date().toISOString().slice(0, 19);
  const wp = JSON.stringify([{ date_gmt: agora, link: 'https://passageirodeprimeira.com/all-accor-5000', title: { rendered: 'ALL Accor lança promoção com 5.000 pontos bônus e sem estadia mínima' }, excerpt: { rendered: '<p>Reserve até 31/12.</p>' } }]);
  const velho = '<rss><channel><item><title>Lounge da Turkish</title><link>https://pp.com/turkish</link><pubDate>' + new Date(Date.now() - 864e5).toUTCString() + '</pubDate><description>Sala VIP</description></item></channel></rss>';
  let visto = '';
  const g = amb({ props: { GEMINI_KEY: 'k' }, feeds: { 'wp-json': wp, 'passageirodeprimeira.com/feed': velho }, gemini: (corpo) => {
    visto = corpo.contents[0].parts[0].text;
    return { itens: [{ id: 0, util: true, tipo: 'promocao', titulo: 'ALL Accor: 5.000 pontos bônus', resumo: 'Sem estadia mínima', programas: ['ALL Accor'] }] };
  } });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'noticias_rss', programas: ['ALL Accor'], forcar: true });
  assert.match(visto, /\[0\][^\n]*ALL Accor lança promoção/);   // a de hoje vai primeiro para a IA
  assert.equal(r.itens[0].fonte, 'https://passageirodeprimeira.com/all-accor-5000');
  assert.ok(g.__urls.some(u => /passageirodeprimeira\.com\/feed\/\?mm=\d+/.test(u)), 'Atualizar pede o feed sem cache');
  assert.ok(g.__urls.every(u => u.indexOf('news.google.com') < 0 || u.indexOf('mm=') < 0));
  const f = r.fontes.find(x => x.nome === 'Passageiro de Primeira (site)'); assert.ok(f.ok); assert.ok(f.recente);
});

test('leva 9.11: novidades a cada 4 h com e-mail na hora (só o importante dos seus programas, uma vez)', () => {
  const agora = new Date().toISOString().slice(0, 19);
  const wp = JSON.stringify([
    { date_gmt: agora, link: 'https://pp.com/accor-5000', title: { rendered: 'ALL Accor lança promoção com 5.000 pontos bônus' }, excerpt: { rendered: 'Reserve até 31/12.' } },
    { date_gmt: agora, link: 'https://pp.com/riyadh', title: { rendered: 'Riyadh Air revela cabines' }, excerpt: { rendered: 'Aviação, milhas.' } }]);
  const g = amb({ props: { GEMINI_KEY: 'k', AVISO_NOVIDADES: 'sim' }, feeds: { 'wp-json': wp }, gemini: () => ({ itens: [
    { id: 0, util: true, tipo: 'promocao', titulo: 'ALL Accor: 5.000 pontos bônus', resumo: 'Sem estadia mínima', programas: ['ALL Accor'] },
    { id: 1, util: true, tipo: 'noticia', titulo: 'Riyadh Air', resumo: '', programas: [] }] }) });
  g.setup();
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'programas', registro: { id: 'p_all', nome: 'ALL Accor', atualizado_em: new Date(Date.now() + 5000).toISOString() } }] });
  assert.ok(g.__gatilhos.some(t => t.f === 'novidadesAgendadas' && t.horas === 4));
  const h = Number(g.Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'H'));
  const r = g.novidadesAgendadas();
  if (isNaN(h) || !(h < 6 || h >= 23)) {
    assert.match(r, /1 aviso/);
    const e = g.__emails[g.__emails.length - 1]; assert.match(e.subject, /ALL Accor/); assert.doesNotMatch(e.htmlBody, /Riyadh/);
    const cfg = JSON.parse(g.__sheets[Object.keys(g.__sheets).find(k => /onfig/.test(k))].data.slice(1).find(l => l[0] === 'noticias_ia')[1]);
    assert.ok(cfg.lido_em); assert.equal(cfg.itens.length, 2);
    const n = g.__emails.length; g.__props.__x = 1; g.novidadesAgendadas(); assert.equal(g.__emails.length, n);   // não repete o aviso
  }
});

test('leva 9.13: notícia em inglês chega traduzida (sem IA também) e há ação para traduzir as guardadas', () => {
  const feeds = { 'onemileatatime.com': '<feed><entry><title>The best way to earn Aeroplan points now</title><link href="https://omaat.com/aeroplan"/><updated>' + new Date().toISOString() + '</updated><summary>Transfer bonus for miles.</summary></entry></feed>' };
  const g = amb({ props: {}, feeds }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'noticias_rss', programas: ['Aeroplan'] });
  const x = r.itens.find(i => i.fonte === 'https://omaat.com/aeroplan');
  assert.equal(x.titulo, 'PT: The best way to earn Aeroplan points now'); assert.equal(x.traduzido, true);
  const t = g.post({ token: 'T-OK', acao: 'traduzir', textos: ['Award sale to Asia', 'Livelo dá 100% de bônus na Smiles'] });
  assert.deepEqual(t.textos, ['PT: Award sale to Asia', 'Livelo dá 100% de bônus na Smiles']);   // o que já está em português não vai ao tradutor
});

test('leva 9.14: resumo diário completo, com status para o app, "enviar agora" e aviso se der erro', () => {
  const g = amb({ props: {}, feeds: {} }); g.setup();
  const hoje = g.hojeSP_(), t = new Date(Date.now() + 5000).toISOString();
  const ymAnt = (() => { const d = new Date(hoje.slice(0, 7) + '-01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'contas', registro: { id: 'c9', membro_id: 'm_eu', programa_id: 'p_smiles', atualizado_em: t } },
    { tabela: 'movimentos', registro: { id: 'mv9', conta_id: 'c9', data: hoje, tipo: 'credito', origem: 'cartao', descricao: 'fatura dez', pontos: 4321, criado_em: new Date().toISOString(), atualizado_em: t } },
    { tabela: 'cartoes', registro: { id: 'k9', membro_id: 'm_eu', nome: 'Bradesco Infinite', anuidade: 1260, anuidade_tipo: 'meta', anuidade_faixas: '[{"gasto":10000,"desconto":100}]', gastos: '{}', atualizado_em: t } },
    { tabela: 'config', registro: { id: 'noticias_ia', valor: JSON.stringify({ data: hoje, itens: [
      { tipo: 'resgate', titulo: 'Executiva para Paris por 70 mil Smiles', programas: ['Smiles'], pontos: 70000, valor_reais: 35000, data: hoje, fonte: 'https://x/paris' },
      { tipo: 'promocao', titulo: 'Smiles com 20% de desconto', programas: ['Smiles'], data: hoje, fonte: 'https://x/smiles' },
      { tipo: 'noticia', titulo: 'Notícia de aviação qualquer', programas: [], data: hoje, fonte: 'https://x/av' }] }), atualizado_em: t } }] });
  const r = g.post({ token: 'T-OK', acao: 'resumo_agora' });
  assert.equal(r.ok, true); assert.match(r.assunto, /Minhas Milhas/); assert.equal(r.gatilho_recriado, false);
  const mail = g.__emails[g.__emails.length - 1].htmlBody;
  assert.match(mail, />Oportunidades</); assert.match(mail, /Executiva para Paris/); assert.match(mail, /R\$ 500,00/);   // 35.000 / 70 mil, acima do custo
  assert.match(mail, /Lançamentos das últimas 24 h/); assert.match(mail, /4\.321/);
  assert.match(mail, /Bradesco Infinite/); assert.match(mail, new RegExp(ymAnt.slice(5, 7) + '/' + ymAnt.slice(0, 4)));
  assert.match(mail, /Smiles com 20% de desconto/); assert.doesNotMatch(mail, /aviação qualquer/);
  const st = JSON.parse(g.post({ token: 'T-OK', acao: 'pull', desde: '' }).dados.config.find(c => c.id === 'resumo_status').valor);
  assert.equal(st.ok, true); assert.ok(st.em); assert.equal(st.gatilho, true);
  // se montar o resumo falhar, chega um aviso com o erro e o status fica registrado
  const orig = g.montarResumo_; g.montarResumo_ = () => { throw new Error('quebrou'); };
  const n = g.__emails.length; const a = g.resumoDiario(); g.montarResumo_ = orig;
  assert.match(a, /^erro: quebrou/); assert.equal(g.__emails.length, n + 1); assert.match(g.__emails[n].subject, /não pôde ser montado/);
  const st2 = JSON.parse(g.post({ token: 'T-OK', acao: 'pull', desde: '' }).dados.config.find(c => c.id === 'resumo_status').valor);
  assert.equal(st2.ok, false); assert.match(st2.erro, /quebrou/);
});

test('leva 9.15: Acácio (privado) vê a parte dele na conta do Denilson — saldo inicial e reserva dividida — e o dono continua vendo', () => {
  const fut = Math.floor(Date.now() / 1000) + 3600;
  const tokens = Object.assign(tokOk(fut), { 'T-ACA': { aud: 'cid.apps.googleusercontent.com', email: 'acacio@exemplo.com', email_verified: 'true', exp: String(fut) } });
  const g = criarAmbiente({ tokens }); g.setup();
  const t = () => new Date(Date.now() + 5000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'membros', registro: { id: 'm_aca', nome: 'Acácio', email: 'acacio@exemplo.com', acesso: 'proprio', privado: true, atualizado_em: t() } },
    { tabela: 'contas', registro: { id: 'c_eu', membro_id: 'm_eu', programa_id: 'p_accor', atualizado_em: t() } },
    { tabela: 'movimentos', registro: { id: 'si', conta_id: 'c_eu', data: '2026-12-01', tipo: 'saldo_inicial', pontos: 7000, atualizado_em: t() } },
    { tabela: 'movimentos', registro: { id: 'sp', conta_id: 'c_eu', data: '2026-12-01', tipo: 'saldo_inicial', pontos: 5000, origem: 'parte', divide_com: 'm_aca', divide_pts: 5000, atualizado_em: t() } },
    { tabela: 'movimentos', registro: { id: 'rs', conta_id: 'c_eu', data: '2026-12-03', tipo: 'debito', pontos: 2000, origem: 'resgate', divide_com: 'm_aca', divide_pts: 1000, atualizado_em: t() } },
    { tabela: 'reservas', registro: { id: 'h1', membro_id: 'm_eu', programa_id: 'p_accor', hotel: 'Ibis', checkin: '2026-12-10', checkout: '2026-12-11', pts_usados: 2000, divide_com: 'm_aca', resgate_parte: 1000, divide_pct: '', mov_resgate: 'rs', atualizado_em: t() } }] });
  const dono = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.deepEqual(dono.movimentos.filter(m => m.conta_id === 'c_eu').map(m => m.id).sort(), ['rs', 'si', 'sp']);
  assert.equal(dono.movimentos.find(m => m.id === 'rs').divide_pts, 1000); assert.equal(dono.reservas[0].resgate_parte, 1000);
  const dele = g.post({ token: 'T-ACA', acao: 'pull' }).dados;
  assert.deepEqual(dele.movimentos.map(m => m.id).sort(), ['rs', 'sp'], 'só os lançamentos com parte dele');
  assert.ok(dele.contas.some(c => c.id === 'c_eu')); assert.ok(dele.reservas.some(r => r.id === 'h1'));
  const res = g.MMEngine.resumo(dele, '2026-12-07'), v = g.MMEngine.visaoMembro(res, dele, 'm_aca');
  assert.equal(v.find(x => x.conta.id === 'c_eu').calc.saldo, 4000);
});

test('leva 9.16: "smiles" comum não vira notícia de milhas; sem a IA mostra o motivo e só o que fala de milhas/pontos', () => {
  const agora = new Date().toUTCString();
  const rss = '<rss><channel>' + [
    ['Barrow smiles all the way to third term in Gambia', 'Election news', 'https://x/gambia'],
    ['Smiles libera passagens para Lisboa', 'Promoção de passagens', 'https://x/smiles'],
    ['Livelo dá 100% de bônus na transferência para a Smiles', 'Até amanhã', 'https://x/livelo'],
    ['United Nations meets today', 'world news', 'https://x/un']].map(i => '<item><title>' + i[0] + '</title><link>' + i[2] + '</link><pubDate>' + agora + '</pubDate><description>' + i[1] + '</description></item>').join('') + '</channel></rss>';
  const g = amb({ props: { GEMINI_KEY: 'k' }, feeds: { 'passageirodeprimeira.com/feed': rss }, gemini: () => { throw new Error('cota do Gemini esgotada'); } });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'noticias_rss', programas: ['Smiles'], forcar: true });
  const links = r.itens.map(i => i.fonte);
  assert.ok(!links.includes('https://x/gambia') && !links.includes('https://x/un'), JSON.stringify(links));
  assert.ok(links.includes('https://x/livelo'));
  assert.equal(r.organizado, false); assert.ok(r.motivo);
});

test('leva 9.17: valor maior que 50 mil caracteres (notícias guardadas) não derruba mais a sincronização', () => {
  const g = amb({ props: {}, feeds: {} }); g.setup();
  const t = new Date(Date.now() + 5000).toISOString();
  const itens = Array.from({ length: 120 }, (_, i) => ({ tipo: 'noticia', titulo: 'Matéria ' + i, resumo: 'x'.repeat(900), fonte: 'https://x/' + i, data: '2026-12-0' + (1 + i % 8) }));
  const grande = JSON.stringify({ data: '2026-12-08', itens, fontes: [] });
  assert.ok(grande.length > 100000);
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'config', registro: { id: 'noticias_ia', valor: grande, atualizado_em: t } },
    { tabela: 'planos', registro: { id: 'vg1', pedido: 'China 2027', resultado: '{}', atualizado_em: t } }] });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.gravados, 2);
  const d = g.post({ token: 'T-OK', acao: 'pull', desde: '' }).dados;
  const v = d.config.find(c => c.id === 'noticias_ia').valor;
  assert.ok(v.length <= 48000);
  const o = JSON.parse(v); assert.ok(o.itens.length > 20 && o.itens[0].titulo === 'Matéria 0');   // tira as mais antigas (do fim) e encurta os resumos
  assert.ok(d.planos.some(p => p.id === 'vg1'), 'o plano que estava na fila também foi gravado');
  assert.equal(g.caber_('a'.repeat(60000)).length, 48000);
});

test('leva 9.18: e-mail da tarde só com as novidades de hoje (sem repetidas) e as tarefas; sem e-mail na hora por padrão', () => {
  const g = amb({ props: {}, feeds: {} }); g.setup();
  const hoje = g.hojeSP_(), t = new Date(Date.now() + 5000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'config', registro: { id: 'noticias_ia', valor: JSON.stringify({ data: hoje, itens: [
      { tipo: 'transferencia', titulo: 'Transfira pontos do Uau Caixa com até 100% de bônus para o Azul Fidelidade', programas: ['TudoAzul'], data: hoje, visto_em: hoje, fonte: 'https://a/1', fonte_nome: 'Pontos pra Voar' },
      { tipo: 'transferencia', titulo: 'Azul Fidelidade oferece até 100% de bônus nas transferências do Uau Caixa', programas: ['TudoAzul'], data: hoje, visto_em: hoje, fonte: 'https://b/2', fonte_nome: 'Passageiro de Primeira' },
      { tipo: 'resgate', titulo: 'Notícia de ontem', data: '2026-01-01', visto_em: '2026-01-01', fonte: 'https://c/3' }] }), atualizado_em: t } },
    { tabela: 'config', registro: { id: 'tarefas', valor: JSON.stringify({ itens: [
      { id: 't1', titulo: 'Reservar na Accor (ganha 5 mil pts)', prazo: g.MMEngine.addDias(hoje, 2), feita: false },
      { id: 't2', titulo: 'Tarefa feita', prazo: g.MMEngine.addDias(hoje, 1), feita: true }] }), atualizado_em: t } }] });
  const n = g.__emails.length, r = g.resumoTarde();
  assert.match(r, /novidades de hoje \(1\) · 1 tarefa/);
  const m = g.__emails[n]; assert.match(m.htmlBody, /Uau Caixa/); assert.match(m.htmlBody, /\(\+1\)/); assert.doesNotMatch(m.htmlBody, /Notícia de ontem|Tarefa feita/); assert.match(m.htmlBody, /Reservar na Accor/);
  const manha = g.montarResumo_(g.semPrivados_(g.pull_('').dados), hoje, 'https://app').html;
  assert.match(manha, />Tarefas</); assert.match(manha, /Reservar na Accor/);
  // sem novidade nem tarefa: não manda
  const g2 = amb({ props: {}, feeds: {} }); g2.setup(); const n2 = g2.__emails.length; assert.equal(g2.resumoTarde(), 'nada de novo hoje'); assert.equal(g2.__emails.length, n2);
  // leitura de 4 em 4 h não manda e-mail sem AVISO_NOVIDADES = sim
  assert.match(g.novidadesAgendadas(), /sem e-mail na hora|madrugada/);
});

// ---------------------------------------------------------------- leva 10: integração com o Minhas Finanças
const FIN = 'f'.repeat(40);
const finPost = (g, body) => g.post(Object.assign({ fin_token: FIN }, body));

test('leva 10: integração recusa sem FIN_TOKEN e com senha errada (sem login Google)', () => {
  const g = amb(); g.setup();
  assert.match(finPost(g, { acao: 'fin_sync', cartoes: [] }).mensagem, /FIN_TOKEN/);
  const h = amb({ props: { FIN_TOKEN: FIN } }); h.setup();
  const r = h.post({ acao: 'fin_sync', fin_token: 'errada', cartoes: [{ id: 'x', nome: 'X' }] });
  assert.equal(r.erro, 'fin_token');
  assert.equal(h.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes.length, 0);
});

test('leva 10: fin_sync cria cartão novo na pessoa principal e atualiza só os campos do Finanças', () => {
  const g = amb({ props: { FIN_TOKEN: FIN } }); g.setup();
  const t = new Date(Date.now() - 60000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'cartoes', registro: { id: 'ca_1', nome: 'C6', membro_id: 'm_eu', programa_id: 'p_livelo', pts_por_dolar: 2.5, anuidade: 1200, anuidade_tipo: 'meta', gastos: '{"2026-10":3000,"2026-11":2000}', atualizado_em: t } }] });
  const r = finPost(g, { acao: 'fin_sync', cartoes: [
    { id: 'ca_1', nome: 'C6 Carbon', banco: 'C6', final: '9999', cor: '#222', cancelado_em: '', gastos: { '2026-11': 2500.5, '2026-12': 4100 } },
    { id: 'fin_novo', nome: 'Nubank', banco: 'Nu', final: '1234', gastos: { '2026-12': 800 } }] });
  assert.equal(r.ok, true);
  assert.equal(r.gravados, 2);
  assert.equal(r.versao, g.VERSAO_API);
  const cs = g.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes;
  const c6 = cs.find(c => c.id === 'ca_1'), nu = cs.find(c => c.id === 'fin_novo');
  assert.equal(c6.nome, 'C6 Carbon');
  assert.equal(c6.programa_id, 'p_livelo');        // campo do Milhas preservado
  assert.equal(c6.pts_por_dolar, 2.5);
  assert.equal(c6.anuidade_tipo, 'meta');
  assert.deepEqual(JSON.parse(c6.gastos), { '2026-10': 3000, '2026-11': 2500.5, '2026-12': 4100 });
  assert.equal(nu.membro_id, 'm_eu');
  // mandar de novo igual não regrava nada
  assert.equal(finPost(g, { acao: 'fin_sync', cartoes: [{ id: 'fin_novo', nome: 'Nubank', banco: 'Nu', final: '1234', gastos: { '2026-12': 800 } }] }).gravados, 0);
});

test('leva 10: fin_cartoes devolve os cartões ativos para o Finanças importar', () => {
  const g = amb({ props: { FIN_TOKEN: FIN } }); g.setup();
  const t = new Date().toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'cartoes', registro: { id: 'ca_1', nome: 'C6', membro_id: 'm_eu', atualizado_em: t } },
    { tabela: 'cartoes', registro: { id: 'ca_2', nome: 'Velho', membro_id: 'm_eu', excluido: true, atualizado_em: t } }] });
  const r = finPost(g, { acao: 'fin_cartoes' });
  assert.deepEqual(r.cartoes.map(c => c.id), ['ca_1']);
});

test('leva 9.20: sessão de 60 dias — entra com o Google uma vez e depois usa a sessão; sair encerra', () => {
  const g = amb({ props: {}, feeds: {} }); g.setup();
  const s = g.post({ token: 'T-OK', acao: 'sessao', aparelho: 'Android' });
  assert.equal(s.ok, true); assert.match(s.sessao, /^mms_[a-f0-9]{16}\.[a-f0-9]{64}$/);
  assert.ok(s.exp - Date.now() > 59 * 864e5);
  const r = g.post({ token: s.sessao, acao: 'pull' });   // sem token do Google
  assert.equal(r.ok, true); assert.ok(r.dados);
  const ruim = g.post({ token: s.sessao.slice(0, -4) + 'aaaa', acao: 'pull' });
  assert.equal(ruim.ok, false); assert.equal(ruim.erro, 'login_invalido');
  // o segredo não fica guardado, só o hash
  const props = g.__props || {}; const k = Object.keys(props).find(x => x.startsWith('SESS_'));
  if (k) assert.ok(!props[k].includes(s.sessao.split('.')[1]));
  const sai = g.post({ token: s.sessao, acao: 'sair' }); assert.equal(sai.saiu, true);
  const depois = g.post({ token: s.sessao, acao: 'pull' }); assert.equal(depois.ok, false); assert.equal(depois.erro, 'login_invalido');
  // sessão vencida não entra
  const s2 = g.post({ token: 'T-OK', acao: 'sessao' });
  const id = s2.sessao.slice(4, 20), pr = g.PropertiesService.getScriptProperties(), o = JSON.parse(pr.getProperty('SESS_' + id)); o.exp = Date.now() - 1000; pr.setProperty('SESS_' + id, JSON.stringify(o));
  assert.equal(g.post({ token: s2.sessao, acao: 'ping' }).erro, 'login_invalido');
  // quem não pode entrar (sem login Google válido) não cria sessão
  assert.equal(g.post({ token: 'T-RUIM', acao: 'sessao' }).ok, false);
});

test('leva 11.1: convidado (amiga) não recebe o nome de quem não divide pontos com ela; quem divide aparece', () => {
  const fut = Math.floor(Date.now() / 1000) + 3600;
  const tokens = Object.assign(tokOk(fut), {
    'T-ANA': { aud: 'cid.apps.googleusercontent.com', email: 'ana@exemplo.com', email_verified: 'true', exp: String(fut) },
    'T-ACA': { aud: 'cid.apps.googleusercontent.com', email: 'acacio@exemplo.com', email_verified: 'true', exp: String(fut) } });
  const g = criarAmbiente({ tokens }); g.setup();
  const t = () => new Date(Date.now() + 5000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'membros', registro: { id: 'm_ana', nome: 'Ana', email: 'ana@exemplo.com', acesso: 'proprio', privado: true, atualizado_em: t() } },
    { tabela: 'membros', registro: { id: 'm_aca', nome: 'Acácio', email: 'acacio@exemplo.com', acesso: 'proprio', privado: true, atualizado_em: t() } },
    { tabela: 'contas', registro: { id: 'c_ana', membro_id: 'm_ana', programa_id: 'p_smiles', atualizado_em: t() } },
    { tabela: 'contas', registro: { id: 'c_eu', membro_id: 'm_eu', programa_id: 'p_accor', atualizado_em: t() } },
    { tabela: 'movimentos', registro: { id: 'sp', conta_id: 'c_eu', data: '2026-12-01', tipo: 'saldo_inicial', pontos: 5000, origem: 'parte', divide_com: 'm_aca', divide_pts: 5000, atualizado_em: t() } }] });
  const ana = g.post({ token: 'T-ANA', acao: 'pull' }).dados;
  assert.deepEqual(ana.membros.map(m => m.nome), ['Ana'], 'Ana só vê o próprio cadastro');
  const aca = g.post({ token: 'T-ACA', acao: 'pull' }).dados;
  assert.deepEqual(aca.membros.map(m => m.id).sort(), ['m_aca', 'm_eu'], 'Acácio vê o dono da conta em que tem parte');
});

test('leva 11.4: e-mail da manhã organizado — "Para hoje" em linhas, sem repetir notícia, plural certo e R$', () => {
  const g = amb({ props: {}, feeds: {} }); g.setup();
  const hoje = g.hojeSP_(), t = new Date(Date.now() + 5000).toISOString(), D = (n) => g.MMEngine.addDias(hoje, n);
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'contas', registro: { id: 'c1', membro_id: 'm_eu', programa_id: 'p_smiles', atualizado_em: t } },
    { tabela: 'contas', registro: { id: 'c2', membro_id: 'm_eu', programa_id: 'p_livelo', atualizado_em: t } },
    { tabela: 'movimentos', registro: { id: 'm1', conta_id: 'c1', data: D(-10), tipo: 'credito', pontos: 30000, origem: 'cartao', atualizado_em: t } },
    { tabela: 'movimentos', registro: { id: 'm2', conta_id: 'c2', data: D(-10), tipo: 'credito', pontos: 10000, origem: 'cartao', atualizado_em: t } },
    { tabela: 'compras', registro: { id: 'cb1', membro_id: 'm_eu', programa_id: 'p_livelo', loja: 'Centauro', data: D(-60), valor: 500, pts_por_real: 6, dias_credito: 30, data_entrega: D(-50), situacao: 'pendente', atualizado_em: t } },
    { tabela: 'vouchers', registro: { id: 'v1', emissor: 'Accor', descricao: 'Diária', tipo: 'valor', moeda: 'BRL', valor: 450, validade: D(20), situacao: 'ativo', atualizado_em: t } },
    { tabela: 'config', registro: { id: 'noticias_ia', valor: JSON.stringify({ data: hoje, itens: [
      { tipo: 'resgate', titulo: 'Executiva para Paris por 70 mil Smiles', programas: ['Smiles'], pontos: 70000, valor_reais: 35000, data: hoje, fonte: 'https://x/paris' },
      { tipo: 'promocao', titulo: 'Smiles com 20% de desconto', programas: ['Smiles'], data: hoje, fonte: 'https://x/smiles', fonte_nome: 'Melhores Destinos' }] }), atualizado_em: t } }] });
  const r = g.montarResumo_(g.semPrivados_(g.pull_('').dados), hoje, 'https://app'), h = r.html;
  assert.match(h, /Para hoje · \d/); assert.match(h, /<b>1 compra<\/b> para reclamar/); assert.doesNotMatch(h, /\(s\)|\(is\)|\(ões\)/);
  assert.match(h, /R\$ 450,00/); assert.doesNotMatch(h, /BRL 450/);
  const nov = h.slice(h.indexOf('Novidades das milhas'), h.indexOf('Saldos'));
  assert.match(nov, /Smiles com 20% de desconto/); assert.doesNotMatch(nov, /Executiva para Paris/);   // já está em Oportunidades: não repete nas Novidades
  assert.match(h, /40\.000 <span/); assert.match(h, /75%/);   // total grande no topo e fatia da Smiles nos saldos
  assert.match(h, /display:none;max-height:0/);   // texto de prévia na caixa de entrada
  assert.match(r.assunto, /^Minhas Milhas · \S+ /);
  assert.ok(h.length < 90000, 'abaixo do limite em que o Gmail corta a mensagem');
});

test('leva 11.5: cartão novo bloqueado (pendente de desbloqueio) — guarda na planilha e lembra no e-mail', () => {
  const g = amb({ props: {}, feeds: {} }); g.setup();
  assert.ok(g.TABELAS.cartoes.includes('bloqueado') && g.TABELAS.cartoes.includes('recebido_em'));
  const hoje = g.hojeSP_(), t = new Date(Date.now() + 5000).toISOString(), D = (n) => g.MMEngine.addDias(hoje, n);
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'cartoes', registro: { id: 'kb1', membro_id: 'm_eu', nome: 'XP Visa Infinite', bloqueado: true, recebido_em: D(-2), atualizado_em: t } },
    { tabela: 'cartoes', registro: { id: 'kb2', membro_id: 'm_eu', nome: 'Velho cancelado', bloqueado: true, cancelado_em: D(-30), atualizado_em: t } },
    { tabela: 'cartoes', registro: { id: 'kb3', membro_id: 'm_eu', nome: 'Desbloqueado', bloqueado: false, atualizado_em: t } }] });
  const k = g.post({ token: 'T-OK', acao: 'pull', desde: '' }).dados.cartoes.find(c => c.id === 'kb1');
  assert.equal(k.bloqueado, true); assert.equal(k.recebido_em, D(-2));
  const h = g.montarResumo_(g.semPrivados_(g.pull_('').dados), hoje, 'https://app').html;
  assert.match(h, /1 cartão bloqueado<\/b> aguardando desbloqueio: XP Visa Infinite \(recebido em/);
  assert.doesNotMatch(h, /Velho cancelado|Desbloqueado/);
});

test('leva 11.6: bloqueio e validade vão e voltam com o Minhas Finanças (vale quem mudou por último) e o e-mail avisa a validade', () => {
  const g = amb({ props: { FIN_TOKEN: FIN, feeds: {} } }); g.setup();
  const hoje = g.hojeSP_(), t = new Date(Date.now() - 60000).toISOString();
  const antigo = new Date(Date.now() - 3600e3).toISOString(), recente = new Date(Date.now() - 1000).toISOString();
  const ymVence = g.MMEngine.addMeses(hoje.slice(0, 7) + '-01', 1).slice(0, 7);
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'cartoes', registro: { id: 'ca_1', nome: 'XP', membro_id: 'm_eu', bloqueado: true, recebido_em: '2026-12-20', validade_mes: '2031-08', status_em: recente, atualizado_em: t } },
    { tabela: 'cartoes', registro: { id: 'ca_2', nome: 'Inter', membro_id: 'm_eu', bloqueado: false, validade_mes: ymVence, status_em: antigo, atualizado_em: t } }] });
  const r = finPost(g, { acao: 'fin_sync', cartoes: [
    { id: 'ca_1', nome: 'XP', bloqueado: false, validade_mes: '2030-01', status_em: antigo },             // Finanças mais velho: não muda
    { id: 'ca_2', nome: 'Inter', bloqueado: true, recebido_em: '2026-12-24', validade_mes: '2032-05', status_em: recente },   // Finanças mais novo: muda
    { id: 'fin_3', nome: 'Nubank', bloqueado: true, recebido_em: 'lixo', validade_mes: '13/40', status_em: recente }] });
  assert.equal(r.ok, true);
  const cs = g.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes, k = (id) => cs.find(c => c.id === id);
  assert.equal(k('ca_1').bloqueado, true); assert.equal(k('ca_1').validade_mes, '2031-08');
  assert.equal(k('ca_2').bloqueado, true); assert.equal(k('ca_2').recebido_em, '2026-12-24'); assert.equal(k('ca_2').validade_mes, '2032-05'); assert.equal(k('ca_2').status_em, recente);
  assert.equal(k('fin_3').bloqueado, true); assert.equal(k('fin_3').recebido_em, ''); assert.equal(k('fin_3').validade_mes, '');   // datas inválidas não entram
  // a resposta traz a situação daqui, para o Finanças aplicar o que for mais novo
  const s1 = r.situacao.find(x => x.id === 'ca_1');
  assert.deepEqual([s1.bloqueado, s1.recebido_em, s1.validade_mes, s1.status_em], [true, '2026-12-20', '2031-08', recente]);
  // e-mail: validade no próximo mês aparece em "Para hoje"
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'cartoes', registro: Object.assign({}, k('ca_2'), { validade_mes: ymVence, atualizado_em: new Date(Date.now() + 5000).toISOString() }) }] });
  const h = g.montarResumo_(g.semPrivados_(g.pull_('').dados), hoje, 'https://app').html;
  assert.match(h, new RegExp('<b>Inter</b> vence em <b>' + ymVence.slice(5, 7) + '/' + ymVence.slice(2, 4)));
  assert.doesNotMatch(h, /<b>XP<\/b> vence/);
});

test('leva 11.7: função do cartão (crédito, débito ou múltiplo) vai e volta com o Finanças', () => {
  const g = amb({ props: { FIN_TOKEN: FIN } }); g.setup();
  const antigo = new Date(Date.now() - 3600e3).toISOString(), recente = new Date(Date.now() - 1000).toISOString(), t = new Date(Date.now() - 60000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'cartoes', registro: { id: 'ca_1', nome: 'Itaú', membro_id: 'm_eu', funcao: 'credito', status_em: antigo, atualizado_em: t } }] });
  const r = finPost(g, { acao: 'fin_sync', cartoes: [{ id: 'ca_1', nome: 'Itaú', funcao: 'multiplo', status_em: recente }, { id: 'fin_2', nome: 'Conta', funcao: 'xyz', status_em: recente }] });
  const cs = g.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes;
  assert.equal(cs.find(c => c.id === 'ca_1').funcao, 'multiplo'); assert.equal(cs.find(c => c.id === 'fin_2').funcao, '');
  assert.equal(r.situacao.find(x => x.id === 'ca_1').funcao, 'multiplo');
});
