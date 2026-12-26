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
 *   EMAIL_RESUMO       e-mail que recebe o resumo diário (padrão denn.junior@gmail.com) — leva 7
 *   APP_URL            endereço do app (padrão https://denisjuunior.github.io/minhas-milhas/)
 *   ANTHROPIC_KEY      opcional: chave do Claude para consultas amplas (pagas); sem crédito, volta ao Gemini grátis
 *   FIN_TOKEN          senha da integração com o Minhas Finanças (gerada lá por gerarTokenMilhas) — leva 10
 *   FIN_MEMBRO         opcional: pessoa dona dos cartões que chegam do Finanças (padrão: a primeira da família)
 *   CLAUDE_MODELO      opcional (padrão claude-sonnet-5-5) · CLAUDE_LIMITE_MES opcional (padrão 150 consultas/mês)
 */

var VERSAO_API = '1.25.0';
var PASTA_PAI_PADRAO = '1CfjmoAD1jhO4AkQg8-Pp08c0Jq5-796y'; // pasta "PAI" no Drive do Denilson

var TABELAS = {
  membros:    ['id', 'nome', 'cor', 'ordem', 'atualizado_em', 'excluido', 'email', 'acesso', 'privado'],
  // colunas novas entram sempre NO FIM da lista (a planilha já existente continua válida)
  programas:  ['id', 'codigo', 'nome', 'tipo', 'cor', 'regra_meses', 'regra_renova', 'regra_meses_renova', 'regra_status', 'regra_clube', 'regulamento', 'ordem', 'atualizado_em', 'excluido', 'niveis', 'ganho_moeda', 'ganho_pts', 'empresa', 'site', 'regra_nunca', 'logo', 'regra_data_fixa'],
  contas:     ['id', 'membro_id', 'programa_id', 'status_ate', 'clube_ativo', 'ultima_atividade', 'obs', 'atualizado_em', 'excluido', 'status_nivel', 'status_pontos', 'conferido_em', 'numero'],
  movimentos: ['id', 'conta_id', 'data', 'tipo', 'pontos', 'origem', 'descricao', 'validade', 'atividade', 'valor_pago', 'criado_em', 'atualizado_em', 'excluido', 'divide_com', 'divide_pct', 'divide_pts'],
  config:     ['id', 'valor', 'atualizado_em', 'excluido'],
  // leva 2
  cartoes:    ['id', 'nome', 'banco', 'final', 'membro_id', 'adicionais', 'programa_id', 'pts_por_dolar', 'cobranded', 'cobrand_programa_id', 'anuidade', 'cor', 'obs', 'atualizado_em', 'excluido', 'foto', 'vip_programa', 'vip_acessos', 'vip_renova', 'vip_extras', 'vip_salas', 'link', 'anuidade_tipo', 'anuidade_desc', 'anuidade_cond', 'anuidade_ate', 'anuidade_inicio', 'cancelado_em', 'anuidade_mensal', 'anuidade_faixas', 'gastos', 'bloqueado', 'recebido_em', 'validade_mes', 'status_em', 'funcao', 'pontuacao'],
  vip:        ['id', 'nome', 'membro_id', 'cartao_id', 'acessos_ano', 'convidados', 'renova', 'obs', 'ordem', 'atualizado_em', 'excluido', 'cartao_item'],
  vip_usos:   ['id', 'vip_id', 'data', 'local', 'pessoas', 'obs', 'atualizado_em', 'excluido'],
  reservas:   ['id', 'membro_id', 'programa_id', 'hotel', 'cidade', 'checkin', 'checkout', 'valor', 'moeda', 'cambio', 'pts_por_10', 'status_nivel', 'situacao', 'pts_previstos', 'status_pts_previstos', 'mov_id', 'obs', 'atualizado_em', 'excluido', 'divide_com', 'divide_pct', 'anexo', 'tipo', 'pts_usados', 'valor_pontos', 'mov_resgate', 'pts_manual', 'descontar', 'promo_tipo', 'promo_valor', 'promo_obs', 'reservado_em', 'resgate_parte'],
  rotas:      ['id', 'origem_id', 'destino_id', 'proporcao', 'bonus_atual', 'bonus_ate', 'bonus_max', 'obs', 'atualizado_em', 'excluido', 'anexo'],
  cofre:      ['id', 'dados', 'atualizado_em', 'excluido'],
  // leva 3
  clubes:     ['id', 'nome', 'membro_id', 'programa_id', 'pts_mes', 'dia', 'valor_mes', 'inicio', 'ativo', 'obs', 'atualizado_em', 'excluido', 'divide_com', 'divide_pct', 'assinado_em', 'cancelado_em', 'bonus_pct', 'bonus_cada', 'bonus_ate', 'volta_meses', 'planos', 'ben_nome', 'ben_cada', 'ben_validade', 'ben_niveis', 'ben_usos', 'ciclo_ref'],
  vouchers:   ['id', 'membro_id', 'emissor', 'programa_id', 'descricao', 'tipo', 'valor', 'moeda', 'codigo', 'validade', 'situacao', 'link', 'obs', 'atualizado_em', 'excluido', 'anexo', 'usos'],
  vinculos:   ['id', 'membro_id', 'programa_id', 'parceiro_id', 'pts_por_10', 'moeda', 'ativo', 'desde', 'obs', 'atualizado_em', 'excluido'],
  transferencias: ['id', 'membro_id', 'origem_id', 'destino_id', 'data', 'pontos', 'proporcao', 'bonus_pct', 'recebido_base', 'recebido_bonus', 'mov_saida', 'mov_base', 'mov_bonus', 'obs', 'atualizado_em', 'excluido', 'anexo'],
  // leva 4
  compras:    ['id', 'membro_id', 'programa_id', 'loja', 'data', 'valor', 'pts_por_real', 'pts_previstos', 'prazo', 'situacao', 'mov_id', 'anexo', 'obs', 'atualizado_em', 'excluido', 'divide_com', 'divide_pct', 'pedido', 'data_entrega', 'dias_credito', 'pts_recebidos', 'rec_protocolo', 'rec_em', 'rec_prazo'],
  // leva 6.2 — histórico de promoções de transferência (IA ou anotadas à mão)
  promocoes:  ['id', 'origem', 'destino', 'origem_id', 'destino_id', 'bonus_pct', 'bonus_min', 'condicao', 'inicio', 'fim', 'fonte', 'encontrada_em', 'origem_registro', 'obs', 'atualizado_em', 'excluido'],
  // leva 7 — metas de viagem
  metas:      ['id', 'titulo', 'membro_id', 'programa_id', 'pontos', 'classe', 'data_alvo', 'pessoas', 'obs', 'concluida', 'atualizado_em', 'excluido'],
  // leva 9 — planos de viagem guardados (pesquisa da IA + acompanhamento de oportunidades e assentos com milhas)
  planos:     ['id', 'pedido', 'origem', 'quando', 'pessoas', 'classes', 'data', 'resultado', 'acompanhar', 'palavras', 'iata_origem', 'iata_destino', 'janela_ini', 'janela_fim', 'cabine', 'milhas_max', 'award', 'award_em', 'membro_id', 'atualizado_em', 'excluido']
};
var NOMES_ABAS = { membros: 'Membros', programas: 'Programas', contas: 'Contas', movimentos: 'Movimentos', config: 'Config',
  cartoes: 'Cartoes', vip: 'SalaVIP', vip_usos: 'SalaVIP_Usos', reservas: 'Reservas', rotas: 'Transferencias', cofre: 'Cofre',
  clubes: 'Clubes', transferencias: 'Transferencias_Feitas', vouchers: 'Vouchers', vinculos: 'Vinculos', compras: 'Compras_Bonificadas', promocoes: 'Promocoes', metas: 'Metas', planos: 'Planos_Viagem' };
var CAMPOS_BOOL = { bloqueado: 1, excluido: 1, regra_renova: 1, regra_status: 1, regra_clube: 1, clube_ativo: 1, atividade: 1, cobranded: 1, ativo: 1, regra_nunca: 1, descontar: 1, concluida: 1, acompanhar: 1, privado: 1 };
var CAMPOS_NUM = { anuidade_desc: 1, anuidade_mensal: 1, divide_pts: 1, resgate_parte: 1, milhas_max: 1, ben_cada: 1, ben_validade: 1, ben_niveis: 1, promo_valor: 1, pessoas: 1, bonus_min: 1, vip_acessos: 1, dias_credito: 1, pts_recebidos: 1, bonus_cada: 1, volta_meses: 1, ordem: 1, regra_meses: 1, regra_meses_renova: 1, pontos: 1, valor_pago: 1, ganho_pts: 1, status_pontos: 1,
  pts_por_dolar: 1, anuidade: 1, acessos_ano: 1, convidados: 1, pessoas: 1, valor: 1, cambio: 1, pts_por_10: 1,
  pts_previstos: 1, status_pts_previstos: 1, proporcao: 1, bonus_atual: 1, bonus_max: 1,
  pts_mes: 1, dia: 1, valor_mes: 1, bonus_pct: 1, recebido_base: 1, recebido_bonus: 1, divide_pct: 1, pts_por_10: 1, pts_usados: 1, valor_pontos: 1, pts_manual: 1, pts_por_real: 1 };
var CAMPOS_DATA = { recebido_em: 1, anuidade_inicio: 1, anuidade_ate: 1, reservado_em: 1, rec_em: 1, rec_prazo: 1, data: 1, validade: 1, status_ate: 1, ultima_atividade: 1, checkin: 1, checkout: 1, bonus_ate: 1, conferido_em: 1, inicio: 1, desde: 1, prazo: 1, assinado_em: 1, cancelado_em: 1, data_entrega: 1, fim: 1, encontrada_em: 1, data_alvo: 1 };
var TIPOS_MOV = { credito: 1, debito: 1, expirou: 1, saldo_inicial: 1 };

// ---------------------------------------------------------------- entrada HTTP

function doGet() {
  return json_({ ok: true, app: 'Minhas Milhas', versao: VERSAO_API });
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    // leva 10: o servidor do Minhas Finanças conversa direto com este, com senha própria (não usa login Google)
    if (req.acao === 'fin_cartoes' || req.acao === 'fin_sync') { var rf = finIntegracao_(req); rf.ok = true; rf.agora = agoraISO_(); rf.versao = VERSAO_API; return json_(rf); }
    var email = verificarLogin_(req.token);
    var ac = acesso_(email), r;
    ACAO_ = String(req.acao || '');
    // quem não é dono: "proprio" lança e edita só o que é dele (contas, pontos, cartões…); "leitura" só consulta
    if (req.acao === 'sessao') { var ss = criarSessao_(email, req.aparelho); ss.ok = true; ss.agora = agoraISO_(); ss.versao = VERSAO_API; return json_(ss); }
    if (req.acao === 'sair') { var sr = sairSessao_(req.token); sr.ok = true; sr.versao = VERSAO_API; return json_(sr); }
    var livres = { ping: 1, pull: 1, cotacoes: 1 }, doMembro = { push: 1, upload: 1, ia_ler: 1, ia_cartao: 1 };
    if (ac.papel !== 'admin' && !livres[req.acao] && !(ac.acesso === 'proprio' && doMembro[req.acao])) throw erro_('somente_leitura', ac.acesso === 'proprio' ? 'Essa função é só do dono do app.' : 'Seu acesso é só para consultar.');
    if (req.acao === 'ping') r = { email: email, papel: ac.papel, membro_id: ac.membro_id || '', acesso: ac.acesso || '' };
    else if (req.acao === 'pull') { r = pull_(req.desde || ''); r.dados = ac.papel !== 'admin' ? filtrarParaMembro_(r.dados, ac.membro_id) : semPrivados_(r.dados); r.papel = ac.papel; r.membro_id = ac.membro_id || ''; r.acesso = ac.acesso || ''; }
    else if (req.acao === 'push') r = ac.papel !== 'admin' ? push_(opsDoMembro_(req.ops || [], ac.membro_id)) : push_(req.ops || []);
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
    else if (req.acao === 'noticias_rss') r = noticiasRss_(req);
    else if (req.acao === 'traduzir') r = traduzir_(req);
    else if (req.acao === 'resumo_agora') r = resumoAgora_();
    else if (req.acao === 'ia_salas') r = iaSalas_(req);
    else if (req.acao === 'ia_uso') r = iaUso_();
    else if (req.acao === 'ia_cartao') r = iaCartao_(req);
    else if (req.acao === 'award_busca') r = awardBusca_(req);
    else if (req.acao === 'award_plano') r = awardPlano_(req);
    else throw erro_('acao_invalida', 'Ação desconhecida.');
    r.ok = true;
    r.agora = agoraISO_();
    r.versao = VERSAO_API;   // o app avisa quando o servidor publicado está mais velho que ele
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

// ---------------------------------------------------------------- integração com o Minhas Finanças (leva 10)
/* O Finanças manda o cadastro básico (nome, banco, final, cor, cancelado_em) e o gasto por mês ("gastos").
   Leva 11.6: a situação do cartão (bloqueado, recebido_em, validade_mes) vai e volta — vale a de status_em mais novo.
   Os campos do Milhas (programa, pontos por dólar, anuidade, sala VIP) não são tocados.
   No campo "gastos", os meses que chegam substituem os daqui; os outros meses ficam como estão. */
var FIN_CAMPOS_ = ['nome', 'banco', 'final', 'cor', 'cancelado_em'];
var FIN_SITUACAO_ = ['bloqueado', 'recebido_em', 'validade_mes', 'funcao'];   // leva 11.6: vai e volta, com status_em (quem mudou por último)
function situacaoLimpa_(c) {
  var b = c.bloqueado === true || c.bloqueado === 'true' || c.bloqueado === 'TRUE' || c.bloqueado === 1;
  return { bloqueado: b, recebido_em: b && /^\d{4}-\d{2}-\d{2}$/.test(String(c.recebido_em || '')) ? String(c.recebido_em) : '',
    validade_mes: /^\d{4}-(0[1-9]|1[0-2])$/.test(String(c.validade_mes || '')) ? String(c.validade_mes) : '',
    funcao: /^(credito|debito|multiplo)$/.test(String(c.funcao || '')) ? String(c.funcao) : '' };   // leva 11.7
}
function finIntegracao_(req) {
  var esperado = String(PropertiesService.getScriptProperties().getProperty('FIN_TOKEN') || '');
  var veio = String(req.fin_token || '');
  if (esperado.length < 24) throw erro_('fin_token', 'Integração não configurada no Milhas: crie a propriedade FIN_TOKEN.');
  var dif = esperado.length ^ veio.length;
  for (var i = 0; i < esperado.length; i++) dif |= esperado.charCodeAt(i) ^ (veio.charCodeAt(i) || 0);
  if (dif) throw erro_('fin_token', 'Senha da integração inválida (FIN_TOKEN diferente do MILHAS_TOKEN do Finanças).');
  var d = pull_('').dados;
  if (req.acao === 'fin_cartoes') return { cartoes: d.cartoes.filter(function (c) { return !c.excluido; }) };

  var porId = {}; d.cartoes.forEach(function (c) { porId[c.id] = c; });
  var membro = PropertiesService.getScriptProperties().getProperty('FIN_MEMBRO') ||
    ((d.membros || []).filter(function (m) { return !m.excluido; }).sort(function (a, b) { return (Number(a.ordem) || 999) - (Number(b.ordem) || 999); })[0] || { id: 'm_eu' }).id;
  var agora = agoraISO_(), ops = [];
  (req.cartoes || []).slice(0, 100).forEach(function (c) {
    if (!c || !c.id || String(c.id).length > 64) return;
    var atual = porId[c.id], r = atual ? JSON.parse(JSON.stringify(atual)) : { id: String(c.id), membro_id: membro };
    var mudou = !atual;
    FIN_CAMPOS_.forEach(function (k) {
      if (c[k] === undefined) return;
      var v = k === 'cancelado_em' ? (/^\d{4}-\d{2}-\d{2}$/.test(String(c[k] || '')) ? String(c[k]) : '') : String(c[k] == null ? '' : c[k]).slice(0, 80);
      if (String(r[k] || '') !== v) { r[k] = v; mudou = true; }
    });
    // leva 11.6: bloqueio e validade valem nos dois apps; ganha quem mudou por último
    var stVeio = String(c.status_em || ''), stAqui = String(r.status_em || '');
    if (stVeio && /^\d{4}-\d{2}-\d{2}T/.test(stVeio) && (!atual || stVeio > stAqui)) {
      var sv = situacaoLimpa_(c);
      FIN_SITUACAO_.forEach(function (k) { if (String(r[k] === undefined ? '' : r[k]) !== String(sv[k])) { r[k] = sv[k]; mudou = true; } });
      if (stAqui !== stVeio) { r.status_em = stVeio; mudou = true; }
    }
    var g = {}; try { g = JSON.parse(r.gastos || '{}') || {}; } catch (e) { g = {}; }
    Object.keys(c.gastos || {}).forEach(function (m) {
      if (!/^\d{4}-\d{2}$/.test(m)) return;
      var v = Math.round(Number(c.gastos[m]) * 100) / 100;
      if (isFinite(v) && g[m] !== v) { g[m] = v; mudou = true; }
    });
    r.gastos = JSON.stringify(g);
    if (mudou) { r.atualizado_em = agora; ops.push({ tabela: 'cartoes', registro: r }); }
  });
  var res = ops.length ? push_(ops) : { gravados: 0 };
  // devolve a situação de cada cartão daqui, para o Finanças ficar igual (ele aplica só o que for mais novo)
  var depois = ops.length ? pull_('').dados.cartoes : d.cartoes;
  return { gravados: res.gravados, situacao: depois.filter(function (c) { return !c.excluido; }).map(function (c) {
    var o = { id: c.id }; FIN_SITUACAO_.concat(['status_em']).forEach(function (k) { o[k] = c[k] === undefined ? '' : c[k]; }); return o;
  }) };
}

// ---------------------------------------------------------------- login

/* Leva 9.20: sessão própria de 60 dias (renova sozinha com o uso). O login do Google vale só 1 hora; com a sessão,
   o app entra com o Google uma vez e depois usa a sessão — não precisa logar todo dia.
   Guardada em Propriedades do Script: SESS_<id> = {h: hash do segredo, email, exp}. "Sair" apaga a sessão do aparelho. */
var SESSAO_DIAS_ = 60;
function hashSessao_(seg) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(seg))); }
function criarSessao_(email, aparelho) {
  var props = PropertiesService.getScriptProperties();
  var id = Utilities.getUuid().replace(/-/g, '').slice(0, 16), seg = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var exp = Date.now() + SESSAO_DIAS_ * 864e5;
  props.setProperty('SESS_' + id, JSON.stringify({ h: hashSessao_(seg), email: email, exp: exp, criada: agoraISO_(), ap: String(aparelho || '').slice(0, 60) }));
  // no máximo 10 sessões por e-mail: apaga as mais antigas
  var todas = props.getProperties(), minhas = Object.keys(todas).filter(function (k) { return k.indexOf('SESS_') === 0; }).map(function (k) {
    var o = {}; try { o = JSON.parse(todas[k]); } catch (e) {} return { k: k, o: o };
  }).filter(function (x) { return x.o.email === email || !(x.o.exp > Date.now()); }).sort(function (a, b) { return (b.o.exp || 0) - (a.o.exp || 0); });
  minhas.forEach(function (x, i) { if (!(x.o.exp > Date.now()) || (x.o.email === email && i >= 10)) props.deleteProperty(x.k); });
  return { sessao: 'mms_' + id + '.' + seg, exp: exp };
}
function lerSessao_(token) {
  var m = /^mms_([a-f0-9]{16})\.([a-f0-9]{64})$/.exec(String(token || ''));
  if (!m) return null;
  var props = PropertiesService.getScriptProperties(), raw = props.getProperty('SESS_' + m[1]), o;
  if (!raw) throw erro_('login_invalido', 'Sessão encerrada. Entre de novo com o Google.');
  try { o = JSON.parse(raw); } catch (e) { o = {}; }
  if (o.h !== hashSessao_(m[2])) throw erro_('login_invalido', 'Sessão inválida. Entre de novo com o Google.');
  if (!(o.exp > Date.now())) { props.deleteProperty('SESS_' + m[1]); throw erro_('login_invalido', 'Sessão expirada. Entre de novo com o Google.'); }
  if (o.exp - Date.now() < (SESSAO_DIAS_ - 1) * 864e5) { o.exp = Date.now() + SESSAO_DIAS_ * 864e5; props.setProperty('SESS_' + m[1], JSON.stringify(o)); }   // renova com o uso (no máx. 1x por dia)
  return { id: m[1], email: o.email, exp: o.exp };
}
function sairSessao_(token) { var m = /^mms_([a-f0-9]{16})\./.exec(String(token || '')); if (m) PropertiesService.getScriptProperties().deleteProperty('SESS_' + m[1]); return { saiu: !!m }; }

function verificarLogin_(token) {
  if (!token) throw erro_('sem_login', 'Entre com a sua conta Google.');
  var sess = lerSessao_(token);
  if (sess) { acesso_(sess.email); return sess.email; }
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
  acesso_(email);   // recusa quem não é admin nem membro com e-mail cadastrado

  var restante = Number(info.exp) - Math.floor(Date.now() / 1000) - 60;
  cache.put(chave, email, Math.max(60, Math.min(21600, restante)));
  return email;
}

/* Admin: e-mails da propriedade EMAILS_PERMITIDOS (vê e altera tudo).
   Membro: e-mail cadastrado na pessoa (aba Membros, coluna email) — vê só a parte dele, sem alterar. */
function acesso_(email) {
  email = String(email || '').toLowerCase();
  if (permitidos_().indexOf(email) >= 0) return { papel: 'admin' };
  var cache = CacheService.getScriptCache(), k = 'ac_' + email, c = cache.get(k);
  if (c) return JSON.parse(c);
  var ac = null;
  try {
    var a = lerAba_(aba_(planilha_(), 'membros'), 'membros');
    a.linhas.forEach(function (l) { var o = linhaParaObj_(a.cols, l, 'membros'); if (!ac && !o.excluido && String(o.email || '').toLowerCase() === email && email) ac = { papel: 'membro', membro_id: o.id, acesso: o.acesso === 'leitura' ? 'leitura' : 'proprio' }; });
  } catch (e) { /* sem planilha ainda */ }
  if (!ac) throw erro_('sem_permissao', 'Este e-mail não tem acesso ao Minhas Milhas.');
  cache.put(k, JSON.stringify(ac), 300);
  return ac;
}

/* Pessoa com dados privados (ex.: Acácio): o dono não recebe as contas, os pontos e os cartões dela —
   só o que ele mesmo dividiu com ela (clube, estadias), que continua nas contas dele. */
function semPrivados_(d) {
  var priv = {}; (d.membros || []).forEach(function (m) { if (m.privado && !m.excluido) priv[m.id] = 1; });
  if (!Object.keys(priv).length) return d;
  var contasPriv = {}; (d.contas || []).forEach(function (c) { if (priv[c.membro_id]) contasPriv[c.id] = 1; });
  var fora = function (r) { return !priv[r.membro_id]; };
  var vipsPriv = {}; (d.vip || []).forEach(function (v) { if (priv[v.membro_id]) vipsPriv[v.id] = 1; });
  var out = {}; Object.keys(d).forEach(function (t) { out[t] = d[t]; });
  out.contas = (d.contas || []).filter(function (c) { return !contasPriv[c.id]; });
  out.movimentos = (d.movimentos || []).filter(function (m) { return !contasPriv[m.conta_id]; });
  ['cartoes', 'vip', 'vouchers', 'compras', 'reservas', 'metas', 'clubes', 'transferencias', 'vinculos'].forEach(function (t) { out[t] = (d[t] || []).filter(fora); });
  out.vip_usos = (d.vip_usos || []).filter(function (u) { return !vipsPriv[u.vip_id]; });
  return out;
}

/* O que uma pessoa com acesso "proprio" pode gravar: só registros dela. O resto é ignorado (não trava a fila do aparelho). */
var TABELAS_DO_MEMBRO = { contas: 1, cartoes: 1, vip: 1, vouchers: 1, compras: 1, reservas: 1, metas: 1, clubes: 1, transferencias: 1, vinculos: 1 };
function opsDoMembro_(ops, mid) {
  if (!ops.length) return ops;
  var d = pull_('').dados, porId = {};
  Object.keys(d).forEach(function (t) { porId[t] = {}; (d[t] || []).forEach(function (r) { porId[t][r.id] = r; }); });
  var contaDele = function (cid) { var c = porId.contas[cid] || (novasContas[cid]); return !!(c && c.membro_id === mid); };
  var novasContas = {}, novosVips = {};
  ops.forEach(function (op) { var r = op.registro || {}; if (op.tabela === 'contas' && r.membro_id === mid && !(porId.contas[r.id] && porId.contas[r.id].membro_id !== mid)) novasContas[r.id] = r;
    if (op.tabela === 'vip' && r.membro_id === mid && !(porId.vip[r.id] && porId.vip[r.id].membro_id !== mid)) novosVips[r.id] = r; });
  return ops.filter(function (op) {
    var t = op.tabela, r = op.registro || {}, atual = (porId[t] || {})[r.id];
    if (TABELAS_DO_MEMBRO[t]) return r.membro_id === mid && (!atual || atual.membro_id === mid);
    if (t === 'movimentos') return contaDele(r.conta_id) && (!atual || contaDele(atual.conta_id));
    if (t === 'vip_usos') { var v = porId.vip[r.vip_id] || novosVips[r.vip_id]; return !!(v && v.membro_id === mid); }
    if (t === 'programas') return !atual;   // pode cadastrar um programa novo, não mexer nos existentes
    return false;
  });
}

/* Só a parte do membro: contas dele, a parte dele no que foi dividido (clube, estadias), cartões, vouchers e salas VIP dele. Nada do cofre. */
function filtrarParaMembro_(d, mid) {
  var minhas = {}, comParte = {};
  (d.contas || []).forEach(function (c) { if (c.membro_id === mid) minhas[c.id] = 1; });
  (d.movimentos || []).forEach(function (m) { if (m.divide_com === mid && !m.excluido) comParte[m.conta_id] = 1; });
  var dele = function (r) { return r.membro_id === mid; };
  var vips = (d.vip || []).filter(dele), idsVip = {}; vips.forEach(function (v) { idsVip[v.id] = 1; });
  return {
    // leva 11.1: o convidado só recebe o próprio cadastro e o de quem divide pontos com ele (nome aparece em "na conta de…")
    membros: (d.membros || []).filter(function (m) {
      if (m.id === mid) return true;
      return (d.contas || []).some(function (c) { return c.membro_id === m.id && comParte[c.id]; }) ||
        (d.clubes || []).some(function (c) { return c.membro_id === m.id && c.divide_com === mid; }) || (d.reservas || []).some(function (r) { return r.membro_id === m.id && r.divide_com === mid; });
    }).map(function (m) { return { id: m.id, nome: m.nome, cor: m.cor, ordem: m.ordem, atualizado_em: m.atualizado_em, excluido: m.excluido, email: m.id === mid ? m.email : '' }; }),
    programas: d.programas || [], rotas: d.rotas || [], promocoes: d.promocoes || [],
    config: (d.config || []).filter(function (c) { return /^(cotacoes|favoritos|noticias_ia|promocoes_ia|lojas)$/.test(c.id); }),
    contas: (d.contas || []).filter(function (c) { return minhas[c.id] || comParte[c.id]; }),
    movimentos: (d.movimentos || []).filter(function (m) { return minhas[m.conta_id] || (comParte[m.conta_id] && m.divide_com === mid); }),
    cartoes: (d.cartoes || []).filter(function (c) { return c.membro_id === mid || String(c.adicionais || '').split(',').indexOf(mid) >= 0; }),
    vip: vips, vip_usos: (d.vip_usos || []).filter(function (u) { return idsVip[u.vip_id]; }),
    reservas: (d.reservas || []).filter(function (r) { return r.membro_id === mid || r.divide_com === mid; }),
    clubes: (d.clubes || []).filter(function (c) { return c.membro_id === mid || c.divide_com === mid; }),
    vouchers: (d.vouchers || []).filter(dele), vinculos: (d.vinculos || []).filter(dele), compras: (d.compras || []).filter(dele),
    transferencias: (d.transferencias || []).filter(dele), metas: (d.metas || []).filter(dele), cofre: []
  };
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
    return caber_(String(v));
  });
}
/* Leva 9.17: uma célula da planilha aceita no máximo 50.000 caracteres — passar disso derrubava a sincronização inteira.
   JSON grande (notícias, promoções, planos) é enxugado: encurta textos longos e tira os itens mais antigos das listas até caber. */
var LIMITE_CELULA_ = 48000;
function caber_(txt) {
  if (txt.length <= LIMITE_CELULA_) return txt;
  var o; try { o = JSON.parse(txt); } catch (e) { return txt.slice(0, LIMITE_CELULA_); }
  var encurtar = function (x, max) {
    if (typeof x === 'string') return x.length > max ? x.slice(0, max) + '…' : x;
    if (Array.isArray(x)) return x.map(function (y) { return encurtar(y, max); });
    if (x && typeof x === 'object') { var r = {}; Object.keys(x).forEach(function (k) { r[k] = encurtar(x[k], max); }); return r; }
    return x;
  };
  var maiorLista = function (x) {   // a lista com mais itens, em qualquer nível
    var melhor = null;
    (function busca(y) {
      if (Array.isArray(y)) { if (!melhor || y.length > melhor.length) melhor = y; y.forEach(busca); }
      else if (y && typeof y === 'object') Object.keys(y).forEach(function (k) { busca(y[k]); });
    })(x);
    return melhor;
  };
  [600, 300, 160].forEach(function (max) { if (JSON.stringify(o).length > LIMITE_CELULA_) o = encurtar(o, max); });
  var guarda = 0, s2 = JSON.stringify(o);
  while (s2.length > LIMITE_CELULA_ && guarda++ < 2000) {
    var l = maiorLista(o); if (!l || !l.length) break;
    l.pop(); s2 = JSON.stringify(o);
  }
  return s2.length > LIMITE_CELULA_ ? s2.slice(0, LIMITE_CELULA_) : s2;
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

/* Modelos Flash estáveis disponíveis para a chave (mais novo primeiro; "lite" depois). Guardado por 6 h. */
function modelosFlash_(chave) {
  var cache = CacheService.getScriptCache(), c = cache.get('gem_modelos');
  if (c) return JSON.parse(c);
  var r = UrlFetchApp.fetch(GEMINI_API + 'models?pageSize=200', { headers: { 'x-goog-api-key': chave }, muteHttpExceptions: true });
  var l = r.getResponseCode() === 200 ? (JSON.parse(r.getContentText()).models || []).filter(function (m) {
    return /^models\/gemini-\d+(\.\d+)?-flash(-lite)?$/.test(m.name) && (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0;
  }).map(function (m) { var n = m.name.replace('models/', ''); return { nome: n, v: parseFloat(n.replace('gemini-', '')) - (/-lite$/.test(n) ? 0.001 : 0) }; })
    .sort(function (a, b) { return b.v - a.v; }).map(function (x) { return x.nome; }) : [];
  if (l.length) cache.put('gem_modelos', JSON.stringify(l), 21600);
  return l;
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
  var busca = !!(opcoes && opcoes.busca);
  // pesquisas na internet usam a cota de "grounding", que é separada e menor: guarda o modelo que funcionou para elas
  if (busca && props.getProperty('GEMINI_MODELO_BUSCA')) modelo = props.getProperty('GEMINI_MODELO_BUSCA');
  var resp = chamar(modelo);
  if (resp.getResponseCode() === 404) {   // modelo aposentado: descobre o atual e tenta de novo
    var novo = descobrirModelo_(chave);
    if (novo === modelo) novo = GEMINI_RESERVA;
    modelo = novo; resp = chamar(modelo);
  }
  if (resp.getResponseCode() === 429 || resp.getResponseCode() === 503) {   // limite: espera um pouco e tenta outros modelos Flash (cada um tem a sua cota)
    Utilities.sleep(2500); resp = chamar(modelo);
    var outros = modelosFlash_(chave).filter(function (m) { return m !== modelo; }).slice(0, 3);
    for (var i = 0; i < outros.length && (resp.getResponseCode() === 429 || resp.getResponseCode() === 503); i++) { modelo = outros[i]; resp = chamar(modelo); }
  }
  var cod = resp.getResponseCode(), txt = resp.getContentText();
  if (cod === 429 && busca) throw erro_('ia_limite_busca', 'A cota gratuita de pesquisas na internet do Gemini acabou por agora (ela renova no dia seguinte). Ler prints, cartões e o Gmail continua funcionando. Para pesquisar à vontade, ative o faturamento da chave no AI Studio.');
  if (cod === 429) throw erro_('ia_limite', 'A IA atingiu o limite de uso agora. Tente de novo em alguns minutos.');
  if (cod !== 200) throw erro_('ia_erro', 'A IA não respondeu (' + cod + '). ' + String(txt).slice(0, 160));
  if (busca) props.setProperty('GEMINI_MODELO_BUSCA', modelo);
  else if (!fixo || fixo !== modelo) props.setProperty('GEMINI_MODELO_AUTO', modelo);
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
  if (req.arquivo_id) {   // leva 9.2: lê um anexo que já está guardado no Drive
    var blob;
    try { blob = DriveApp.getFileById(String(req.arquivo_id).slice(0, 100)).getBlob(); } catch (e) { throw erro_('anexo_invalido', 'Não achei esse anexo no Drive.'); }
    req.mime = blob.getContentType();
    req.base64 = Utilities.base64Encode(blob.getBytes());
  }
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


// ---------------------------------------------------------------- leva 7.1: Claude (pago) para consultas amplas, Gemini (grátis) como reserva
// Propriedades: ANTHROPIC_KEY (console.anthropic.com › API keys), CLAUDE_MODELO (padrão claude-sonnet-5-5),
// CLAUDE_LIMITE_MES (padrão 150 pesquisas por mês — trava de gasto).
var PROVEDOR_ = 'gemini';
var CLAUDE_PADRAO = 'claude-sonnet-5-5';

function usoClaude_() {
  var props = PropertiesService.getScriptProperties(), k = 'CLAUDE_USO_' + agoraISO_().slice(0, 7).replace('-', '');
  return { chave: k, usado: Number(props.getProperty(k) || 0), limite: Number(props.getProperty('CLAUDE_LIMITE_MES') || 150) };
}

/** Pergunta ao Claude com pesquisa na internet. Devolve o JSON da resposta e preenche FONTES_. */
function claude_(texto, sistema) {
  var props = PropertiesService.getScriptProperties(), chave = props.getProperty('ANTHROPIC_KEY');
  if (!chave) throw erro_('sem_claude', 'Sem chave do Claude.');
  var u = usoClaude_();
  if (u.usado >= u.limite) throw erro_('claude_limite_mes', 'Limite mensal de consultas pagas atingido (' + u.limite + ').');
  var corpo = { model: props.getProperty('CLAUDE_MODELO') || CLAUDE_PADRAO, max_tokens: 12000, system: sistema || IA_SISTEMA,
    messages: [{ role: 'user', content: texto }], tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 6 }] };
  var conteudo = [], parada = '', contou = false;
  // Pesquisas longas podem voltar em partes ("pause_turn"): continua de onde parou, no máximo 3 vezes.
  // Leva 9.17: o Apps Script corta tudo em 6 min ("Tempo limite atingido") — não começa outra volta depois de ~3 min e meio.
  var inicio = Date.now();
  for (var volta = 0; volta < 4; volta++) {
    if (volta > 0 && Date.now() - inicio > 210000) break;
    var resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json',
      headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' }, payload: JSON.stringify(corpo), muteHttpExceptions: true });
    var cod = resp.getResponseCode(), txt = resp.getContentText();
    if (cod !== 200) {
      var msg = ''; try { msg = (JSON.parse(txt).error || {}).message || ''; } catch (e) {}
      throw erro_(/credit|billing|balance/i.test(msg) ? 'claude_sem_credito' : 'claude_erro', 'Claude: ' + (msg || cod));
    }
    if (!contou) { props.setProperty(u.chave, String(u.usado + 1)); contou = true; }
    var j = JSON.parse(txt);
    conteudo = conteudo.concat(j.content || []); parada = j.stop_reason || '';
    if (parada !== 'pause_turn') break;
    corpo.messages = [{ role: 'user', content: texto }, { role: 'assistant', content: conteudo }];
  }
  var fontes = [], partes = [];
  conteudo.forEach(function (b) {
    if (b.type === 'text') { partes.push(b.text || ''); (b.citations || []).forEach(function (c) { if (c.url) fontes.push({ url: c.url, titulo: c.title || '' }); }); }
    if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) b.content.forEach(function (r) { if (r.url) fontes.push({ url: r.url, titulo: r.title || '' }); });
  });
  var vistos = {}; FONTES_ = fontes.filter(function (f) { if (vistos[f.url]) return false; vistos[f.url] = 1; return true; });
  var obj = extrairJSON_(partes.join('\n'));
  if (obj) return obj;
  throw erro_('claude_erro', parada === 'max_tokens' ? 'A resposta do Claude veio cortada (grande demais).' : parada === 'pause_turn' ? 'A pesquisa demorou demais e foi interrompida para não estourar o tempo do servidor. Tente de novo com um pedido mais curto (ex.: só um destino ou só um mês).' : 'Claude respondeu num formato inesperado.');
}

/** Acha o JSON na resposta: bloco ```json``` (o último que funcionar) ou do primeiro "{" ao último "}"; tolera vírgula sobrando. */
function extrairJSON_(t) {
  var tentar = function (x) { if (!x) return null; try { return JSON.parse(x); } catch (e) {} try { return JSON.parse(x.replace(/,\s*([}\]])/g, '$1')); } catch (e) {} return null; };
  var blocos = [], re = /```(?:json)?\s*([\s\S]*?)```/gi, m;
  while ((m = re.exec(t))) blocos.push(m[1]);
  for (var i = blocos.length - 1; i >= 0; i--) { var o = tentar(blocos[i].trim()); if (o && typeof o === 'object') return o; }
  var limpo = t.replace(/```(json)?/gi, ''), a = limpo.indexOf('{'), b = limpo.lastIndexOf('}');
  return a >= 0 && b > a ? tentar(limpo.slice(a, b + 1)) : null;
}

/* Histórico das consultas com IA (para conferir o que foi cobrado). Guarda as 40 últimas. */
var ACAO_ = '';
function registrarIA_(provedor, ok, msg) {
  try {
    var props = PropertiesService.getScriptProperties(), l = [];
    try { l = JSON.parse(props.getProperty('IA_LOG') || '[]'); } catch (e) { l = []; }
    l.unshift({ em: agoraISO_(), acao: ACAO_ || 'automatica', provedor: provedor, ok: !!ok, msg: String(msg || '').slice(0, 140) });
    props.setProperty('IA_LOG', JSON.stringify(l.slice(0, 40)));
  } catch (e) {}
}
function iaUso_() {
  var l = []; try { l = JSON.parse(PropertiesService.getScriptProperties().getProperty('IA_LOG') || '[]'); } catch (e) {}
  var u = usoClaude_(), temClaude = !!PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY');
  return { claude: { usado: u.usado, limite: u.limite, ativo: temClaude }, seats: !!PropertiesService.getScriptProperties().getProperty('SEATS_AERO_KEY'), log: l };
}

/** Pesquisa na internet: consulta ampla (pedida por você) usa o Claude pago primeiro; a automática usa o Gemini grátis primeiro.
    Se um falhar (sem crédito, limite do mês, cota), usa o outro. */
function pesquisar_(texto, amplo) {
  var temClaude = !!PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY');
  var ordem = temClaude ? (amplo ? ['claude', 'gemini'] : ['gemini', 'claude']) : ['gemini'], ultimoErro = null;
  for (var i = 0; i < ordem.length; i++) {
    try {
      PROVEDOR_ = ordem[i];
      var r = ordem[i] === 'claude' ? claude_(texto, IA_SISTEMA) : gemini_([{ text: texto }], { sistema: IA_SISTEMA, busca: true });
      registrarIA_(ordem[i], true, '');
      return r;
    } catch (e) { ultimoErro = e; registrarIA_(ordem[i], false, e.mensagem || e); Logger.log('Pesquisa via ' + ordem[i] + ' falhou: ' + (e.mensagem || e)); }
  }
  throw ultimoErro;
}

/** Rode no editor para ver quanto do limite mensal de consultas pagas já foi usado. */
function usoDoClaude() { var u = usoClaude_(); Logger.log('Claude este mês: ' + u.usado + ' de ' + u.limite + ' consultas.'); return u; }

// ---------------------------------------------------------------- leva 6: promoções de transferência (IA + pesquisa Google)

/** req: { hoje, rotas: ['Livelo → Smiles', ...], programas: [nomes] } */
function iaPromocoes_(req) {
  var hoje = /^\d{4}-\d{2}-\d{2}$/.test(String(req.hoje || '')) ? req.hoje : agoraISO_().slice(0, 10);
  var rotas = (req.rotas || []).slice(0, 40).map(function (x) { return String(x).slice(0, 60); });
  var progs = (req.programas || []).slice(0, 40).map(function (x) { return String(x).slice(0, 40); });
  var pedido = 'Hoje é ' + hoje + '. Pesquise na internet (sites dos programas, Passageiro de Primeira, Melhores Destinos, Pontos pra Voar e similares) ' +
    'as promoções de TRANSFERÊNCIA BONIFICADA de pontos no Brasil entre estes caminhos: ' + (rotas.join('; ') || '(nenhum)') +
    '. Considere também outras transferências entre estes programas: ' + progs.join(', ') + '. ' +
    ((req.bancos || []).length ? 'Tenho conta/cartão nestes bancos: ' + req.bancos.slice(0, 15).map(function (x) { return String(x).slice(0, 40); }).join(', ') + ' — traga também as transferências bonificadas que saem dos programas de pontos desses bancos (ex.: C6 Átomos, Itaú Sempre Presente, Bradesco/Livelo, Santander/Esfera, Inter Loop, BTG). ' : '') +
    'Traga as promoções em vigor hoje, as já anunciadas para os próximos dias e as que aconteceram nos últimos 12 meses. ' +
    'Responda SOMENTE com JSON: {"promocoes": [{"origem": programa de origem, "destino": programa de destino, "bonus_pct": maior bônus da promoção em % (ex.: 100), ' +
    '"bonus_min": menor faixa em % ou null, "condicao": texto curto com as faixas/regras (ex.: "100% para assinantes Clube Smiles, 70% demais"), ' +
    '"inicio": data AAAA-MM-DD ou null, "fim": data AAAA-MM-DD ou null, "fonte": URL da notícia ou regulamento}]}. ' +
    'Inclua só promoções que você confirmou em alguma fonte. Não invente datas.';
  FONTES_ = [];
  var r = pesquisar_(pedido, req.amplo) || {};
  var itens = (r.promocoes || []).filter(function (p) { return p && p.origem && p.destino && Number(p.bonus_pct) > 0; }).map(function (p) {
    var d = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : ''; };
    return { origem: String(p.origem).slice(0, 40), destino: String(p.destino).slice(0, 40), bonus_pct: Number(p.bonus_pct), bonus_min: Number(p.bonus_min) || '',
      condicao: String(p.condicao || '').slice(0, 160), inicio: d(p.inicio), fim: d(p.fim), fonte: /^https?:\/\//.test(String(p.fonte || '')) ? String(p.fonte) : '' };
  });
  return { promocoes: itens, fontes: FONTES_.slice(0, 12), hoje: hoje, provedor: PROVEDOR_ };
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
    '"dicas": [textos curtos, ex.: promoção de transferência em vigor que ajuda], ' +
    '"rota": {"origem_iata": código IATA do aeroporto de saída, "destinos_iata": [códigos IATA dos aeroportos de destino principais], "janela_inicio": "AAAA-MM-DD" ou null, "janela_fim": "AAAA-MM-DD" ou null}, ' +
    '"palavras": [até 8 palavras para eu acompanhar notícias desta viagem: países, cidades e aeroportos do destino e das paradas, ex.: "China", "Pequim", "Xangai", "Doha"]}. ' +
    'Valores de milhas são estimativas da tabela/pesquisa — não invente; se variar muito, use o valor típico e explique em "disponibilidade".';
  FONTES_ = [];
  var r = pesquisar_(texto, req.amplo) || {};
  var alts = (r.alternativas || []).filter(function (a) { return a && a.programa && Number(a.milhas_por_pessoa) > 0; }).slice(0, 12).map(function (a) {
    return { titulo: String(a.titulo || '').slice(0, 80), classe: /^(economica|premium|executiva|primeira)$/.test(a.classe) ? a.classe : 'economica', programa: String(a.programa).slice(0, 40),
      companhias: String(a.companhias || '').slice(0, 80), itinerario: (Array.isArray(a.itinerario) ? a.itinerario : []).slice(0, 8).map(function (x) { return String(x).slice(0, 20); }),
      paradas: String(a.paradas || '').slice(0, 120), trecho: a.trecho === 'ida' ? 'ida' : 'ida e volta', milhas_por_pessoa: Math.round(Number(a.milhas_por_pessoa)),
      taxas: String(a.taxas || '').slice(0, 80), disponibilidade: String(a.disponibilidade || '').slice(0, 160), por_que: String(a.por_que || '').slice(0, 200),
      fonte: /^https?:\/\//.test(String(a.fonte || '')) ? String(a.fonte) : '' };
  });
  var rota = r.rota || {}, iata = function (x) { return String(x || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3); };
  var dataOk = function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? String(x) : ''; };
  var out = { resumo: String(r.resumo || '').slice(0, 600), alternativas: alts, dicas: (r.dicas || []).slice(0, 6).map(function (d) { return String(d).slice(0, 200); }), fontes: FONTES_.slice(0, 10), provedor: PROVEDOR_ };
  // o servidor guarda o plano na planilha: mesmo que o aparelho perca a resposta, ela chega na próxima sincronização
  var palavras = (Array.isArray(r.palavras) ? r.palavras : []).slice(0, 8).map(function (x) { return String(x).replace(/[,;]/g, ' ').trim().slice(0, 30); }).filter(Boolean);
  var dest = (Array.isArray(rota.destinos_iata) ? rota.destinos_iata : []).map(iata).filter(function (x) { return x.length === 3; }).slice(0, 4);
  var plano = { id: String(req.id || '').slice(0, 40) || 'vg' + Date.now().toString(36), pedido: pedido.trim(), origem: String(req.origem || '').slice(0, 60), quando: String(req.quando || '').slice(0, 60),
    pessoas: Number(req.pessoas) || 1, classes: classes.join(','), data: agoraISO_().slice(0, 10), resultado: JSON.stringify(out).slice(0, 45000), acompanhar: true,
    palavras: palavras.join(', '), iata_origem: iata(rota.origem_iata), iata_destino: dest.join(','), janela_ini: dataOk(rota.janela_inicio), janela_fim: dataOk(rota.janela_fim),
    cabine: classes.indexOf('executiva') >= 0 ? 'executiva' : classes[0], milhas_max: '', award: '', award_em: '', membro_id: String(req.membro_id || ''), atualizado_em: agoraISO_(), excluido: false };
  if (!alts.length) return out;   // sem alternativas não vale guardar
  try { push_([{ tabela: 'planos', registro: plano }]); out.guardado = true; } catch (e) { Logger.log('Não guardou o plano: ' + e); }
  out.plano = plano;
  return out;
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
  var r = pesquisar_(texto, req.amplo) || {};
  var dias = Math.round(Number(r.dias_credito));
  return { regra: { loja: String(r.loja || loja).slice(0, 60), dias_credito: dias > 0 && dias < 400 ? dias : null, base: r.base === 'compra' ? 'compra' : 'entrega',
    pts_por_real: Number(r.pts_por_real) > 0 ? Number(r.pts_por_real) : null, condicoes: String(r.condicoes || '').slice(0, 200),
    fonte: /^https?:\/\//.test(String(r.fonte || '')) ? String(r.fonte) : ((FONTES_[0] || {}).url || '') }, provedor: PROVEDOR_ };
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
  var r = pesquisar_(texto, req.amplo) || {};
  return { rotas: (r.rotas || []).filter(function (x) { return x && x.origem && x.destino && Number(x.envia) > 0 && Number(x.recebe) > 0; }).slice(0, 80).map(function (x) {
    return { origem: String(x.origem).slice(0, 60), destino: String(x.destino).slice(0, 60), envia: Number(x.envia), recebe: Number(x.recebe), minimo: Number(x.minimo) || '',
      observacao: String(x.observacao || '').slice(0, 140), fonte: /^https?:\/\//.test(String(x.fonte || '')) ? String(x.fonte) : '' };
  }), fontes: FONTES_.slice(0, 10), provedor: PROVEDOR_ };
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
  var r = pesquisar_(texto, req.amplo) || {};
  var d = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : ''; };
  return { itens: (r.itens || []).filter(function (x) { return x && x.titulo; }).slice(0, 25).map(function (x) {
    return { tipo: /^(promocao|status|resgate|regra|noticia)$/.test(x.tipo) ? x.tipo : 'noticia', titulo: String(x.titulo).slice(0, 120), resumo: String(x.resumo || '').slice(0, 300),
      programas: (Array.isArray(x.programas) ? x.programas : []).slice(0, 6).map(function (p) { return String(p).slice(0, 40); }), data: d(x.data), validade: d(x.validade),
      valor_reais: Number(x.valor_reais) > 0 ? Number(x.valor_reais) : '', pontos: Number(x.pontos) > 0 ? Math.round(Number(x.pontos)) : '', classe: /^(economica|executiva|primeira)$/.test(x.classe) ? x.classe : '',
      fonte: /^https?:\/\//.test(String(x.fonte || '')) ? String(x.fonte) : '' };
  }), fontes: FONTES_.slice(0, 10), data: hoje, provedor: PROVEDOR_ };
}

// ---------------------------------------------------------------- leva 8.2: em quais aeroportos o cartão dá sala VIP

/** req: { cartao, banco, bandeira, acessos: ['Priority Pass', 'The Centurion Lounge', ...], amplo } */
// ---------------------------------------------------------------- leva 9.6: cartão a partir do link da página do banco
/** Lê a página do cartão (texto + imagem principal) e a IA tira nome, banco, pontos, anuidade, isenção e salas VIP.
    Se o site do banco bloquear a leitura, pesquisa o cartão na internet (sem foto). */
function iaCartao_(req) {
  var url = String(req.url || '').trim();
  if (!/^https?:\/\/[^\s]+\.[^\s]+/i.test(url)) throw erro_('ia_cartao', 'Cole o link da página do cartão (começando com https://).');
  var html = '', bloqueado = false;
  try {
    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9' } });
    if (resp.getResponseCode() === 200) html = String(resp.getContentText() || '').slice(0, 600000); else bloqueado = true;
  } catch (e) { bloqueado = true; }
  var base = url.match(/^https?:\/\/[^\/]+/i)[0];
  var abs = function (u) { u = String(u || '').trim().replace(/&amp;/g, '&'); if (!u || /^data:/i.test(u)) return ''; if (/^\/\//.test(u)) return 'https:' + u; if (/^https?:/i.test(u)) return u; return u.charAt(0) === '/' ? base + u : url.replace(/[^\/]*$/, '') + u; };
  var imagens = [], vistas = {};
  var add = function (u, porque) { u = abs(u); if (u && !vistas[u] && !/\.svg(\?|$)/i.test(u) && !/logo|icon|sprite|favicon/i.test(u)) { vistas[u] = 1; imagens.push({ url: u, porque: porque }); } };
  var m, re1 = /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]*content=["']([^"']+)["']/gi;
  while ((m = re1.exec(html))) add(m[1], 'og');
  var re2 = /<img[^>]+(?:src|data-src)=["']([^"']+)["'][^>]*>/gi;
  while ((m = re2.exec(html)) && imagens.length < 25) { var tag = m[0]; if (/cart[aã]o|card|visa|master|elo|amex|infinite|black|platinum|signature|nanquim/i.test(tag)) add(m[1], 'img'); }
  var texto = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 18000);
  var pedido = 'Página de um cartão de crédito brasileiro' + (req.nome ? ' (o usuário chama de "' + String(req.nome).slice(0, 60) + '")' : '') + '. Link: ' + url + '.\n' +
    'Extraia o máximo de informações úteis para quem acumula milhas. Responda SÓ com JSON: {"nome": nome comercial do cartão, "banco": emissor, "bandeira": Visa/Mastercard/Elo/Amex, "categoria": ex. Infinite/Black/Platinum, ' +
    '"programa": programa de pontos para onde os pontos vão (ex.: Livelo, Esfera, Átomos, Smiles, LATAM Pass, TudoAzul) ou null se for cashback, "pts_por_dolar": pontos por dólar gasto (número) ou null, "cobranded": true se for cartão de uma companhia/programa, ' +
    '"anuidade": valor anual cheio em reais (número) ou null, "anuidade_tipo": "meta" se a isenção/desconto depende do gasto de cada mês (ex.: gastou R$ 5 mil no mês, não paga a parcela), "isenta" se há outra isenção, "desconto" se há desconto, ou "cheia", "anuidade_faixas": se for "meta", lista [{"gasto": valor mínimo no mês, "desconto": %}] ou null, "anuidade_desc": % de desconto (número) ou null, "anuidade_cond": condição da isenção/desconto em até 80 caracteres (ex.: "gasto de R$ 5 mil/mês" ou "investimento de R$ 50 mil"), ' +
    '"sala_vip": {"programa": "LoungeKey" | "Priority Pass" | "Visa Airport Companion" | outro | null, "acessos_ano": número ou null (null = ilimitado)}, "salas_proprias": [ex.: "The Centurion Lounge (Amex)", "Salas VIP LATAM"], ' +
    '"beneficios": [até 6 benefícios curtos], "imagem": a URL da lista abaixo que mais parece a FOTO DO CARTÃO (frente do cartão) ou null}. Não invente: se não estiver na página, use null.\n' +
    'Imagens da página: ' + JSON.stringify(imagens.slice(0, 20).map(function (i) { return i.url; })) + '\nTexto da página:\n' + texto;
  var r, viaPesquisa = false;
  if (!bloqueado && texto.length > 300) { r = gemini_([{ text: pedido }], { sistema: IA_SISTEMA }); PROVEDOR_ = 'gemini'; registrarIA_('gemini', true, ''); }
  else {   // site bloqueou: pesquisa o cartão na internet
    viaPesquisa = true;
    r = pesquisar_('Pesquise o cartão de crédito desta página: ' + url + (req.nome ? ' ("' + String(req.nome).slice(0, 60) + '")' : '') + '. ' + pedido.split('\nImagens da página:')[0], req.amplo !== false);
  }
  r = r || {};
  var foto = null, img = r.imagem && vistas[abs(r.imagem)] ? abs(r.imagem) : (imagens[0] && imagens[0].porque === 'og' ? imagens[0].url : null);
  if (img) {
    try {
      var ri = UrlFetchApp.fetch(img, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0' } });
      var b = ri.getBlob(), tipo = String(b.getContentType() || '');
      if (ri.getResponseCode() === 200 && /^image\/(jpeg|png|webp|gif)/.test(tipo) && b.getBytes().length < 2500000) foto = 'data:' + tipo + ';base64,' + Utilities.base64Encode(b.getBytes());
    } catch (e) { Logger.log('Foto do cartão: ' + e); }
  }
  // sem foto na página do banco (muitas montam a imagem por JavaScript): tenta a imagem principal das páginas que falam do cartão
  if (!foto) {
    var paginas = (viaPesquisa ? FONTES_ : []).map(function (f) { return f.url; }).filter(function (u) { return /^https?:\/\//.test(u || '') && u !== url; }).slice(0, 4);
    for (var k = 0; k < paginas.length && !foto; k++) {
      try {
        var hp = UrlFetchApp.fetch(paginas[k], { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (hp.getResponseCode() !== 200) continue;
        var mm = /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]*content=["']([^"']+)["']/i.exec(String(hp.getContentText() || '').slice(0, 300000));
        if (!mm) continue;
        var iu = mm[1].replace(/&amp;/g, '&'); if (/^\/\//.test(iu)) iu = 'https:' + iu; if (!/^https?:/i.test(iu)) continue;
        var ri2 = UrlFetchApp.fetch(iu, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0' } }), b2 = ri2.getBlob(), t2 = String(b2.getContentType() || '');
        if (ri2.getResponseCode() === 200 && /^image\/(jpeg|png|webp)/.test(t2) && b2.getBytes().length < 2500000 && b2.getBytes().length > 3000) foto = 'data:' + t2 + ';base64,' + Utilities.base64Encode(b2.getBytes());
      } catch (e) { Logger.log('Foto pela fonte: ' + e); }
    }
  }
  var n = function (x) { var v = Number(String(x == null ? '' : x).replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(v) && v > 0 ? v : null; };
  var vip = r.sala_vip || {};
  return {
    dados: { nome: String(r.nome || '').slice(0, 40), banco: String(r.banco || '').slice(0, 30), bandeira: String(r.bandeira || '').slice(0, 20), categoria: String(r.categoria || '').slice(0, 20),
      programa: String(r.programa || '').slice(0, 40), pts_por_dolar: n(r.pts_por_dolar), cobranded: r.cobranded === true, anuidade: n(r.anuidade),
      anuidade_tipo: /^(isenta|desconto|cheia|meta)$/.test(r.anuidade_tipo) ? r.anuidade_tipo : '', anuidade_faixas: Array.isArray(r.anuidade_faixas) ? r.anuidade_faixas.map(function (x) { return { gasto: n(x && x.gasto), desconto: n(x && x.desconto) }; }).filter(function (x) { return x.gasto && x.desconto; }).slice(0, 5) : [], anuidade_desc: n(r.anuidade_desc), anuidade_cond: String(r.anuidade_cond || '').slice(0, 80),
      vip_programa: String(vip.programa || '').slice(0, 40), vip_acessos: n(vip.acessos_ano), salas_proprias: (Array.isArray(r.salas_proprias) ? r.salas_proprias : []).slice(0, 4).map(function (x) { return String(x).slice(0, 40); }),
      beneficios: (Array.isArray(r.beneficios) ? r.beneficios : []).slice(0, 6).map(function (x) { return String(x).slice(0, 120); }) },
    foto: foto, via_pesquisa: viaPesquisa, provedor: PROVEDOR_, fontes: viaPesquisa ? FONTES_.slice(0, 5) : [{ url: url }]
  };
}

function iaSalas_(req) {
  var cartao = String(req.cartao || '').slice(0, 60);
  if (!cartao) throw erro_('ia_salas', 'Informe o cartão.');
  var acessos = (req.acessos || []).slice(0, 8).map(function (x) { return String(x).slice(0, 50); });
  var texto = 'Hoje é ' + agoraISO_().slice(0, 10) + '. Pesquise as regras ATUAIS de salas VIP do cartão de crédito "' + cartao + '"' + (req.banco ? ' do banco ' + String(req.banco).slice(0, 40) : '') + (req.bandeira ? ' (' + String(req.bandeira).slice(0, 20) + ')' : '') + ', emitido no Brasil. ' +
    'Benefícios de sala VIP que já sei: ' + (acessos.join(', ') || 'nenhum') + '. Inclua salas próprias do emissor ou da companhia (ex.: The Centurion Lounge para Amex Platinum, Salas VIP LATAM para cartões LATAM Pass, Sala Mastercard Black) e os programas (LoungeKey, Priority Pass, Visa Airport Companion, Dragon Pass). ' +
    'Liste as salas nos principais aeroportos do Brasil e nos internacionais mais usados por brasileiros (EUA, Europa, Oriente Médio e Ásia). ' +
    'Responda SOMENTE com JSON: {"resumo": texto curto com as regras (quantos acessos, acompanhantes, se é ilimitado), "beneficios": [{"nome": nome do benefício, "acessos_ano": número ou null se ilimitado, "acompanhantes": texto curto}], ' +
    '"salas": [{"beneficio": nome do benefício que dá acesso, "aeroporto": código IATA, "cidade": cidade, "pais": país, "sala": nome da sala, "terminal": terminal ou null, "observacao": regra especial ou null}]}. Não invente salas: só as que encontrou em fonte.';
  FONTES_ = [];
  var r = pesquisar_(texto, req.amplo !== false) || {};
  var salas = (r.salas || []).filter(function (x) { return x && x.aeroporto && x.sala; }).slice(0, 120).map(function (x) {
    return { beneficio: String(x.beneficio || '').slice(0, 50), aeroporto: String(x.aeroporto).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3), cidade: String(x.cidade || '').slice(0, 40), pais: String(x.pais || '').slice(0, 30),
      sala: String(x.sala).slice(0, 60), terminal: String(x.terminal || '').slice(0, 20), observacao: String(x.observacao || '').slice(0, 100) };
  });
  return { resumo: String(r.resumo || '').slice(0, 500), beneficios: (r.beneficios || []).slice(0, 8).map(function (b) { return { nome: String(b.nome || '').slice(0, 50), acessos_ano: Number(b.acessos_ano) > 0 ? Number(b.acessos_ano) : '', acompanhantes: String(b.acompanhantes || '').slice(0, 80) }; }),
    salas: salas, fontes: FONTES_.slice(0, 8), provedor: PROVEDOR_, data: agoraISO_().slice(0, 10) };
}

// ---------------------------------------------------------------- leva 6: cotação das moedas (AwesomeAPI), guardada 3 h

function cotacoes_() {
  var cache = CacheService.getScriptCache(), c = cache.get('cotacoes2');
  if (c) return { cotacoes: JSON.parse(c) };
  var r = UrlFetchApp.fetch('https://economia.awesomeapi.com.br/json/last/EUR-BRL,USD-BRL,CAD-BRL,GBP-BRL,ARS-BRL,CLP-BRL,JPY-BRL,CNY-BRL,CHF-BRL,AUD-BRL,MXN-BRL', { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw erro_('cotacao', 'Não consegui buscar a cotação agora.');
  var j = JSON.parse(r.getContentText()), out = { data: agoraISO_().slice(0, 10), fonte: 'AwesomeAPI' };
  ['EUR', 'USD', 'CAD', 'GBP', 'ARS', 'CLP', 'JPY', 'CNY', 'CHF', 'AUD', 'MXN'].forEach(function (m) { var x = j[m + 'BRL']; if (x && Number(x.bid) > 0) out[m] = Number(x.bid); });
  cache.put('cotacoes2', JSON.stringify(out), 10800);
  return { cotacoes: out };
}



// ---------------------------------------------------------------- leva 8: novidades e promoções por RSS (grátis, sem cota de pesquisa)
// Os feeds são lidos direto (como a plataforma jurídica). O Gemini só organiza o texto (cota normal, sem "pesquisa no Google").
// Fontes extras: propriedade FEEDS_EXTRA, uma por linha no formato  Nome | https://endereco/do/feed

var FEEDS_MILHAS = [
  ['Passageiro de Primeira', 'https://passageirodeprimeira.com/feed/', 'pt'],
  ['Passageiro de Primeira (site)', 'https://passageirodeprimeira.com/wp-json/wp/v2/posts?per_page=40&_fields=date_gmt,link,title,excerpt', 'pt'],
  ['Melhores Destinos', 'https://www.melhoresdestinos.com.br/feed', 'pt'],
  ['Pontos pra Voar', 'https://pontospravoar.com/feed/', 'pt'],
  ['Mestre das Milhas', 'https://mestredasmilhas.com/feed/', 'pt'],
  ['Google Notícias — transferência bonificada', 'https://news.google.com/rss/search?q=%22transfer%C3%AAncia+bonificada%22+OR+%22b%C3%B4nus+de+transfer%C3%AAncia%22+when:10d&hl=pt-BR&gl=BR&ceid=BR:pt-419', 'pt'],
  ['Google Notícias — milhas e pontos', 'https://news.google.com/rss/search?q=(Livelo+OR+Esfera+OR+Smiles+OR+%22LATAM+Pass%22+OR+%22Azul+Fidelidade%22)+promo%C3%A7%C3%A3o+when:7d&hl=pt-BR&gl=BR&ceid=BR:pt-419', 'pt'],
  ['One Mile at a Time', 'https://onemileatatime.com/feed/', 'en'],
  ['View from the Wing', 'https://viewfromthewing.com/feed/', 'en'],
  ['Frequent Miler', 'https://frequentmiler.com/feed/', 'en'],
  ['The Points Guy', 'https://thepointsguy.com/feed/', 'en'],
  ['Google News — AAdvantage / Aeroplan / Avios', 'https://news.google.com/rss/search?q=(AAdvantage+OR+Aeroplan+OR+Avios+OR+%22Qatar+Privilege+Club%22+OR+MileagePlus)+(award+OR+sweet+spot+OR+sale+OR+bonus)+when:10d&hl=en-US&gl=US&ceid=US:en', 'en'],
  ['Google News — status match', 'https://news.google.com/rss/search?q=%22status+match%22+OR+%22status+challenge%22+airline+OR+hotel+when:14d&hl=en-US&gl=US&ceid=US:en', 'en']
];

function feedsMilhas_() {
  var extra = String(PropertiesService.getScriptProperties().getProperty('FEEDS_EXTRA') || '').split(/\n+/).map(function (l) {
    var p = l.split('|'); return p.length >= 2 && /^https?:\/\//.test(p[1].trim()) ? [p[0].trim(), p[1].trim(), /\b(en|us)\b/i.test(p[2] || '') ? 'en' : 'pt'] : null;
  }).filter(Boolean);
  return FEEDS_MILHAS.concat(extra);
}
function entidades_(s) {
  var m = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ccedil: 'ç', atilde: 'ã', otilde: 'õ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à' };
  return String(s || '').replace(/&#x([0-9a-f]+);/gi, function (a, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (a, d) { return String.fromCharCode(Number(d)); })
    .replace(/&([a-z]+);/gi, function (a, n) { return m.hasOwnProperty(n) ? m[n] : a; });
}
function semTags_(html) {
  var s = entidades_(String(html || '')).replace(/<(script|style|figure|iframe)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return entidades_(s).replace(/\s+/g, ' ').trim();
}
function tagFeed_(b, nomes) {
  for (var i = 0; i < nomes.length; i++) {
    var m = new RegExp('<' + nomes[i].replace(':', '\\:') + '(\\s[^>]*)?>([\\s\\S]*?)</' + nomes[i].replace(':', '\\:') + '>', 'i').exec(b);
    if (m) return m[2].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
  }
  return '';
}
/** RSS 2.0 / Atom → [{titulo, link, data, resumo}] */
function lerFeed_(xml) {
  xml = String(xml || '');
  if (/^\s*\[/.test(xml)) {   // WordPress REST (wp-json/wp/v2/posts): a lista atual do site, sem o cache do /feed/
    var posts; try { posts = JSON.parse(xml); } catch (e) { posts = []; }
    return (Array.isArray(posts) ? posts : []).map(function (p) {
      var dt = new Date(String(p.date_gmt || '') + (p.date_gmt && !/Z$/.test(p.date_gmt) ? 'Z' : ''));
      return { titulo: semTags_(p.title && p.title.rendered || p.title || ''), link: String(p.link || '').trim(), data: isNaN(dt.getTime()) ? '' : Utilities.formatDate(dt, 'America/Sao_Paulo', 'yyyy-MM-dd'),
        ts: isNaN(dt.getTime()) ? 0 : dt.getTime(), resumo: semTags_(p.excerpt && p.excerpt.rendered || '').slice(0, 420), veiculo: '' };
    }).filter(function (n) { return n.titulo && /^https?:\/\//.test(n.link); });
  }
  var blocos = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocos.map(function (b) {
    var titulo = semTags_(tagFeed_(b, ['title'])), link = tagFeed_(b, ['link']);
    if (!link || /</.test(link)) { var lm = /<link[^>]*href="([^"]+)"/i.exec(b); link = lm ? lm[1] : ''; }
    var src = semTags_(tagFeed_(b, ['source']));
    if (src && titulo.slice(-src.length - 3) === ' - ' + src) titulo = titulo.slice(0, -src.length - 3).trim();
    var dt = new Date(tagFeed_(b, ['pubDate', 'published', 'updated', 'dc:date']));
    return { titulo: titulo, link: entidades_(link).trim(), data: isNaN(dt.getTime()) ? '' : Utilities.formatDate(dt, 'America/Sao_Paulo', 'yyyy-MM-dd'), ts: isNaN(dt.getTime()) ? 0 : dt.getTime(),
      resumo: semTags_(tagFeed_(b, ['description', 'summary', 'content:encoded'])).slice(0, 420), veiculo: src };
  }).filter(function (n) { return n.titulo && /^https?:\/\//.test(n.link); });
}
/** Lê todos os feeds em paralelo (guardado por 1 h). */
/* Buscas do Google Notícias montadas com os programas que você tem cadastrados (se amanhã entrar o Iberia, ele já entra aqui). */
function feedsDosProgramas_(programas) {
  var nomes = (programas || []).map(function (p) { return String(p).replace(/[()"]/g, '').trim(); }).filter(function (p) { return p.length > 2; }).slice(0, 25);
  if (!nomes.length) return [];
  var q = function (l) { return '(' + l.map(function (n) { return '%22' + encodeURIComponent(n).replace(/%20/g, '+') + '%22'; }).join('+OR+') + ')'; };
  var out = [];
  for (var i = 0; i < nomes.length; i += 8) {
    var g = nomes.slice(i, i + 8);
    out.push(['Google Notícias — seus programas', 'https://news.google.com/rss/search?q=' + q(g) + '+(milhas+OR+pontos+OR+promo%C3%A7%C3%A3o+OR+b%C3%B4nus)+when:7d&hl=pt-BR&gl=BR&ceid=BR:pt-419', 'pt']);
    out.push(['Google News — your programs', 'https://news.google.com/rss/search?q=' + q(g) + '+(miles+OR+points+OR+award+OR+bonus+OR+sale)+when:7d&hl=en-US&gl=US&ceid=US:en', 'en']);
  }
  return out;
}
function coletarFeeds_(forcar, programas) {
  var cache = CacheService.getScriptCache(), chaveC = 'feeds_milhas_' + (function (t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); })(String((programas || []).join('|')));
  if (!forcar) { var c = cache.get(chaveC); if (c) return JSON.parse(c); }
  var feeds = feedsMilhas_().concat(feedsDosProgramas_(programas)), hoje = hojeSP_(), lim = Utilities.formatDate(new Date(Date.now() - 14 * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var agora = Date.now();   // "Atualizar": pede a versão de agora (alguns sites devolvem o feed guardado em cache por horas)
  var resps; try { resps = UrlFetchApp.fetchAll(feeds.map(function (f) { return { url: forcar && f[1].indexOf('news.google.com') < 0 ? f[1] + (f[1].indexOf('?') >= 0 ? '&' : '?') + 'mm=' + agora : f[1], muteHttpExceptions: true, followRedirects: true,
    headers: { 'User-Agent': 'Mozilla/5.0 (MinhasMilhas; leitor RSS)', 'Cache-Control': 'no-cache', Pragma: 'no-cache' } }; })); }
  catch (e) { resps = feeds.map(function () { return null; }); }
  var itens = [], vistos = {}, status = [];
  feeds.forEach(function (f, i) {
    var r = resps[i], l = [];
    try { if (r && r.getResponseCode() === 200) l = lerFeed_(r.getContentText()); } catch (e) { l = []; }
    var maisNova = l.reduce(function (m, n) { return Math.max(m, n.ts || 0); }, 0);
    status.push({ nome: f[0], ok: l.length > 0, itens: l.length, idioma: f[2], recente: maisNova ? Utilities.formatDate(new Date(maisNova), 'America/Sao_Paulo', 'dd/MM HH:mm') : '' });
    l.forEach(function (n) {
      if (n.data && n.data < lim) return;
      var k = n.link.replace(/[?#].*$/, '') + '|' + n.titulo.toLowerCase().slice(0, 60);
      if (vistos[k] || vistos[n.titulo.toLowerCase()]) return; vistos[k] = vistos[n.titulo.toLowerCase()] = 1;
      n.fonte_nome = n.veiculo || f[0]; n.idioma = f[2]; delete n.veiculo; itens.push(n);
    });
  });
  itens.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0) || String(b.data).localeCompare(String(a.data)); });
  var out = { itens: itens.slice(0, 160), status: status, coletado: hoje };
  try { cache.put(chaveC, JSON.stringify(out), 3600); } catch (e) { /* grande demais: só não guarda */ }
  return out;
}
var RE_MILHAS_ = /\bmilhas?\b|\bpontos\b|\bpoints?\b|\bmiles\b|\bawards?\b|resgate|transfer[eê]ncia|transfer bonus|bonificad|b[ôo]nus|sweet spot|lounge|sala vip|fidelidade|loyalty|status match|status challenge|livelo|esfera|tudoazul|aadvantage|aeroplan|avios|mileageplus|flying blue|latam pass/i;
/* nomes que também são palavras comuns ("smiles", "united", "all"): só valem escritos como marca (maiúscula) */
var RE_MARCAS_ = /\b(Smiles|LATAM|Azul|Accor|ALL|Qatar|United|TAP|Iberia|Livelo|Esfera)\b/;
/** Sem IA: guarda o que fala de milhas e dá um tipo aproximado. */
function classificarSimples_(n) {
  var t = (n.titulo + ' ' + n.resumo).toLowerCase();
  var tipo = /status (match|challenge)|desafio de status/.test(t) ? 'status' : /transfer|bonific|\d+ ?% de b[oô]nus|b[oô]nus de \d+|transfer bonus/.test(t) ? 'transferencia' : /resgate|award|sweet spot|executiva|business class|first class|primeira classe/.test(t) ? 'resgate' : /promo|desconto|sale|compra de pontos|buy points|clube/.test(t) ? 'promocao' : /regra|devalu|mudan|change|reajuste/.test(t) ? 'regra' : 'noticia';
  return { tipo: tipo, titulo: n.titulo, resumo: n.resumo.slice(0, 260), programas: [], data: n.data, fonte: n.link, fonte_nome: n.fonte_nome, idioma: n.idioma };
}
/** Organiza as matérias com o Gemini (sem pesquisa): o que importa para maximizar as milhas, traduzido para português. */
function classificarFeeds_(itens, programas) {
  if (itens.length > 60) {   // não deixa matéria de hoje de fora: organiza em dois lotes
    var a = classificarFeeds_(itens.slice(0, 60), programas), b = [];
    try { b = classificarFeeds_(itens.slice(60, 120), programas); } catch (e) { Logger.log('2º lote: ' + (e.mensagem || e)); }
    return a.concat(b);
  }
  var lote = itens.slice(0, 60);
  var texto = 'Abaixo estão matérias de sites de milhas (português e inglês). Meus programas: ' + programas.join(', ') + '. Meu objetivo é MAXIMIZAR o uso das milhas. ' +
    'Para cada matéria diga se é útil para isso (promoções de compra/transferência de pontos, transferências bonificadas, status match/challenge, resgates com ótimo custo-benefício/sweet spots, ' +
    'mudanças de regras/desvalorizações, clubes). Ignore notícias genéricas de aviação, cartões só dos EUA sem utilidade para quem mora no Brasil e propaganda. ' +
    'Responda SOMENTE com JSON: {"itens": [{"id": número, "util": true|false, "tipo": "transferencia"|"promocao"|"status"|"resgate"|"regra"|"noticia", "titulo": título em português (traduza se estiver em inglês), ' +
    '"resumo": 1-2 frases em português com o essencial, "programas": [programas citados], "validade": AAAA-MM-DD ou null, "origem": programa de origem (só transferência), "destino": programa de destino (só transferência), ' +
    '"bonus_pct": bônus em % (só transferência), "inicio": AAAA-MM-DD ou null, "fim": AAAA-MM-DD ou null, "valor_reais": preço em R$ do produto/passagem (resgates) ou null, "valor_usd": preço em US$ ou null, ' +
    '"pontos": pontos/milhas do resgate ou null, "classe": "economica"|"executiva"|"primeira" ou null, ' +
    '"imperdivel": true só se for oferta FORA DA CURVA (ex.: 5 mil pontos extras por uma única reserva, transferência com 100%+ de bônus, compra de pontos pela metade, executiva por muito menos milhas que o normal, status alto por match), senão false, ' +
    '"imperdivel_motivo": até 8 palavras dizendo por quê, ou null}]}. Não invente números que não estão no texto.\n\n' +
    lote.map(function (n, i) { return '[' + i + '] (' + n.idioma + ', ' + n.fonte_nome + ', ' + (n.data || '?') + ') ' + n.titulo + ' — ' + n.resumo.slice(0, 300); }).join('\n');
  var r = gemini_([{ text: texto }], { sistema: IA_SISTEMA }) || {};
  var d = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : ''; };
  return (r.itens || []).filter(function (x) { return x && x.util && lote[x.id]; }).map(function (x) {
    var n = lote[x.id];
    return { tipo: /^(transferencia|promocao|status|resgate|regra|noticia)$/.test(x.tipo) ? x.tipo : 'noticia', titulo: String(x.titulo || n.titulo).slice(0, 140), resumo: String(x.resumo || '').slice(0, 320),
      programas: (Array.isArray(x.programas) ? x.programas : []).slice(0, 6).map(function (p) { return String(p).slice(0, 40); }), data: n.data, validade: d(x.validade) || d(x.fim),
      origem: String(x.origem || '').slice(0, 40), destino: String(x.destino || '').slice(0, 40), bonus_pct: Number(x.bonus_pct) > 0 ? Number(x.bonus_pct) : '', inicio: d(x.inicio), fim: d(x.fim),
      valor_reais: Number(x.valor_reais) > 0 ? Number(x.valor_reais) : '', valor_usd: Number(x.valor_usd) > 0 ? Number(x.valor_usd) : '', pontos: Number(x.pontos) > 0 ? Math.round(Number(x.pontos)) : '',
      classe: /^(economica|executiva|primeira)$/.test(x.classe) ? x.classe : '', fonte: n.link, fonte_nome: n.fonte_nome, idioma: n.idioma,
      imperdivel: x.imperdivel === true, imperdivel_motivo: x.imperdivel === true ? String(x.imperdivel_motivo || '').slice(0, 60) : '' };
  });
}
/* Leva 9.13: matéria em inglês chega em português. A IA já traduz quando organiza; o que escapou (ou veio sem IA) passa pelo Google Tradutor do Apps Script (grátis). */
var RE_INGLES_ = /\b(the|and|for|with|from|your|you|now|new|how|why|what|miles|points|award|awards|sale|deal|deals|bonus|get|offer|card|status|match|lounge|flight|flights|hotel|business|class|first|best|is|are|to|of|on|in)\b/gi;
function pareceIngles_(t) { t = String(t || ''); if (/[ãõçáéíóúâêô]/i.test(t)) return false; var m = t.match(RE_INGLES_) || []; return m.length >= 2 || (m.length === 1 && t.split(/\s+/).length <= 4); }
function traduzirTexto_(t) {
  if (!t || !pareceIngles_(t)) return t;
  try { return LanguageApp.translate(String(t).slice(0, 900), 'en', 'pt'); } catch (e) { return t; }
}
function traduzirItens_(itens) {
  var n = 0;
  return (itens || []).map(function (x) {
    if (x.traduzido || n >= 60 || !(x.idioma === 'en' || pareceIngles_(x.titulo))) return Object.assign({}, x, { traduzido: true });
    n++;
    return Object.assign({}, x, { titulo: traduzirTexto_(x.titulo), resumo: traduzirTexto_(x.resumo), traduzido: true });
  });
}
/** req: { textos: [..] } → { textos: [..] } em português (até 40). */
function traduzir_(req) { return { textos: (req.textos || []).slice(0, 40).map(function (t) { return traduzirTexto_(String(t == null ? '' : t)); }) }; }
/** req: { programas: [nomes], forcar } → novidades organizadas + promoções de transferência achadas nelas. */
function noticiasRss_(req) {
  var progs = (req.programas || []).slice(0, 40).map(function (x) { return String(x).slice(0, 40); });
  var col = coletarFeeds_(!!req.forcar, progs);
  var nomesRe = progs.length ? new RegExp('\\b(' + progs.map(function (p) { return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')\\b') : null;   // maiúsculas como no nome do programa
  var candidatos = col.itens.filter(function (n) { var t = n.titulo + ' ' + n.resumo; return RE_MILHAS_.test(t) || RE_MARCAS_.test(t) || (nomesRe && nomesRe.test(t)); });
  // primeiro o que é dos últimos 3 dias, em português e dos seus programas; depois o resto (mais novo antes)
  candidatos = MMEngine.juntarNoticias(candidatos);   // a mesma matéria em vários sites: manda uma só para a IA
  var lim3 = Utilities.formatDate(new Date(Date.now() - 3 * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var peso = function (n) { var t = n.titulo + ' ' + n.resumo; return (n.data >= lim3 ? 4 : 0) + (n.idioma === 'pt' ? 2 : 0) + (nomesRe && nomesRe.test(t) ? 1 : 0); };
  candidatos = candidatos.map(function (n, i) { return { n: n, p: peso(n), i: i }; }).sort(function (a, b) { return b.p - a.p || a.i - b.i; }).map(function (x) { return x.n; });
  var itens, organizado = true;
  var motivo = '';
  try { itens = classificarFeeds_(candidatos, progs); }
  catch (e) {
    organizado = false; motivo = String(e && (e.mensagem || e.message) || e).slice(0, 160); Logger.log('Organizar com IA falhou: ' + motivo);
    // sem a IA: só o que fala claramente de milhas/pontos, mais novo antes
    itens = candidatos.filter(function (n) { return RE_MILHAS_.test(n.titulo + ' ' + n.resumo); }).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }).slice(0, 60).map(classificarSimples_);
  }
  itens = traduzirItens_(itens);
  itens = MMEngine.juntarNoticias(itens);
  itens.forEach(function (x) { if (!x.validade && /^(transferencia|promocao|status)$/.test(x.tipo)) { var f = MMEngine.fimDoTexto(x.titulo + ' ' + (x.resumo || ''), x.data); if (f) x.validade = f; } });
  var promocoes = itens.filter(function (x) { return x.tipo === 'transferencia' && x.origem && x.destino && x.bonus_pct; }).map(function (x) {
    return { origem: x.origem, destino: x.destino, bonus_pct: x.bonus_pct, inicio: x.inicio || x.data, fim: x.fim || x.validade || MMEngine.fimDoTexto(x.titulo + ' ' + (x.resumo || ''), x.data), condicao: x.resumo.slice(0, 160), fonte: x.fonte };
  });
  return { itens: itens, promocoes: promocoes, fontes: col.status, organizado: organizado, motivo: motivo, lidas: col.itens.length, provedor: 'rss', versao_feeds: 2 };
}

// ---------------------------------------------------------------- leva 9: assentos com milhas (seats.aero, opcional)
// Precisa de assinatura Pro do seats.aero (uso pessoal) e da chave na propriedade SEATS_AERO_KEY.
var SEATS_NOMES = { smiles: 'Smiles', azul: 'TudoAzul', american: 'AAdvantage', qatar: 'Qatar Privilege Club', flyingblue: 'Flying Blue', aeroplan: 'Aeroplan', united: 'MileagePlus',
  lifemiles: 'LifeMiles', alaska: 'Alaska Mileage Plan', delta: 'Delta SkyMiles', emirates: 'Emirates Skywards', etihad: 'Etihad Guest', turkish: 'Turkish Miles&Smiles',
  virginatlantic: 'Virgin Atlantic', singapore: 'KrisFlyer', copa: 'ConnectMiles', eurobonus: 'SAS EuroBonus', qantas: 'Qantas', velocity: 'Velocity', jetblue: 'TrueBlue',
  lufthansa: 'Miles & More', finnair: 'Finnair Plus', saudia: 'Saudia', aeromexico: 'Aeromexico Club Premier', ethiopian: 'ShebaMiles' };
var SEATS_CABINES = { economica: ['economy', 'Y'], premium: ['premium', 'W'], executiva: ['business', 'J'], primeira: ['first', 'F'] };

function seatsBusca_(chave, origem, destinos, ini, fim, cabines, fontes) {
  var q = 'origin_airport=' + encodeURIComponent(origem) + '&destination_airport=' + encodeURIComponent(destinos) + '&take=500' +
    (ini ? '&start_date=' + ini : '') + (fim ? '&end_date=' + fim : '') + '&cabins=' + cabines.map(function (c) { return SEATS_CABINES[c][0]; }).join(',') +
    (fontes && fontes.length ? '&sources=' + encodeURIComponent(fontes.join(',')) : '');
  var resp = UrlFetchApp.fetch('https://seats.aero/partnerapi/search?' + q, { headers: { 'Partner-Authorization': chave, accept: 'application/json' }, muteHttpExceptions: true });
  var cod = resp.getResponseCode();
  if (cod === 401 || cod === 403) throw erro_('seats_chave', 'A chave do seats.aero foi recusada. Confira a SEATS_AERO_KEY (assinatura Pro ativa).');
  if (cod === 429) throw erro_('seats_limite', 'Limite diário do seats.aero atingido. Tente amanhã.');
  if (cod !== 200) throw erro_('seats_erro', 'seats.aero respondeu ' + cod + '.');
  var j = JSON.parse(resp.getContentText() || '{}'), itens = [];
  (j.data || []).forEach(function (a) {
    var rota = a.Route || {};
    cabines.forEach(function (c) {
      var P = SEATS_CABINES[c][1];
      if (!(a[P + 'Available'] === true || a[P + 'Available'] === 'true')) return;
      var milhas = Number(a[P + 'MileageCost']) || 0; if (!milhas) return;
      itens.push({ data: String(a.Date || '').slice(0, 10), fonte: a.Source || rota.Source || '', programa: SEATS_NOMES[a.Source || rota.Source] || (a.Source || rota.Source || ''), cabine: c, milhas: milhas,
        assentos: Number(a[P + 'RemainingSeats']) || 0, direto: a[P + 'Direct'] === true || a[P + 'Direct'] === 'true', cias: String(a[P + 'Airlines'] || '').slice(0, 40),
        origem: rota.OriginAirport || a.OriginAirport || origem, destino: rota.DestinationAirport || a.DestinationAirport || '' });
    });
  });
  itens.sort(function (x, y) { return x.milhas - y.milhas || (x.data < y.data ? -1 : 1); });
  return itens.slice(0, 200);
}
/** Carimbo para o servidor alterar uma linha: agora, ou 1 ms depois do carimbo atual se ele estiver "no futuro" (relógio do aparelho adiantado). */
function tsDepois_(r) {
  var agora = agoraISO_(), at = String(r && r.atualizado_em || '');
  if (at < agora) return agora;
  var d = new Date(at); return isNaN(d) ? agora : new Date(d.getTime() + 1).toISOString();
}
function limparIata_(v, varios) {
  var l = String(v || '').toUpperCase().split(/[^A-Z]+/).filter(function (x) { return x.length === 3; });
  return varios ? l.slice(0, 6) : l.slice(0, 1);
}
/** Busca avulsa: { origem: "GRU", destino: "PEK,PVG", ini, fim, cabines: [...], programas: ["smiles", ...] } */
function awardBusca_(req) {
  var chave = PropertiesService.getScriptProperties().getProperty('SEATS_AERO_KEY');
  if (!chave) throw erro_('sem_seats', 'Busca de assentos ainda não ligada: falta a chave do seats.aero (SEATS_AERO_KEY).');
  var o = limparIata_(req.origem), d = limparIata_(req.destino, true);
  if (!o.length || !d.length) throw erro_('award_busca', 'Informe os aeroportos de origem e destino (códigos de 3 letras, ex.: GRU e PEK).');
  var cab = (req.cabines || []).filter(function (c) { return SEATS_CABINES[c]; }); if (!cab.length) cab = ['economica', 'executiva'];
  var fontes = (req.programas || []).filter(function (f) { return SEATS_NOMES[f]; });
  var dOk = function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? String(x) : ''; };
  var itens = seatsBusca_(chave, o[0], d.join(','), dOk(req.ini), dOk(req.fim), cab, fontes);
  return { itens: itens, origem: o[0], destino: d.join(','), em: agoraISO_() };
}
/** Busca os assentos de um plano guardado e grava o resultado nele (usado pelo app e pelo e-mail diário). */
function awardDoPlano_(chave, p) {
  var o = limparIata_(p.iata_origem), d = limparIata_(p.iata_destino, true);
  if (!o.length || !d.length) return null;
  var hoje = hojeSP_(), ini = p.janela_ini && p.janela_ini > hoje ? p.janela_ini : hoje, fim = p.janela_fim && p.janela_fim >= ini ? p.janela_fim : '';
  var cab = String(p.cabine || p.classes || 'executiva').split(',').filter(function (c) { return SEATS_CABINES[c]; }).slice(0, 2); if (!cab.length) cab = ['executiva'];
  var itens = seatsBusca_(chave, o[0], d.join(','), ini, fim, cab, []);
  return { em: agoraISO_(), itens: itens.slice(0, 60) };
}
function awardPlano_(req) {
  var chave = PropertiesService.getScriptProperties().getProperty('SEATS_AERO_KEY');
  if (!chave) throw erro_('sem_seats', 'Busca de assentos ainda não ligada: falta a chave do seats.aero (SEATS_AERO_KEY).');
  var p = (pull_('').dados.planos || []).filter(function (x) { return x.id === req.id && !x.excluido; })[0];
  if (!p) throw erro_('award_busca', 'Plano não encontrado — sincronize e tente de novo.');
  var aw = awardDoPlano_(chave, p);
  if (!aw) throw erro_('award_busca', 'O plano não tem os aeroportos (IATA) de origem e destino. Preencha no plano.');
  var novo = Object.assign({}, p, { award: JSON.stringify(aw), award_em: aw.em, atualizado_em: tsDepois_(p) });
  push_([{ tabela: 'planos', registro: novo }]);
  return { plano: novo, itens: aw.itens };
}
/** Diário: atualiza os assentos dos planos acompanhados (no máximo 6 planos). */
function verificarPlanos_(d) {
  var chave = PropertiesService.getScriptProperties().getProperty('SEATS_AERO_KEY'); if (!chave) return 0;
  var n = 0;
  (d.planos || []).filter(function (p) { return !p.excluido && p.acompanhar && p.iata_origem && p.iata_destino; }).slice(0, 6).forEach(function (p) {
    try {
      var aw = awardDoPlano_(chave, p); if (!aw) return;
      var novo = Object.assign({}, p, { award: JSON.stringify(aw), award_em: aw.em, atualizado_em: tsDepois_(p) });
      push_([{ tabela: 'planos', registro: novo }]); Object.assign(p, novo); n++;
    } catch (e) { Logger.log('Assentos do plano ' + p.id + ': ' + (e.mensagem || e)); }
  });
  return n;
}
/** Diário: lê os sites de milhas pelo servidor (sem abrir o app) e junta às novidades guardadas. */
function atualizarNoticias_(d, forcar) {
  try {
    var progs = (d.programas || []).filter(function (p) { return !p.excluido; }).map(function (p) { return p.nome; });
    var r = noticiasRss_({ programas: progs, forcar: !!forcar }), hoje = hojeSP_();
    var cfg = (d.config || []).filter(function (c) { return c.id === 'noticias_ia'; })[0], atual = {};
    try { atual = JSON.parse(cfg ? cfg.valor : '{}') || {}; } catch (e) { atual = {}; }
    var antes = atual.itens || [], ja = {}, ch = function (x) { return String(x.fonte || x.titulo || '').toLowerCase(); };
    antes.forEach(function (x) { ja[ch(x)] = 1; });
    var novos = (r.itens || []).filter(function (x) { return !ja[ch(x)] && !antes.some(function (a) { return MMEngine.mesmaNoticia(a, x); }); }).map(function (x) { return Object.assign({ visto_em: hoje }, x); });
    var lista = MMEngine.juntarNoticias(novos.concat(antes)).slice(0, 60).map(function (x) { return x.resumo && x.resumo.length > 400 ? Object.assign({}, x, { resumo: x.resumo.slice(0, 400) + '…' }) : x; });
    var extra = { data: hoje, itens: lista, lido_em: new Date().toISOString(), fontes: r.fontes || atual.fontes || [], organizado: r.organizado !== false, motivo: r.motivo || '', lidas: r.lidas || 0, provedor: r.provedor || '' };
    var reg = { id: 'noticias_ia', valor: JSON.stringify(Object.assign({}, atual, extra)), atualizado_em: tsDepois_(cfg), excluido: false };
    push_([{ tabela: 'config', registro: reg }]);   // grava também quando não há nada novo: o app vê a hora da leitura e não relê à toa
    d.config = (d.config || []).filter(function (c) { return c.id !== 'noticias_ia'; }).concat([reg]);
    return novos;
  } catch (e) { Logger.log('Novidades no servidor: ' + (e.mensagem || e)); return []; }
}
/* Leva 9.11: a cada 4 h lê os sites (com o app fechado) e manda e-mail na hora quando aparece algo importante para os seus programas.
   E-mail na hora só com a propriedade AVISO_NOVIDADES = sim (padrão: vai no resumo da tarde). */
function novidadesAgendadas() {
  var h = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'H'));
  if (h < 6 || h >= 23) return 'madrugada: fica para depois';
  var d = semPrivados_(pull_('').dados), novos = atualizarNoticias_(d, true) || [];
  var props = PropertiesService.getScriptProperties();
  // leva 9.18: as novidades vão no e-mail da manhã e no resumo da tarde; e-mail na hora só com AVISO_NOVIDADES = sim
  if (String(props.getProperty('AVISO_NOVIDADES') || '').toLowerCase() !== 'sim') return novos.length + ' novidade(s), sem e-mail na hora';
  var imp = importantes_(novos, d);
  var avisados = []; try { avisados = JSON.parse(props.getProperty('NOVIDADES_AVISADAS') || '[]'); } catch (e) { avisados = []; }
  imp = imp.filter(function (x) { return avisados.indexOf(x.fonte || x.titulo) < 0; });
  if (!imp.length) return novos.length + ' novidade(s), nada urgente';
  var url = props.getProperty('APP_URL') || APP_PADRAO;
  var html = '<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#17151F;max-width:560px">' +
    '<h2 style="margin:0 0 12px;color:#5F3DC4">Novidade nas suas milhas</h2>' + imp.map(function (x) {
      return '<div style="border:1px solid #E9E5F2;border-radius:12px;padding:12px;margin-bottom:10px"><div style="font-size:11px;font-weight:bold;color:#868E96;text-transform:uppercase">' + h_({ transferencia: 'transferência bonificada', promocao: 'promoção', status: 'status' }[x.tipo] || x.tipo) + (x.fonte_nome ? ' · ' + h_(x.fonte_nome) : '') + '</div>' +
        '<div style="font-size:15px;font-weight:bold;margin:4px 0">' + h_(x.titulo) + '</div>' + (x.resumo ? '<div style="font-size:13px;color:#495057">' + h_(x.resumo) + '</div>' : '') +
        (x.validade ? '<div style="font-size:12px;color:#868E96;margin-top:4px">vale até ' + br_(x.validade) + '</div>' : '') + (x.fonte ? '<a href="' + h_(x.fonte) + '" style="font-size:13px;color:#5F3DC4">Ler a matéria</a>' : '') + '</div>';
    }).join('') + '<p><a href="' + h_(url) + '" style="color:#5F3DC4">Abrir o Minhas Milhas</a></p></body></html>';
  MailApp.sendEmail({ to: props.getProperty('EMAIL_RESUMO') || EMAIL_PADRAO, subject: (imp.length > 1 ? imp.length + ' novidades: ' : 'Novidade: ') + imp[0].titulo, htmlBody: html, name: 'Minhas Milhas' });
  props.setProperty('NOVIDADES_AVISADAS', JSON.stringify(imp.map(function (x) { return x.fonte || x.titulo; }).concat(avisados).slice(0, 200)));
  return imp.length + ' aviso(s) por e-mail';
}
/** O que vale e-mail na hora: transferência bonificada, promoção ou status, de um programa ou banco que você usa, ainda válido. */
function importantes_(itens, d) {
  var nomes = (d.programas || []).filter(function (p) { return !p.excluido; }).map(function (p) { return p.nome; })
    .concat((d.cartoes || []).filter(function (c) { return !c.excluido && c.banco; }).map(function (c) { return c.banco; }))
    .map(function (n) { return String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim(); }).filter(function (n) { return n.length > 2; });
  if (!nomes.length) return [];
  var re = new RegExp(nomes.join('|'), 'i'), hoje = hojeSP_();
  return (itens || []).filter(function (x) {
    return /^(transferencia|promocao|status)$/.test(x.tipo) && (!x.validade || x.validade >= hoje) && re.test([x.titulo, x.resumo, (x.programas || []).join(' '), x.origem, x.destino].join(' '));
  }).slice(0, 6);
}

// ---------------------------------------------------------------- leva 7: resumo diário por e-mail + backup mensal
// Usa o mesmo motor do app (arquivo Engine.gs = cópia de docs/engine.js).

var EMAIL_PADRAO = 'denn.junior@gmail.com';
var APP_PADRAO = 'https://denisjuunior.github.io/minhas-milhas/';

function hojeSP_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function fmtN_(n) { n = Math.round(Number(n) || 0); var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '−' : '') + s; }
function fmtR_(n) { var v = (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).split('.'); return 'R$ ' + v[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + v[1]; }
function br_(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
function h_(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

/* Monta o resumo (assunto + HTML) a partir dos dados da planilha. Puro: testável. */
function montarResumo_(d, hoje, appUrl) {
  var E = MMEngine, res = E.resumo(d, hoje), rotas = (d.rotas || []).filter(E.vivo), progs = (d.programas || []).filter(E.vivo);
  var total = res.contas.reduce(function (s, x) { return s + x.calc.saldo; }, 0);
  var pot = E.potencialTotal(res, rotas, 'atual');
  var custo = E.custoMilheiro(d, hoje).porMilheiro;
  var venc = E.vencimentos(res, 90).filter(function (v) { return !v.vencido && v.pontos > 0; }).sort(function (a, b) { return a.venc < b.venc ? -1 : 1; });
  var vencidos = E.vencimentos(res, 0).filter(function (v) { return v.vencido && v.pontos > 0; });
  var promo = E.promocoesParaRotas((d.promocoes || []).filter(E.vivo), rotas, progs, hoje);
  var compras = (d.compras || []).filter(E.vivo);
  var reclamar = compras.filter(function (c) { return E.precisaReclamar(c, hoje); });
  var receber = compras.filter(function (c) { return E.compraAberta(E.situacaoCompra(c, hoje)); });
  var vouchers = (d.vouchers || []).filter(function (v) { return E.vivo(v) && v.situacao !== 'usado' && E.valida(v.validade) && v.validade >= hoje && E.diasEntre(hoje, v.validade) <= 45; });
  var metas = (d.metas || []).filter(function (m) { return E.vivo(m) && !E.bool(m.concluida); }).map(function (m) { return { m: m, p: E.progressoMeta(m, res, rotas, hoje) }; });
  var cfgN = (d.config || []).filter(function (c) { return c.id === 'noticias_ia' && E.vivo(c); })[0], noticias = [];
  try {   // até 10, primeiro o que é dos seus programas; notícia comum só se for de um programa seu
    var ehMeu = function (x) { return (x.programas || []).some(function (n) { return E.casarPrograma(n, progs); }); };
    noticias = (JSON.parse(cfgN ? cfgN.valor : '{}').itens || []).filter(function (x) { return (!x.validade || x.validade >= hoje) && (!x.data || E.diasEntre(x.data, hoje) <= 3) && (x.tipo !== 'noticia' || ehMeu(x)); })
      .map(function (x) { return { x: x, m: ehMeu(x) ? 1 : 0 }; }).sort(function (a, b) { return b.m - a.m || String(b.x.data || '').localeCompare(String(a.x.data || '')); }).map(function (o) { return o.x; }).slice(0, 10);
  } catch (e) {}
  var cfgC = (d.config || []).filter(function (c) { return c.id === 'cotacoes' && E.vivo(c); })[0], usdBRL = 0;
  try { usdBRL = Number(JSON.parse(cfgC ? cfgC.valor : '{}').USD) || 0; } catch (e) {}
  var prog = function (id) { return progs.filter(function (p) { return p.id === id; })[0] || { nome: '?', cor: '#5F3DC4' }; };
  var membro = function (id) { return (d.membros || []).filter(function (m) { return m.id === id; })[0] || { nome: '' }; };
  var urg = venc.filter(function (v) { return v.dias <= 30; }).reduce(function (s, v) { return s + v.pontos; }, 0);

  // ---- leva 11.4: layout novo (tabelas e estilos em linha: funciona no Gmail, Outlook e celular)
  var F = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  var TX = '#1A1726', SUB = '#6E6A80', LINHA = '#EFEDF5', ROXO = '#5F3DC4';
  var pl = function (n, um, varios) { return n === 1 ? um : varios; };
  var tinta = function (hex, f) {   // mistura a cor com branco (fundo clarinho das etiquetas)
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return '#F1EEFB';
    var n = parseInt(m[1], 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return Math.round(v + (255 - v) * (f || 0.88)); });
    return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  };
  var chip = function (p) { return '<span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:' + h_(p.cor || ROXO) + ';margin-right:7px;vertical-align:1px"></span>'; };
  var pill = function (txt, fundo, cor) { return '<span style="display:inline-block;background:' + fundo + ';color:' + (cor || TX) + ';border-radius:20px;padding:3px 9px;font-size:11.5px;font-weight:800;white-space:nowrap;' + F + '">' + txt + '</span>'; };
  var icone = function (emo, cor, tam) { tam = tam || 30; return '<td width="' + tam + '" valign="top" style="width:' + tam + 'px"><div style="width:' + tam + 'px;height:' + tam + 'px;line-height:' + tam + 'px;border-radius:' + Math.round(tam / 3) + 'px;background:' + tinta(cor) + ';text-align:center;font-size:' + Math.round(tam * 0.5) + 'px">' + emo + '</div></td>'; };
  var secao = function (emo, titulo, cor, corpo, sub) {
    return '<tr><td style="padding:0 20px 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FFFFFF;border:1px solid #E9E6F2;border-radius:18px">' +
      '<tr><td style="padding:16px 18px 4px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>' + icone(emo, cor) +
      '<td valign="middle" style="padding-left:11px;' + F + 'font-size:15.5px;font-weight:800;color:' + TX + '"><span>' + titulo + '</span></td>' +
      (sub ? '<td align="right" valign="middle" style="' + F + 'font-size:12px;color:' + SUB + ';white-space:nowrap">' + pill(sub, tinta(cor, 0.9), cor === '#F59F00' ? '#8A5A00' : cor) + '</td>' : '') +
      '</tr></table></td></tr><tr><td style="padding:4px 18px 12px;' + F + 'font-size:13.5px;color:#3B3946">' + corpo + '</td></tr></table></td></tr>';
  };
  var linha = function (esq, dir, extra) {
    return '<tr><td valign="top" style="padding:10px 10px 10px 0;border-top:1px solid ' + LINHA + ';' + F + 'font-size:13.5px;color:' + TX + ';line-height:1.35">' + esq + (extra ? '<div style="font-size:12px;color:' + SUB + ';margin-top:3px;line-height:1.4">' + extra + '</div>' : '') + '</td>' +
      '<td align="right" valign="top" style="padding:10px 0;border-top:1px solid ' + LINHA + ';' + F + 'font-size:14px;font-weight:800;color:' + TX + ';white-space:nowrap">' + dir + '</td></tr>';
  };
  var tabela = function (linhas) { return '<table role="presentation" width="100%" cellspacing="0" cellpadding="0">' + linhas + '</table>'; };
  var bloco = function (html) { return '<div style="padding:10px 0;border-top:1px solid ' + LINHA + ';' + F + '">' + html + '</div>'; };
  var titulo = function (t, link) { return '<div style="font-size:14px;font-weight:800;color:' + TX + ';line-height:1.35">' + (link ? '<a href="' + h_(link) + '" style="color:' + TX + ';text-decoration:none">' + t + '</a>' : t) + '</div>'; };
  var barra = function (pct, cor, alt) { alt = alt || 8; return '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:7px"><tr><td style="background:#EFEDF5;border-radius:6px;height:' + alt + 'px;line-height:0;font-size:0"><div style="width:' + Math.max(2, Math.min(100, pct)) + '%;height:' + alt + 'px;background:' + cor + ';border-radius:6px"></div></td></tr></table>'; };
  var barras = ['#D6336C:20', '#F76707:14', '#FFFFFF:26', '#0CA678:12', '#1C7ED6:17'].map(function (x) { var p = x.split(':'); return '<td valign="bottom" style="padding:0 1.5px"><div style="width:4px;height:' + p[1] + 'px;background:' + p[0] + ';border-radius:3px"></div></td>'; }).join('');
  var dinheiro = function (moeda, v) { return (!moeda || moeda === 'BRL') ? fmtR_(v) : h_(moeda) + ' ' + (Math.round(v * 100) / 100).toFixed(2).replace('.', ','); };

  var corpo = '';
  var bens = [];
  (d.clubes || []).filter(E.vivo).forEach(function (c) { E.beneficiosClube(c, hoje).forEach(function (b) { if (b.situacao === 'disponivel') bens.push({ c: c, b: b }); }); });
  bens.sort(function (a, b) { return a.b.vence < b.b.vence ? -1 : 1; });
  // oportunidades para as viagens acompanhadas
  var todasNot = []; try { todasNot = JSON.parse(cfgN ? cfgN.valor : '{}').itens || []; } catch (e) {}
  var ops = (d.planos || []).filter(function (p) { return E.vivo(p) && E.bool(p.acompanhar); }).map(function (p) {
    return { p: p, o: E.oportunidadesPlano(p, { noticias: todasNot, promocoes: d.promocoes || [], programas: progs, hoje: hoje }) };
  }).filter(function (x) { return x.o.total; });
  // resgates nas notícias que valem mais que o seu custo do milheiro
  var bons = todasNot.filter(function (x) { return x.tipo === 'resgate' && x.pontos && (!x.validade || x.validade >= hoje) && (!x.data || E.diasEntre(x.data, hoje) <= 10); }).map(function (x) {
    var reais = x.valor_reais || (x.valor_usd && usdBRL ? x.valor_usd * usdBRL : 0); return { x: x, mil: reais ? reais / x.pontos * 1000 : 0 };
  }).filter(function (o) { return o.mil && (!custo || o.mil > custo); }).sort(function (a, b) { return b.mil - a.mil; }).slice(0, 4);
  // cartões com anuidade por meta de gasto sem o gasto do mês passado
  var ymAnt = E.addMeses(hoje.slice(0, 7) + '-01', -1).slice(0, 7);
  var semGasto = (d.cartoes || []).filter(function (c) { return E.vivo(c) && c.anuidade_tipo === 'meta' && !(E.valida(c.cancelado_em) && c.cancelado_em <= hoje) && !E.anuidadeDoMes(c, ymAnt).informado; });

  // ---- "Para hoje": cada alerta numa linha, com ícone (antes era um parágrafo corrido)
  var alertas = [], av = function (emo, cor, html, primeiro) { var a = { emo: emo, cor: cor, html: html }; if (primeiro) alertas.unshift(a); else alertas.push(a); };
  if (ops.length) av('✈️', ROXO, '<b>Oportunidade</b> para ' + (ops.length === 1 ? 'a viagem “' + h_(String(ops[0].p.pedido).slice(0, 40)) + '”' : ops.length + ' viagens'));
  if (bens.some(function (x) { return x.b.dias <= 30; })) av('🎁', '#AE3EC9', '<b>Benefício do clube</b> vence em menos de 30 dias');
  if (urg) av('⏳', '#E03131', '<b>' + fmtN_(urg) + ' pts</b> vencem nos próximos 30 dias');
  if (reclamar.length) av('🛍️', '#D6336C', '<b>' + reclamar.length + ' ' + pl(reclamar.length, 'compra', 'compras') + '</b> para reclamar');
  if (bons.length) av('💎', '#2B8A3E', '<b>' + bons.length + ' ' + pl(bons.length, 'resgate', 'resgates') + '</b> valendo mais que o seu custo do milheiro');
  var custoN = E.custoMilheiro(d, hoje).porMilheiro, imperdN = noticias.filter(function (x) { return E.ehImperdivel(x, custoN, usdBRL); });
  if (imperdN.length) av('⭐', '#E8590C', '<b>' + imperdN.length + ' ' + pl(imperdN.length, 'imperdível', 'imperdíveis') + '</b>: ' + imperdN.slice(0, 2).map(function (x) { return h_(x.titulo); }).join('; '), true);
  var tarefas = tarefasPendentes_(d, hoje), tarefasUrg = tarefas.filter(function (t) { return t.prazo && E.diasEntre(hoje, t.prazo) <= 3; });
  if (tarefasUrg.length) av('✅', '#E8590C', '<b>' + tarefasUrg.length + ' ' + pl(tarefasUrg.length, 'tarefa', 'tarefas') + '</b> com prazo até ' + br_(E.addDias(hoje, 3)) + ': ' + tarefasUrg.slice(0, 2).map(function (t) { return h_(t.titulo); }).join('; '));
  semGasto.forEach(function (c) { av('💳', '#1C7ED6', 'Informe o gasto de ' + ymAnt.slice(5, 7) + '/' + ymAnt.slice(0, 4) + ' no <b>' + h_(c.nome) + '</b> (anuidade por meta)'); });
  var bloq = (d.cartoes || []).filter(function (c) { return E.vivo(c) && E.bool(c.bloqueado) && !(E.valida(c.cancelado_em) && c.cancelado_em <= hoje); });   // leva 11.5
  if (bloq.length) av('🔒', '#E67700', '<b>' + bloq.length + ' ' + pl(bloq.length, 'cartão bloqueado', 'cartões bloqueados') + '</b> aguardando desbloqueio: ' + bloq.slice(0, 3).map(function (c) { return h_(c.nome) + (E.valida(c.recebido_em) ? ' (recebido em ' + br_(c.recebido_em).slice(0, 5) + ')' : ''); }).join('; '));
  var ymHoje = hoje.slice(0, 7), ymLim = E.addMeses(hoje.slice(0, 7) + '-01', 2).slice(0, 7);
  var vencendoK = (d.cartoes || []).filter(function (c) { return E.vivo(c) && !(E.valida(c.cancelado_em) && c.cancelado_em <= hoje) && /^\d{4}-\d{2}$/.test(String(c.validade_mes || '')) && c.validade_mes <= ymLim; });
  vencendoK.forEach(function (c) { var mm = c.validade_mes.slice(5, 7) + '/' + c.validade_mes.slice(2, 4); av('📅', '#C92A2A', c.validade_mes < ymHoje ? 'O <b>' + h_(c.nome) + '</b> venceu em ' + mm + ' — confira se o novo chegou' : 'O <b>' + h_(c.nome) + '</b> vence em <b>' + mm + '</b> — fique de olho no cartão novo'); });
  if (promo.vigentes.length) av('🔁', '#F59F00', '<b>' + promo.vigentes.length + ' ' + pl(promo.vigentes.length, 'promoção', 'promoções') + '</b> de transferência em vigor');
  metas.forEach(function (x) { if (x.p.promoFecha) av('🎯', '#1C7ED6', 'A promoção em vigor <b>fecha a meta “' + h_(x.m.titulo) + '”</b>'); });
  if (alertas.length) corpo += '<tr><td style="padding:0 20px 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FFFFFF;border:1px solid #F3D9A4;border-radius:18px">' +
    '<tr><td style="padding:15px 18px 6px;' + F + 'font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#B35C00">Para hoje · ' + alertas.length + '</td></tr>' +
    '<tr><td style="padding:0 18px 10px">' + alertas.slice(0, 8).map(function (a, i) {
      return '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:' + (i ? '1px solid ' + LINHA : '0') + '"><tr><td style="padding:9px 0"><table role="presentation" cellspacing="0" cellpadding="0" width="100%"><tr>' + icone(a.emo, a.cor, 28) +
        '<td valign="middle" style="padding-left:11px;' + F + 'font-size:13.5px;line-height:1.45;color:' + TX + '">' + a.html + '</td></tr></table></td></tr></table>';
    }).join('') + (alertas.length > 8 ? '<div style="' + F + 'font-size:12px;color:' + SUB + ';padding:4px 0 4px 39px">e mais ' + (alertas.length - 8) + ' no app</div>' : '') + '</td></tr></table></td></tr>';

  // ---- Oportunidades
  var jaMostradas = {};
  if (ops.length || bons.length) {
    corpo += secao('💎', 'Oportunidades', ROXO, bons.map(function (o) {
      jaMostradas[o.x.titulo] = 1;
      return bloco(titulo(h_(o.x.titulo), o.x.fonte) + '<div style="margin-top:5px">' + pill('1.000 pts = ' + fmtR_(o.mil), '#E6F6EA', '#2B8A3E') + (custo ? ' <span style="font-size:12px;color:' + SUB + '">seu custo: ' + fmtR_(custo) + '</span>' : '') + '</div>');
    }).join('') + ops.map(function (x) {
      var o = x.o, t = titulo('✈ ' + h_(String(x.p.pedido).slice(0, 70)));
      o.awards.slice(0, 4).forEach(function (a) { t += '<div style="font-size:12.5px;color:#3B3946;margin-top:5px"><b>' + fmtN_(a.milhas) + '</b> ' + h_(a.programa) + ' · ' + h_(a.cabine) + ' · ' + h_(a.origem) + '→' + h_(a.destino) + ' em ' + br_(a.data) + (a.assentos ? ' · ' + a.assentos + ' ' + pl(Number(a.assentos), 'assento', 'assentos') : '') + (a.direto ? ' · direto' : '') + '</div>'; });
      o.promocoes.slice(0, 3).forEach(function (pr) { t += '<div style="font-size:12.5px;color:#3B3946;margin-top:5px">↗ ' + h_(pr.origem) + ' → ' + h_(pr.destino) + ' <b>+' + pr.bonus_pct + '%</b>' + (pr.fim ? ' até ' + br_(pr.fim) : '') + '</div>'; });
      o.noticias.slice(0, 3).forEach(function (n) { jaMostradas[n.titulo] = 1; t += '<div style="font-size:12.5px;margin-top:5px">• ' + (n.fonte ? '<a href="' + h_(n.fonte) + '" style="color:' + ROXO + '">' + h_(n.titulo) + '</a>' : h_(n.titulo)) + '</div>'; });
      return bloco(t);
    }).join(''), [bons.length ? bons.length + ' ' + pl(bons.length, 'resgate bom', 'resgates bons') : '', ops.length ? ops.length + ' ' + pl(ops.length, 'viagem', 'viagens') : ''].filter(Boolean).join(' · '));
  }

  if (promo.vigentes.length || promo.proximas.length) corpo += secao('🔁', 'Promoções de transferência', '#F59F00', tabela(
    promo.vigentes.concat(promo.proximas).slice(0, 8).map(function (x) {
      var p = x.promo, em = promo.proximas.indexOf(x) >= 0, dias = !em && p.fim ? E.diasEntre(hoje, p.fim) : null;
      return linha('<b style="font-weight:700">' + h_(p.origem) + '</b> → <b style="font-weight:700">' + h_(p.destino) + '</b>', em ? pill('+' + p.bonus_pct + '%', '#E3F0FF', '#1C5FA8') : pill('+' + p.bonus_pct + '%', '#F59F00', '#FFFFFF'),
        (em ? 'começa ' + br_(p.inicio) : 'até ' + (p.fim ? br_(p.fim) : '?') + (dias != null ? (dias === 0 ? ' · <b style="color:#C92A2A">último dia</b>' : dias <= 3 ? ' · <b style="color:#C92A2A">faltam ' + dias + ' ' + pl(dias, 'dia', 'dias') + '</b>' : '') : '')) + (p.condicao ? ' · ' + h_(p.condicao) : ''));
    }).join('')), promo.vigentes.length + ' em vigor');

  if (venc.length || vencidos.length) corpo += secao('⏳', 'Pontos vencendo', '#E03131', tabela(
    vencidos.slice(0, 5).map(function (v) { return linha(chip(v.programa) + h_(v.programa.nome) + ' <span style="color:' + SUB + '">· ' + h_(v.membro.nome) + '</span>', '<span style="color:#C92A2A">' + fmtN_(v.pontos) + '</span>', 'venceu em ' + br_(v.venc) + ' — confira no programa'); }).join('') +
    venc.slice(0, 8).map(function (v) { return linha(chip(v.programa) + h_(v.programa.nome) + ' <span style="color:' + SUB + '">· ' + h_(v.membro.nome) + '</span>', fmtN_(v.pontos), br_(v.venc) + ' · ' + (v.dias <= 30 ? '<b style="color:#C92A2A">em ' + v.dias + ' ' + pl(v.dias, 'dia', 'dias') + '</b>' : 'em ' + v.dias + ' dias')); }).join('')), 'próximos 90 dias');

  if (tarefas.length) corpo += secao('✅', 'Tarefas', '#E8590C', tabela(tarefas.slice(0, 8).map(function (t) {
    var dd = t.prazo ? E.diasEntre(hoje, t.prazo) : null;
    return linha((t.link ? '<a href="' + h_(t.link) + '" style="color:' + TX + ';text-decoration:none">' + h_(t.titulo) + '</a>' : h_(t.titulo)), t.prazo ? (dd <= 3 ? pill('até ' + br_(t.prazo).slice(0, 5), '#FFE3E3', '#C92A2A') : '<span style="color:' + SUB + ';font-weight:700;font-size:12.5px">até ' + br_(t.prazo).slice(0, 5) + '</span>') : '', t.obs ? h_(t.obs) : '');
  }).join('')), tarefas.length + ' ' + pl(tarefas.length, 'pendente', 'pendentes'));

  if (reclamar.length || receber.length) corpo += secao('🛍️', 'Compras bonificadas', '#D6336C', tabela(
    reclamar.map(function (c) { var s = E.situacaoCompra(c, hoje); return linha(h_(c.loja) + ' <span style="color:' + SUB + '">· ' + h_(prog(c.programa_id).nome) + '</span>', pill(s === 'reclamacao_vencida' ? 'cobrar de novo' : s === 'a_menor' ? 'a menor' : 'atrasada', '#FFE3E3', '#C92A2A'),
      s === 'reclamacao_vencida' ? 'prazo da reclamação' + (c.rec_protocolo ? ' (protocolo ' + h_(c.rec_protocolo) + ')' : '') + ' acabou em ' + br_(c.rec_prazo) + ' sem solução' : s === 'a_menor' ? 'caíram ' + fmtN_(c.pts_recebidos) + ' de ' + fmtN_(E.ptsCompra(c)) + ' — a reclamação está pronta no app' : 'prazo ' + br_(E.prazoCompra(c)) + ' passou — a reclamação está pronta no app'); }).join('') +
    receber.filter(function (c) { return reclamar.indexOf(c) < 0; }).slice(0, 6).map(function (c) { var pz = E.prazoCompra(c), s = E.situacaoCompra(c, hoje);
      return linha(h_(c.loja) + ' <span style="color:' + SUB + '">· ' + h_(prog(c.programa_id).nome) + '</span>', '<span style="color:#2B8A3E">+' + fmtN_(E.faltaCompra(c)) + '</span>', s === 'reclamada' ? 'reclamada' + (c.rec_protocolo ? ' (protocolo ' + h_(c.rec_protocolo) + ')' : '') + (c.rec_prazo ? ' · solução até ' + br_(c.rec_prazo) : '') : s === 'parcial' ? 'caiu parte (' + fmtN_(c.pts_recebidos) + ') · o resto até ' + br_(pz) : pz ? 'pontos até ' + br_(pz) : 'aguardando entrega'); }).join('')),
    fmtN_(receber.reduce(function (s, c) { return s + E.faltaCompra(c); }, 0)) + ' pts a receber');

  if (metas.length) corpo += secao('🎯', 'Metas de viagem', '#1C7ED6', metas.map(function (x) {
    var p = x.p, cor = p.daSoComSaldo ? '#2B8A3E' : p.da ? '#F59F00' : ROXO, pr = prog(x.m.programa_id);
    return bloco('<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="' + F + '">' + titulo(h_(x.m.titulo)) + '</td><td align="right" style="' + F + 'font-size:14px;font-weight:800;color:' + cor + '">' + p.pct + '%</td></tr></table>' +
      '<div style="font-size:12px;color:' + SUB + ';margin-top:3px">' + chip(pr) + h_(pr.nome) + ' · ' + fmtN_(p.comTransferencias) + ' de ' + fmtN_(p.alvo) + (p.falta ? ' · faltam ' + fmtN_(p.falta) : ' · <b style="color:#2B8A3E">dá para emitir!</b>') + (x.m.data_alvo ? ' · até ' + br_(x.m.data_alvo) : '') + '</div>' + barra(p.pct, cor));
  }).join(''));

  if (bens.length) corpo += secao('🎁', 'Benefícios do clube para usar', '#AE3EC9', tabela(bens.slice(0, 6).map(function (x) {
    return linha(h_(x.b.nome) + (x.b.nivel ? ' · nível ' + x.b.nivel : '') + ' <span style="color:' + SUB + '">· ' + h_(prog(x.c.programa_id).nome) + '</span>', x.b.dias <= 60 ? pill(br_(x.b.vence).slice(0, 5), '#FFE3E3', '#C92A2A') : '<span style="font-size:12.5px">' + br_(x.b.vence) + '</span>', 'liberado em ' + br_(x.b.liberado) + ' · vence em ' + x.b.dias + ' dias');
  }).join('')), bens.length + ' ' + pl(bens.length, 'disponível', 'disponíveis'));

  if (vouchers.length) corpo += secao('🎟️', 'Vouchers perto de vencer', '#7048E8', tabela(vouchers.map(function (v) {
    var sv = E.saldoVoucher(v), dd = E.diasEntre(hoje, v.validade);
    return linha(h_(v.emissor || 'Voucher') + (v.descricao ? ' <span style="color:' + SUB + '">· ' + h_(v.descricao) + '</span>' : ''), v.tipo === 'pontos' ? fmtN_(sv.saldo) + ' pts' : dinheiro(v.moeda, sv.saldo), 'vence ' + br_(v.validade) + ' · ' + (dd <= 15 ? '<b style="color:#C92A2A">em ' + dd + ' ' + pl(dd, 'dia', 'dias') + '</b>' : 'em ' + dd + ' dias'));
  }).join('')));

  // ---- Novidades (sem repetir o que já apareceu em Oportunidades)
  var COR_TIPO = { transferencia: ['transferência', '#F59F00'], promocao: ['promoção', '#D6336C'], resgate: ['resgate', '#2B8A3E'], status: ['status', '#1C7ED6'], regra: ['mudança', '#868E96'], noticia: ['notícia', '#868E96'] };
  var novs = noticias.filter(function (x) { return !jaMostradas[x.titulo]; });
  if (novs.length) corpo += secao('📰', 'Novidades das milhas', '#0CA678', novs.map(function (x) {
    var imp = E.ehImperdivel(x, custo, usdBRL), ti = COR_TIPO[x.tipo] || ['', '#868E96'];
    var reais = x.valor_reais || (x.valor_usd && usdBRL ? x.valor_usd * usdBRL : 0);
    var mil = reais && x.pontos ? fmtR_(reais / x.pontos * 1000) + ' por 1.000 pts' : '';
    var meta = (imp ? pill('⭐ IMPERDÍVEL', '#FFF0E0', '#D9480F') + ' ' : '') + (ti[0] ? pill(ti[0], tinta(ti[1], 0.88), ti[1] === '#F59F00' ? '#8A5A00' : ti[1]) : '') + (x.fonte_nome ? ' <span style="font-size:11.5px;color:' + SUB + '">' + h_(x.fonte_nome) + '</span>' : '');
    return bloco('<div style="margin-bottom:5px">' + meta + '</div>' + titulo(h_(x.titulo), x.fonte) +
      (x.resumo ? '<div style="font-size:12.5px;color:' + SUB + ';line-height:1.5;margin-top:3px">' + h_(x.resumo) + '</div>' : '') +
      (imp || mil ? '<div style="font-size:12px;margin-top:4px">' + (mil ? '<b style="color:#2B8A3E">' + mil + '</b>' : '') + (imp ? (mil ? ' · ' : '') + '<span style="color:#D9480F">' + h_(imp) + '</span>' : '') + '</div>' : ''));
  }).join(''), novs.length + ' ' + pl(novs.length, 'item', 'itens'));

  // lançamentos das últimas 24 h
  var ontem = new Date(Date.now() - 864e5).toISOString(), contasId = {}; (d.contas || []).forEach(function (c) { contasId[c.id] = c; });
  var recentes = (d.movimentos || []).filter(function (m) { return E.vivo(m) && contasId[m.conta_id] && String(m.criado_em || '') >= ontem; }).sort(function (a, b) { return String(b.criado_em).localeCompare(String(a.criado_em)); });
  if (recentes.length) corpo += secao('🧾', 'Lançamentos das últimas 24 h', '#868E96', tabela(recentes.slice(0, 10).map(function (m) {
    var c = contasId[m.conta_id], ent = E.ENTRADAS[m.tipo];
    return linha(chip(prog(c.programa_id)) + h_(prog(c.programa_id).nome) + ' <span style="color:' + SUB + '">· ' + h_(membro(c.membro_id).nome) + '</span>', '<span style="color:' + (ent ? '#2B8A3E' : '#C92A2A') + '">' + (ent ? '+' : '−') + fmtN_(m.pontos) + '</span>', br_(m.data) + (m.descricao ? ' · ' + h_(m.descricao) : ''));
  }).join('')), recentes.length + ' ' + pl(recentes.length, 'lançamento', 'lançamentos'));

  // saldos por programa, com a fatia de cada um
  var porProg = {};
  res.contas.forEach(function (x) { var k = x.programa.id; porProg[k] = porProg[k] || { p: x.programa, s: 0 }; porProg[k].s += x.calc.saldo; });
  var lista = Object.keys(porProg).map(function (k) { return porProg[k]; }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
  var maior = lista.length ? lista[0].s : 1;
  if (lista.length) corpo += secao('💼', 'Saldos', ROXO, lista.map(function (x) {
    return bloco('<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="' + F + 'font-size:13.5px;color:' + TX + '">' + chip(x.p) + h_(x.p.nome) + '</td><td align="right" style="' + F + 'font-size:14px;font-weight:800;color:' + TX + '">' + fmtN_(x.s) + (total ? ' <span style="font-weight:600;font-size:11.5px;color:' + SUB + '">' + Math.round(x.s / total * 100) + '%</span>' : '') + '</td></tr></table>' + barra(x.s / maior * 100, x.p.cor || ROXO, 6));
  }).join(''), 'família');

  // ---- cabeçalho
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'], MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var dt = new Date(hoje + 'T12:00:00Z'), dataLonga = DIAS[dt.getUTCDay()] + ', ' + Number(hoje.slice(8, 10)) + ' de ' + MESES[Number(hoje.slice(5, 7)) - 1];
  var eu = membro('m_eu').nome, nomeEu = eu && !/^eu$/i.test(eu) ? String(eu).split(' ')[0] : '';
  var stat = function (rot, val) { return '<td width="50%" valign="top" style="padding:0 5px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#6F4FD8;background:rgba(255,255,255,.12);border-radius:14px"><tr><td style="padding:11px 13px;' + F + '"><div style="font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:#D9CFFF;font-weight:700">' + rot + '</div><div style="font-size:17px;font-weight:800;color:#FFFFFF;margin-top:3px">' + val + '</div></td></tr></table></td>'; };
  var preheader = alertas.length ? alertas.slice(0, 3).map(function (a) { return a.html.replace(/<[^>]+>/g, ''); }).join(' · ') : fmtN_(total) + ' pts na família';

  var html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>Minhas Milhas</title></head>' +
    '<body style="margin:0;padding:0;background:#F3F1F8;-webkit-text-size-adjust:100%">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F3F1F8;font-size:1px;line-height:1px">' + h_(preheader) + '&#8199;&#65279;&#847; &#8199;&#65279;&#847; &#8199;&#65279;&#847;</div>' +
    '<center style="width:100%;background:#F3F1F8"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto">' +
    '<tr><td style="padding:20px 20px 16px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#4B2CA8;background-image:linear-gradient(140deg,#6A45D6 0%,#3B1F96 100%);border-radius:24px">' +
    '<tr><td style="padding:20px 22px 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>' +
    '<td width="40" valign="middle"><table role="presentation" cellspacing="0" cellpadding="0" style="background:#3E2391;border-radius:11px"><tr><td style="padding:7px 7px 6px"><table role="presentation" cellspacing="0" cellpadding="0" height="26"><tr>' + barras + '</tr></table></td></tr></table></td>' +
    '<td valign="middle" style="padding-left:10px;' + F + 'font-size:15px;font-weight:800;color:#FFFFFF">Minhas Milhas</td>' +
    '<td align="right" valign="middle" style="' + F + 'font-size:12px;color:#D9CFFF">' + br_(hoje) + '</td></tr></table></td></tr>' +
    '<tr><td style="padding:18px 22px 0;' + F + '"><div style="font-size:14px;color:#E5DEFF">Bom dia' + (nomeEu ? ', ' + h_(nomeEu) : '') + ' · ' + dataLonga + '</div>' +
    '<div style="font-size:38px;line-height:1.1;font-weight:800;color:#FFFFFF;margin-top:6px;letter-spacing:-.02em">' + fmtN_(total) + ' <span style="font-size:16px;font-weight:700;color:#D9CFFF;letter-spacing:0">pts</span></div>' +
    '<div style="font-size:12.5px;color:#D9CFFF;margin-top:2px">saldo da família, somando todos os programas</div></td></tr>' +
    '<tr><td style="padding:16px 17px 20px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>' +
    stat('Com transferências', fmtN_(pot.potencial)) + stat('Custo do milheiro', custo ? fmtR_(custo) : '—') + '</tr></table></td></tr></table></td></tr>' +
    corpo +
    '<tr><td align="center" style="padding:8px 20px 8px"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="background:' + ROXO + ';border-radius:14px"><a href="' + h_(appUrl) + '" style="display:inline-block;color:#FFFFFF;text-decoration:none;' + F + 'font-weight:800;font-size:14.5px;padding:14px 30px">Abrir o Minhas Milhas</a></td></tr></table></td></tr>' +
    '<tr><td align="center" style="padding:10px 30px 30px;' + F + 'font-size:11px;color:#9A97A8;line-height:1.6">Resumo automático de todas as manhãs do seu app de pontos e milhas.<br>Saldos calculados pelos lançamentos registrados — confira sempre no programa.</td></tr>' +
    '</table></center></body></html>';
  var assunto = 'Minhas Milhas · ' + (alertas.length ? alertas[0].emo + ' ' + alertas[0].html.replace(/<[^>]+>/g, '') : fmtN_(total) + ' pts na família') + ' · ' + br_(hoje);
  return { assunto: assunto, html: html, alertas: alertas.length };
}

/** Gatilho diário (7h): manda o resumo por e-mail; no dia 1 guarda uma cópia da planilha no Drive. */
function resumoDiario() {
  var props = PropertiesService.getScriptProperties(), hoje = hojeSP_(), para = props.getProperty('EMAIL_RESUMO') || EMAIL_PADRAO, r;
  try {
    var d = semPrivados_(pull_('').dados);
    try { atualizarNoticias_(d, true); } catch (e) { Logger.log('Novidades: ' + e); }   // notícias lidas na hora, para o e-mail sair com as de hoje
    try { verificarPlanos_(d); } catch (e) { Logger.log('Planos: ' + e); }
    r = montarResumo_(d, hoje, props.getProperty('APP_URL') || APP_PADRAO);
    MailApp.sendEmail({ to: para, subject: r.assunto, htmlBody: r.html, name: 'Minhas Milhas' });
    statusResumo_({ ok: true, assunto: r.assunto, para: para });
  } catch (e) {
    // não deixa o dia passar em branco: manda um aviso simples com o erro
    var msg = String(e && (e.mensagem || e.message) || e);
    Logger.log('Resumo diário falhou: ' + msg);
    try { MailApp.sendEmail({ to: para, subject: 'Minhas Milhas · o resumo de ' + br_(hoje) + ' não pôde ser montado', htmlBody: '<p>O resumo diário deu erro: <b>' + h_(msg) + '</b></p><p>Abra o Apps Script → Execuções para ver o detalhe, ou me mande este e-mail.</p>', name: 'Minhas Milhas' }); } catch (e2) { Logger.log('Nem o aviso saiu: ' + e2); }
    statusResumo_({ ok: false, erro: msg.slice(0, 200), para: para });
    return 'erro: ' + msg;
  }
  if (hoje.slice(8, 10) === '01') { try { backupMensal_(); } catch (e) { Logger.log('Backup: ' + e); } }
  return r.assunto;
}
/* Leva 9.14: o app mostra quando o último resumo saiu (ou o erro) e tem o botão "Enviar agora". */
function statusResumo_(st) {
  try {
    var reg = { id: 'resumo_status', valor: JSON.stringify(Object.assign({ em: new Date().toISOString(), gatilho: ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'resumoDiario'; }) }, st)), atualizado_em: agoraISO_(), excluido: false };
    push_([{ tabela: 'config', registro: reg }]);
  } catch (e) { Logger.log('Status do resumo: ' + e); }
}
function resumoAgora_() {
  var tem = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'resumoDiario'; });
  if (!tem) { try { instalarGatilhos(); } catch (e) { Logger.log('Gatilhos: ' + e); } }   // gatilho sumido: recria
  var a = resumoDiario();
  if (/^erro: /.test(a)) throw erro_('resumo', a.slice(6));
  return { assunto: a, para: PropertiesService.getScriptProperties().getProperty('EMAIL_RESUMO') || EMAIL_PADRAO, gatilho_recriado: !tem };
}
/** Rode no editor para receber o resumo agora (teste). */
function testarResumo() { Logger.log('Enviado: ' + resumoDiario()); }

/** Cópia da planilha em PAI › Minhas Milhas › Backups (mantém as 12 mais recentes). */
function backupMensal_() {
  var ss = planilha_(), pasta = subpastaNome_('Backups');
  var arq = DriveApp.getFileById(ss.getId()).makeCopy('Minhas Milhas — backup ' + hojeSP_(), pasta);
  var lista = [], it = pasta.getFiles();
  while (it.hasNext()) { var f = it.next(); if (/^Minhas Milhas — backup /.test(f.getName())) lista.push(f); }
  lista.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; }).slice(12).forEach(function (f) { f.setTrashed(true); });
  return arq.getId();
}
function subpastaNome_(nome) {
  var pai = pastaPai_(), mm = pai.getFoldersByName('Minhas Milhas'), base = mm.hasNext() ? mm.next() : pai.createFolder('Minhas Milhas');
  var it = base.getFoldersByName(nome); return it.hasNext() ? it.next() : base.createFolder(nome);
}
/* Leva 9.18: tarefas (ex.: "Reservar na Accor até 20/12 — ganha 5 mil pts"), guardadas na configuração 'tarefas'. */
function tarefasPendentes_(d, hoje) {
  var c = (d.config || []).filter(function (x) { return x.id === 'tarefas' && MMEngine.vivo(x); })[0], l = [];
  try { l = JSON.parse(c ? c.valor : '{}').itens || []; } catch (e) { l = []; }
  return l.filter(function (t) { return t && t.titulo && !t.feita && (!t.prazo || t.prazo >= hoje); })
    .sort(function (a, b) { return String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')); });
}
/** 17h: resumo das novidades que chegaram hoje (e tarefas que vencem logo). Não manda nada se não houver novidade. */
function resumoTarde() {
  var props = PropertiesService.getScriptProperties(), hoje = hojeSP_(), E = MMEngine;
  var d = semPrivados_(pull_('').dados);
  try { atualizarNoticias_(d, true); } catch (e) { Logger.log('Novidades: ' + e); }
  var progs = (d.programas || []).filter(E.vivo), cfgN = (d.config || []).filter(function (c) { return c.id === 'noticias_ia' && E.vivo(c); })[0], itens = [];
  try { itens = JSON.parse(cfgN ? cfgN.valor : '{}').itens || []; } catch (e) {}
  var meu = function (x) { return (x.programas || []).some(function (n) { return E.casarPrograma(n, progs); }); };
  var doDia = E.juntarNoticias(itens.filter(function (x) { return x.visto_em === hoje || x.data === hoje; }))
    .map(function (x) { return { x: x, m: (E.ehImperdivel(x) ? 4 : 0) + (meu(x) ? 2 : 0) + (x.tipo !== 'noticia' ? 1 : 0) }; }).sort(function (a, b) { return b.m - a.m; }).map(function (o) { return o.x; }).slice(0, 15);
  var tarefas = tarefasPendentes_(d, hoje).filter(function (t) { return t.prazo && E.diasEntre(hoje, t.prazo) <= 3; });
  if (!doDia.length && !tarefas.length) return 'nada de novo hoje';
  var url = props.getProperty('APP_URL') || APP_PADRAO, F = "font-family:Manrope,'Segoe UI',Helvetica,Arial,sans-serif;";
  var NOME = { transferencia: 'transferência', promocao: 'promoção', status: 'status', resgate: 'resgate', regra: 'mudança', noticia: 'notícia' };
  var html = '<!DOCTYPE html><html><body style="margin:0;background:#F6F4FB"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:20px 10px">' +
    '<table role="presentation" width="100%" style="max-width:600px;background:#fff;border-radius:18px;border:1px solid #ECE8F4"><tr><td style="padding:20px 22px;' + F + '">' +
    '<div style="font-size:12px;font-weight:800;color:#7048E8;text-transform:uppercase;letter-spacing:.06em">Minhas Milhas · fim de tarde</div>' +
    '<div style="font-size:20px;font-weight:800;color:#17151F;margin:4px 0 14px">Novidades de hoje' + (doDia.length ? ' (' + doDia.length + ')' : '') + '</div>';
  if (tarefas.length) html += '<div style="background:#FFF4E6;border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:13px;color:#7A3E00"><b>Tarefas para os próximos dias:</b><br>' +
    tarefas.map(function (t) { return '• ' + h_(t.titulo) + ' — até ' + br_(t.prazo); }).join('<br>') + '</div>';
  html += doDia.map(function (x) {
    var imp = E.ehImperdivel(x);
    return '<div style="padding:10px 0;border-top:1px solid #F3F1F8"><div style="font-size:11px;font-weight:800;color:#868E96;text-transform:uppercase">' + (imp ? '<span style="color:#E8590C">⭐ imperdível · </span>' : '') + h_(NOME[x.tipo] || x.tipo || '') + (meu(x) ? ' · seu programa' : '') + (x.fonte_nome ? ' · ' + h_(x.fonte_nome) : '') + (x.tambem_em && x.tambem_em.length ? ' (+' + x.tambem_em.length + ')' : '') + '</div>' +
      '<div style="font-size:14px;font-weight:800;margin:3px 0">' + (x.fonte ? '<a href="' + h_(x.fonte) + '" style="color:#17151F;text-decoration:none">' + h_(x.titulo) + '</a>' : h_(x.titulo)) + '</div>' +
      (x.resumo ? '<div style="font-size:12.5px;color:#6B6880;line-height:1.5">' + h_(x.resumo) + '</div>' : '') + (x.validade ? '<div style="font-size:11.5px;color:#C92A2A;margin-top:2px">vale até ' + br_(x.validade) + '</div>' : '') + '</div>';
  }).join('') + '<p style="margin:14px 0 0"><a href="' + h_(url) + '" style="color:#5F3DC4;font-weight:700">Abrir o Minhas Milhas</a></p></td></tr></table></td></tr></table></body></html>';
  var nImp = doDia.filter(function (x) { return E.ehImperdivel(x); }).length;
  var assunto = (nImp ? '⭐ ' : '') + 'Minhas Milhas · novidades de hoje' + (doDia.length ? ' (' + doDia.length + ')' : '') + (tarefas.length ? ' · ' + tarefas.length + ' tarefa(s)' : '');
  MailApp.sendEmail({ to: props.getProperty('EMAIL_RESUMO') || EMAIL_PADRAO, subject: assunto, htmlBody: html, name: 'Minhas Milhas' });
  return assunto;
}
/** Cria (ou recria) o gatilho diário das 7h. O setup() chama esta função. */
function instalarGatilhos() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'resumoDiario') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('resumoDiario').timeBased().everyDays(1).atHour(7).inTimezone('America/Sao_Paulo').create();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'novidadesAgendadas') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('novidadesAgendadas').timeBased().everyHours(4).create();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'resumoTarde') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('resumoTarde').timeBased().everyDays(1).atHour(17).inTimezone('America/Sao_Paulo').create();
  return 'Resumo às 7h, novidades do dia às 17h e leitura a cada 4 h para ' + (PropertiesService.getScriptProperties().getProperty('EMAIL_RESUMO') || EMAIL_PADRAO);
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
  try { Logger.log(instalarGatilhos()); } catch (e) { Logger.log('Gatilho do resumo: ' + e); }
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
