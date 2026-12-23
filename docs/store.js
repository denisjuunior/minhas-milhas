/* Minhas Milhas — dados no aparelho (IndexedDB), fila de envio, sincronização e login Google. */
(function () {
  'use strict';
  var CFG = window.MM_CONFIG || {};
  var TABELAS = ['membros', 'programas', 'contas', 'movimentos', 'config', 'cartoes', 'vip', 'vip_usos', 'reservas', 'rotas', 'cofre', 'clubes', 'transferencias', 'vouchers', 'vinculos', 'compras', 'promocoes', 'metas', 'planos'];
  var MARGEM_PULL_MS = 10 * 60 * 1000; // tolera relógios diferentes entre aparelhos

  function configurado() { return /^https:\/\//.test(CFG.API_URL || '') && /\.apps\.googleusercontent\.com$/.test(CFG.CLIENT_ID || ''); }

  // ---------------------------------------------------------- armazenamento local
  var idb = null;
  function abrirIDB() {
    return new Promise(function (ok) {
      try {
        var req = indexedDB.open('minhas-milhas', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('kv'); };
        req.onsuccess = function () { idb = req.result; ok(); };
        req.onerror = function () { idb = null; ok(); };
      } catch (e) { idb = null; ok(); }
    });
  }
  function ler(chave) {
    return new Promise(function (ok) {
      if (!idb) { try { ok(JSON.parse(localStorage.getItem('mm_' + chave) || 'null')); } catch (e) { ok(null); } return; }
      var r = idb.transaction('kv', 'readonly').objectStore('kv').get(chave);
      r.onsuccess = function () { ok(r.result || null); };
      r.onerror = function () { ok(null); };
    });
  }
  function gravar(chave, valor) {
    return new Promise(function (ok) {
      if (!idb) { try { localStorage.setItem('mm_' + chave, JSON.stringify(valor)); } catch (e) {} ok(); return; }
      var tx = idb.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(valor, chave);
      tx.oncomplete = ok; tx.onerror = ok;
    });
  }

  // ---------------------------------------------------------- estado
  var Store = {
    db: { membros: [], programas: [], contas: [], movimentos: [], config: [], cartoes: [], vip: [], vip_usos: [], reservas: [], rotas: [], cofre: [], clubes: [], transferencias: [], vouchers: [], vinculos: [], compras: [], promocoes: [], metas: [], planos: [] },
    fila: [],
    meta: { ultimoPull: '', modo: '', email: '', ultimaSync: '' },
    status: 'ok',          // ok | sincronizando | offline | erro | login | local
    erro: '',
    ouvintes: [],
    configurado: configurado
  };

  Store.on = function (fn) { Store.ouvintes.push(fn); };
  function avisar() { Store.ouvintes.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }
  function persistir() { return Promise.all([gravar('db', Store.db), gravar('fila', Store.fila), gravar('meta', Store.meta)]); }

  Store.iniciar = function () {
    return abrirIDB().then(function () { return Promise.all([ler('db'), ler('fila'), ler('meta')]); }).then(function (r) {
      if (r[0]) TABELAS.forEach(function (t) { Store.db[t] = r[0][t] || []; });
      if (r[2] && !r[2].leva4) { r[2].ultimoPull = ''; r[2].leva2 = true; r[2].leva3 = true; r[2].leva4 = true; } // puxa tudo de novo para trazer as abas novas
      Store.fila = r[1] || [];
      if (r[2]) Store.meta = Object.assign(Store.meta, r[2]);
      if (Store.meta.modo === 'local') Store.status = 'local';
    });
  };

  Store.novoId = function (prefixo) {
    return (prefixo || 'r') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };
  Store.agora = function () { return new Date().toISOString(); };

  /** Grava um registro (novo ou alterado) no aparelho e põe na fila de envio. */
  Store.salvar = function (tabela, registro) {
    var r = Object.assign({}, registro);
    if (!r.id) r.id = Store.novoId(tabela.slice(0, 2));
    r.atualizado_em = Store.agora();
    if (tabela === 'movimentos' && !r.criado_em) r.criado_em = r.atualizado_em;
    var lista = Store.db[tabela], i = lista.findIndex(function (x) { return x.id === r.id; });
    if (i >= 0) lista[i] = Object.assign({}, lista[i], r); else lista.push(r);
    var final = i >= 0 ? lista[i] : r;
    if (Store.meta.modo !== 'local') {
      Store.fila = Store.fila.filter(function (op) { return !(op.tabela === tabela && op.registro.id === r.id); });
      Store.fila.push({ tabela: tabela, registro: final });
    }
    persistir(); avisar(); agendarSync();
    return final;
  };
  Store.salvarVarios = function (lista) {
    var out = lista.map(function (x) { return Store.salvar(x.tabela, x.registro); });
    return out;
  };
  Store.excluir = function (tabela, id) {
    var r = Store.db[tabela].find(function (x) { return x.id === id; });
    if (r) Store.salvar(tabela, Object.assign({}, r, { excluido: true }));
  };

  // ---------------------------------------------------------- modo local (sem servidor)
  Store.usarLocal = function () {
    Store.meta.modo = 'local'; Store.status = 'local';
    if (!Store.db.membros.length) semearLocal();
    persistir(); avisar();
  };
  function semearLocal() {
    var a = Store.agora();
    Store.db.membros = [{ id: 'm_eu', nome: 'Eu', cor: '#5F3DC4', ordem: 1, atualizado_em: a }, { id: 'm_mae', nome: 'Mãe', cor: '#D6336C', ordem: 2, atualizado_em: a }];
    Store.db.programas = [
      { id: 'p_livelo', codigo: 'LV', nome: 'Livelo', tipo: 'banco', cor: '#D6336C', regra_clube: true, ordem: 1, site: 'livelo.com.br' },
      { id: 'p_esfera', codigo: 'ES', nome: 'Esfera', tipo: 'banco', cor: '#0CA678', ordem: 2 },
      { id: 'p_smiles', codigo: 'SM', nome: 'Smiles', tipo: 'aereo', cor: '#F76707', ordem: 3 },
      { id: 'p_latam', codigo: 'LP', nome: 'LATAM Pass', tipo: 'aereo', cor: '#7048E8', regra_status: true, ordem: 4 },
      { id: 'p_azul', codigo: 'AZ', nome: 'TudoAzul', tipo: 'aereo', cor: '#1C7ED6', ordem: 5 },
      { id: 'p_accor', codigo: 'ALL', nome: 'Accor ALL', tipo: 'hotel', cor: '#F59F00', regra_renova: true, regra_meses_renova: 12, ordem: 6, ganho_moeda: 'EUR', ganho_pts: 25,
        niveis: JSON.stringify([{ nome: 'Classic', bonus: 0, min: 0 }, { nome: 'Silver', bonus: 24, min: 2000 }, { nome: 'Gold', bonus: 48, min: 7000 }, { nome: 'Platinum', bonus: 76, min: 14000 }, { nome: 'Diamond', bonus: 100, min: 26000 }]) }
    ].map(function (p) { p.atualizado_em = a; return p; });
    Store.db.config = [{ id: 'meses_padrao', valor: '24', atualizado_em: a }];
    Store.db.rotas = [['livelo', 'smiles'], ['livelo', 'latam'], ['livelo', 'azul'], ['esfera', 'smiles'], ['esfera', 'latam'], ['esfera', 'azul']].map(function (r) {
      return { id: 'r_' + r[0] + '_' + r[1], origem_id: 'p_' + r[0], destino_id: 'p_' + r[1], proporcao: 1, bonus_atual: 0, bonus_max: 0, atualizado_em: a };
    });
  }
  Store.sairDoLocal = function () {
    // leva os dados criados no modo local para a nuvem
    Store.meta.modo = '';
    Store.fila = [];
    TABELAS.forEach(function (t) { Store.db[t].forEach(function (r) { Store.fila.push({ tabela: t, registro: r }); }); });
    Store.status = 'ok';
    persistir(); avisar(); Store.sync();
  };

  // ---------------------------------------------------------- login Google
  var Auth = Store.auth = {
    pronto: false,
    // leva 9.20: a sessão do app (60 dias, renova com o uso) vem antes do login do Google (que vale 1 hora)
    token: function () {
      var ss = localStorage.getItem('mm_sessao'), sexp = Number(localStorage.getItem('mm_sessao_exp') || 0);
      if (ss && sexp > Date.now() + 60000) return ss;
      return Auth.tokenGoogle();
    },
    tokenGoogle: function () {
      var t = localStorage.getItem('mm_token'), exp = Number(localStorage.getItem('mm_exp') || 0);
      return t && exp > Date.now() + 60000 ? t : null;
    },
    temSessao: function () { return !!localStorage.getItem('mm_sessao') && Number(localStorage.getItem('mm_sessao_exp') || 0) > Date.now() + 60000; },
    // troca o login do Google (1 h) por uma sessão de 60 dias neste aparelho
    criarSessao: function () {
      var g = Auth.tokenGoogle(); if (!g || Auth.temSessao() || Auth.criando) return Promise.resolve();
      Auth.criando = true;
      var ap = /Android/i.test(navigator.userAgent) ? 'Android' : /iPhone|iPad/i.test(navigator.userAgent) ? 'iPhone' : /Windows/i.test(navigator.userAgent) ? 'Windows' : /Mac/i.test(navigator.userAgent) ? 'Mac' : 'navegador';
      return api('sessao', { token: g, aparelho: ap }).then(function (j) {
        if (j.sessao) { localStorage.setItem('mm_sessao', j.sessao); localStorage.setItem('mm_sessao_exp', String(j.exp)); }
      }).catch(function (e) { console.warn('Sessão não criada:', e.message); }).then(function () { Auth.criando = false; });
    },
    email: function () { return localStorage.getItem('mm_email') || ''; },
    iniciar: function () {
      if (!configurado()) return Promise.resolve();
      return new Promise(function (ok) {
        if (window.google && google.accounts) { configurarGIS(); ok(); return; }
        var s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
        s.onload = function () { configurarGIS(); ok(); };
        s.onerror = function () { ok(); };
        document.head.appendChild(s);
      });
    },
    pedir: function () { if (Auth.pronto) try { google.accounts.id.prompt(); } catch (e) {} },
    botao: function (el) { if (Auth.pronto && el) google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', locale: 'pt-BR' }); },
    sair: function () {
      if (localStorage.getItem('mm_sessao')) api('sair', { token: localStorage.getItem('mm_sessao') }).catch(function () {});   // encerra a sessão no servidor
      ['mm_token', 'mm_exp', 'mm_email', 'mm_sessao', 'mm_sessao_exp'].forEach(function (k) { localStorage.removeItem(k); });
      try { google.accounts.id.disableAutoSelect(); } catch (e) {}
      Store.status = 'login'; avisar();
    }
  };
  function configurarGIS() {
    google.accounts.id.initialize({
      client_id: CFG.CLIENT_ID,
      auto_select: true,
      cancel_on_tap_outside: false,
      use_fedcm_for_prompt: true,
      callback: function (resp) {
        try {
          var payload = JSON.parse(atob(resp.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
          localStorage.setItem('mm_token', resp.credential);
          localStorage.setItem('mm_exp', String(payload.exp * 1000));
          localStorage.setItem('mm_email', String(payload.email || '').toLowerCase());
          Store.meta.email = String(payload.email || '').toLowerCase();
          localStorage.removeItem('mm_sessao'); localStorage.removeItem('mm_sessao_exp');
          Store.status = 'ok'; avisar();
          Auth.criarSessao().then(function () { Store.sync(); });
        } catch (e) { console.error(e); }
      }
    });
    Auth.pronto = true;
  }

  // ---------------------------------------------------------- sincronização
  function api(acao, dados) {
    var corpo = Object.assign({ acao: acao, token: Auth.token() }, dados || {});   // dados.token (se houver) substitui
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) { var e = new Error(j.mensagem || j.erro); e.codigo = j.erro; throw e; } return j; });
  }

  var timer = null, rodando = false, deNovo = false;
  function agendarSync() { clearTimeout(timer); timer = setTimeout(Store.sync, 800); }

  Store.sync = function () {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.resolve();
    if (!navigator.onLine) { Store.status = 'offline'; avisar(); return Promise.resolve(); }
    if (!Auth.token()) { Store.status = 'login'; avisar(); Auth.pedir(); return Promise.resolve(); }
    if (rodando) { deNovo = true; return Promise.resolve(); }
    if (!Auth.temSessao() && Auth.tokenGoogle()) Auth.criarSessao();   // quem já estava logado ganha a sessão longa na próxima sincronização
    rodando = true; Store.status = 'sincronizando'; avisar();

    if (Store.meta.papel === 'membro' && Store.meta.acesso !== 'proprio') Store.fila = [];   // acesso só de consulta não envia nada
    var enviando = Store.fila.slice(0, 300);
    var p = enviando.length ? api('push', { ops: enviando }).then(function () {
      var enviados = {};
      enviando.forEach(function (op) { enviados[op.tabela + '|' + op.registro.id + '|' + op.registro.atualizado_em] = 1; });
      Store.fila = Store.fila.filter(function (op) { return !enviados[op.tabela + '|' + op.registro.id + '|' + op.registro.atualizado_em]; });
    }) : Promise.resolve();

    return p.then(function () {
      var desde = Store.meta.ultimoPull ? new Date(new Date(Store.meta.ultimoPull).getTime() - MARGEM_PULL_MS).toISOString() : '';
      return api('pull', { desde: desde });
    }).then(function (j) {
      mesclar(j.dados || {});
      // leva 7: quem é você — admin (tudo) ou membro com acesso só à parte dele (leitura)
      var papel = j.papel || 'admin', mid = j.membro_id || '', acesso = papel === 'membro' ? (j.acesso || 'leitura') : '';
      if (Store.meta.papel !== papel || Store.meta.membroAcesso !== mid || (Store.meta.acesso || '') !== acesso) { Store.meta.papel = papel; Store.meta.membroAcesso = mid; Store.meta.acesso = acesso; Store.mudouPapel = true; }
      Store.meta.versaoApi = j.versao || '';
      Store.meta.ultimoPull = j.agora;
      Store.meta.ultimaSync = Store.agora();
      Store.status = Store.fila.length ? 'sincronizando' : 'ok';
      Store.erro = '';
      return persistir();
    }).catch(function (e) {
      if (e.codigo === 'sem_login' || e.codigo === 'login_invalido') { ['mm_token', 'mm_sessao', 'mm_sessao_exp'].forEach(function (k) { localStorage.removeItem(k); }); Store.status = 'login'; Auth.pedir(); }
      else if (e.codigo === 'sem_permissao') { Store.status = 'erro'; Store.erro = e.message; }
      else { Store.status = navigator.onLine ? 'erro' : 'offline'; Store.erro = e.message || 'Falha ao sincronizar'; }
    }).then(function () {
      rodando = false; avisar();
      if (deNovo || (Store.fila.length && Store.status !== 'erro' && Store.status !== 'login')) { deNovo = false; agendarSync(); }
    });
  };

  function mesclar(dados) {
    var naFila = {};
    Store.fila.forEach(function (op) { naFila[op.tabela + '|' + op.registro.id] = op.registro.atualizado_em; });
    TABELAS.forEach(function (t) {
      (dados[t] || []).forEach(function (r) {
        var local = naFila[t + '|' + r.id];
        if (local && local > r.atualizado_em) return; // alteração local mais nova ainda não enviada
        var lista = Store.db[t], i = lista.findIndex(function (x) { return x.id === r.id; });
        if (i >= 0) { if (!lista[i].atualizado_em || r.atualizado_em >= lista[i].atualizado_em) lista[i] = r; }
        else lista.push(r);
      });
    });
  }

  /** Envia um arquivo (base64) para a pasta do Drive. Devolve { id, url, nome }. */
  Store.upload = function (pasta, nome, mime, base64) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('Anexos precisam da nuvem ligada (Drive).'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora — tente anexar de novo depois.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google para anexar.')); }
    return api('upload', { pasta: pasta, nome: nome, mime: mime, base64: base64 }).then(function (j) { return j.anexo; });
  };

  /* Leva 5: IA (Gemini) pelo Apps Script. */
  Store.ia = function (acao, dados) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('A IA precisa da nuvem ligada (entre com o Google).'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora — a IA precisa de conexão.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google para usar a IA.')); }
    return api(acao, dados).catch(function (e) {
      if (e.codigo === 'acao_invalida') e.message = 'O servidor (Apps Script) ainda está na versão antiga e não conhece esta função. Substitua o Code.gs e o Engine.gs, rode o setup e publique uma nova versão da implantação.';
      throw e;
    });
  };

  window.addEventListener('online', function () { Store.sync(); });
  window.addEventListener('offline', function () { if (Store.meta.modo !== 'local') { Store.status = 'offline'; avisar(); } });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') Store.sync(); });

  window.MMStore = Store;
})();
