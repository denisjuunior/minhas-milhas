# Teste de ponta a ponta da leva 8.2: salas próprias do cartão e busca de aeroportos com IA.
import subprocess, time, sys, os, shutil, tempfile, json
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.join(AQUI, '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MM_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mm8'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8772', '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
erros, falhas = [], []
def etapa(pg, n): pg.click(f'.passos [data-p="{n}"]'); pg.wait_for_timeout(200)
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
        pg.goto('http://localhost:8772/index.html')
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

        # ---- Cartão com sala própria (Amex Platinum → Centurion) + Priority Pass
        mais('Cartões'); pg.click('text=+ Novo'); pg.wait_for_timeout(200)
        pg.fill('#cn', 'Amex Platinum'); pg.fill('#cb', 'Bradesco')
        etapa(pg, 2)
        ok('SALAS PRÓPRIAS E AEROPORTOS' in folha(pg).upper(), 'cartão tem a seção Salas próprias e aeroportos')
        pg.click('details[data-sanfona="cartaoVip"] > summary'); pg.wait_for_timeout(100)
        pg.click('[data-a="cartaoVipProg"][data-v="Priority Pass"]'); pg.wait_for_timeout(200)
        pg.click('details[data-sanfona="cartaoSalas"] > summary'); pg.wait_for_timeout(100)
        pg.click('[data-a="cartaoSalaPropria"][data-v="The Centurion Lounge (Amex)"]'); pg.wait_for_timeout(200)
        ok(pg.locator('[data-extra="0"][data-k="acessos"]').count() == 1, 'sala própria escolhida mostra campo de acessos')
        pg.click('[data-a="cartaoSalaPropria"][data-v="__outro"]'); pg.wait_for_timeout(150)
        pg.fill('[data-salanova]', 'Sala VIP Bradesco'); pg.click('[data-a="cartaoSalaOutra"]'); pg.wait_for_timeout(200)
        pg.locator('[data-extra="1"][data-k="acessos"]').fill('4'); pg.locator('[data-extra="1"][data-k="acessos"]').dispatch_event('input')
        # IA (simulada) pesquisa onde usar
        pg.evaluate("""window._iaPedido=null; MMStore.ia = function (a, d) { window._iaPedido={a:a,d:d}; return Promise.resolve({ resumo: 'Centurion ilimitada para o titular; Priority Pass ilimitado.', provedor: 'claude', data: '2026-12-06',
          beneficios: [{nome:'The Centurion Lounge (Amex)', acessos_ano:'', acompanhantes:'2'}, {nome:'Salas VIP LATAM', acessos_ano: 2, acompanhantes:'0'}],
          salas: [{beneficio:'The Centurion Lounge (Amex)', aeroporto:'GRU', cidade:'Guarulhos', pais:'Brasil', sala:'The Centurion Lounge', terminal:'T3', observacao:''},
                  {beneficio:'Priority Pass', aeroporto:'LIS', cidade:'Lisboa', pais:'Portugal', sala:'ANA Lounge', terminal:'T1', observacao:''},
                  {beneficio:'The Centurion Lounge (Amex)', aeroporto:'JFK', cidade:'Nova York', pais:'Estados Unidos', sala:'The Centurion Lounge', terminal:'T4', observacao:'até 2 convidados'}],
          fontes: ['https://www.americanexpress.com/br/'] }); }; true""")
        pg.click('[data-a="cartaoSalasIA"]'); pg.wait_for_timeout(400)
        pedido = pg.evaluate("window._iaPedido")
        ok(pedido['a'] == 'ia_salas' and pedido['d']['cartao'] == 'Amex Platinum' and pedido['d']['amplo'] is True, 'pede ia_salas (consulta ampla) com o nome do cartão')
        ok(any('Priority Pass' in x for x in pedido['d']['acessos']) and any('Centurion' in x for x in pedido['d']['acessos']), 'manda para a IA os acessos que já conhece')
        f = folha(pg)
        f = f.upper()
        ok('GRU' in f and 'LIS' in f and 'JFK' in f and 'BRASIL' in f, 'lista os aeroportos por país')
        ok(f.index('BRASIL') < f.index('PORTUGAL'), 'Brasil aparece primeiro')
        ok(pg.locator('[data-a="cartaoSalaSugerida"]:has-text("Salas VIP LATAM")').count() == 1, 'sugere incluir benefício achado (LATAM)')
        ok(pg.locator('[data-a="cartaoSalaSugerida"]:has-text("Centurion")').count() == 0, 'não sugere o que já está marcado')
        pg.locator('details[data-sanfona="cartaoSalas"]').screenshot(path=f'{OUT}/01-cartao-salas.png')
        pg.click('[data-a="cartaoSalaSugerida"]:has-text("Salas VIP LATAM")'); pg.wait_for_timeout(200)
        pg.click('[data-a="cartaoSalvar"]'); pg.wait_for_timeout(300)
        c = pg.evaluate("MMStore.db.cartoes.find(c=>c.nome==='Amex Platinum')")
        ex = json.loads(c['vip_extras'])
        ok([x['nome'] for x in ex] == ['The Centurion Lounge (Amex)', 'Sala VIP Bradesco', 'Salas VIP LATAM'], 'salas próprias gravadas no cartão')
        ok(ex[1]['acessos'] == 4 and ex[2]['acessos'] == 2 and ex[0]['acessos'] == '', 'acessos por sala gravados (vazio = ilimitado)')
        ok(len(json.loads(c['vip_salas'])['salas']) == 3, 'resultado da IA guardado no cartão')
        vips = pg.evaluate("MMStore.db.vip.filter(v=>!v.excluido && v.cartao_id==='%s')" % c['id'])
        ok(len(vips) == 4 and sorted(v.get('cartao_item') or '' for v in vips) == ['', 'Sala VIP Bradesco', 'Salas VIP LATAM', 'The Centurion Lounge (Amex)'], 'cria um item na Sala VIP por sala (programa + 3 próprias)')

        # ---- Tela Sala VIP
        pg.click('.nav button:has-text("Mais")'); pg.click('.linha:has-text("Sala VIP")'); pg.wait_for_timeout(300)
        t = txt(pg)
        ok(all(pg.locator('.vip-sala', has_text=n).count() == 1 and 'Amex Platinum' in pg.locator('.vip-sala', has_text=n).inner_text() for n in ('The Centurion Lounge (Amex)', 'Priority Pass')), 'salas próprias e programa aparecem na Sala VIP')
        ok('Onde usar seus cartões' in t and 'Amex Platinum · 3 aeroporto(s)' in t, 'Sala VIP mostra onde usar cada cartão')
        pg.click('details[data-sanfona^="vipOnde_"] > summary'); pg.wait_for_timeout(150)
        pg.fill('[data-salafiltro^="filtroSalas_"]', 'lisboa') if pg.locator('[data-salafiltro^="filtroSalas_"]').count() else None
        ok('ANA Lounge' in txt(pg), 'lista as salas por aeroporto na tela Sala VIP')
        pg.screenshot(path=f'{OUT}/02-salavip.png', full_page=True)
        # editar um item de sala própria pela Sala VIP mantém o vínculo
        vb = [v for v in vips if v.get('cartao_item') == 'Sala VIP Bradesco'][0]
        pg.click(f'[data-a="vipEditar"][data-id="{vb["id"]}"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="vipSalvar"]'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MMStore.db.vip.find(v=>v.id==='%s').cartao_item" % vb['id']) == 'Sala VIP Bradesco', 'editar pela Sala VIP mantém o vínculo com o cartão')

        # ---- Tirar uma sala própria e excluir o cartão
        mais('Cartões'); pg.click('button[data-a="cartaoEditar"]:has-text("Amex Platinum")'); pg.wait_for_timeout(200)
        etapa(pg, 2)
        pg.click('details[data-sanfona="cartaoSalas"] > summary') if not pg.locator('details[data-sanfona="cartaoSalas"][open]').count() else None
        pg.click('[data-a="cartaoSalaTirar"][data-i="1"]'); pg.wait_for_timeout(150)
        pg.click('[data-a="cartaoSalvar"]'); pg.wait_for_timeout(300)
        vivos = pg.evaluate("MMStore.db.vip.filter(v=>!v.excluido && v.cartao_id==='%s').map(v=>v.cartao_item||'')" % c['id'])
        ok(sorted(vivos) == ['', 'Salas VIP LATAM', 'The Centurion Lounge (Amex)'], 'tirar a sala própria remove o item da Sala VIP')
        ok(json.loads(pg.evaluate("MMStore.db.cartoes.find(c=>c.nome==='Amex Platinum').vip_salas"))['salas'][0]['aeroporto'] == 'GRU', 'resultado da IA continua no cartão depois de salvar de novo')
        pg.click('button[data-a="cartaoEditar"]:has-text("Amex Platinum")'); pg.wait_for_timeout(200)
        pg.click('[data-a="cartaoExcluir"]'); pg.click('[data-a="cartaoExcluir"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.vip.filter(v=>!v.excluido && v.cartao_id==='%s').length" % c['id']) == 0, 'excluir o cartão remove todas as salas dele')

        # ---- Erro da IA não trava
        mais('Cartões'); pg.click('text=+ Novo'); pg.wait_for_timeout(200)
        pg.fill('#cn', 'LATAM Pass Black')
        etapa(pg, 2)
        pg.evaluate("MMStore.ia = function(){ var e=new Error('Limite da IA'); e.codigo='ia_limite'; return Promise.reject(e); }; true")
        pg.click('details[data-sanfona="cartaoSalas"] > summary') if not pg.locator('details[data-sanfona="cartaoSalas"][open]').count() else None
        pg.click('[data-a="cartaoSalasIA"]'); pg.wait_for_timeout(300)
        ok(pg.locator('[data-a="cartaoSalasIA"]:not([disabled])').count() == 1, 'falha da IA libera o botão de novo')

        # ---- Stix: vence tudo em 01/09 todo ano + número no programa
        pg.evaluate("""MMStore.salvar('programas',{id:'p_stix',codigo:'ST',nome:'Stix',tipo:'outro',cor:'#0CA678',ordem:20});
          MMStore.salvar('contas',{id:'c_stix',membro_id:MMStore.db.membros[0].id,programa_id:'p_stix'});
          MMStore.salvar('movimentos',{id:'mv_stix',conta_id:'c_stix',data:'2026-10-10',tipo:'credito',pontos:5000,origem:'outro'});
          MMApp.H.fecharFolha(); true""")
        pg.wait_for_timeout(300)
        pg.evaluate("history.pushState({tela:'programa',param:'p_stix'},''); MMApp.st.tela='programa'; MMApp.st.param='p_stix'; MMApp.render(); true"); pg.wait_for_timeout(200)
        pg.click('[data-a="editarPrograma"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="progDataFixa"]'); pg.wait_for_timeout(150)
        pg.locator('#pdf').press_sequentially('0109'); pg.wait_for_timeout(150)
        ok(pg.locator('#pdf').input_value() == '01/09', 'campo do dia/mês coloca a barra sozinho')
        ok('Gaste até 31/08/' in folha(pg), 'mostra até quando gastar')
        pg.click('[data-a="salvarPrograma"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.programas.find(p=>p.id==='p_stix').regra_data_fixa") == '09-01', 'data fixa gravada no programa (09-01)')
        t = txt(pg)
        ok('todo o saldo vence todo ano em 01/09' in t.lower() and 'vence 31/08/2027' in t, 'tela do programa mostra a regra e o lote vencendo 31/08/2027')
        pg.fill('#nf_c_stix', '000123456789'); pg.locator('#nf_c_stix').dispatch_event('change'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.contas.find(c=>c.id==='c_stix').numero") == '000123456789', 'número no programa gravado (com zeros à esquerda)')
        ok(pg.locator('[data-a="copiarNumero"]').count() == 1, 'botão de copiar o número')
        pg.screenshot(path=f'{OUT}/03-stix.png', full_page=True)
        pg.click('[data-a="editarPrograma"]'); pg.wait_for_timeout(200)
        ok(pg.locator('#pdf').input_value() == '01/09', 'ao editar, a data fixa vem preenchida')
        pg.click('[data-a="progDataFixa"]'); pg.wait_for_timeout(100); pg.click('[data-a="salvarPrograma"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.programas.find(p=>p.id==='p_stix').regra_data_fixa") == '', 'desligar tira a data fixa')

        erros2 = [e for e in erros if 'ERR_FAILED' not in e and 'net::' not in e]
        ok(not erros2, 'sem erros no console: ' + '; '.join(erros2[:3]))
        b.close()
finally:
    srv.terminate()
print('\nFALHAS: %d' % len(falhas))
sys.exit(1 if falhas else 0)
