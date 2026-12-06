# Teste de ponta a ponta da leva 7: metas de viagem, qual cartão usar, backup, acesso de leitura por pessoa.
import subprocess, time, sys, os, shutil, tempfile, json
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.join(AQUI, '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MM_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mm7'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8771', '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
erros, falhas = [], []
def ok(c, msg):
    print(('ok - ' if c else 'FALHOU: ') + msg)
    if not c: falhas.append(msg)
def txt(pg): return pg.locator('main').inner_text()
def etapa(pg, n): pg.click(f'.passos [data-p="{n}"]'); pg.wait_for_timeout(200)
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
        pg.goto('http://localhost:8771/index.html')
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

        # ---- Metas de viagem
        mais('Metas de viagem')
        pg.click('[data-a="metaEditar"] >> nth=0'); pg.wait_for_timeout(200)
        pg.fill('#mtT', 'China 10/2027 executiva'); pg.click('.folha .prog:has-text("Smiles")')
        pg.locator('#mtP').fill('320000'); pg.locator('#mtP').dispatch_event('input'); pg.wait_for_timeout(700)
        f = folha(pg)
        ok('280.000 de 320.000' in f and 'faltam 40.000' in f, 'meta mostra 280.000 de 320.000 (Smiles + Livelo + Esfera da família)')
        pg.click('[data-a="metaSalvar"]'); pg.wait_for_timeout(300)
        m = pg.evaluate("MMStore.db.metas[0]")
        ok(m['pontos'] == 320000 and m['programa_id'] == 'p_smiles', 'meta gravada')
        ok('88%' in txt(pg) and 'faltam 40.000' in txt(pg), 'tela de metas mostra 88% e quanto falta')
        # promoção em vigor fecha a conta
        pg.evaluate("(()=>{ const r=MMStore.db.rotas.find(r=>r.origem_id==='p_livelo'&&r.destino_id==='p_smiles'); MMStore.salvar('rotas',Object.assign({},r,{bonus_atual:50,bonus_ate:'2099-12-31'})); })()")
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(300)
        ok('A promoção em vigor fecha a conta' in txt(pg), 'carteira avisa que a promoção fecha a meta')
        mais('Metas de viagem')
        ok('a promoção em vigor fecha a conta!' in txt(pg), 'meta mostra que a promoção fecha a conta')
        pg.screenshot(path=f'{OUT}/01-metas.png', full_page=True)

        # ---- Virar meta a partir do Planejar viagem
        pg.evaluate("""MMStore.ia = function () { return Promise.resolve({ resumo: 'ok', alternativas: [{ titulo: 'Smiles executiva', classe: 'executiva', programa: 'Smiles', itinerario: ['GRU-DOH'], trecho: 'ida e volta', milhas_por_pessoa: 150000 }] }); }; true""")
        mais('Planejar viagem (IA)'); pg.fill('#vgP', 'Dubai'); pg.click('[data-a="vgBuscar"]'); pg.wait_for_timeout(500)
        pg.click('[data-a="metaDaViagem"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMApp.st.folha") == 'meta' and pg.locator('#mtP').input_value() == '150.000', 'Virar meta abre a meta já preenchida')
        pg.click('[data-a="metaSalvar"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.metas.length") == 2, 'segunda meta criada')

        # ---- Qual cartão usar
        pg.evaluate("""(()=>{ const m=MMStore.db.membros[0].id; MMStore.salvar('cartoes',{id:'k1',nome:'Azul Infinite',banco:'Itaú',membro_id:m,programa_id:'p_azul',pts_por_dolar:2.5,cor:'#0A3D91'});
          MMStore.salvar('cartoes',{id:'k2',nome:'Smiles Platinum',banco:'Bradesco',membro_id:m,programa_id:'p_smiles',pts_por_dolar:1.6,cor:'#F76707'});
          MMStore.salvar('cartoes',{id:'k3',nome:'Débito',banco:'X',membro_id:m}); })()""")
        mais('Qual cartão usar?')
        pg.locator('#qcV').press_sequentially('100000'); pg.wait_for_timeout(700)
        t = txt(pg)
        ok(pg.locator('#qcV').input_value() == '1.000,00', 'valor digitado sem vírgula (1.000,00)')
        ok('+500' in t and '+320' in t and t.index('Azul Infinite') < t.index('Smiles Platinum'), 'Azul Infinite rende 500 pts (R$ 1.000 ÷ 5,00 × 2,5) e vem primeiro')
        ok('Débito' in t and 'Sem “pontos por dólar”' in t, 'avisa cartão sem pontos por dólar')
        pg.screenshot(path=f'{OUT}/02-qualcartao.png', full_page=True)


        # ---- Promoção na reserva de hotel (Black Friday: 4x pelo app)
        pg.click('.nav button:has-text("Mais")'); pg.click('.linha:has-text("Reservas")'); pg.wait_for_timeout(200)
        pg.click('[data-a="reservaEditar"] >> nth=0'); pg.wait_for_timeout(300)
        pg.fill('#rh', 'Novotel Black Friday'); etapa(pg, 1); pg.locator('#rv').press_sequentially('63000'); pg.wait_for_timeout(700)
        etapa(pg, 2)
        ok('250 pts' in folha(pg), 'sem promoção: 250 pts (€100 × 25/10)')
        etapa(pg, 1)
        pg.click('details[data-sanfona="resPromo"] > summary'); pg.wait_for_timeout(100)
        pg.click('[data-a="resPromo"][data-v="mult"]'); pg.wait_for_timeout(200)
        pg.fill('#rpmV', '4'); pg.locator('#rpmV').dispatch_event('input'); pg.fill('#rpmO', 'Black Friday pelo app'); pg.wait_for_timeout(700)
        etapa(pg, 2)
        f = folha(pg)
        ok('1.000 pts' in f and '750 da promoção' in f, 'com 4x: 250 base + 750 da promoção = 1.000 pts')
        pg.screenshot(path=f'{OUT}/04-reserva-promo.png', full_page=True)
        pg.click('[data-a="reservaSalvar"]'); pg.wait_for_timeout(400)
        r = pg.evaluate("MMStore.db.reservas.find(x=>x.hotel==='Novotel Black Friday')")
        ok(r['pts_previstos'] == 1000 and r['promo_tipo'] == 'mult' and r['promo_valor'] == 4 and r['promo_obs'] == 'Black Friday pelo app', 'reserva gravada com a promoção')
        ok('4x pontos' in txt(pg), 'lista mostra "4x pontos"')
        pg.click('section.cartao:has-text("Novotel Black Friday") [data-a="reservaEditar"]'); pg.wait_for_timeout(200)
        etapa(pg, 1)
        pg.click('[data-a="resPromo"][data-v="fixo"]'); pg.wait_for_timeout(150)
        pg.fill('#rpmV', '2000'); pg.locator('#rpmV').dispatch_event('input'); pg.wait_for_timeout(700)
        etapa(pg, 2)
        ok('2.250 pts' in folha(pg), 'pontos a mais: 250 + 2.000 = 2.250')
        pg.click('[data-a="reservaSalvar"]'); pg.wait_for_timeout(400)
        ok(pg.evaluate("MMStore.db.reservas.find(x=>x.hotel==='Novotel Black Friday').pts_previstos") == 2250, 'previsão atualizada para 2.250')


        # ---- Leva 8: novidades e promoções pelos sites (RSS), inclusive em inglês
        pg.evaluate("""window.__chamadas = []; MMStore.ia = function (acao, d) { __chamadas.push({ acao: acao, d: d });
          if (acao === 'noticias_rss') return Promise.resolve({ provedor: 'rss', organizado: true, lidas: 87, fontes: [{ nome: 'Passageiro de Primeira', ok: true }, { nome: 'One Mile at a Time', ok: true }, { nome: 'Mestre das Milhas', ok: false }],
            itens: [{ tipo: 'resgate', titulo: 'Executiva para a Ásia por 60 mil AAdvantage', resumo: 'JAL em executiva.', programas: ['Aadvantage'], data: '2026-12-05', valor_usd: 4500, pontos: 60000, classe: 'executiva', fonte: 'https://omaat.com/aa', fonte_nome: 'One Mile at a Time', idioma: 'en' },
              { tipo: 'transferencia', titulo: 'Livelo → Smiles com 100%', resumo: 'Clube', programas: ['Livelo', 'Smiles'], data: '2026-12-05', validade: '2099-12-08', fonte: 'https://pp.com/a', fonte_nome: 'Passageiro de Primeira', idioma: 'pt' }],
            promocoes: [{ origem: 'Livelo', destino: 'Smiles', bonus_pct: 100, inicio: '2026-12-01', fim: '2099-12-08', condicao: 'Clube', fonte: 'https://pp.com/a' }] });
          return Promise.resolve({ provedor: 'claude', itens: [] }); }; true""")
        mais('Novidades das milhas')
        pg.click('[data-a="notBuscar"]'); pg.wait_for_timeout(500)
        t = txt(pg)
        ok(pg.evaluate("__chamadas[0].acao") == 'noticias_rss', 'Atualizar lê os sites (RSS), sem pesquisa paga')
        ok('EN' in t and 'One Mile at a Time' in t, 'matéria em inglês aparece traduzida com selo EN e a fonte')
        ok('US$ 4.500 (≈ R$ 22.500)' in t and 'cada 1.000 pts vale R$ 375,00' in t, 'converte o preço em dólar e calcula o valor do milheiro (R$ 375)')
        ok('Fontes lidas: 2 de 3' in t and '87 matérias' in t, 'mostra quantas fontes responderam')
        r = pg.evaluate("MMStore.db.rotas.find(r=>r.origem_id==='p_livelo'&&r.destino_id==='p_smiles')")
        ok(r['bonus_atual'] == 100, 'promoção achada nos sites já entra no caminho Livelo → Smiles (Potencial)')
        pg.click('[data-a="notAmpla"]'); pg.wait_for_timeout(400)
        c = pg.evaluate("__chamadas[1]")
        ok(c['acao'] == 'ia_noticias' and c['d']['amplo'] is True, 'Pesquisa ampla usa a IA paga (Claude) quando você pede')
        pg.screenshot(path=f'{OUT}/05-novidades-rss.png', full_page=True)


        # ---- Benefícios do clube (Experiências Absolute do ALL Signature)
        pg.evaluate("MMStore.salvar('clubes',{id:'kall',nome:'ALL Signature',membro_id:MMStore.db.membros[0].id,programa_id:'p_accor',pts_mes:18000,dia:15,inicio:'2026-12-15',assinado_em:'2025-10-10',ativo:true})")
        mais('Clubes'); pg.wait_for_timeout(200)
        pg.click('[data-a="clubeEditar"][data-id="kall"]'); pg.wait_for_timeout(200)
        pg.click('.passos [data-p="2"]'); pg.wait_for_timeout(150)
        pg.click('[data-a="clubeBenPadrao"]'); pg.wait_for_timeout(300)
        f = folha(pg)
        ok('15/02/2026 · nível 1' in f and '15/06/2026 · nível 2' in f and '15/10/2026 · nível 3' in f, 'mostra fev nível 1, jun nível 2 e out nível 3 (no dia do crédito, 15)')
        ok('Próximo: 15/02/2027 · nível 3' in f, 'mostra a próxima liberação')
        pg.click('[data-a="clubeSalvar"]'); pg.wait_for_timeout(300)
        k = pg.evaluate("MMStore.db.clubes.find(c=>c.id==='kall')")
        ok(k['ben_nome'] == 'Experiência Absolute' and k['ben_cada'] == 4 and k['ben_validade'] == 12 and k['ben_niveis'] == 3, 'regra das experiências gravada no clube')
        t = txt(pg)
        ok(t.count('Experiência Absolute · nível') >= 3 and 'vence 15/06/2027' in t, 'lista as 3 experiências disponíveis com o vencimento')
        pg.click('[data-a="benUsar"] >> nth=1'); pg.wait_for_timeout(200)
        ok('níveis 1 ou 2' in folha(pg), 'explica que o nível 2 permite escolher nível 1 ou 2')
        pg.locator('#buD').fill('2099-12-20'); pg.locator('#buD').dispatch_event('change'); pg.locator('.folha h2').click(); pg.wait_for_timeout(200)
        pg.fill('#buO', 'Jantar no Fairmont'); pg.wait_for_timeout(200)
        ok('Dá para desistir sem perder até' in folha(pg), 'mostra até quando dá para desistir')
        pg.click('[data-a="benSalvar"]'); pg.wait_for_timeout(300)
        ok('agendada' in txt(pg) and 'Jantar no Fairmont' in txt(pg), 'experiência fica como agendada')
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(300)
        ok('benefícios do clube para usar' in txt(pg), 'carteira lembra das experiências para usar')
        pg.screenshot(path=f'{OUT}/06-carteira-beneficios.png', full_page=True)

        # ---- Backup
        mais('Backup')
        with pg.expect_download() as d:
            pg.click('[data-a="backupBaixar"]')
        arq = d.value.path(); conteudo = json.load(open(arq))
        ok(d.value.suggested_filename.startswith('MinhasMilhas-backup-') and conteudo['app'] == 'Minhas Milhas' and len(conteudo['dados']['metas']) == 2, 'backup baixado com todas as abas')
        conteudo['dados']['metas'][0]['titulo'] = 'Meta restaurada'
        conteudo['dados']['metas'].append({'id': 'mt_novo', 'titulo': 'Do arquivo', 'programa_id': 'p_smiles', 'pontos': 1000})
        caminho = os.path.join(OUT, 'bk.json'); json.dump(conteudo, open(caminho, 'w'))
        pg.set_input_files('input[data-restaurar]', caminho); pg.wait_for_timeout(400)
        ok('Restaurar?' in txt(pg), 'pergunta antes de restaurar')
        pg.click('[data-a="backupRestaurar"]'); pg.wait_for_timeout(400)
        ok(pg.evaluate("MMStore.db.metas.some(m=>m.titulo==='Meta restaurada') && MMStore.db.metas.some(m=>m.id==='mt_novo')"), 'restaurou do arquivo sem apagar nada')

        # ---- E-mail de acesso na Família
        mais('Família')
        pg.locator('#me_m_mae').fill('mae@exemplo.com'); pg.locator('#me_m_mae').dispatch_event('change'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.membros.find(m=>m.id==='m_mae').email") == 'mae@exemplo.com', 'e-mail de acesso guardado na pessoa')

        # ---- Modo leitura (como o Acácio veria)
        pg.evaluate("MMStore.meta.papel='membro'; MMStore.meta.membroAcesso='m_mae'; MMApp.H.aplicarPapel(); MMApp.render(); true")
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(300)
        t = txt(pg)
        ok('só a sua parte' in t and '30.000' in t, 'pessoa vê só a parte dela (30.000 Esfera)')
        ok(not pg.locator('.chip:has-text("Família")').is_visible() and not pg.locator('.nav .mais').is_visible(), 'sem chips da família e sem botão de lançar')
        antes = pg.evaluate("MMStore.db.metas.length")
        pg.evaluate("MMStore.salvar('metas',{id:'xx',titulo:'não deve',programa_id:'p_smiles',pontos:1})")
        ok(pg.evaluate("MMStore.db.metas.length") == antes, 'em modo leitura nada é gravado')
        pg.screenshot(path=f'{OUT}/03-leitura.png', full_page=True)
        pg.evaluate("MMStore.meta.papel='admin'; MMStore.meta.membroAcesso=''; MMApp.H.aplicarPapel(); MMApp.render(); true")

        # ---- Menu do computador
        pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(300)
        for n in ['Metas de viagem', 'Qual cartão usar?', 'Backup']:
            ok(pg.locator(f'.nav button:visible:has-text("{n}")').count() == 1, 'menu lateral tem ' + n)
        erros2 = [e for e in erros if 'ERR_FAILED' not in e and 'net::' not in e]
        ok(not erros2, 'sem erros no console: ' + '; '.join(erros2[:3]))
        b.close()
finally:
    srv.terminate()
print('\nFALHAS: %d' % len(falhas))
sys.exit(1 if falhas else 0)
