# Teste de ponta a ponta da leva 5 (modo "só neste aparelho", com a IA simulada no navegador).
import subprocess, time, sys, os, shutil, tempfile, base64
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.join(AQUI, '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MM_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mm5'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8769', '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
erros, falhas = [], []
def ok(c, msg):
    print(('ok - ' if c else 'FALHOU: ') + msg)
    if not c: falhas.append(msg)
def txt(pg): return pg.locator('main').inner_text()
def folha(pg): return pg.locator('.folha').inner_text()
CARTAO = os.path.join(AQUI, 'fixture_cartao.png')
EXTRATO_B64 = base64.b64encode(open(os.path.join(AQUI, 'fixture_extrato.png'), 'rb').read()).decode()

# IA simulada: responde como o Apps Script responderia
STUB = """
window.__iaChamadas = [];
MMStore.ia = function (acao, d) {
  __iaChamadas.push({ acao: acao, tipo: d.tipo, temImagem: !!d.base64, programas: d.programas });
  var r;
  if (acao === 'ia_ler' && d.tipo === 'cartao') r = { dados: { nome: 'Azul Itaú Infinite', banco: 'Itaú', final: '1234', cor: '#0A3D91', cobranded: true, programa: 'Azul Fidelidade' } };
  else if (acao === 'ia_ler' && d.tipo === 'extrato') r = { dados: { programa: 'LIVELO', saldo: 250000, data_saldo: '2026-12-04',
      a_vencer: [{ data: '2027-01-31', pontos: 3000 }],
      lancamentos: [{ data: '2026-12-01', descricao: 'Clube Livelo', pontos: 2000, tipo: 'credito' }, { data: '2026-12-03', descricao: 'Compra Netshoes', pontos: 1500, tipo: 'credito' }, { data: '2026-12-04', descricao: 'Transferência Smiles', pontos: -1000, tipo: 'debito' }] } };
  else if (acao === 'ia_ler' && d.tipo === 'reserva') r = { dados: { tipo: 'hotel', hotel: 'Pullman Paris Bercy', cidade: 'Paris', checkin: '2027-04-10', checkout: '2027-04-13', valor: 612.5, moeda: 'EUR', programa: 'ALL Accor' } };
  else if (acao === 'ia_gmail') r = { itens: [
      { id: 'g1', tipo: 'hotel', hotel: 'Novotel Paris', cidade: 'Paris', checkin: '2027-03-10', checkout: '2027-03-12', valor: 300, moeda: 'EUR', programa: 'Accor ALL', assunto: 'Reserva confirmada', data_email: '2026-11-20' },
      { id: 'g2', tipo: 'voucher', emissor: 'Air Canada', valor: 300, moeda: 'CAD', validade: '2027-11-21', codigo: 'AC-9988', assunto: 'Your travel voucher', data_email: '2026-11-21' }], lidos: ['g1', 'g2', 'g3'] };
  else if (acao === 'ia_logos') r = { itens: d.nomes.map(function (n) { return { nome: n, empresa: 'Empresa ' + n, site: 'exemplo-' + n.toLowerCase().replace(/\\W/g, '') + '.com' }; }) };
  return new Promise(function (ok) { setTimeout(function () { ok(r || {}); }, 120); });
};
true;
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR', timezone_id='America/Sao_Paulo')
        for pat in ['**/fonts.g*/**', '**/s2/favicons**', '**/icons.duckduckgo.com/**', '**/icon.horse/**', '**/economia.awesomeapi.com.br/**']: ctx.route(pat, lambda r: r.abort())
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto('http://localhost:8769/index.html')
        pg.click('text=Experimentar só neste aparelho')
        pg.wait_for_selector('.total')
        def mais(nome): pg.click('.nav button:has-text("Mais")'); pg.click(f'.linha:has-text("{nome}")'); pg.wait_for_timeout(200)
        def saldo(prog, valor):
            pg.click('.nav button:has-text("Carteira")'); pg.click('[data-a="inicial"] >> nth=0')
            if not pg.locator(f'.folha .prog:has-text("{prog}")').count(): pg.click('[data-a="verTodosProgs"]')
            pg.click(f'.folha .prog:has-text("{prog}")')
            pg.fill('#saldo', valor); pg.wait_for_timeout(600); pg.click('text=Salvar saldo'); pg.wait_for_timeout(300)
        saldo('Livelo', '240000')
        # o saldo foi informado em 25/11; e um crédito de 01/12 já existe (igual ao do print)
        pg.evaluate("(()=>{ const m=MMStore.db.movimentos.find(m=>m.tipo==='saldo_inicial'); MMStore.salvar('movimentos',Object.assign({},m,{data:'2026-11-25'})); })()")
        pg.evaluate("(()=>{ const c=MMStore.db.contas.find(c=>c.programa_id==='p_livelo'); MMStore.salvar('movimentos',{id:'mvx',conta_id:c.id,data:'2026-12-01',tipo:'credito',pontos:2000,origem:'clube',atividade:true}); })()")
        sem_ia = pg.evaluate("MMStore.ia('ia_ler',{}).then(()=>'ok',e=>e.message)")
        ok('nuvem' in sem_ia, 'sem login, a IA avisa que precisa da nuvem (%s)' % sem_ia)
        pg.evaluate(STUB)

        # ---- Cartão pela imagem
        mais('Cartões'); pg.click('text=+ Novo'); pg.wait_for_timeout(200)
        ok('Preencher com IA' in folha(pg), 'cartão tem "Preencher com IA"')
        pg.set_input_files('.folha input[data-ia="cartao"]', CARTAO); pg.wait_for_timeout(1200)
        ok(pg.locator('#cn').input_value() == 'Azul Itaú Infinite' and pg.locator('#cb').input_value() == 'Itaú' and pg.locator('#cf').input_value() == '1234', 'IA preencheu nome, banco e final')
        f = pg.evaluate("MMApp.st.f")
        ok(f['foto'].startswith('data:image/jpeg') and len(f['foto']) < 42000, 'imagem virou foto leve do cartão (%d caracteres)' % len(f['foto']))
        ok(f['cobranded'] is True and f['cobrand_programa_id'] == 'p_azul', 'reconheceu co-branded TudoAzul')
        pg.screenshot(path=f'{OUT}/01-cartao.png', full_page=True)
        pg.click('.passos [data-p="2"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="cartaoSalvar"]'); pg.wait_for_timeout(300)
        ok('url(data:image/jpeg' in pg.locator('main').inner_html(), 'cartão aparece com a foto na lista')
        pg.screenshot(path=f'{OUT}/02-cartoes.png', full_page=True)

        # ---- Extrato: colar print na Carteira (Ctrl+V)
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(200)
        pg.evaluate("""(b64)=>{ const bin=atob(b64), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
          const dt=new DataTransfer(); dt.items.add(new File([u],'print.png',{type:'image/png'}));
          document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true})); }""", EXTRATO_B64)
        pg.wait_for_timeout(1500)
        ok(pg.evaluate("MMApp.st.folha") == 'iaExtrato', 'colar um print na Carteira abre "Ler extrato com IA"')
        fo = folha(pg)
        ok('Lançamentos lidos (3)' in fo or 'LANÇAMENTOS LIDOS (3)' in fo.upper(), 'mostra os 3 lançamentos lidos')
        marc = pg.evaluate("MMApp.st.f.marcar")
        ok(marc == {'0': False, '1': True, '2': True}, 'desmarca o que já está no app (%s)' % marc)
        ok(pg.evaluate("MMApp.st.f.programa_id") == 'p_livelo', 'reconheceu Livelo')
        ok('250.000' in fo and 'A vencer segundo o programa' in fo, 'mostra saldo do print e o que vai vencer')
        pg.screenshot(path=f'{OUT}/03-extrato-ia.png', full_page=True)
        pg.click('[data-a="iaExtSalvar"]'); pg.wait_for_timeout(400)
        res = pg.evaluate("MMEngine.resumo(MMStore.db, MMEngine.hojeISO()).contas.find(x=>x.programa.id==='p_livelo')")
        ok(res['calc']['saldo'] == 250000, 'saldo da Livelo ficou igual ao print (%s)' % res['calc']['saldo'])
        ok(pg.evaluate("MMStore.db.movimentos.filter(m=>m.origem==='extrato').length") == 2, 'importou só os 2 novos')
        ok(pg.evaluate("MMStore.db.contas.find(c=>c.programa_id==='p_livelo').conferido_em") == '2026-12-04', 'marcou como conferido na data do print')

        # ---- Reserva: preencher pela confirmação
        pg.click('.nav button:has-text("Mais")'); pg.click('.linha:has-text("Reservas")'); pg.wait_for_timeout(200)
        pg.click('[data-a="reservaEditar"] >> nth=0'); pg.wait_for_timeout(200)
        pg.set_input_files('.folha input[data-ia="reserva"]', CARTAO); pg.wait_for_timeout(1200)
        ok(pg.locator('#rh').input_value() == 'Pullman Paris Bercy' and pg.locator('#rv').input_value() == '612,50', 'reserva preenchida pela IA (valor com máscara)')
        ok(pg.locator('#ri').input_value() == '2027-04-10' and pg.locator('#rmo').input_value() == 'EUR', 'datas e moeda preenchidas')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)

        # ---- Gmail
        mais('Reservas do Gmail')
        pg.click('[data-a="gmailBuscar"]'); pg.wait_for_timeout(600)
        t = txt(pg)
        ok('Novotel Paris' in t and 'Air Canada' in t, 'Gmail trouxe a reserva e o voucher')
        pg.screenshot(path=f'{OUT}/04-gmail.png', full_page=True)
        ok(pg.evaluate("JSON.parse(MMStore.db.config.find(c=>c.id==='gmail_vistos').valor).length") == 3, 'guarda os e-mails já lidos')
        pg.click('section.cartao:has-text("Novotel") [data-a="gmailUsar"]'); pg.wait_for_timeout(300)
        ok(pg.locator('#rh').input_value() == 'Novotel Paris' and pg.locator('#ro').input_value() == '2027-03-12', 'reserva do Gmail abre preenchida')
        pg.click('.passos [data-p="2"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="reservaSalvar"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.reservas.some(r=>r.hotel==='Novotel Paris')"), 'reserva do Gmail salva')
        mais('Reservas do Gmail')
        ok('Novotel Paris' not in txt(pg) and 'Air Canada' in txt(pg), 'item usado sai da lista')
        pg.click('[data-a="gmailIgnorar"]'); pg.wait_for_timeout(200)
        ok('Air Canada' not in txt(pg), 'ignorar tira da lista')
        pg.click('[data-a="gmailBuscar"]'); pg.wait_for_timeout(600)
        ok(pg.evaluate("__iaChamadas.filter(c=>c.acao==='ia_gmail').length") == 2, 'busca de novo quando pedir')

        # ---- Logos com IA
        mais('Programas e regras')
        pg.click('text=+ Novo'); pg.fill('#pn', 'Clube Fictício'); pg.locator('#pn').dispatch_event('change'); pg.click('[data-a="salvarPrograma"]'); pg.wait_for_timeout(300)
        ok('Buscar logos com IA' in txt(pg), 'oferece buscar logos com IA')
        pg.click('[data-a="iaLogos"]'); pg.wait_for_timeout(600)
        ok(pg.evaluate("MMStore.db.programas.find(p=>p.nome==='Clube Fictício').site").startswith('exemplo-'), 'IA preencheu o site do programa')

        # ---- Clube: upgrade mantendo a assinatura
        pg.evaluate("MMStore.salvar('clubes',{id:'kb1',nome:'Clube Livelo 10k',membro_id:MMStore.db.membros[0].id,programa_id:'p_livelo',pts_mes:10000,valor_mes:200,dia:15,inicio:'2026-10-01',assinado_em:'2025-06-15',ativo:true})")
        mais('Clubes'); pg.wait_for_timeout(300)
        pg.click('[data-a="clubeEditar"][data-id="kb1"]'); pg.wait_for_timeout(200)
        pg.click('.passos [data-p="2"]'); pg.wait_for_timeout(150)   # aba Bônus e benefícios (seções já abertas)
        pg.click('[data-a="clubePlano"]'); pg.wait_for_timeout(200)
        pg.locator('#cpq').fill(''); pg.locator('#cpq').press_sequentially('20000'); pg.locator('#cpv').fill(''); pg.locator('#cpv').press_sequentially('39090')
        pg.locator('#cpd').fill('2026-11'); pg.locator('#cpn').fill('Clube Livelo 20k'); pg.wait_for_timeout(700)
        ok('Upgrade' in folha(pg) and '15/06/2025' in folha(pg), 'mostra upgrade e mantém a data de assinatura')
        pg.screenshot(path=f'{OUT}/05-upgrade.png', full_page=True)
        pg.click('[data-a="clubePlanoSalvar"]'); pg.wait_for_timeout(400)
        k = pg.evaluate("MMStore.db.clubes.find(c=>c.id==='kb1')")
        ok(k['assinado_em'] == '2025-06-15' and k['pts_mes'] == 20000 and abs(k['valor_mes'] - 390.9) < 0.001, 'clube com plano novo e assinatura igual')
        movs = pg.evaluate("MMStore.db.movimentos.filter(m=>m.id.indexOf('clb_kb1_')===0).sort((a,b)=>a.data<b.data?-1:1).map(m=>m.pontos)")
        ok(movs[:2] == [10000, 20000] and all(x == 20000 for x in movs[1:]), 'outubro com 10.000 e novembro corrigido para 20.000 (%s)' % movs)
        ok('upgrade em nov/2026' in txt(pg), 'lista mostra o upgrade')
        pg.click('[data-a="clubeEditar"][data-id="kb1"]'); pg.wait_for_timeout(200)
        pg.click('.passos [data-p="2"]'); pg.wait_for_timeout(150)
        ok('Histórico de planos' in folha(pg) or 'HISTÓRICO DE PLANOS' in folha(pg).upper(), 'clube mostra histórico de planos')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)

        # ---- Desktop e recarregar
        pg.set_viewport_size({'width': 1366, 'height': 860}); pg.wait_for_timeout(300)
        ok(pg.locator('.nav button:has-text("Reservas do Gmail")').is_visible(), 'Gmail no menu do computador')
        pg.screenshot(path=f'{OUT}/06-desktop.png')
        pg.reload(); pg.wait_for_selector('.total')
        ok(pg.evaluate("MMStore.db.cartoes[0].foto.length") > 1000, 'foto do cartão continua salva depois de recarregar')
        erros2 = [e for e in erros if 'ERR_FAILED' not in e and 'net::' not in e]
        ok(not erros2, 'sem erros no console: ' + '; '.join(erros2[:3]))
        b.close()
finally:
    srv.terminate()
print('\nFALHAS: %d' % len(falhas))
sys.exit(1 if falhas else 0)
