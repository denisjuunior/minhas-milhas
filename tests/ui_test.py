# Teste de ponta a ponta no navegador (modo "só neste aparelho").
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
import shutil, tempfile
ORIG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MM_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mmshots'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
erros = []
falhas = []
def ok(cond, msg):
    if not cond: falhas.append(msg); print('FALHOU:', msg)
    else: print('ok -', msg)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        ctx.route('**/s2/favicons**', lambda r: r.abort())
        ctx.route('**/icons.duckduckgo.com/**', lambda r: r.abort())
        ctx.route('**/icon.horse/**', lambda r: r.abort())
        ctx.route('**/economia.awesomeapi.com.br/**', lambda r: r.abort())
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto('http://localhost:8765/index.html')
        pg.wait_for_selector('text=Experimentar só neste aparelho')
        pg.screenshot(path=f'{OUT}/01-entrada.png')
        pg.click('text=Experimentar só neste aparelho')
        pg.wait_for_selector('text=Cadastrar saldo atual')
        ok(pg.locator('.total .v').inner_text() == '0', 'carteira vazia mostra 0')

        # saldo inicial Livelo · Eu: 98.200, sendo 5.000 vencendo em 02/02/2027
        pg.click('text=Cadastrar saldo atual')
        pg.click('.folha .prog:has-text("Livelo")')
        pg.fill('#saldo', '98200')
        pg.locator('[data-lote="pts"]').first.fill('5000')
        pg.locator('[data-lote="venc"]').first.fill('2027-02-02')
        pg.locator('[data-lote="venc"]').first.dispatch_event('change')
        pg.wait_for_timeout(600)
        pg.click('.folha .sw')  # clube ativo
        pg.screenshot(path=f'{OUT}/02-saldo-inicial.png', full_page=True)
        pg.click('text=Salvar saldo')
        pg.wait_for_selector('.toast')
        ok(pg.locator('.total .v').inner_text() == '98.200', 'saldo inicial entrou: 98.200')

        # saldo da Mãe na Livelo sem clube: 12.400
        pg.click('text=+ Saldo de outro programa')
        pg.click('.folha .chip:has-text("Mãe")')
        pg.click('.folha .prog:has-text("Livelo")')
        pg.fill('#saldo', '12400')
        pg.wait_for_timeout(600)
        pg.click('text=Salvar saldo')
        pg.wait_for_timeout(300)
        ok(pg.locator('.total .v').inner_text() == '110.600', 'família soma 110.600')

        # lançar 2.000 digitando no campo
        pg.click('.nav .mais')
        pg.wait_for_selector('.folha h2:has-text("Lançar pontos")')
        pg.click('.folha .chip:has-text("Eu")')
        if not pg.locator('.folha .prog:has-text("Esfera")').count(): pg.click('[data-a="verTodosProgs"]')
        pg.click('.folha .prog:has-text("Esfera")')
        pg.fill('#qtd', '2000'); pg.wait_for_timeout(150)   # leva 9.20: sem teclado na tela, digita direto
        pg.click('.mais-opcoes summary'); pg.wait_for_timeout(150)
        txt = pg.locator('#btnLancar').inner_text()
        ok('2.000 pts em Esfera' in txt, 'botão mostra "Lançar 2.000 pts em Esfera"')
        regra = pg.locator('.folha .regra').inner_text()
        ok('24 meses (padrão)' in regra, 'regra padrão de 24 meses aparece')
        pg.screenshot(path=f'{OUT}/03-lancar.png', full_page=True)
        pg.click('#btnLancar')
        pg.wait_for_timeout(300)
        ok(pg.locator('.total .v').inner_text() == '112.600', 'depois do lançamento: 112.600')
        pg.screenshot(path=f'{OUT}/04-carteira.png', full_page=True)

        # detalhe Livelo
        # tocar no saldo abre o extrato; o lápis abre os ajustes do programa (leva 9.5)
        pg.click('.linha-prog:has-text("Livelo") .linha-abrir')
        pg.wait_for_selector('h1:has-text("Extrato")')
        ok(pg.locator('#exp').input_value() == 'p_livelo', 'tocar no Livelo da carteira abre o extrato do Livelo')
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(200)
        pg.click('.linha-prog:has-text("Livelo") .lapis')
        pg.wait_for_selector('h1:has-text("Livelo")')
        corpo = pg.locator('main').inner_text()
        ok('não vence · clube' in corpo, 'Eu com clube: não vence')
        pg.screenshot(path=f'{OUT}/05-programa.png', full_page=True)
        # desligar clube do Eu -> lote de 5.000 passa a vencer 02/02/2027
        pg.locator('.cartao').first.locator('.sw').click()
        pg.wait_for_timeout(300)
        ok('02/02/2027' in pg.locator('main').inner_text(), 'sem clube, 5.000 vencem em 02/02/2027')
        # excluir o lançamento mais recente com confirmação
        n_antes = pg.locator('[data-a="excluirMov"]').count()
        pg.locator('[data-a="excluirMov"]').first.click()
        pg.locator('[data-a="excluirMov"]').first.click()
        pg.wait_for_timeout(300)
        ok(pg.locator('[data-a="excluirMov"]').count() == n_antes - 1, 'exclusão com toque duplo')
        pg.go_back(); pg.wait_for_timeout(300)

        # vencimentos
        pg.click('.nav button:has-text("Mais")'); pg.click('.linha:has-text("Vencimentos")')
        pg.wait_for_selector('h1:has-text("Vencimentos")')
        pg.click('text=Todos')
        ok(pg.locator('.linha').count() >= 1, 'lista de vencimentos tem itens')
        pg.screenshot(path=f'{OUT}/06-vencimentos.png', full_page=True)

        # programa novo
        pg.click('.nav button:has-text("Mais")'); pg.click('.linha:has-text("Programas e regras")')
        pg.click('text=+ Novo')
        pg.fill('#pn', 'Marriott Bonvoy'); pg.fill('#pc', 'bv')
        pg.click('text=Prazo próprio')
        pg.fill('#rm', '24'); pg.locator('#rm').dispatch_event('change')
        pg.click('.folha [data-v="regra_renova"]')
        pg.screenshot(path=f'{OUT}/07-programa-novo.png', full_page=True)
        pg.click('.folha >> text=Salvar')
        pg.wait_for_timeout(300)
        ok('Marriott Bonvoy' in pg.locator('main').inner_text(), 'programa novo aparece na lista')

        # mais: padrão de meses
        pg.click('.nav button:has-text("Mais")')
        pg.click('[aria-label="Mais meses"]')
        ok('25 m' in pg.locator('main').inner_text(), 'padrão vai para 25 meses')
        pg.click('[aria-label="Menos meses"]')
        pg.screenshot(path=f'{OUT}/08-mais.png', full_page=True)

        # persistência: recarrega e continua lá
        pg.reload(); pg.wait_for_selector('.total')
        ok(pg.locator('.total .v').inner_text() == '100.200', 'dados continuam depois de recarregar (IndexedDB) — 112.600 menos os 12.400 excluídos')

        # desktop
        pg.set_viewport_size({'width': 1366, 'height': 860})
        pg.wait_for_timeout(300)
        pg.screenshot(path=f'{OUT}/09-desktop.png')
        pg.click('.nav .mais'); pg.wait_for_timeout(300)
        pg.screenshot(path=f'{OUT}/10-desktop-lancar.png')
        b.close()
finally:
    srv.terminate()
reais = [e for e in erros if 'fonts.g' not in e and 'ERR_FAILED' not in e]
ok(not reais, 'sem erros no console: ' + ' | '.join(reais[:5]))
print('\nFALHAS:', len(falhas))
sys.exit(1 if falhas else 0)
