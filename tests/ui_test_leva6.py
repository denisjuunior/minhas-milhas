# Teste de ponta a ponta da leva 6: regra de prazo por loja, reclamação pronta, crédito a menor,
# máscara de valor estilo banco e logo dançando quando o app está ocupado.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.join(AQUI, '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MM_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mm6'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8770', '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR', timezone_id='America/Sao_Paulo')
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='http://localhost:8770')
        for pat in ['**/fonts.g*/**', '**/s2/favicons**', '**/icons.duckduckgo.com/**', '**/icon.horse/**', '**/economia.awesomeapi.com.br/**']: ctx.route(pat, lambda r: r.abort())
        ctx.route('**/economia.awesomeapi.com.br/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'},
            body='{"EURBRL":{"bid":"6.30"},"USDBRL":{"bid":"5.40"},"CAD-BRL":{},"CADBRL":{"bid":"3.90"},"GBPBRL":{"bid":"7.10"}}'))
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto('http://localhost:8770/index.html')
        pg.click('text=Experimentar só neste aparelho')
        pg.wait_for_selector('.total')
        def mais(nome): pg.click('.nav button:has-text("Mais")'); pg.click(f'.linha:has-text("{nome}")'); pg.wait_for_timeout(200)
        def data(sel, v): pg.locator(sel).fill(v); pg.locator(sel).dispatch_event('change'); pg.locator('.folha h2').click(); pg.wait_for_timeout(200)

        # ---- Logo dançando: grande só na abertura; depois, discreto no indicador de sincronização
        ok(pg.evaluate("window.__mmAbertura === true"), 'logo grande aparece enquanto o app abre')
        pg.wait_for_timeout(900)
        ok(not pg.locator('#ocupado.on').count(), 'depois de aberto, o logo grande some')
        pg.evaluate("window.__fim = null; void MMApp.H.ocupado('Lendo com IA…', new Promise(r=>{ window.__fim = r; }))")
        pg.wait_for_timeout(500)
        ok(not pg.locator('#ocupado.on').count(), 'trabalho depois de aberto não mostra o logo grande')
        ok(pg.locator('.sync .logo-danca').count() >= 1 and 'Lendo com IA' in pg.locator('.sync').first.inner_text(), 'mostra o logo pequeno dançando no indicador "Sincronizado"')
        anim = pg.evaluate("getComputedStyle(document.querySelector('.sync .logo-danca i')).animationName")
        ok(anim == 'mm-eq', 'as barras sobem e descem (%s)' % anim)
        pg.screenshot(path=f'{OUT}/01-ocupado.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 120})
        pg.evaluate("window.__fim()"); pg.wait_for_timeout(500)
        ok(pg.locator('.sync .logo-danca').count() == 0, 'quando termina, volta ao normal')

        # ---- Compra na Centauro: prazo depois da entrega
        mais('Compras bonificadas'); pg.click('[data-a="compraEditar"] >> nth=0'); pg.wait_for_timeout(200)
        pg.fill('#cl', 'Centauro')
        pg.locator('#cv').press_sequentially('50000'); pg.wait_for_timeout(100)
        ok(pg.locator('#cv').input_value() == '500,00', 'valor sem digitar vírgula: 50000 → 500,00')
        pg.locator('#cp').fill('6'); pg.locator('#cp').dispatch_event('input')
        pg.fill('#cpe', 'CT-778899')
        data('#cd', '2026-10-01')
        pg.locator('#cdc').fill('30'); pg.locator('#cdc').dispatch_event('input'); pg.wait_for_timeout(700)
        ok('Deixe a entrega vazia' in folha(pg), 'sem entrega ainda, explica que é só marcar depois')
        pg.screenshot(path=f'{OUT}/02-compra-centauro.png', full_page=True)
        pg.click('[data-a="compraSalvar"]'); pg.wait_for_timeout(300)
        c = pg.evaluate("MMStore.db.compras[0]")
        ok(c['dias_credito'] == 30 and c['data_entrega'] == '' and c['pedido'] == 'CT-778899' and c['valor'] == 500, 'compra gravada com 30 dias após a entrega')
        ok('aguardando entrega' in txt(pg), 'fica "aguardando entrega"')
        pg.click('[data-a="compraEntregue"]'); pg.wait_for_timeout(200)
        pg.locator('#cee').fill('2026-10-05'); pg.locator('#cee').dispatch_event('change'); pg.locator('.folha h2').click(); pg.wait_for_timeout(300)
        ok('04/11/2026' in folha(pg), 'entrega 05/10 + 30 dias = pontos até 04/11/2026')
        pg.click('[data-a="compraEntregaSalvar"]'); pg.wait_for_timeout(300)
        ok('prazo passou' in txt(pg) and 'Reclamação pronta' in txt(pg), 'passou do prazo: oferece reclamação pronta')

        # ---- Reclamação pronta
        pg.click('[data-a="compraReclamar"]'); pg.wait_for_timeout(200)
        t = pg.locator('#rcT').input_value()
        ok('Centauro' in t and 'CT-778899' in t and '3.000' in t and '04/11/2026' in t and '30 dias após a entrega' in t, 'texto traz loja, pedido, pontos e prazo')
        ok(t.rstrip().endswith('Denilson') and 'protocolo' in t, 'assinado com o seu nome e pede protocolo')
        ok('Pontos não creditados' in pg.locator('#rcA').input_value(), 'assunto de pontos não creditados')
        pg.screenshot(path=f'{OUT}/03-reclamacao.png', full_page=True)
        pg.click('[data-a="reclamacaoCopiar"]'); pg.wait_for_timeout(300)
        ok('Pontos não creditados' in pg.evaluate("navigator.clipboard.readText()"), 'copiou assunto e texto')
        ok(pg.locator('.folha a[href^="mailto:"]').count() == 1, 'botão abrir no e-mail')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)

        # ---- A regra da Centauro volta sozinha
        pg.click('[data-a="compraEditar"] >> nth=0'); pg.wait_for_timeout(200)
        pg.fill('#cl', 'centauro'); pg.locator('#cl').dispatch_event('change'); pg.wait_for_timeout(50); pg.locator('.folha h2').click(); pg.wait_for_timeout(300)
        ok(pg.locator('#cdc').input_value() == '30', 'prazo de 30 dias da Centauro preenchido sozinho')
        ok('Regra guardada da Centauro' in folha(pg), 'avisa que usou a regra guardada')
        ok(pg.locator('#cp').input_value() in ('6', '6.0'), 'pontos por real da última compra sugeridos')
        pg.locator('#cv').press_sequentially('50000'); data('#cen', '2026-12-01')
        ok('31/12/2026' in folha(pg), 'só informou a entrega: prazo calculado 31/12/2026')
        pg.click('[data-a="compraSalvar"]'); pg.wait_for_timeout(300)

        # ---- Crédito a menor (tolerância de 10 pontos)
        ids = pg.evaluate("MMStore.db.compras.map(c=>c.id)")
        pg.click('[data-a="compraCreditar"] >> nth=0'); pg.wait_for_timeout(200)
        pg.fill('#ccq', '2985'); pg.wait_for_timeout(800)
        ok('15 pontos a menos' in folha(pg), 'avisa ao lançar que vieram 15 a menos')
        pg.click('[data-a="compraCreditoSalvar"]'); pg.wait_for_timeout(300)
        ok('caiu parte' in txt(pg) and pg.evaluate("MMEngine.situacaoCompra(MMStore.db.compras.find(c=>c.situacao==='creditada'), MMEngine.hojeISO())") == 'parcial', 'ainda no prazo: espera o resto, sem reclamação')
        pg.evaluate("(()=>{ const c=MMStore.db.compras.find(c=>c.situacao==='creditada'); MMStore.salvar('compras',Object.assign({},c,{data_entrega:'2026-10-20'})); MMApp.render(); })(); true"); pg.wait_for_timeout(200)   # prazo passou
        ok('creditada a menor' in txt(pg) and 'faltam 15' in txt(pg), 'compra marcada "creditada a menor"')
        pg.click('[data-a="compraReclamar"]'); pg.wait_for_timeout(200)
        t = pg.locator('#rcT').input_value()
        ok('Pontos creditados: 2.985' in t and 'Diferença a creditar: 15 pontos' in t and 'Pontos creditados a menor' in pg.locator('#rcA').input_value(), 'reclamação de crédito a menor com a diferença')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)
        sit = pg.evaluate("MMEngine.situacaoCompra(Object.assign({}, MMStore.db.compras[0], {situacao:'creditada', pts_recebidos: 2991}))")
        ok(sit == 'creditada', 'até 10 pontos a menos não gera reclamação')
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(200)
        ok('para reclamar' in txt(pg), 'carteira avisa compras para reclamar')
        pg.screenshot(path=f'{OUT}/04-carteira.png', full_page=True)


        # ---- Cotação automática do euro
        pg.wait_for_timeout(600)
        c = pg.evaluate("JSON.parse((MMStore.db.config.find(c=>c.id==='cotacoes')||{}).valor||'{}')")
        ok(c.get('EUR') == 6.3 and c.get('USD') == 5.4, 'cotações do dia guardadas (EUR %s, USD %s)' % (c.get('EUR'), c.get('USD')))
        pg.click('.nav button:has-text("Mais")'); pg.click('.linha:has-text("Reservas")'); pg.wait_for_timeout(200)
        pg.click('[data-a="reservaEditar"] >> nth=0'); pg.wait_for_timeout(300)
        ok(pg.locator('#rx').input_value() == '6.3' and 'Cotação de' in folha(pg), 'câmbio do euro preenchido sozinho (%s)' % pg.locator('#rx').input_value())
        pg.fill('#rh', 'Mercure'); pg.locator('#rv').press_sequentially('63000'); pg.wait_for_timeout(700)
        ok('100' in folha(pg) and '250 pts' in folha(pg), 'R$ 630 ÷ 6,30 = €100 → 250 pts')
        pg.click('[data-a="reservaComPontos"]'); pg.wait_for_timeout(200)
        ok('DESCONTAR' in folha(pg).upper() and pg.locator('[data-a="reservaDescontar"].on').count() == 1, 'reserva nova: descontar do saldo vem ligado')
        pg.locator('#rpu').press_sequentially('1000'); pg.locator('#rpv').press_sequentially('10000'); pg.wait_for_timeout(700)
        pg.click('[data-a="reservaSalvar"]'); pg.wait_for_timeout(300)
        r = pg.evaluate("MMStore.db.reservas.find(x=>x.hotel==='Mercure')")
        ok(r['descontar'] is True and r['mov_resgate'], 'nova reserva desconta os pontos usados')
        pg.click('section.cartao:has-text("Mercure") [data-a="reservaEditar"]'); pg.wait_for_timeout(200)
        ok(pg.locator('[data-a="reservaDescontar"].on').count() == 1, 'ao editar, continua descontando')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)
        # reservas antigas: a correção desfaz o desconto
        pg.evaluate("(()=>{ const c=MMStore.db.config.find(c=>c.id==='mig_l6_resgate'); MMStore.excluir('config', c.id); })()")
        pg.evaluate("MMApp.H.migrarResgates()"); pg.wait_for_timeout(200)
        r = pg.evaluate("MMStore.db.reservas.find(x=>x.hotel==='Mercure')")
        mv = pg.evaluate("MMStore.db.movimentos.filter(m=>m.origem==='resgate' && !m.excluido).length")
        ok(r['descontar'] is False and not r['mov_resgate'] and mv == 0, 'reservas antigas pagas com pontos deixam de descontar')
        pg.click('section.cartao:has-text("Mercure") [data-a="reservaEditar"]'); pg.wait_for_timeout(200)
        ok(pg.locator('[data-a="reservaDescontar"].on').count() == 0 and 'já tinham saído' in folha(pg), 'reserva antiga mostra "não descontar"')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)

        # ---- Logo próprio do programa
        import base64 as _b
        png = _b.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGNgYPiPBzFQRxoAZ/kH+Wcnu/IAAAAASUVORK5CYII=')
        mais('Programas e regras'); pg.click('.linha:has-text("TudoAzul")'); pg.wait_for_timeout(200)
        if pg.locator('[data-a="editarPrograma"]').count(): pg.click('[data-a="editarPrograma"]'); pg.wait_for_timeout(200)
        ok(pg.locator('.folha input[data-logo]').count() == 1, 'programa tem campo para colar o logo')
        pg.set_input_files('.folha input[data-logo]', files=[{'name': 'azul.png', 'mimeType': 'image/png', 'buffer': png}]); pg.wait_for_timeout(600)
        pg.click('[data-a="salvarPrograma"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.programas.find(p=>p.id==='p_azul').logo").startswith('data:image/'), 'logo guardado no programa')
        mais('Programas e regras')
        ok(pg.locator('main img[src^="data:image/"]').count() >= 1, 'lista de programas usa o logo colado')



        # ---- Caminhos de transferência conhecidos (catálogo) entram sozinhos
        rot = pg.evaluate("MMStore.db.rotas.filter(r=>!r.excluido).map(r=>r.origem_id+'>'+r.destino_id+':'+r.proporcao)")
        ok(any(x.startswith('p_livelo>p_accor:0.2857') for x in rot), 'Livelo → Accor ALL (3,5 : 1) adicionado sozinho')
        ok(any(x.startswith('p_accor>p_azul:0.5') for x in rot) and any(x.startswith('p_esfera>p_accor') for x in rot), 'Accor → Azul (2 : 1) e Esfera → Accor adicionados')
        ok(len(rot) == len(set(x.split(':')[0] for x in rot)), 'sem caminhos duplicados')
        mais('Transferências')
        ok('3,5 : 1' in txt(pg), 'lista mostra a paridade 3,5 : 1')
        pg.evaluate("""MMStore.ia = function (a, d) { window.__rotasReq = d; return Promise.resolve({ rotas: [
            { origem: 'Smiles (GOL)', destino: 'TudoAzul (Azul)', envia: 1, recebe: 1, observacao: 'inventado para teste' },
            { origem: 'Livelo', destino: 'Smiles', envia: 1, recebe: 1 }] }); }; true""")
        pg.click('[data-a="rotasIA"]'); pg.wait_for_timeout(400)
        ok('A IA encontrou' in txt(pg).replace('A IA ENCONTROU', 'A IA encontrou') or 'A IA ENCONTROU' in txt(pg).upper(), 'IA mostra caminhos novos (sem repetir os que já existem)')
        ok(pg.locator('[data-a="rotaSugAdd"]').count() == 1, 'só 1 sugestão nova (Livelo → Smiles já existia)')
        pg.click('[data-a="rotaSugAdd"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.rotas.some(r=>!r.excluido&&r.origem_id==='p_smiles'&&r.destino_id==='p_azul')"), 'adicionou o caminho sugerido')

        # ---- Promoções de transferência pela IA (IA simulada)
        pg.evaluate("""MMStore.ia = function (acao, d) { window.__promoReq = d; return Promise.resolve({ promocoes: [
            { origem: 'Livelo', destino: 'Smiles', bonus_pct: 100, inicio: '2026-12-01', fim: '2026-12-08', condicao: '100% para Clube Smiles', fonte: 'https://exemplo.com/a' },
            { origem: 'Esfera', destino: 'TudoAzul', bonus_pct: 90, inicio: '2026-12-10', fim: '2026-12-15', fonte: 'https://exemplo.com/b' },
            { origem: 'Livelo', destino: 'TudoAzul', bonus_pct: 120, inicio: '2026-06-01', fim: '2026-06-05' },
            { origem: 'Smiles', destino: 'LATAM Pass', bonus_pct: 30, inicio: '2026-12-02', fim: '2026-12-07' }], fontes: [{ url: 'https://exemplo.com', titulo: 'Exemplo' }] }); }; true""")
        mais('Promoções (IA)')
        pg.click('[data-a="promoAmpla"]'); pg.wait_for_timeout(500)
        t = txt(pg)
        ok('Em vigor' in t and 'Anunciadas' in t and 'Últimos 12 meses' in t, 'separa em vigor, anunciadas e anteriores')
        ok('Livelo → Smiles' in pg.evaluate("__promoReq.rotas.join(',')"), 'pesquisa os caminhos cadastrados')
        r1 = pg.evaluate("MMStore.db.rotas.find(r=>r.origem_id==='p_livelo'&&r.destino_id==='p_smiles')")
        ok(r1['bonus_atual'] == 100 and r1['bonus_ate'] == '2026-12-08', 'bônus em vigor aplicado no caminho Livelo → Smiles')
        r2 = pg.evaluate("MMStore.db.rotas.find(r=>r.origem_id==='p_livelo'&&r.destino_id==='p_azul')")
        ok(r2['bonus_max'] == 120, 'melhor bônus dos últimos 12 meses guardado (120%)')
        ok(pg.locator('[data-a="promoCriarRota"]').count() == 1, 'oferece criar caminho que não existe (Smiles → LATAM)')
        pg.click('[data-a="promoCriarRota"]'); pg.wait_for_timeout(300)
        r3 = pg.evaluate("MMStore.db.rotas.find(r=>r.origem_id==='p_smiles'&&r.destino_id==='p_latam')")
        ok(r3 and r3['bonus_atual'] == 30, 'caminho criado já com o bônus em vigor')
        pg.screenshot(path=f'{OUT}/06-promocoes.png', full_page=True)
        pg.click('.nav button:has-text("Potencial")'); pg.wait_for_timeout(300)
        ok('promoção(ões) de transferência em vigor' in txt(pg), 'Potencial avisa as promoções em vigor')
        pot = pg.evaluate("MMEngine.bonusRota(MMStore.db.rotas.find(r=>r.origem_id==='p_livelo'&&r.destino_id==='p_smiles'),'atual',MMEngine.hojeISO())")
        ok(pot == 100, 'Potencial calcula Livelo → Smiles com +100%')


        # ---- Planejar viagem, regra da loja e usos de voucher (IA simulada)
        pg.evaluate("""MMStore.ia = function (acao, d) { window.__ultimo = { acao: acao, d: d };
          if (acao === 'ia_viagem') return Promise.resolve({ resumo: 'Para a China com parada, a Qatar via Doha é a melhor.', dicas: ['Livelo → Smiles está com 100% agora.'], alternativas: [
            { titulo: 'Smiles via Doha', classe: 'executiva', programa: 'Smiles', companhias: 'Qatar Airways', itinerario: ['GRU-DOH', 'DOH-PVG'], paradas: 'Doha (stopover grátis)', trecho: 'ida e volta', milhas_por_pessoa: 200000, taxas: 'US$ 250', fonte: 'https://exemplo.com/q' },
            { titulo: 'LATAM econômica', classe: 'economica', programa: 'LATAM Pass', itinerario: ['GRU-MAD', 'MAD-PEK'], trecho: 'ida e volta', milhas_por_pessoa: 90000 },
            { titulo: 'Emirates primeira', classe: 'primeira', programa: 'Emirates Skywards', itinerario: ['GRU-DXB', 'DXB-PVG'], trecho: 'ida', milhas_por_pessoa: 900000 }] });
          if (acao === 'ia_loja') return Promise.resolve({ regra: { loja: 'Magazine Luiza', dias_credito: 45, base: 'entrega', pts_por_real: 4, condicoes: 'não pontua frete', fonte: 'https://livelo.com.br/magalu' } });
          return Promise.resolve({}); }; true""")
        mais('Planejar viagem (IA)')
        pg.fill('#vgP', 'China em outubro de 2027 com parada em Doha'); pg.fill('#vgN', '2')
        pg.click('[data-a="vgClasse"][data-v="primeira"]'); pg.wait_for_timeout(100)
        pg.click('[data-a="vgBuscar"]'); pg.wait_for_timeout(500)
        req = pg.evaluate("__ultimo.d")
        ok(req['pessoas'] == 2 and req['classes'] == ['economica', 'executiva', 'primeira'] and any(c['programa'] == 'Livelo' for c in req['carteira']), 'pesquisa leva classes, pessoas e a sua carteira')
        t = txt(pg)
        ok('Qatar via Doha' in t and 'GRU-DOH' in t and 'Doha (stopover grátis)' in t, 'mostra resumo, itinerário e paradas')
        ok('400.000' in t, 'total para 2 pessoas (200.000 × 2)')
        ok('Faltam' in t or 'Dá com transferências' in t or 'Dá para emitir' in t, 'diz se dá para emitir')
        ok('não está cadastrado' in t, 'avisa programa que você não tem')
        pg.click('[data-a="vgFiltro"][data-v="executiva"]'); pg.wait_for_timeout(200)
        ok('LATAM econômica' not in txt(pg) and 'Smiles via Doha' in txt(pg), 'filtra por classe')
        pg.screenshot(path=f'{OUT}/07-viagem.png', full_page=True)
        mais('Compras bonificadas'); pg.click('[data-a="compraEditar"] >> nth=0'); pg.wait_for_timeout(200)
        pg.fill('#cl', 'Magazine Luiza'); pg.locator('#cl').dispatch_event('change'); pg.locator('.folha h2').click(); pg.wait_for_timeout(300)
        pg.click('[data-a="compraLojaIA"]'); pg.wait_for_timeout(400)
        ok(pg.locator('#cdc').input_value() == '45' and pg.locator('#cp').input_value() == '4', 'IA trouxe 45 dias após a entrega e 4 pts/R$')
        ok('não pontua frete' in folha(pg), 'mostra as condições do regulamento')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)
        pg.evaluate("MMStore.salvar('vouchers',{id:'vc1',emissor:'Vale Shopping',membro_id:MMStore.db.membros[0].id,tipo:'dinheiro',valor:300,moeda:'BRL',situacao:'ativo'})")
        mais('Vouchers')
        pg.click('[data-a="voucherUso"][data-id="vc1"]'); pg.wait_for_timeout(200)
        pg.locator('#vuV').press_sequentially('12050'); pg.fill('#vuX', 'Tênis'); pg.wait_for_timeout(700)
        ok('179,50' in folha(pg), 'mostra o saldo depois do uso (R$ 179,50)')
        pg.click('[data-a="voucherUsoSalvar"]'); pg.wait_for_timeout(300)
        ok('saldo R$' in txt(pg) and '179,50' in txt(pg), 'lista mostra o saldo do vale')
        pg.click('[data-a="voucherUso"][data-id="vc1"]'); pg.wait_for_timeout(200)
        pg.locator('#vuV').press_sequentially('17950'); pg.wait_for_timeout(700)
        pg.click('[data-a="voucherUsoSalvar"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.vouchers.find(v=>v.id==='vc1').situacao") == 'usado', 'último uso marca o voucher como usado')


        # ---- Cartão com sala VIP
        mais('Cartões'); pg.click('text=+ Novo'); pg.wait_for_timeout(200)
        pg.fill('#cn', 'Visa Infinite'); pg.fill('#cb', 'Itaú')
        ok('SALA VIP DO CARTÃO' in folha(pg).upper(), 'cartão tem a seção Sala VIP')
        pg.click('details[data-sanfona="cartaoVip"] > summary'); pg.wait_for_timeout(100)
        pg.click('[data-a="cartaoVipProg"][data-v="Priority Pass"]'); pg.wait_for_timeout(200)
        pg.fill('#cva', '4'); pg.fill('#cvr', '15/03')
        pg.click('[data-a="cartaoSalvar"]'); pg.wait_for_timeout(300)
        v = pg.evaluate("MMStore.db.vip.find(v=>v.nome==='Priority Pass · Visa Infinite')")
        ok(v and v['acessos_ano'] == 4 and v['renova'] == '03-15' and v['cartao_id'], 'sala VIP criada com 4 acessos/ano renovando em 15/03')
        pg.click('.nav button:has-text("Sala VIP")'); pg.wait_for_timeout(300)
        ok('Priority Pass · Visa Infinite' in txt(pg), 'aparece na Sala VIP automaticamente')
        mais('Cartões'); pg.click('section.cartao:has-text("Visa Infinite") [data-a="cartaoEditar"]'); pg.wait_for_timeout(200)
        ok(pg.locator('[data-a="cartaoVipProg"][data-v="Priority Pass"].on').count() == 1 and pg.locator('#cva').input_value() == '4', 'ao editar o cartão, a sala VIP vem preenchida')
        pg.click('[data-a="cartaoVipProg"][data-v="__outro"]'); pg.wait_for_timeout(200)
        pg.fill('#cvo', 'Dragon Pass'); pg.click('[data-a="cartaoSalvar"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.vip.filter(v=>!v.excluido&&v.cartao_id).map(v=>v.nome).join()") == 'Dragon Pass · Visa Infinite', 'outro programa: troca o nome sem duplicar')
        pg.click('section.cartao:has-text("Visa Infinite") [data-a="cartaoEditar"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="cartaoExcluir"]'); pg.wait_for_timeout(150); pg.click('[data-a="cartaoExcluir"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.vip.filter(v=>!v.excluido&&v.cartao_id).length") == 0, 'excluir o cartão remove a sala VIP dele')


        # ---- Novidades das milhas (IA simulada)
        pg.evaluate("""MMStore.ia = function () { return Promise.resolve({ itens: [
            { tipo: 'resgate', titulo: 'Executiva para Lisboa por 80 mil pontos', resumo: 'Tarifa de R$ 10 mil saindo por 80 mil milhas Smiles.', programas: ['Smiles'], data: '2026-12-03', valor_reais: 10000, pontos: 80000, classe: 'executiva', fonte: 'https://exemplo.com/r' },
            { tipo: 'status', titulo: 'Status match Diamante', resumo: 'Desafio de 90 dias.', programas: ['LATAM Pass'], data: '2026-12-02', validade: '2026-12-31', fonte: 'https://exemplo.com/s' },
            { tipo: 'noticia', titulo: 'Programa X muda regra', programas: ['Outro'], data: '2026-12-04' }] }); }; true""")
        mais('Novidades das milhas')
        pg.click('[data-a="notBuscar"]'); pg.wait_for_timeout(400)
        t = txt(pg)
        ok('Executiva para Lisboa' in t and 'Status match Diamante' in t, 'mostra resgates e status match')
        ok('cada 1.000 pts vale R$ 125,00' in t, 'calcula quanto vale cada 1.000 pontos no resgate (R$ 125)')
        ok(t.index('Executiva para Lisboa') < t.index('Programa X'), 'o que envolve seus programas vem primeiro')
        pg.click('[data-a="notFiltro"][data-v="status"]'); pg.wait_for_timeout(200)
        ok('Status match' in txt(pg) and 'Lisboa' not in txt(pg), 'filtra por tipo')
        pg.screenshot(path=f'{OUT}/08-novidades.png', full_page=True)

        # ---- Menu lateral organizado
        pg.set_viewport_size({'width': 1366, 'height': 860}); pg.wait_for_timeout(300)
        secs = pg.locator('.nav .nav-sec').all_inner_texts()
        ok([x.upper() for x in secs] == ['GANHAR PONTOS', 'VIAGENS', 'OPORTUNIDADES', 'AJUSTES'], 'menu lateral em grupos: %s' % secs)
        ok(pg.locator('.nav button:visible:has-text("Sala VIP")').count() == 1, 'Sala VIP aparece uma vez só no computador')
        pg.screenshot(path=f'{OUT}/05-desktop.png')
        pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(300)
        ok(pg.locator('.nav button:visible').count() == 5, 'no celular a barra continua com 5 botões')

        erros2 = [e for e in erros if 'ERR_FAILED' not in e and 'net::' not in e]
        ok(not erros2, 'sem erros no console: ' + '; '.join(erros2[:3]))
        b.close()
finally:
    srv.terminate()
print('\nFALHAS: %d' % len(falhas))
sys.exit(1 if falhas else 0)
