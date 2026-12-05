/* Minhas Milhas — cofre de senhas.
   Tudo é criptografado NO APARELHO (AES-GCM 256). A planilha só recebe texto embaralhado.
   Chave de dados aleatória, protegida duas vezes: pela senha mestra e por um código de recuperação.
   A chave de cada uma é derivada com PBKDF2-SHA256 (310 mil voltas). */
(function () {
  'use strict';
  var ITER = 310000;
  var te = new TextEncoder(), td = new TextDecoder();
  var chave = null, timer = null, TRAVA_MS = 60 * 1000;
  var ouvintes = [];

  function b64(buf) { var s = '', b = new Uint8Array(buf); for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function deB64(s) { var bin = atob(s), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }
  function aleatorio(n) { return crypto.getRandomValues(new Uint8Array(n)); }

  function derivar(segredo, sal) {
    return crypto.subtle.importKey('raw', te.encode(segredo), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function cifrar(k, bytes) {
    var iv = aleatorio(12);
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, bytes).then(function (ct) { return 'v1.' + b64(iv) + '.' + b64(ct); });
  }
  function decifrar(k, texto) {
    var p = String(texto || '').split('.');
    if (p[0] !== 'v1' || p.length !== 3) return Promise.reject(new Error('formato'));
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(p[1]) }, k, deB64(p[2]));
  }
  function importarDados(raw) { return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }

  function codigoRecuperacao() {
    var alfa = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = aleatorio(24), s = '';
    for (var i = 0; i < 24; i++) { s += alfa[b[i] % alfa.length]; if (i % 4 === 3 && i < 23) s += '-'; }
    return s;
  }
  function normalizarCodigo(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1-'); }

  function armar() {
    clearTimeout(timer);
    timer = setTimeout(function () { Vault.trancar(); }, TRAVA_MS);
  }
  function avisar() { ouvintes.forEach(function (f) { try { f(); } catch (e) {} }); }

  var Vault = {
    suportado: function () { return !!(window.crypto && crypto.subtle && window.isSecureContext); },
    aberto: function () { return !!chave; },
    on: function (f) { ouvintes.push(f); },
    tocar: function () { if (chave) armar(); },

    /* cfg: { cofre_sal, cofre_ws, cofre_wr } vindos da aba Config */
    configurado: function (cfg) { return !!(cfg && cfg.cofre_sal && cfg.cofre_ws && cfg.cofre_wr); },

    /* Cria o cofre. Devolve { registros: [config...], codigo } — o código aparece uma única vez. */
    criar: function (senha) {
      if (String(senha || '').length < 6) return Promise.reject(new Error('A senha mestra precisa de pelo menos 6 caracteres.'));
      var sal = aleatorio(16), dados = aleatorio(32), codigo = codigoRecuperacao();
      return Promise.all([derivar(senha, sal), derivar(normalizarCodigo(codigo), sal)]).then(function (ks) {
        return Promise.all([cifrar(ks[0], dados), cifrar(ks[1], dados), importarDados(dados)]);
      }).then(function (r) {
        chave = r[2]; armar(); avisar();
        return { codigo: codigo, registros: [{ id: 'cofre_sal', valor: b64(sal) }, { id: 'cofre_ws', valor: r[0] }, { id: 'cofre_wr', valor: r[1] }] };
      });
    },

    abrir: function (cfg, senha) {
      return derivar(senha, deB64(cfg.cofre_sal)).then(function (k) { return decifrar(k, cfg.cofre_ws); })
        .then(importarDados).then(function (k) { chave = k; armar(); avisar(); return true; })
        .catch(function () { throw new Error('Senha mestra incorreta.'); });
    },

    /* Esqueceu a senha: abre com o código e grava uma senha nova. Devolve o registro novo de config. */
    recuperar: function (cfg, codigo, novaSenha) {
      if (String(novaSenha || '').length < 6) return Promise.reject(new Error('A nova senha precisa de pelo menos 6 caracteres.'));
      var sal = deB64(cfg.cofre_sal), bruto;
      return derivar(normalizarCodigo(codigo), sal).then(function (k) { return decifrar(k, cfg.cofre_wr); })
        .catch(function () { throw new Error('Código de recuperação incorreto.'); })
        .then(function (raw) { bruto = raw; return derivar(novaSenha, sal); })
        .then(function (k) { return cifrar(k, bruto); })
        .then(function (ws) { return importarDados(bruto).then(function (k) { chave = k; armar(); avisar(); return { id: 'cofre_ws', valor: ws }; }); });
    },

    trancar: function () { chave = null; clearTimeout(timer); avisar(); },

    selar: function (obj) {
      if (!chave) return Promise.reject(new Error('Cofre trancado.'));
      armar();
      return cifrar(chave, te.encode(JSON.stringify(obj)));
    },
    abrirItem: function (texto) {
      if (!chave) return Promise.reject(new Error('Cofre trancado.'));
      return decifrar(chave, texto).then(function (b) { return JSON.parse(td.decode(b)); });
    },
    _normalizarCodigo: normalizarCodigo
  };
  window.MMVault = Vault;
})();
