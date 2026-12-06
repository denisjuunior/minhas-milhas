# Teste de ponta a ponta da leva 9: menu lateral, e-mail da família, planos de viagem guardados e acompanhados, assentos com milhas.
import subprocess, time, sys, os, shutil, tempfile, json
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.join(AQUI, '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MM_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mm9'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8773', '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
erros, falhas = [], []
def ok(c, msg):
    print(('ok - ' if c else 'FALHOU: ') + msg)
    if not c: falhas.append(msg)
def txt(pg): return pg.locator('main').inner_text()
def folha(pg): return pg.locator('.folha').inner_text()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR', timezone_id='America/Sao_Paulo', accept_downloads=True)
        for pat in ['**/fonts.g*/**', '**/s2/favicons**', '**/icons.duckduckgo.com/**', '**/icon.horse/**']: ctx.route(pat, lambda r: r.abort())
        ctx.route('**/economia.awesomeapi.com.br/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body='{"EURBRL":{"bid":"6.30"},"USDBRL":{"bid":"5.00"}}'))
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto('http://localhost:8773/index.html')
        pg.click('text=Experimentar só neste aparelho')
        pg.wait_for_selector('.total'); pg.wait_for_timeout(900)
        def mais(nome): pg.click('.nav button:has-text("Mais")'); pg.click(f'.linha:has-text("{nome}")'); pg.wait_for_timeout(250)
        def saldo(prog, valor, membro='Eu'):
            pg.click('.nav button:has-text("Carteira")'); pg.click('[data-a="inicial"] >> nth=0')
            pg.click(f'.folha .chip:has-text("{membro}")')
            if not pg.locator(f'.folha .prog:has-text("{prog}")').count(): pg.click('[data-a="verTodosProgs"]')
            pg.click(f'.folha .prog:has-text("{prog}")')
            pg.fill('#saldo', valor); pg.wait_for_timeout(600); pg.click('text=Salvar saldo'); pg.wait_for_timeout(300)
        saldo('Smiles', '100000'); saldo('Livelo', '150000'); saldo('Esfera', '30000', 'Mãe')

        def ir(t): pg.evaluate(f"history.pushState({{tela:'{t}'}},''); MMApp.A.ir({{t:'{t}'}}); true"); pg.wait_for_timeout(250)

        # ---- E-mail da família não some quando a tela redesenha
        ir('membros')
        pg.click('#me_m_mae'); pg.keyboard.type('mae@exe')
        pg.evaluate("MMApp.render(); true"); pg.wait_for_timeout(100)
        pg.keyboard.type('mplo.com')
        ok(pg.locator('#me_m_mae').input_value() == 'mae@exemplo.com', 'e-mail digitado continua no campo depois de a tela redesenhar')
        pg.locator('#me_m_mae').dispatch_event('change'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MMStore.db.membros.find(m=>m.id==='m_mae').email") == 'mae@exemplo.com', 'e-mail gravado')

        # ---- Planejar viagem: o plano fica guardado
        pg.evaluate("""window._ias=[]; MMStore.ia = function (a, d) { window._ias.push({a:a,d:d});
          if (a === 'ia_viagem') return Promise.resolve({ resumo: 'Qatar é o melhor caminho', provedor: 'claude', guardado: true,
            alternativas: [{ titulo: 'Qatar executiva', classe: 'executiva', programa: 'Smiles', milhas_por_pessoa: 90000, trecho: 'ida e volta', itinerario: ['GRU-DOH','DOH-PEK'] }],
            plano: { id: d.id, pedido: d.pedido, origem: d.origem, quando: '', pessoas: 1, classes: 'executiva', data: '2026-12-06', acompanhar: true, palavras: 'China, Pequim', iata_origem: 'GRU', iata_destino: 'PEK', cabine: 'executiva', milhas_max: '' } });
          return Promise.reject(Object.assign(new Error('?'), {codigo:'x'})); }; true""")
        ir('viagens')
        pg.fill('#vgP', 'China em outubro de 2027'); pg.click('[data-a="vgBuscar"]'); pg.wait_for_timeout(400)
        planos = pg.evaluate("MMStore.db.planos.filter(p=>!p.excluido)")
        ok(len(planos) == 1 and planos[0]['iata_destino'] == 'PEK' and 'alternativas' in planos[0]['resultado'], 'plano guardado na tabela de planos (com rota e resultado)')
        ok(pg.evaluate("window._ias[0].d.id") == planos[0]['id'], 'o app manda o id para o servidor guardar o mesmo plano')
        ok(pg.evaluate("localStorage.getItem('mm_vg_pendente')") is None, 'nada pendente depois que chegou')
        ok('Acompanhar esta viagem' in txt(pg) and pg.locator('[data-a="planoAcompanhar"].on').count() == 1, 'plano já vem acompanhado')

        # palavras e oportunidades
        pg.evaluate("""MMStore.salvar('config',{id:'noticias_ia',valor:JSON.stringify({data:'2026-12-06',itens:[{titulo:'Executiva para Pequim com 70 mil milhas',resumo:'Smiles',data:new Date().toISOString().slice(0,10),tipo:'resgate'},{titulo:'Lisboa barata',data:new Date().toISOString().slice(0,10)}]})});
          MMStore.salvar('promocoes',{id:'pr1',origem:'Livelo',destino:'Smiles',destino_id:'p_smiles',bonus_pct:80,fim:'2099-12-31'}); MMApp.render(); true""")
        pg.wait_for_timeout(200)
        t = txt(pg)
        ok('2 oportunidade(s) agora' in t and 'Executiva para Pequim' in t and '+80%' in t and 'Lisboa barata' not in t, 'mostra notícia e promoção que combinam com o plano')
        pid = planos[0]['id']
        pg.fill(f'#plw_{pid}', 'China, Pequim, Lisboa'); pg.locator(f'#plw_{pid}').dispatch_event('change'); pg.wait_for_timeout(200)
        ok(pg.evaluate(f"MMStore.db.planos.find(p=>p.id==='{pid}').palavras") == 'China, Pequim, Lisboa', 'palavras do plano gravadas')
        pg.evaluate("MMApp.render(); true"); pg.wait_for_timeout(150)
        ok('Lisboa barata' in txt(pg), 'nova palavra já traz a notícia')
        pg.click(f'details[data-sanfona="plRota_{pid}"] > summary'); pg.wait_for_timeout(100)
        pg.fill(f'#plm_{pid}', '100000'); pg.locator(f'#plm_{pid}').dispatch_event('change'); pg.wait_for_timeout(200)
        ok(pg.evaluate(f"MMStore.db.planos.find(p=>p.id==='{pid}').milhas_max") == 100000, 'limite de milhas para avisar gravado')
        pg.screenshot(path=f'{OUT}/01-plano.png', full_page=True)
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(250)
        ok('Oportunidade para' in txt(pg) and 'China em outubro' in txt(pg), 'Carteira avisa a oportunidade da viagem')

        # falha de conexão: não perde e avisa para não pedir de novo
        pg.evaluate("""MMStore.ia = function () { return Promise.reject(new Error('Failed to fetch')); }; MMStore.sync = function(){ return Promise.resolve(); }; true""")
        ir('viagens')
        pg.fill('#vgP', 'Japão em abril'); pg.click('[data-a="vgBuscar"]'); pg.wait_for_timeout(400)
        ok(pg.evaluate("localStorage.getItem('mm_vg_pendente')") is not None and 'Pesquisa enviada há' in txt(pg), 'conexão caiu: avisa que a pesquisa foi enviada e o plano pode chegar sozinho')
        pg.click('[data-a="vgBuscar"]'); pg.wait_for_timeout(200)
        ok('Toque em Pesquisar de novo' in txt(pg) or 'Toque em ' in txt(pg), 'pede confirmação antes de mandar outra consulta paga')
        pend = pg.evaluate("JSON.parse(localStorage.getItem('mm_vg_pendente')).id")
        pg.evaluate(f"""MMStore.salvar('planos',{{id:'{pend}',pedido:'Japão em abril',data:'2026-12-06',classes:'executiva',acompanhar:true,resultado:JSON.stringify({{alternativas:[{{programa:'Smiles',classe:'executiva',milhas_por_pessoa:80000}}]}})}}); true""")
        pg.evaluate("MMApp.render(); true"); pg.wait_for_timeout(200)
        ok(pg.evaluate("localStorage.getItem('mm_vg_pendente')") is None and 'Japão em abril' in txt(pg), 'quando o plano chega, o aviso some e o plano aparece')

        # histórico das consultas pagas
        pg.evaluate("""MMApp.st.iaUso={claude:{usado:3,limite:150,ativo:true},seats:false,log:[{em:new Date().toISOString(),acao:'ia_viagem',provedor:'claude',ok:false,msg:'A resposta do Claude veio cortada (grande demais).'},{em:new Date().toISOString(),acao:'ia_viagem',provedor:'claude',ok:true,msg:''}]}; MMApp.render(); true""")
        pg.click('details[data-sanfona="iaUso"] > summary'); pg.wait_for_timeout(150)
        t = txt(pg)
        ok('Claude: 3 de 150 no mês' in t and 'não deu certo' in t and 'cortada' in t, 'mostra quantas consultas pagas e as que falharam')

        # ---- Assentos com milhas
        pg.evaluate("""MMStore.ia = function (a, d) { window._aw = d; if (a === 'award_busca') return Promise.resolve({ origem: 'GRU', destino: 'PEK', itens: [
            { data: '2027-10-05', programa: 'Smiles', fonte: 'smiles', cabine: 'executiva', milhas: 85000, assentos: 2, direto: false, cias: 'QR', origem: 'GRU', destino: 'PEK' },
            { data: '2027-10-09', programa: 'Smiles', fonte: 'smiles', cabine: 'executiva', milhas: 120000, assentos: 1, origem: 'GRU', destino: 'PEK' } ] });
          return Promise.reject(new Error('?')); }; true""")
        ir('award')
        ok('Ligar a busca automática' in txt(pg), 'sem chave: explica como ligar o seats.aero')
        pg.fill('#awD', 'pek'); pg.click('[data-a="awBuscar"]'); pg.wait_for_timeout(300)
        d = pg.evaluate("window._aw")
        ok(d['origem'] == 'GRU' and d['destino'] == 'PEK' and d['cabines'] == ['executiva'], 'manda aeroportos e classe para a busca')
        t = txt(pg)
        ok('Melhor preço por programa' in t and '85.000' in t and 'dá com o saldo' in t and 'dá transferindo' in t, 'mostra o melhor preço e se dá para emitir')
        pg.screenshot(path=f'{OUT}/02-assentos.png', full_page=True)
        pg.evaluate("MMStore.ia = function(){ return Promise.reject(Object.assign(new Error('Busca de assentos ainda não ligada'),{codigo:'sem_seats'})); }; MMApp.st.iaUso=null; MMApp.render(); true")
        pg.click('[data-a="awBuscar"]'); pg.wait_for_timeout(300)
        ok('Ligar a busca automática' in txt(pg), 'erro sem_seats mostra a ajuda')

        # ---- Menu lateral no computador: grupos que abrem e fecham
        pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(300)
        ok(pg.locator('.nav .nav-grupo').count() == 4, 'menu lateral em 4 grupos')
        h = pg.locator('.nav button:has-text("Compras bonificadas")').bounding_box()['height']
        ok(h <= 44, 'nomes do menu numa linha só (altura %d)' % h)
        ok(pg.locator('.nav button:visible:has-text("Assentos com milhas")').count() == 1, 'menu tem Assentos com milhas')
        pg.click('.nav-sec[data-g="ganhar"]'); pg.wait_for_timeout(150)
        ok(pg.locator('.nav button:visible:has-text("Clubes")').count() == 0 and pg.locator('.nav-grupo.fechado').count() == 1, 'fechar o grupo esconde os itens')
        pg.reload(); pg.wait_for_selector('.total'); pg.wait_for_timeout(600)
        ok(pg.locator('.nav-grupo.fechado').count() == 1, 'o app lembra o grupo fechado')
        pg.screenshot(path=f'{OUT}/03-menu.png')
        pg.click('.nav-sec[data-g="ganhar"]'); pg.wait_for_timeout(150)
        ok(pg.locator('.nav button:visible:has-text("Clubes")').count() == 1, 'abrir de novo mostra os itens')

        erros2 = [e for e in erros if 'ERR_FAILED' not in e and 'net::' not in e]
        ok(not erros2, 'sem erros no console: ' + '; '.join(erros2[:3]))
        b.close()
finally:
    srv.terminate()
print('\nFALHAS: %d' % len(falhas))
sys.exit(1 if falhas else 0)
