/**
 * Minhas Milhas — API (Google Apps Script + Google Sheets)
 * Leva 1: login Google por token, sincronização (pull/push) e criação da planilha.
 *
 * Propriedades do script (Configurações do projeto › Propriedades do script):
 *   CLIENT_ID          ID do cliente OAuth (Google Cloud) usado pelo app
 *   EMAILS_PERMITIDOS  e-mails que podem entrar, separados por vírgula
 *   PLANILHA_ID        preenchido sozinho pelo setup()
 *   GEMINI_KEY         chave da API do Gemini (aistudio.google.com › Get API key) — leva 5
 *   GEMINI_MODELO      opcional; sem ele o app descobre sozinho o Flash mais novo
 */

var VERSAO_API = '1.5.0';
var PASTA_PAI_PADRAO = '1CfjmoAD1jhO4AkQg8-Pp08c0Jq5-796y'; // pasta "PAI" no Drive do Denilson

var TABELAS = {
  membros:    ['id', 'nome', 'cor', 'ordem', 'atualizado_em', 'excluido'],
  // colunas novas entram sempre NO FIM da lista (a planilha já existente continua válida)
  programas:  ['id', 'codigo', 'nome', 'tipo', 'cor', 'regra_meses', 'regra_renova', 'regra_meses_renova', 'regra_status', 'regra_clube', 'regulamento', 'ordem', 'atualizado_em', 'excluido', 'niveis', 'ganho_moeda', 'ganho_pts', 'empresa', 'site', 'regra_nunca', 'logo'],
  contas:     ['id', 'membro_id', 'programa_id', 'status_ate', 'clube_ativo', 'ultima_atividade', 'obs', 'atualizado_em', 'excluido', 'status_nivel', 'status_pontos', 'conferido_em'],
  movimentos: ['id', 'conta_id', 'data', 'tipo', 'pontos', 'origem', 'descricao', 'validade', 'atividade', 'valor_pago', 'criado_em', 'atualizado_em', 'excluido', 'divide_com', 'divide_pct'],
  config:     ['id', 'valor', 'atualizado_em', 'excluido'],
  // leva 2
  cartoes:    ['id', 'nome', 'banco', 'final', 'membro_id', 'adicionais', 'programa_id', 'pts_por_dolar', 'cobranded', 'cobrand_programa_id', 'anuidade', 'cor', 'obs', 'atualizado_em', 'excluido', 'foto', 'vip_programa', 'vip_acessos', 'vip_renova'],
  vip:        ['id', 'nome', 'membro_id', 'cartao_id', 'acessos_ano', 'convidados', 'renova', 'obs', 'ordem', 'atualizado_em', 'excluido'],
  vip_usos:   ['id', 'vip_id', 'data', 'local', 'pessoas', 'obs', 'atualizado_em', 'excluido'],
  reservas:   ['id', 'membro_id', 'programa_id', 'hotel', 'cidade', 'checkin', 'checkout', 'valor', 'moeda', 'cambio', 'pts_por_10', 'status_nivel', 'situacao', 'pts_previstos', 'status_pts_previstos', 'mov_id', 'obs', 'atualizado_em', 'excluido', 'divide_com', 'divide_pct', 'anexo', 'tipo', 'pts_usados', 'valor_pontos', 'mov_resgate', 'pts_manual', 'descontar'],
  rotas:      ['id', 'origem_id', 'destino_id', 'proporcao', 'bonus_atual', 'bonus_ate', 'bonus_max', 'obs', 'atualizado_em', 'excluido', 'anexo'],
  cofre:      ['id', 'dados', 'atualizado_em', 'excluido'],
  // leva 3
  clubes:     ['id', 'nome', 'membro_id', 'programa_id', 'pts_mes', 'dia', 'valor_mes', 'inicio', 'ativo', 'obs', 'atualizado_em', 'excluido', 'divide_com', 'divide_pct', 'assinado_em', 'cancelado_em', 'bonus_pct', 'bonus_cada', 'bonus_ate', 'volta_meses', 'planos'],
  vouchers:   ['id', 'membro_id', 'emissor', 'programa_id', 'descricao', 'tipo', 'valor', 'moeda', 'codigo', 'validade', 'situacao', 'link', 'obs', 'atualizado_em', 'excluido', 'anexo', 'usos'],
  vinculos:   ['id', 'membro_id', 'programa_id', 'parceiro_id', 'pts_por_10', 'moeda', 'ativo', 'desde', 'obs', 'atualizado_em', 'excluido'],
  transferencias: ['id', 'membro_id', 'origem_id', 'destino_id', 'data', 'pontos', 'proporcao', 'bonus_pct', 'recebido_base', 'recebido_bonus', 'mov_saida', 'mov_base', 'mov_bonus', 'obs', 'atualizado_em', 'excluido', 'anexo'],
  // leva 4
  compras:    ['id', 'membro_id', 'programa_id', 'loja', 'data', 'valor', 'pts_por_real', 'pts_previstos', 'prazo', 'situacao', 'mov_id', 'anexo', 'obs', 'atualizado_em', 'excluido', 'divide_com', 'divide_pct', 'pedido', 'data_entrega', 'dias_credito', 'pts_recebidos'],
  // leva 6.2 — histórico de promoções de transferência (IA ou anotadas à mão)
  promocoes:  ['id', 'origem', 'destino', 'origem_id', 'destino_id', 'bonus_pct', 'bonus_min', 'condicao', 'inicio', 'fim', 'fonte', 'encontrada_em', 'origem_registro', 'obs', 'atualizado_em', 'excluido']
};
var NOMES_ABAS = { membros: 'Membros', programas: 'Programas', contas: 'Contas', movimentos: 'Movimentos', config: 'Config',
  cartoes: 'Cartoes', vip: 'SalaVIP', vip_usos: 'SalaVIP_Usos', reservas: 'Reservas', rotas: 'Transferencias', cofre: 'Cofre',
  clubes: 'Clubes', transferencias: 'Transferencias_Feitas', vouchers: 'Vouchers', vinculos: 'Vinculos', compras: 'Compras_Bonificadas', promocoes: 'Promocoes' };
var CAMPOS_BOOL = { excluido: 1, regra_renova: 1, regra_status: 1, regra_clube: 1, clube_ativo: 1, atividade: 1, cobranded: 1, ativo: 1, regra_nunca: 1, descontar: 1 };
var CAMPOS_NUM = { bonus_min: 1, vip_acessos: 1, dias_credito: 1, pts_recebidos: 1, bonus_cada: 1, volta_meses: 1, ordem: 1, regra_meses: 1, regra_meses_renova: 1, pontos: 1, valor_pago: 1, ganho_pts: 1, status_pontos: 1,
  pts_por_dolar: 1, anuidade: 1, acessos_ano: 1, convidados: 1, pessoas: 1, valor: 1, cambio: 1, pts_por_10: 1,
  pts_previstos: 1, status_pts_previstos: 1, proporcao: 1, bonus_atual: 1, bonus_max: 1,
  pts_mes: 1, dia: 1, valor_mes: 1, bonus_pct: 1, recebido_base: 1, recebido_bonus: 1, divide_pct: 1, pts_por_10: 1, pts_usados: 1, valor_pontos: 1, pts_manual: 1, pts_por_real: 1 };
var CAMPOS_DATA = { data: 1, validade: 1, status_ate: 1, ultima_atividade: 1, checkin: 1, checkout: 1, bonus_ate: 1, conferido_em: 1, inicio: 1, desde: 1, prazo: 1, assinado_em: 1, cancelado_em: 1, data_entrega: 1, fim: 1, encontrada_em: 1 };
var TIPOS_MOV = { credito: 1, debito: 1, expirou: 1, saldo_inicial: 1 };

// ---------------------------------------------------------------- entrada HTTP

function doGet() {
  return json_({ ok: true, app: 'Minhas Milhas', versao: VERSAO_API });
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var email = verificarLogin_(req.token);
    var r;
    if (req.acao === 'ping') r = { email: email };
    else if (req.acao === 'pull') r = pull_(req.desde || '');
    else if (req.acao === 'push') r = push_(req.ops || []);
    else if (req.acao === 'upload') r = upload_(req);
    else if (req.acao === 'ia_ler') r = iaLer_(req);
    else if (req.acao === 'ia_gmail') r = iaGmail_(req);
    else if (req.acao === 'ia_logos') r = iaLogos_(req);
    else if (req.acao === 'cotacoes') r = cotacoes_();
    else if (req.acao === 'ia_promocoes') r = iaPromocoes_(req);
    else if (req.acao === 'ia_viagem') r = iaViagem_(req);
    else if (req.acao === 'ia_loja') r = iaLoja_(req);
    else if (req.acao === 'ia_rotas') r = iaRotas_(req);
    else if (req.acao === 'ia_noticias') r = iaNoticias_(req);
    else throw erro_('acao_invalida', 'Ação desconhecida.');
    r.ok = true;
    r.agora = agoraISO_();
    return json_(r);
  } catch (err) {
    return json_({ ok: false, erro: err.codigo || 'erro', mensagem: err.mensagem || String(err && err.message || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function erro_(codigo, mensagem) { var e = new Error(mensagem); e.codigo = codigo; e.mensagem = mensagem; return e; }
function agoraISO_() { return new Date().toISOString(); }

// ---------------------------------------------------------------- login

function verificarLogin_(token) {
  if (!token) throw erro_('sem_login', 'Entre com a sua conta Google.');
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var chave = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).substring(0, 43);
  var emCache = cache.get(chave);
  if (emCache) return emCache;

  var resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) throw erro_('login_invalido', 'Login expirado. Entre de novo.');
  var info = JSON.parse(resp.getContentText());
  if (info.aud !== props.getProperty('CLIENT_ID')) throw erro_('login_invalido', 'Login de outro aplicativo.');
  if (String(info.email_verified) !== 'true') throw erro_('login_invalido', 'E-mail não verificado.');
  var email = String(info.email || '').toLowerCase();
  if (permitidos_().indexOf(email) < 0) throw erro_('sem_permissao', 'Este e-mail não tem acesso ao Minhas Milhas.');

  var restante = Number(info.exp) - Math.floor(Date.now() / 1000) - 60;
  cache.put(chave, email, Math.max(60, Math.min(21600, restante)));
  return email;
}

function permitidos_() {
  return String(PropertiesService.getScriptProperties().getProperty('EMAILS_PERMITIDOS') || '')
    .toLowerCase().split(/[\s,;]+/).filter(function (s) { return s; });
}

// ---------------------------------------------------------------- planilha

function planilha_() {
  var id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  if (!id) throw erro_('sem_planilha', 'Rode a função setup() no editor do Apps Script.');
  return SpreadsheetApp.openById(id);
}

function aba_(ss, tabela) {
  var sh = ss.getSheetByName(NOMES_ABAS[tabela]);
  if (!sh) throw erro_('sem_aba', 'Aba ' + NOMES_ABAS[tabela] + ' não encontrada. Rode setup().');
  return sh;
}

/** Lê a aba inteira uma vez: { cab, linhas, indice(id → nº da linha na planilha) } */
function lerAba_(sh, tabela) {
  var cols = TABELAS[tabela];
  var ult = sh.getLastRow();
  var linhas = ult > 1 ? sh.getRange(2, 1, ult - 1, cols.length).getValues() : [];
  var indice = {};
  linhas.forEach(function (l, i) { if (l[0] !== '' && l[0] !== null) indice[String(l[0])] = i + 2; });
  return { cols: cols, linhas: linhas, indice: indice };
}

function linhaParaObj_(cols, linha, t) {
  var o = {};
  cols.forEach(function (c, i) {
    var v = linha[i];
    if (v instanceof Date) v = Utilities.formatDate(v, 'UTC', c === 'atualizado_em' || c === 'criado_em' ? "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'" : 'yyyy-MM-dd');
    if (CAMPOS_BOOL[c]) v = (v === true || v === 'TRUE' || v === 'true' || v === 1);
    else if (ehNum_(t, c)) v = (v === '' || v === null) ? '' : Number(v);
    else v = (v === null || v === undefined) ? '' : String(v);
    o[c] = v;
  });
  return o;
}

function ehNum_(t, c) { return !!CAMPOS_NUM[c] && !(t === 'config' && c === 'valor'); }

function objParaLinha_(cols, o, t) {
  return cols.map(function (c) {
    var v = o[c];
    if (v === undefined || v === null) return '';
    if (CAMPOS_BOOL[c]) return v === true || v === 'true' || v === 'TRUE' || v === 1;
    if (ehNum_(t, c)) return (v === '' ? '' : Number(v));
    return String(v);
  });
}

// ---------------------------------------------------------------- sincronização

function pull_(desde) {
  var ss = planilha_();
  var dados = {};
  Object.keys(TABELAS).forEach(function (t) {
    var a = lerAba_(aba_(ss, t), t);
    dados[t] = a.linhas
      .filter(function (l) { return l[0] !== '' && l[0] !== null; })
      .map(function (l) { return linhaParaObj_(a.cols, l, t); })
      .filter(function (o) { return !desde || String(o.atualizado_em) > desde; });
  });
  return { dados: dados };
}

function validar_(tabela, r) {
  if (!TABELAS[tabela]) throw erro_('tabela_invalida', 'Tabela inválida: ' + tabela);
  if (!r || !r.id || String(r.id).length > 64) throw erro_('registro_invalido', 'Registro sem id.');
  if (!r.atualizado_em) throw erro_('registro_invalido', 'Registro sem data de atualização.');
  if (tabela === 'cofre' && r.dados && String(r.dados).length > 20000) throw erro_('registro_invalido', 'Item do cofre grande demais.');
  for (var c in CAMPOS_DATA) if (r[c] && !/^\d{4}-\d{2}-\d{2}$/.test(String(r[c]))) throw erro_('registro_invalido', 'Data inválida em ' + c + '.');
  if (tabela === 'movimentos' && !r.excluido) {
    if (!TIPOS_MOV[r.tipo]) throw erro_('registro_invalido', 'Tipo de movimento inválido.');
    if (!(Number(r.pontos) >= 0)) throw erro_('registro_invalido', 'Pontos inválidos.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.data))) throw erro_('registro_invalido', 'Data inválida.');
  }
}

/** ops: [{ tabela, registro }]. Grava se for mais novo que o da planilha (última alteração vence). */
function push_(ops) {
  if (!ops.length) return { gravados: 0, ignorados: 0 };
  ops.forEach(function (op) { validar_(op.tabela, op.registro); });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = planilha_();
    var porTabela = {};
    ops.forEach(function (op) { (porTabela[op.tabela] = porTabela[op.tabela] || []).push(op.registro); });
    var gravados = 0, ignorados = 0;

    Object.keys(porTabela).forEach(function (t) {
      var sh = aba_(ss, t);
      var a = lerAba_(sh, t);
      var novas = [], novasIdx = {};
      var colAtual = a.cols.indexOf('atualizado_em');

      porTabela[t].forEach(function (r) {
        var linhaNova = objParaLinha_(a.cols, r, t);
        var id = String(r.id);
        var nLinha = a.indice[id];
        if (nLinha) {
          var atual = a.linhas[nLinha - 2];
          var atualTs = atual[colAtual] instanceof Date ? atual[colAtual].toISOString() : String(atual[colAtual]);
          if (String(r.atualizado_em) >= atualTs) {
            sh.getRange(nLinha, 1, 1, a.cols.length).setValues([linhaNova]);
            a.linhas[nLinha - 2] = linhaNova;
            gravados++;
          } else ignorados++;
        } else if (novasIdx[id] !== undefined) {
          if (String(r.atualizado_em) >= String(novas[novasIdx[id]][colAtual])) novas[novasIdx[id]] = linhaNova;
          gravados++;
        } else {
          novasIdx[id] = novas.length;
          novas.push(linhaNova);
          gravados++;
        }
      });

      if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, a.cols.length).setValues(novas);
    });
    return { gravados: gravados, ignorados: ignorados };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------- anexos no Drive

var SUBPASTAS = { promocoes: 'Promoções e regulamentos', transferencias: 'Transferências', vouchers: 'Vouchers',
  reservas: 'Reservas', compras: 'Compras bonificadas', extratos: 'Extratos', cartoes: 'Cartões', outros: 'Outros' };
var TIPOS_ANEXO = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

function pastaPai_() {
  var id = PropertiesService.getScriptProperties().getProperty('PASTA_DRIVE') || PASTA_PAI_PADRAO;
  try { return DriveApp.getFolderById(id); } catch (e) { throw erro_('sem_pasta', 'Não achei a pasta do Drive. Confira a propriedade PASTA_DRIVE.'); }
}
function subpasta_(chave) {
  var nome = SUBPASTAS[chave] || SUBPASTAS.outros, pai = pastaPai_();
  var it = pai.getFoldersByName('Minhas Milhas');
  var raiz = it.hasNext() ? it.next() : pai.createFolder('Minhas Milhas');
  var it2 = raiz.getFoldersByName(nome);
  return it2.hasNext() ? it2.next() : raiz.createFolder(nome);
}
/** req: { pasta, nome, mime, base64 } → { id, url, nome } (arquivo privado, só o dono abre) */
function upload_(req) {
  var ext = TIPOS_ANEXO[req.mime];
  if (!ext) throw erro_('anexo_invalido', 'Envie imagem (JPG, PNG, WEBP) ou PDF.');
  var b64 = String(req.base64 || '');
  if (!b64 || b64.length > 14000000) throw erro_('anexo_invalido', 'Arquivo vazio ou maior que 10 MB.');
  var nome = String(req.nome || 'anexo').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80);
  if (!/\.[a-z0-9]{2,4}$/i.test(nome)) nome += '.' + ext;
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), req.mime, nome);
  var arq = subpasta_(req.pasta).createFile(blob);
  return { anexo: { id: arq.getId(), url: arq.getUrl(), nome: arq.getName() } };
}


// ---------------------------------------------------------------- leva 5: IA (Gemini)

var GEMINI_RESERVA = 'gemini-flash-latest';   // apelido do Google que sempre aponta para o Flash atual
var GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta/';
var FONTES_ = [];

/* Descobre o modelo Flash estável mais novo que a chave pode usar (ex.: gemini-3.6-flash) e guarda. */
function descobrirModelo_(chave) {
  var r = UrlFetchApp.fetch(GEMINI_API + 'models?pageSize=200', { headers: { 'x-goog-api-key': chave }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return GEMINI_RESERVA;
  var lista = (JSON.parse(r.getContentText()).models || []).filter(function (m) {
    return /^models\/gemini-\d+(\.\d+)?-flash$/.test(m.name) && (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0;
  }).map(function (m) { return { nome: m.name.replace('models/', ''), v: parseFloat(m.name.replace('models/gemini-', '')) }; })
    .sort(function (a, b) { return b.v - a.v; });
  return lista.length ? lista[0].nome : GEMINI_RESERVA;
}

/** Chama o Gemini e devolve o JSON que ele respondeu. partes: [{text}] ou [{inline_data:{mime_type,data}}].
    Modelo: GEMINI_MODELO (se você definir) › o último que funcionou › descoberto automaticamente. */
function gemini_(partes, opcoes) {
  var props = PropertiesService.getScriptProperties();
  var chave = props.getProperty('GEMINI_KEY');
  if (!chave) throw erro_('sem_ia', 'Falta a chave do Gemini: no Apps Script, Configurações do projeto › Propriedades do script › GEMINI_KEY.');
  var fixo = props.getProperty('GEMINI_MODELO');
  var modelo = fixo || props.getProperty('GEMINI_MODELO_AUTO') || descobrirModelo_(chave);
  var corpo = { contents: [{ role: 'user', parts: partes }], generationConfig: { temperature: 0.1, responseMimeType: 'application/json' } };
  if (opcoes && opcoes.sistema) corpo.systemInstruction = { parts: [{ text: opcoes.sistema }] };
  if (opcoes && opcoes.busca) { corpo.tools = [{ google_search: {} }]; delete corpo.generationConfig.responseMimeType; }   // pesquisa no Google
  var chamar = function (m) {
    return UrlFetchApp.fetch(GEMINI_API + 'models/' + encodeURIComponent(m) + ':generateContent',
      { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': chave }, payload: JSON.stringify(corpo), muteHttpExceptions: true });
  };
  var resp = chamar(modelo);
  if (resp.getResponseCode() === 404) {   // modelo aposentado: descobre o atual e tenta de novo
    var novo = descobrirModelo_(chave);
    if (novo === modelo) novo = GEMINI_RESERVA;
    modelo = novo; resp = chamar(modelo);
  }
  var cod = resp.getResponseCode(), txt = resp.getContentText();
  if (cod === 429) throw erro_('ia_limite', 'A IA atingiu o limite de uso agora. Tente de novo em alguns minutos.');
  if (cod !== 200) throw erro_('ia_erro', 'A IA não respondeu (' + cod + '). ' + String(txt).slice(0, 160));
  if (!fixo || fixo !== modelo) props.setProperty('GEMINI_MODELO_AUTO', modelo);
  var j = JSON.parse(txt);
  var gm = ((j.candidates || [])[0] || {}).groundingMetadata || {};
  FONTES_ = (gm.groundingChunks || []).map(function (c) { return c.web ? { url: c.web.uri, titulo: c.web.title || '' } : null; }).filter(Boolean);
  var t = (((j.candidates || [])[0] || {}).content || {}).parts;
  t = t && t.map(function (p) { return p.thought ? '' : (p.text || ''); }).join('');
  if (!t) throw erro_('ia_erro', 'A IA não conseguiu ler isso.');
  var limpo = String(t).replace(/^[\s\S]*?```(json)?\s*/i, function (m) { return /```/.test(m) ? '' : m; }).replace(/```[\s\S]*$/, '');
  var i0 = limpo.indexOf('{'), i1 = limpo.lastIndexOf('}');
  if (i0 >= 0 && i1 > i0) limpo = limpo.slice(i0, i1 + 1);
  try { return JSON.parse(limpo); }
  catch (e) { throw erro_('ia_erro', 'A IA respondeu num formato inesperado.'); }
}

var IA_SISTEMA = 'Você ajuda a controlar pontos e milhas de programas de fidelidade no Brasil. Responda SOMENTE com JSON válido, sem comentários. ' +
  'Datas sempre no formato AAAA-MM-DD. Números sem separador de milhar (ex.: 12500, 309.6). Se não souber um campo, use null. Nunca invente valores.';

var IA_PEDIDOS = {
  extrato: 'Esta imagem/PDF é um extrato ou tela de saldo de um programa de fidelidade. Programas cadastrados: {PROGS}. ' +
    'Devolva {"programa": nome exatamente como na lista (ou o nome que aparece), "membro": nome do titular se aparecer, "saldo": número, "data_saldo": data, ' +
    '"a_vencer": [{"data": data, "pontos": número}], "lancamentos": [{"data": data, "descricao": texto curto, "pontos": número positivo para crédito e negativo para débito/resgate/expiração, "tipo": "credito"|"debito"|"expirou", "validade": data ou null}]}.',
  cartao: 'Esta imagem é de um cartão de crédito (foto ou imagem do site do banco). Programas cadastrados: {PROGS}. ' +
    'Devolva {"nome": nome comercial do cartão (ex.: "Azul Itaú Infinite"), "banco": emissor, "bandeira": Visa/Mastercard/Elo/Amex, "variante": Platinum/Black/Infinite etc., ' +
    '"final": SOMENTE os 4 últimos dígitos se visíveis, "cor": cor predominante em hexadecimal, "cobranded": true se for de um programa (Azul, Smiles, LATAM...), "programa": nome do programa da lista se for co-branded}. ' +
    'NUNCA devolva o número completo, o CVV, a validade ou o nome impresso no cartão.',
  reserva: 'Esta imagem/PDF é uma confirmação de reserva de hotel ou de voo. Devolva {"tipo": "hotel"|"voo", "hotel": nome do hotel ou companhia+voo, "cidade": cidade ou trecho, ' +
    '"checkin": data, "checkout": data, "valor": total pago, "moeda": "BRL"|"USD"|"EUR"|outra, "codigo": código da reserva, "programa": programa de fidelidade citado}.',
  voucher: 'Esta imagem/PDF é um voucher, crédito ou cupom de viagem. Devolva {"emissor": empresa, "descricao": texto curto, "tipo": "dinheiro"|"pontos", "valor": número, "moeda": "BRL"|"USD"|"EUR"|"CAD"|outra, "codigo": código, "validade": data}.',
  compra: 'Esta imagem/PDF é um comprovante ou promoção de compra com pontos (ex.: shopping Livelo/Esfera). Programas cadastrados: {PROGS}. ' +
    'Devolva {"loja": nome, "pedido": número do pedido, "data": data da compra, "valor": valor pago, "pts_por_real": pontos por real prometidos, "programa": nome da lista, "prazo": data limite de crédito se houver}.'
};

/** Lê uma imagem/PDF com a IA. req: { tipo, mime, base64, programas: [nomes] } */
function iaLer_(req) {
  var pedido = IA_PEDIDOS[req.tipo];
  if (!pedido) throw erro_('ia_tipo', 'Tipo de leitura desconhecido.');
  if (!TIPOS_ANEXO[req.mime]) throw erro_('anexo_invalido', 'Envie imagem (JPG, PNG, WEBP) ou PDF.');
  var b64 = String(req.base64 || '');
  if (!b64 || b64.length > 14000000) throw erro_('anexo_invalido', 'Arquivo vazio ou maior que 10 MB.');
  var progs = (req.programas || []).slice(0, 80).map(function (n) { return String(n).slice(0, 40); }).join(', ') || '(nenhum)';
  var dados = gemini_([{ inline_data: { mime_type: req.mime, data: b64 } }, { text: pedido.replace('{PROGS}', progs) }], { sistema: IA_SISTEMA });
  if (req.tipo === 'cartao' && dados) dados.final = String(dados.final || '').replace(/\D/g, '').slice(-4);
  return { dados: dados };
}

/** Procura reservas e vouchers no Gmail e devolve sugestões lidas pela IA. req: { dias, vistos: [ids], consulta } */
var GMAIL_CONSULTA = '(from:airbnb OR from:accor OR from:all.com OR from:booking.com OR from:hoteis.com OR from:hotels.com OR from:expedia OR from:aircanada ' +
  'OR from:latam OR from:voeazul OR from:smiles OR from:qatarairways OR subject:(reserva OR booking OR reservation OR voucher OR itinerário OR itinerary OR "e-ticket")) ' +
  '-category:promotions';
function iaGmail_(req) {
  var dias = Math.max(1, Math.min(365, Number(req.dias) || 60));
  var vistos = {}; (req.vistos || []).forEach(function (id) { vistos[String(id)] = 1; });
  var consulta = (String(req.consulta || '').trim() || GMAIL_CONSULTA) + ' newer_than:' + dias + 'd';
  var threads = GmailApp.search(consulta, 0, 40), msgs = [];
  threads.forEach(function (t) {
    t.getMessages().forEach(function (m) {
      if (msgs.length >= 12 || vistos[m.getId()]) return;
      msgs.push({ id: m.getId(), assunto: m.getSubject(), de: m.getFrom(), data: Utilities.formatDate(m.getDate(), 'America/Sao_Paulo', 'yyyy-MM-dd'),
        texto: String(m.getPlainBody() || '').replace(/\s+/g, ' ').slice(0, 5000) });
    });
  });
  if (!msgs.length) return { itens: [], lidos: [], consulta: consulta };
  var pedido = 'Abaixo estão e-mails. Para CADA um, diga se é uma reserva CONFIRMADA de hotel/hospedagem, um voo comprado ou um voucher/crédito de viagem. ' +
    'Ignore propaganda, newsletters, ofertas e lembretes de reservas já listadas. Devolva {"itens": [{"id": id do e-mail, "tipo": "hotel"|"voo"|"voucher"|"nada", ' +
    '"hotel": nome do hotel/hospedagem ou companhia+voo, "cidade": cidade ou trecho, "checkin": data, "checkout": data, "valor": total, "moeda": "BRL"|"USD"|"EUR"|outra, ' +
    '"codigo": código da reserva/voucher, "emissor": quem emitiu o voucher, "validade": validade do voucher, "programa": programa de fidelidade citado (ex.: Accor ALL), "cancelada": true se for cancelamento}]}.\n\n' +
    msgs.map(function (m) { return '=== id: ' + m.id + '\nDe: ' + m.de + '\nData: ' + m.data + '\nAssunto: ' + m.assunto + '\n' + m.texto; }).join('\n\n');
  var r = gemini_([{ text: pedido }], { sistema: IA_SISTEMA }) || {};
  var porId = {}; msgs.forEach(function (m) { porId[m.id] = m; });
  var itens = (r.itens || []).filter(function (x) { return x && porId[x.id] && x.tipo && x.tipo !== 'nada'; }).map(function (x) {
    var m = porId[x.id]; x.assunto = m.assunto; x.de = m.de; x.data_email = m.data; return x;
  });
  return { itens: itens, lidos: msgs.map(function (m) { return m.id; }), consulta: consulta };
}

/** Descobre companhia e site oficial de programas sem logo. req: { nomes: [..] } */
function iaLogos_(req) {
  var nomes = (req.nomes || []).slice(0, 30).map(function (n) { return String(n).slice(0, 50); });
  if (!nomes.length) return { itens: [] };
  var r = gemini_([{ text: 'Para cada programa de fidelidade abaixo, informe a empresa dona e o domínio do site oficial (só o domínio, ex.: voeazul.com.br). ' +
    'Devolva {"itens": [{"nome": nome como veio, "empresa": empresa, "site": domínio}]}. Se não tiver certeza, use null.\n' + nomes.join('\n') }], { sistema: IA_SISTEMA }) || {};
  return { itens: (r.itens || []).filter(function (x) { return x && x.nome; }).map(function (x) {
    return { nome: x.nome, empresa: x.empresa || '', site: String(x.site || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/[^a-z0-9.-]/g, '') };
  }) };
}

// ---------------------------------------------------------------- leva 6: promoções de transferência (IA + pesquisa Google)

/** req: { hoje, rotas: ['Livelo → Smiles', ...], programas: [nomes] } */
function iaPromocoes_(req) {
  var hoje = /^\d{4}-\d{2}-\d{2}$/.test(String(req.hoje || '')) ? req.hoje : agoraISO_().slice(0, 10);
  var rotas = (req.rotas || []).slice(0, 40).map(function (x) { return String(x).slice(0, 60); });
  var progs = (req.programas || []).slice(0, 40).map(function (x) { return String(x).slice(0, 40); });
  var pedido = 'Hoje é ' + hoje + '. Pesquise na internet (sites dos programas, Passageiro de Primeira, Melhores Destinos, Pontos pra Voar e similares) ' +
    'as promoções de TRANSFERÊNCIA BONIFICADA de pontos no Brasil entre estes caminhos: ' + (rotas.join('; ') || '(nenhum)') +
    '. Considere também outras transferências entre estes programas: ' + progs.join(', ') + '. ' +
    'Traga as promoções em vigor hoje, as já anunciadas para os próximos dias e as que aconteceram nos últimos 12 meses. ' +
    'Responda SOMENTE com JSON: {"promocoes": [{"origem": programa de origem, "destino": programa de destino, "bonus_pct": maior bônus da promoção em % (ex.: 100), ' +
    '"bonus_min": menor faixa em % ou null, "condicao": texto curto com as faixas/regras (ex.: "100% para assinantes Clube Smiles, 70% demais"), ' +
    '"inicio": data AAAA-MM-DD ou null, "fim": data AAAA-MM-DD ou null, "fonte": URL da notícia ou regulamento}]}. ' +
    'Inclua só promoções que você confirmou em alguma fonte. Não invente datas.';
  FONTES_ = [];
  var r = gemini_([{ text: pedido }], { sistema: IA_SISTEMA, busca: true }) || {};
  var itens = (r.promocoes || []).filter(function (p) { return p && p.origem && p.destino && Number(p.bonus_pct) > 0; }).map(function (p) {
    var d = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : ''; };
    return { origem: String(p.origem).slice(0, 40), destino: String(p.destino).slice(0, 40), bonus_pct: Number(p.bonus_pct), bonus_min: Number(p.bonus_min) || '',
      condicao: String(p.condicao || '').slice(0, 160), inicio: d(p.inicio), fim: d(p.fim), fonte: /^https?:\/\//.test(String(p.fonte || '')) ? String(p.fonte) : '' };
  });
  return { promocoes: itens, fontes: FONTES_.slice(0, 12), hoje: hoje };
}

// ---------------------------------------------------------------- leva 6: planejar viagem com milhas (IA + pesquisa Google)

/** req: { pedido, origem, quando, pessoas, classes: ['economica','executiva',...], carteira: [{programa, saldo, potencial}], rotas: ['Livelo → Smiles 1:1 +100%'] } */
function iaViagem_(req) {
  var pedido = String(req.pedido || '').slice(0, 800);
  if (!pedido.trim()) throw erro_('ia_viagem', 'Descreva a viagem.');
  var classes = (req.classes || []).filter(function (c) { return /^(economica|premium|executiva|primeira)$/.test(c); });
  if (!classes.length) classes = ['economica', 'executiva'];
  var cart = (req.carteira || []).slice(0, 40).map(function (c) { return String(c.programa).slice(0, 40) + ': ' + (Number(c.saldo) || 0) + ' pts' + (Number(c.potencial) > Number(c.saldo) ? ' (até ' + Number(c.potencial) + ' com transferências)' : ''); });
  var texto = 'Hoje é ' + agoraISO_().slice(0, 10) + '. Quero emitir passagens com milhas/pontos. Pedido: "' + pedido + '". ' +
    'Saindo de: ' + String(req.origem || 'São Paulo (GRU)').slice(0, 60) + '. Quando: ' + String(req.quando || 'flexível').slice(0, 60) + '. Pessoas: ' + (Number(req.pessoas) || 1) + '. ' +
    'Classes desejadas: ' + classes.join(', ') + '. Minha carteira: ' + (cart.join('; ') || 'vazia') + '. Transferências que posso fazer: ' + (req.rotas || []).slice(0, 40).join('; ') + '. ' +
    'Pesquise na internet as tabelas/preços atuais de resgate (Smiles, LATAM Pass, TudoAzul, Aeroplan, Qatar Privilege Club/Avios, Flying Blue, Iberia, TAP, Emirates Skywards, etc.), ' +
    'inclusive paradas (stopover) que os programas permitem, e indique as MELHORES alternativas para cada classe, priorizando as que eu consigo pagar com o que tenho ou posso transferir. ' +
    'Responda SOMENTE com JSON: {"resumo": texto curto com a recomendação, "alternativas": [{"titulo": texto curto, "classe": "economica"|"premium"|"executiva"|"primeira", ' +
    '"programa": programa onde emitir, "companhias": companhias aéreas, "itinerario": ["GRU-DOH", "DOH-PVG", ...], "paradas": cidades de parada e se é stopover gratuito, ' +
    '"trecho": "ida" ou "ida e volta", "milhas_por_pessoa": número, "taxas": texto (ex.: "cerca de US$ 120 por pessoa"), "disponibilidade": texto curto, "por_que": por que é boa opção, "fonte": URL}], ' +
    '"dicas": [textos curtos, ex.: promoção de transferência em vigor que ajuda]}. Valores de milhas são estimativas da tabela/pesquisa — não invente; se variar muito, use o valor típico e explique em "disponibilidade".';
  FONTES_ = [];
  var r = gemini_([{ text: texto }], { sistema: IA_SISTEMA, busca: true }) || {};
  var alts = (r.alternativas || []).filter(function (a) { return a && a.programa && Number(a.milhas_por_pessoa) > 0; }).slice(0, 12).map(function (a) {
    return { titulo: String(a.titulo || '').slice(0, 80), classe: /^(economica|premium|executiva|primeira)$/.test(a.classe) ? a.classe : 'economica', programa: String(a.programa).slice(0, 40),
      companhias: String(a.companhias || '').slice(0, 80), itinerario: (Array.isArray(a.itinerario) ? a.itinerario : []).slice(0, 8).map(function (x) { return String(x).slice(0, 20); }),
      paradas: String(a.paradas || '').slice(0, 120), trecho: a.trecho === 'ida' ? 'ida' : 'ida e volta', milhas_por_pessoa: Math.round(Number(a.milhas_por_pessoa)),
      taxas: String(a.taxas || '').slice(0, 80), disponibilidade: String(a.disponibilidade || '').slice(0, 160), por_que: String(a.por_que || '').slice(0, 200),
      fonte: /^https?:\/\//.test(String(a.fonte || '')) ? String(a.fonte) : '' };
  });
  return { resumo: String(r.resumo || '').slice(0, 600), alternativas: alts, dicas: (r.dicas || []).slice(0, 6).map(function (d) { return String(d).slice(0, 200); }), fontes: FONTES_.slice(0, 10) };
}

// ---------------------------------------------------------------- leva 6: regra da loja parceira (prazo e pontos) no site do programa

/** req: { loja, programa } → prazo de crédito e pontos por real que o programa informa para essa loja. */
function iaLoja_(req) {
  var loja = String(req.loja || '').slice(0, 60), prog = String(req.programa || '').slice(0, 40);
  if (!loja || !prog) throw erro_('ia_loja', 'Informe a loja e o programa.');
  var texto = 'Hoje é ' + agoraISO_().slice(0, 10) + '. Pesquise no site do programa ' + prog + ' (ex.: página da loja parceira no shopping de pontos, como livelo.com.br/parceiros ou o shopping Esfera/Smiles) ' +
    'e no regulamento a regra de pontuação da loja "' + loja + '". Responda SOMENTE com JSON: {"loja": nome oficial da loja, "dias_credito": número de dias para os pontos caírem, ' +
    '"base": "entrega" se o prazo conta da entrega/confirmação do pedido ou "compra" se conta da data da compra, "pts_por_real": pontos por real anunciados hoje (número ou null), ' +
    '"condicoes": texto curto (ex.: "até 30 dias após a entrega; não pontua frete"), "fonte": URL da página}. Se não encontrar, use null nos campos.';
  FONTES_ = [];
  var r = gemini_([{ text: texto }], { sistema: IA_SISTEMA, busca: true }) || {};
  var dias = Math.round(Number(r.dias_credito));
  return { regra: { loja: String(r.loja || loja).slice(0, 60), dias_credito: dias > 0 && dias < 400 ? dias : null, base: r.base === 'compra' ? 'compra' : 'entrega',
    pts_por_real: Number(r.pts_por_real) > 0 ? Number(r.pts_por_real) : null, condicoes: String(r.condicoes || '').slice(0, 200),
    fonte: /^https?:\/\//.test(String(r.fonte || '')) ? String(r.fonte) : ((FONTES_[0] || {}).url || '') } };
}

// ---------------------------------------------------------------- leva 6.2: descobrir caminhos de transferência entre os programas cadastrados

function iaRotas_(req) {
  var progs = (req.programas || []).slice(0, 40).map(function (x) { return String(x).slice(0, 60); });
  if (progs.length < 2) throw erro_('ia_rotas', 'Cadastre pelo menos dois programas.');
  var texto = 'Hoje é ' + agoraISO_().slice(0, 10) + '. Pesquise nas páginas oficiais dos programas e em guias atualizados (Passageiro de Primeira, Melhores Destinos, Pontos pra Voar) ' +
    'TODAS as transferências de pontos possíveis hoje, no Brasil, ENTRE estes programas (origem e destino precisam estar na lista): ' + progs.join('; ') + '. ' +
    'Inclua bancos → aéreas/hotéis, hotéis → aéreas e aéreas → hotéis. Use a paridade padrão, sem bônus. ' +
    'Responda SOMENTE com JSON: {"rotas": [{"origem": nome como na lista, "destino": nome como na lista, "envia": pontos enviados, "recebe": pontos recebidos (ex.: envia 3.5, recebe 1), "minimo": mínimo por transferência ou null, "observacao": texto curto, "fonte": URL}]}.';
  FONTES_ = [];
  var r = gemini_([{ text: texto }], { sistema: IA_SISTEMA, busca: true }) || {};
  return { rotas: (r.rotas || []).filter(function (x) { return x && x.origem && x.destino && Number(x.envia) > 0 && Number(x.recebe) > 0; }).slice(0, 80).map(function (x) {
    return { origem: String(x.origem).slice(0, 60), destino: String(x.destino).slice(0, 60), envia: Number(x.envia), recebe: Number(x.recebe), minimo: Number(x.minimo) || '',
      observacao: String(x.observacao || '').slice(0, 140), fonte: /^https?:\/\//.test(String(x.fonte || '')) ? String(x.fonte) : '' };
  }), fontes: FONTES_.slice(0, 10) };
}

// ---------------------------------------------------------------- leva 6.2: novidades do mundo das milhas

function iaNoticias_(req) {
  var progs = (req.programas || []).slice(0, 40).map(function (x) { return String(x).slice(0, 40); });
  var hoje = agoraISO_().slice(0, 10);
  var texto = 'Hoje é ' + hoje + '. Pesquise as NOVIDADES dos últimos 15 dias no mundo de milhas e pontos no Brasil (Passageiro de Primeira, Melhores Destinos, Pontos pra Voar, Mestre das Milhas, sites dos programas). ' +
    'Priorize o que envolve estes programas: ' + progs.join(', ') + '. Traga: promoções (compra de pontos/milhas com desconto, clubes, compras bonificadas, transferências), ' +
    'status match e status challenge, e principalmente RESGATES com ótimo custo-benefício (ex.: executiva que custa R$ 10 mil saindo por 80 mil pontos), além de mudanças de regras importantes. ' +
    'Responda SOMENTE com JSON: {"itens": [{"tipo": "promocao"|"status"|"resgate"|"regra"|"noticia", "titulo": texto curto, "resumo": 1 a 2 frases, "programas": [nomes], ' +
    '"data": data da notícia AAAA-MM-DD, "validade": até quando vale AAAA-MM-DD ou null, "valor_reais": preço em dinheiro da passagem/produto (só resgates) ou null, "pontos": pontos/milhas do resgate ou null, ' +
    '"classe": "economica"|"executiva"|"primeira" ou null, "fonte": URL da notícia}]}. Até 20 itens, os mais úteis primeiro. Não invente: só o que encontrou em fonte.';
  FONTES_ = [];
  var r = gemini_([{ text: texto }], { sistema: IA_SISTEMA, busca: true }) || {};
  var d = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : ''; };
  return { itens: (r.itens || []).filter(function (x) { return x && x.titulo; }).slice(0, 25).map(function (x) {
    return { tipo: /^(promocao|status|resgate|regra|noticia)$/.test(x.tipo) ? x.tipo : 'noticia', titulo: String(x.titulo).slice(0, 120), resumo: String(x.resumo || '').slice(0, 300),
      programas: (Array.isArray(x.programas) ? x.programas : []).slice(0, 6).map(function (p) { return String(p).slice(0, 40); }), data: d(x.data), validade: d(x.validade),
      valor_reais: Number(x.valor_reais) > 0 ? Number(x.valor_reais) : '', pontos: Number(x.pontos) > 0 ? Math.round(Number(x.pontos)) : '', classe: /^(economica|executiva|primeira)$/.test(x.classe) ? x.classe : '',
      fonte: /^https?:\/\//.test(String(x.fonte || '')) ? String(x.fonte) : '' };
  }), fontes: FONTES_.slice(0, 10), data: hoje };
}

// ---------------------------------------------------------------- leva 6: cotação das moedas (AwesomeAPI), guardada 3 h

function cotacoes_() {
  var cache = CacheService.getScriptCache(), c = cache.get('cotacoes');
  if (c) return { cotacoes: JSON.parse(c) };
  var r = UrlFetchApp.fetch('https://economia.awesomeapi.com.br/json/last/EUR-BRL,USD-BRL,CAD-BRL,GBP-BRL', { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw erro_('cotacao', 'Não consegui buscar a cotação agora.');
  var j = JSON.parse(r.getContentText()), out = { data: agoraISO_().slice(0, 10), fonte: 'AwesomeAPI' };
  ['EUR', 'USD', 'CAD', 'GBP'].forEach(function (m) { var x = j[m + 'BRL']; if (x && Number(x.bid) > 0) out[m] = Number(x.bid); });
  cache.put('cotacoes', JSON.stringify(out), 10800);
  return { cotacoes: out };
}

// ---------------------------------------------------------------- instalação

/** Rode uma vez no editor: cria a planilha, as abas e os dados iniciais. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PLANILHA_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Minhas Milhas — Banco de dados');
  if (!id) props.setProperty('PLANILHA_ID', ss.getId());

  Object.keys(TABELAS).forEach(function (t) {
    var sh = ss.getSheetByName(NOMES_ABAS[t]) || ss.insertSheet(NOMES_ABAS[t]);
    var cols = TABELAS[t];
    // cabeçalho sempre atualizado; colunas novas só são acrescentadas no fim, dados existentes ficam onde estão
    var atual = sh.getLastRow() >= 1 ? sh.getRange(1, 1, 1, cols.length).getValues()[0] : [];
    atual.forEach(function (v, i) { if (v && v !== cols[i]) throw erro_('cabecalho', 'A coluna ' + (i + 1) + ' da aba ' + NOMES_ABAS[t] + ' é "' + v + '", esperado "' + cols[i] + '". Não mexa na ordem das colunas.'); });
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#EDE7FF');
    sh.setFrozenRows(1);
    // texto puro: evita o Sheets transformar datas e ids
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    cols.forEach(function (c, i) { if (ehNum_(t, c)) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('0.####'); });
  });
  var padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 1) ss.deleteSheet(padrao);

  semear_();
  try { subpasta_('outros'); Logger.log('Pasta de anexos ok: ' + pastaPai_().getName() + ' › Minhas Milhas'); } catch (e) { Logger.log('Atenção: ' + e.mensagem); }
  Logger.log('Planilha pronta: ' + ss.getUrl());
  if (!props.getProperty('CLIENT_ID')) Logger.log('Falta a propriedade CLIENT_ID (veja o LEIA-ME).');
  if (!permitidos_().length) Logger.log('Falta a propriedade EMAILS_PERMITIDOS (seu e-mail).');
  if (!props.getProperty('GEMINI_KEY')) Logger.log('Para a IA (leva 5): crie a propriedade GEMINI_KEY com a chave do Gemini.');
  try { Logger.log('Gmail ok: ' + GmailApp.getInboxUnreadCount() + ' e-mail(s) não lidos na caixa de entrada.'); } catch (e) { Logger.log('Gmail ainda sem autorização: ' + e); }
  return ss.getUrl();
}

/** Dados iniciais (só se as abas estiverem vazias). */
function semear_() {
  var ss = planilha_();
  var agora = agoraISO_();
  var ops = [];
  if (lerAba_(aba_(ss, 'membros'), 'membros').linhas.length === 0) {
    ops.push({ tabela: 'membros', registro: { id: 'm_eu', nome: 'Eu', cor: '#5F3DC4', ordem: 1, atualizado_em: agora } });
    ops.push({ tabela: 'membros', registro: { id: 'm_mae', nome: 'Mãe', cor: '#D6336C', ordem: 2, atualizado_em: agora } });
  }
  if (lerAba_(aba_(ss, 'programas'), 'programas').linhas.length === 0) {
    [
      { id: 'p_livelo', codigo: 'LV', nome: 'Livelo', tipo: 'banco', cor: '#D6336C', regra_clube: true },
      { id: 'p_esfera', codigo: 'ES', nome: 'Esfera', tipo: 'banco', cor: '#0CA678' },
      { id: 'p_smiles', codigo: 'SM', nome: 'Smiles', tipo: 'aereo', cor: '#F76707' },
      { id: 'p_latam', codigo: 'LP', nome: 'LATAM Pass', tipo: 'aereo', cor: '#7048E8', regra_status: true },
      { id: 'p_azul', codigo: 'AZ', nome: 'TudoAzul', tipo: 'aereo', cor: '#1C7ED6' },
      { id: 'p_accor', codigo: 'ALL', nome: 'Accor ALL', tipo: 'hotel', cor: '#F59F00', regra_renova: true, regra_meses_renova: 12, niveis: NIVEIS_ACCOR, ganho_moeda: 'EUR', ganho_pts: 25 }
    ].forEach(function (p, i) { p.ordem = i + 1; p.atualizado_em = agora; ops.push({ tabela: 'programas', registro: p }); });
  }
  if (lerAba_(aba_(ss, 'config'), 'config').linhas.length === 0) {
    ops.push({ tabela: 'config', registro: { id: 'meses_padrao', valor: '24', atualizado_em: agora } });
  }
  if (ops.length) push_(ops);
  ops = [];
  // leva 2: níveis e ganho da Accor (só se ainda não tiver)
  var progs = pull_('').dados.programas;
  var accor = progs.filter(function (p) { return p.id === 'p_accor'; })[0];
  if (accor && !accor.niveis) {
    accor.niveis = NIVEIS_ACCOR; accor.ganho_moeda = 'EUR'; accor.ganho_pts = 25; accor.atualizado_em = agora;
    ops.push({ tabela: 'programas', registro: accor });
  }
  if (lerAba_(aba_(ss, 'rotas'), 'rotas').linhas.length === 0) {
    var ids = {}; progs.forEach(function (p) { if (!p.excluido) ids[p.id] = 1; });
    [['p_livelo', 'p_smiles'], ['p_livelo', 'p_latam'], ['p_livelo', 'p_azul'], ['p_esfera', 'p_smiles'], ['p_esfera', 'p_latam'], ['p_esfera', 'p_azul']]
      .forEach(function (r) { if (ids[r[0]] && ids[r[1]]) ops.push({ tabela: 'rotas', registro: { id: 'r_' + r[0].slice(2) + '_' + r[1].slice(2), origem_id: r[0], destino_id: r[1], proporcao: 1, bonus_atual: 0, bonus_max: 0, obs: 'Confira a proporção no site do programa', atualizado_em: agora } }); });
  }
  if (ops.length) push_(ops);
}

var NIVEIS_ACCOR = JSON.stringify([
  { nome: 'Classic', bonus: 0, min: 0 }, { nome: 'Silver', bonus: 24, min: 2000 }, { nome: 'Gold', bonus: 48, min: 7000 },
  { nome: 'Platinum', bonus: 76, min: 14000 }, { nome: 'Diamond', bonus: 100, min: 26000 }
]);

/** Teste rápido no editor: confere planilha e propriedades. */
function diagnostico() {
  var props = PropertiesService.getScriptProperties();
  Logger.log('PLANILHA_ID: ' + (props.getProperty('PLANILHA_ID') || '(falta — rode setup)'));
  Logger.log('CLIENT_ID: ' + (props.getProperty('CLIENT_ID') ? 'ok' : '(falta)'));
  Logger.log('EMAILS_PERMITIDOS: ' + (permitidos_().join(', ') || '(falta)'));
  var p = pull_('');
  Object.keys(p.dados).forEach(function (t) { Logger.log(t + ': ' + p.dados[t].length + ' registros'); });
}
