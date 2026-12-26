# Teste de ponta a ponta da leva 9: menu lateral, e-mail da família, planos de viagem guardados e acompanhados, assentos com milhas.
import json, subprocess, time, sys, os, shutil, tempfile, json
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

        # ---- 9.1: clube em etapas e bônus no mesmo dia da Experiência
        pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(200)
        ir('clubes')
        pg.click('[data-a="clubeEditar"][data-id=""]'); pg.wait_for_timeout(200)
        ok(pg.locator('.passos .passo').count() == 3 and pg.locator('.passos .passo.on').inner_text().endswith('Plano'), 'clube novo abre na etapa Plano')
        ok(not pg.locator('#ka').is_visible() and not pg.locator('#kbp').is_visible(), 'etapa 1 mostra só os campos do plano')
        pg.click('[data-a="clubeProximo"]'); pg.wait_for_timeout(150)
        ok('Informe os pontos por mês' in pg.locator('.toast').inner_text(), 'não avança sem os pontos')
        pg.select_option('#kp', 'p_accor'); pg.fill('#kn', 'ALL Signature Absolute'); pg.fill('#kq', '5000'); pg.fill('#kd', '25')
        pg.screenshot(path=f'{OUT}/04-clube-etapa1.png')
        pg.click('[data-a="clubeProximo"]'); pg.wait_for_timeout(200)
        ok(pg.locator('#ka').is_visible() and not pg.locator('#kq').is_visible(), 'etapa 2: assinatura')
        pg.locator('#ka').fill('2024-10-25'); pg.locator('#ka').dispatch_event('change'); pg.locator('#kv').click(); pg.wait_for_timeout(200)
        pg.locator('#ki').fill('2026-12-25'); pg.locator('#ki').dispatch_event('change'); pg.locator('#kv').click(); pg.wait_for_timeout(200)
        pg.click('[data-a="clubeProximo"]'); pg.wait_for_timeout(200)
        ok(pg.locator('#kbp').is_visible() and pg.locator('details[data-sanfona="clubeBen"][open]').count() == 1, 'etapa 3: bônus e benefícios já abertos')
        pg.locator('#kbp').fill('100'); pg.select_option('#kbc', '4'); pg.wait_for_timeout(500)
        pg.click('[data-a="clubeBenPadrao"]'); pg.wait_for_timeout(300)
        f = folha(pg)
        ok('25/02/2027 (10.000)' in f and '25/06/2027 (10.000)' in f and '25/10/2027 (10.000)' in f, 'bônus em fev, jun e out (dia 25)')
        ok('25/02/2026 · nível 3' in f and '25/06/2026 · nível 3' in f and 'Próximo: 25/02/2027' in f, 'Experiência libera no mesmo dia do bônus')
        pg.screenshot(path=f'{OUT}/05-clube-etapa3.png', full_page=True)
        pg.click('[data-a="clubeSalvar"]'); pg.wait_for_timeout(300)
        k = pg.evaluate("MMStore.db.clubes.find(c=>c.nome==='ALL Signature Absolute')")
        ok(k and k['bonus_cada'] == 4 and k['ben_cada'] == 4 and k['assinado_em'] == '2024-10-25', 'clube salvo pelo passo a passo')
        # 1º bônus à mão muda os dois
        pg.click(f'[data-a="clubeEditar"][data-id="{k["id"]}"]'); pg.wait_for_timeout(200)
        ok(pg.locator('[data-a="clubeSalvar"]').is_visible() and pg.locator('[data-a="clubeExcluir"]').count() == 1, 'ao editar, Salvar fica sempre à mão')
        pg.click('.passos [data-p="2"]'); pg.wait_for_timeout(150)
        pg.locator('#kbr').fill('2025-03'); pg.locator('#kbr').dispatch_event('change'); pg.wait_for_timeout(300)
        f = folha(pg)
        ok('25/03/2027 (10.000)' in f and '25/03/2026 · nível 3' in f, '1º bônus informado vale para o bônus e para a Experiência')
        pg.click('[data-a="clubeSalvar"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate(f"MMStore.db.clubes.find(c=>c.id==='{k['id']}').ciclo_ref") == '2025-03', '1º bônus gravado')

        # ---- 9.2: compra com crédito parcial espera o prazo; reclamação com protocolo e prazo
        pg.evaluate("""(()=>{ const h=MMEngine.hojeISO(), m=MMStore.db.membros[0].id;
          MMStore.salvar('compras',{id:'cp1',membro_id:m,programa_id:'p_livelo',loja:'Adcos',data:MMEngine.addDias(h,-30),valor:211.99,pts_por_real:10,prazo:MMEngine.addDias(h,16),situacao:'creditada',pts_recebidos:212,pedido:'v58'});
          MMStore.salvar('compras',{id:'cp2',membro_id:m,programa_id:'p_livelo',loja:'Centauro',data:MMEngine.addDias(h,-60),valor:100,pts_por_real:5,prazo:MMEngine.addDias(h,-2)}); })(); true""")
        ir('compras')
        sec = pg.locator('section.cartao:has-text("Adcos")')
        ok('caiu parte' in sec.inner_text() and 'O resto ainda pode cair até' in sec.inner_text() and sec.locator('[data-a="compraReclamar"]').count() == 0, 'crédito parcial no prazo: espera, sem reclamação')
        ok('1.907' in pg.locator('section.total').inner_text() or '2.407' in pg.locator('section.total').inner_text(), 'a receber conta só o que falta')
        c2 = pg.locator('section.cartao:has-text("Centauro")')
        c2.locator('[data-a="compraReclamar"]').click(); pg.wait_for_timeout(200)
        ok('Já reclamou? Registre o protocolo' in folha(pg), 'reclamação tem campos de protocolo e prazo')
        pg.fill('#rcP', 'LIV-998877'); pg.click('[data-a="reclamacaoPrazo"][data-n="10"]'); pg.wait_for_timeout(150)
        prazo = pg.locator('#rcZ').input_value()
        ok(prazo == pg.evaluate("MMEngine.addDias(MMEngine.hojeISO(),10)"), 'atalho +10 dias preenche o prazo de solução')
        pg.click('[data-a="reclamacaoSalvar"]'); pg.wait_for_timeout(250)
        k = pg.evaluate("MMStore.db.compras.find(c=>c.id==='cp2')")
        ok(k['rec_protocolo'] == 'LIV-998877' and k['rec_prazo'] == prazo, 'protocolo e prazo gravados')
        t = pg.locator('section.cartao:has-text("Centauro")').inner_text()
        ok('Reclamada em' in t and 'LIV-998877' in t and 'solução até' in t, 'compra mostra que foi reclamada, protocolo e prazo')
        pg.screenshot(path=f'{OUT}/06-compras.png', full_page=True)
        # prazo de solução vence: volta a pedir reclamação citando o protocolo
        pg.evaluate("(()=>{ const c=MMStore.db.compras.find(c=>c.id==='cp2'); MMStore.salvar('compras',Object.assign({},c,{rec_em:MMEngine.addDias(MMEngine.hojeISO(),-12),rec_prazo:MMEngine.addDias(MMEngine.hojeISO(),-1)})); MMApp.render(); })(); true")
        pg.wait_for_timeout(200)
        c2 = pg.locator('section.cartao:has-text("Centauro")')
        ok('reclamação sem solução' in c2.inner_text() and c2.locator('text=Cobrar de novo').count() == 1, 'prazo da solução venceu: pede para cobrar de novo')
        c2.locator('text=Cobrar de novo').click(); pg.wait_for_timeout(200)
        ok('LIV-998877' in pg.locator('#rcT').input_value(), 'novo texto cita o protocolo')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)
        # o resto da Adcos cai
        pg.locator('section.cartao:has-text("Adcos") [data-a="compraCreditar"]').click(); pg.wait_for_timeout(200)
        ok(pg.locator('#ccq').input_value() in ('1.907', '1907'), 'Caiu o restante já sugere o que falta')
        pg.click('[data-a="compraCreditoSalvar"]'); pg.wait_for_timeout(250)
        ok(pg.evaluate("MMStore.db.compras.find(c=>c.id==='cp1').pts_recebidos") == 2119 and pg.locator('section.cartao:has-text("Adcos")').count() == 0, 'soma ao que já caiu e fecha a compra (vai para as já pontuadas)')

        # ---- 9.3: compra compacta, vários prints (Ctrl+V), IA só no escolhido, lojas guardadas
        pg.evaluate("""window._up=[]; window._ia=[]; MMStore.upload = function (pasta, nome, mime, b64) { window._up.push(nome); return Promise.resolve({ id: 'drv' + window._up.length, url: 'https://drive.google.com/file/d/drv' + window._up.length, nome: nome }); };
          MMStore.ia = function (a, d) { window._ia.push({a:a, d:d}); if (a === 'ia_loja') return new Promise(function(){}); return Promise.resolve({ dados: { loja: 'Netshoes', valor: 199.9, pts_por_real: 8 } }); }; true""")
        ir('compras')
        pg.click('[data-a="compraEditar"][data-id=""]'); pg.wait_for_timeout(200)
        ok(pg.locator('.folha .grade3').count() >= 3 and pg.locator('.folha .grade').count() == 0, 'janela da compra em grade compacta (sem a grade grande de programas)')
        ok(pg.locator('.folha [data-ia="compra"]').count() == 0, 'sem leitura automática ao colar')
        def colar():
            pg.evaluate("""(async()=>{ const c=document.createElement('canvas'); c.width=40; c.height=40; const g=c.getContext('2d'); g.fillStyle='#f0f'; g.fillRect(0,0,40,40);
              const b=await new Promise(r=>c.toBlob(r,'image/png')); const dt=new DataTransfer(); dt.items.add(new File([b],'print.png',{type:'image/png'}));
              document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true})); })()""")
            pg.wait_for_timeout(500)
        colar(); colar()
        l = pg.evaluate("JSON.parse(MMApp.st.f.anexo||'[]').length")
        ok(l == 2 and len(pg.evaluate("window._up")) == 2, 'dois Ctrl+V guardam dois arquivos no Drive')
        ok(len([x for x in pg.evaluate("window._ia") if x['a'] == 'ia_ler']) == 0, 'colar não chama a IA')
        pg.locator('[data-a="anexoLerIA"][data-i="1"]').click(); pg.wait_for_timeout(300)
        ias = [x for x in pg.evaluate("window._ia") if x['a'] == 'ia_ler']
        ok(len(ias) == 1 and ias[0]['d']['tipo'] == 'compra' and ias[0]['d'].get('base64'), 'Ler com IA lê só o print escolhido')
        ok(pg.locator('#cl').input_value() == 'Netshoes' and pg.locator('#cp').input_value() == '8', 'IA preencheu loja e pontos')
        pg.fill('#cv', '199.90'); pg.locator('#cdc').fill('30'); pg.locator('#cdc').dispatch_event('input')
        pg.click('[data-a="compraLojaIA"]'); pg.wait_for_timeout(200)
        ok(pg.locator('.folha [role="status"]:has-text("Procurando o prazo")').count() == 1, 'busca do prazo mostra aviso discreto')
        pg.screenshot(path=f'{OUT}/07-compra-nova.png', full_page=True)
        pg.click('[data-a="compraSalvar"]'); pg.wait_for_timeout(300)
        k = pg.evaluate("MMStore.db.compras.find(c=>c.loja==='Netshoes')")
        ok(k and len(json.loads(k['anexo'])) == 2, 'compra salva com os 2 prints')
        ok(pg.locator('section.cartao:has-text("Netshoes") a.badge').count() == 2, 'lista mostra os 2 prints')
        # lojas guardadas
        pg.click('details[data-sanfona="lojasGuardadas"] > summary'); pg.wait_for_timeout(150)
        ok('Netshoes' in pg.locator('details[data-sanfona="lojasGuardadas"]').inner_text(), 'lista as lojas guardadas')
        pg.click('[data-a="lojaExcluir"][data-k="netshoes"]'); pg.wait_for_timeout(100); pg.click('[data-a="lojaExcluir"][data-k="netshoes"]'); pg.wait_for_timeout(200)
        ok('netshoes' not in json.loads(pg.evaluate("MMStore.db.config.find(c=>c.id==='lojas').valor")), 'loja apagada das guardadas')

        # ---- 9.4: crédito com data anterior ao saldo inicial não soma
        antes = pg.evaluate("(()=>{ const r=MMEngine.resumo(MMStore.db, MMEngine.hojeISO()); return r.contas.find(x=>x.programa.id==='p_livelo').calc.saldo; })()")
        si = pg.evaluate("MMStore.db.movimentos.find(m=>m.tipo==='saldo_inicial' && MMStore.db.contas.find(c=>c.id===m.conta_id).programa_id==='p_livelo').data")
        pg.evaluate(f"""(()=>{{ const c=MMStore.db.contas.find(c=>c.programa_id==='p_livelo'); MMStore.salvar('movimentos',{{id:'mv_velho',conta_id:c.id,data:MMEngine.addDias('{si}',-8),tipo:'credito',pontos:212,origem:'bonus',descricao:'Compra Adcos'}}); }})(); true""")
        depois = pg.evaluate("(()=>{ const r=MMEngine.resumo(MMStore.db, MMEngine.hojeISO()); return r.contas.find(x=>x.programa.id==='p_livelo').calc.saldo; })()")
        ok(depois == antes, 'crédito anterior ao saldo inicial não muda o saldo (%s → %s)' % (antes, depois))
        pg.evaluate("history.pushState({tela:'programa',param:'p_livelo'},''); MMApp.st.tela='programa'; MMApp.st.param='p_livelo'; MMApp.render(); true"); pg.wait_for_timeout(200)
        ok('já incluído no saldo inicial' in txt(pg), 'histórico mostra que já estava no saldo inicial')

        # ---- 9.5: reserva em etapas; a data da reserva decide se desconta
        pg.evaluate("MMApp.H.fecharFolha && MMApp.H.fecharFolha(); true"); pg.wait_for_timeout(200)
        pg.evaluate("""(()=>{ const m=MMStore.db.membros[0].id; MMStore.salvar('programas',Object.assign({},MMStore.db.programas.find(p=>p.id==='p_accor'),{ganho_pts:25,ganho_moeda:'EUR'}));
          let c=MMStore.db.contas.find(c=>c.programa_id==='p_accor'&&c.membro_id===m); if(!c){ c=MMStore.salvar('contas',{id:'c_acc9',membro_id:m,programa_id:'p_accor'}); }
          MMStore.salvar('movimentos',{id:'mv_si_acc',conta_id:c.id,data:'2026-12-05',tipo:'saldo_inicial',pontos:20000,origem:'inicial'}); })(); true""")
        ir('reservas')
        pg.click('[data-a="reservaEditar"][data-id=""]'); pg.wait_for_timeout(200)
        ok(pg.locator('.passos .passo').count() == 3 and pg.locator('#rre').input_value() == pg.evaluate("MMEngine.hojeISO()"), 'reserva nova em 3 etapas, “feita em” = hoje')
        pg.select_option('#rp', 'p_accor'); pg.wait_for_timeout(150)
        pg.fill('#rh', 'Sofitel Antigo'); pg.fill('#ri', '2027-05-10'); pg.locator('#ri').dispatch_event('change'); pg.fill('#ro', '2027-05-12'); pg.locator('#ro').dispatch_event('change')
        pg.fill('#rre', '2026-11-20'); pg.locator('#rre').dispatch_event('change'); pg.wait_for_timeout(150)
        pg.click('[data-a="reservaProximo"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="reservaComPontos"]'); pg.wait_for_timeout(150)
        pg.locator('#rpu').press_sequentially('8000'); pg.locator('#rpv').press_sequentially('40000'); pg.wait_for_timeout(900)
        ok('antes do saldo inicial de 05/12/2026' in folha(pg) and 'não desconta de novo' in folha(pg), 'reserva feita antes do saldo inicial: não desconta')
        pg.click('[data-a="reservaProximo"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="reservaSalvar"]'); pg.wait_for_timeout(300)
        saldo_acc = lambda: pg.evaluate("(()=>{ const r=MMEngine.resumo(MMStore.db, MMEngine.hojeISO()); return r.contas.filter(x=>x.programa.id==='p_accor').reduce((s,x)=>s+x.calc.saldo,0); })()")
        s0 = saldo_acc()
        r = pg.evaluate("MMStore.db.reservas.find(x=>x.hotel==='Sofitel Antigo')")
        mv = pg.evaluate(f"MMStore.db.movimentos.find(m=>m.id==='{r['mov_resgate']}')")
        ok(r['reservado_em'] == '2026-11-20' and mv and mv['data'] == '2026-11-20', 'resgate registrado na data da reserva')
        # nova reserva feita hoje: desconta
        pg.click('[data-a="reservaEditar"][data-id=""]'); pg.wait_for_timeout(200)
        pg.select_option('#rp', 'p_accor'); pg.fill('#rh', 'Mercure Novo'); pg.fill('#ri', '2027-01-15'); pg.locator('#ri').dispatch_event('change'); pg.fill('#ro', '2027-01-16'); pg.locator('#ro').dispatch_event('change')
        etapa(pg, 1); pg.click('[data-a="reservaComPontos"]'); pg.wait_for_timeout(150)
        pg.locator('#rpu').press_sequentially('2000'); pg.locator('#rpv').press_sequentially('10000'); pg.wait_for_timeout(900)
        ok('saem do saldo' in folha(pg), 'reserva feita hoje: os pontos saem do saldo' + ('' if 'saem do saldo' in folha(pg) else ' :: ' + folha(pg)[-900:].replace(chr(10),' | ')))
        etapa(pg, 2); pg.click('[data-a="reservaSalvar"]'); pg.wait_for_timeout(300)
        ok(saldo_acc() == s0 - 2000, 'só a reserva feita depois do saldo inicial desconta (−2.000)')
        cards = pg.locator('section.cartao:has([data-a="reservaCreditar"])').all_inner_texts()
        ordem = [t for t in cards if 'Mercure Novo' in t or 'Sofitel Antigo' in t]
        ok(len(ordem) == 2 and 'Mercure Novo' in ordem[0], 'reservas em aberto: a próxima primeiro (jan antes de mai)')

        # ---- 9.6: cartão pelo link, anuidade com isenção, em etapas
        pg.evaluate("""window._cart=null; MMStore.ia = function (a, d) { window._cart = {a:a, d:d}; return Promise.resolve({ provedor: 'gemini', via_pesquisa: false,
          dados: { nome: 'Azul Itaucard Infinite', banco: 'Itaú', programa: 'TudoAzul', pts_por_dolar: 3.5, cobranded: true, anuidade: 1200, anuidade_tipo: 'isenta', anuidade_cond: 'gasto de R$ 5 mil/mês', vip_programa: 'LoungeKey', vip_acessos: 4, salas_proprias: [], beneficios: ['Seguro viagem'] },
          foto: null }); }; true""")
        ir('cartoes')
        pg.click('[data-a="cartaoEditar"][data-id=""]'); pg.wait_for_timeout(200)
        ok(pg.locator('.passos .passo').count() == 3 and pg.locator('#cu').is_visible(), 'cartão novo em etapas, com o link na primeira')
        pg.fill('#cu', 'https://www.itau.com.br/cartoes/azul'); pg.click('[data-a="cartaoLinkIA"]'); pg.wait_for_timeout(400)
        ok(pg.evaluate("window._cart.a") == 'ia_cartao' and pg.locator('#cn').input_value() == 'Azul Itaucard Infinite', 'IA preencheu pelo link')
        ok('A IA preencheu' in folha(pg), 'mostra o que a IA preencheu')
        pg.click('[data-a="cartaoProximo"]'); pg.wait_for_timeout(200)
        ok(pg.locator('#cp').input_value() == 'p_azul' and pg.locator('#cd').input_value() in ('3.5', '3,5'), 'programa e pontos por dólar preenchidos')
        ok(pg.locator('[data-a="cartaoAnuidade"][data-v="isenta"].on').count() == 1 and pg.locator('#cAc').input_value() == 'gasto de R$ 5 mil/mês', 'isenção e condição preenchidas')
        ok('Você paga nada por ano' in folha(pg), 'mostra que a anuidade sai de graça')
        pg.screenshot(path=f'{OUT}/08-cartao-etapa2.png', full_page=True)
        pg.click('[data-a="cartaoProximo"]'); pg.wait_for_timeout(200)
        ok(pg.locator('[data-a="cartaoVipProg"][data-v="LoungeKey"].on').count() == 1, 'sala VIP LoungeKey vinda do link')
        pg.click('[data-a="cartaoSalvar"]'); pg.wait_for_timeout(300)
        k = pg.evaluate("MMStore.db.cartoes.find(c=>c.nome==='Azul Itaucard Infinite')")
        ok(k['anuidade_tipo'] == 'isenta' and k['link'] == 'https://www.itau.com.br/cartoes/azul' and k['anuidade'] == 1200, 'cartão salvo com link e isenção')
        t = pg.locator('button[data-a="cartaoEditar"]:has-text("Azul Itaucard Infinite")').inner_text()
        ok('isenta' in t and '1.200' in t, 'lista mostra a anuidade cheia riscada e "isenta"')
        ok(pg.evaluate("MMEngine.custoMilheiro(MMStore.db, MMEngine.hojeISO()).anuidades") == pg.evaluate("MMStore.db.cartoes.filter(c=>!c.excluido&&c.nome!=='Azul Itaucard Infinite').reduce((s,c)=>s+MMEngine.anuidadeEfetiva(c,MMEngine.hojeISO()),0)"), 'cartão isento não pesa no custo do milheiro')

        # ---- 9.7: voucher em moeda estrangeira com valor em R$; anuidade mês a mês
        pg.evaluate("""MMStore.salvar('config',{id:'cotacoes',valor:JSON.stringify({data:MMEngine.hojeISO(),fonte:'AwesomeAPI',EUR:6.3,USD:5.4,CAD:3.9,GBP:7,ARS:0.005})});
          MMStore.salvar('vouchers',{id:'vcad',membro_id:MMStore.db.membros[0].id,emissor:'Air Canada',descricao:'Crédito de viagem',tipo:'dinheiro',valor:500,moeda:'CAD',situacao:'ativo'}); true""")
        ir('vouchers')
        t = pg.locator('section.cartao:has-text("Air Canada")').inner_text()
        t = t.replace('\xa0', ' ')
        ok('≈ R$ 1.950,00' in t and '1 CAD = R$ 3,90' in t, 'voucher de 500 CAD mostra ≈ R$ 1.950,00 embaixo')
        ir('custo')
        pg.click('details[data-sanfona="custoCartoes"] > summary'); pg.wait_for_timeout(150)
        t = txt(pg)
        ok('Anuidade por cartão' in t and 'isenta × 1 mês' in t and 'mês a mês' in t, 'custo do milheiro mostra a anuidade mês a mês por cartão')
        pg.screenshot(path=f'{OUT}/09-custo.png', full_page=True)
        ir('cartoes')
        pg.click('button[data-a="cartaoEditar"]:has-text("Azul Itaucard Infinite")'); pg.wait_for_timeout(200)
        etapa(pg, 1)
        pg.fill('#cAx', pg.evaluate("MMEngine.hojeISO()")); pg.locator('#cAx').dispatch_event('change'); pg.wait_for_timeout(150)
        pg.click('[data-a="cartaoSalvar"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.cartoes.find(c=>c.nome==='Azul Itaucard Infinite').cancelado_em") == pg.evaluate("MMEngine.hojeISO()"), 'data de cancelamento gravada no cartão')
        ok('cancelado' in pg.locator('button[data-a="cartaoEditar"]:has-text("Azul Itaucard Infinite")').inner_text(), 'lista mostra o cartão cancelado')

        # ---- 9.8: promoções olham os bancos dos seus cartões; servidor antigo avisa
        pg.evaluate("""MMStore.salvar('cartoes',{id:'kc6',nome:'C6 Carbon',banco:'C6 Bank',membro_id:MMStore.db.membros[0].id});
          MMStore.salvar('promocoes',{id:'prc6',origem:'C6 Bank',destino:'TudoAzul',destino_id:'p_azul',bonus_pct:100,inicio:MMEngine.addDias(MMEngine.hojeISO(),-1),fim:MMEngine.addDias(MMEngine.hojeISO(),2),encontrada_em:MMEngine.hojeISO()});
          MMStore.salvar('config',{id:'promocoes_ia',valor:JSON.stringify({data:MMEngine.hojeISO(),fontes:[]})}); true""")
        ir('promocoes')
        sec = pg.locator('section.cartao:has-text("C6 Bank")')
        ok(sec.count() >= 1 and 'você tem C6 Bank' in sec.first.inner_text(), 'promoção do C6 mostra que você tem cartão do banco')
        pg.click('details[data-sanfona="meusBancos"] > summary'); pg.wait_for_timeout(150)
        pg.fill('#bnNovo', 'Inter'); pg.click('[data-a="bancoAdd"]'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MMApp.H.meusBancos()") == ['C6 Bank', 'Inter'] or 'Inter' in pg.evaluate("MMApp.H.meusBancos()"), 'banco sem cartão incluído nas buscas')
        pg.evaluate("window._pedidos=[]; MMStore.ia=function(a,d){ window._pedidos.push({a:a,d:d}); return Promise.resolve({promocoes:[],fontes:[]}); }; true")
        pg.click('[data-a="promoAmpla"]'); pg.wait_for_timeout(300)
        pd = [x for x in pg.evaluate("window._pedidos") if x['a'] == 'ia_promocoes']
        ok(pd and 'C6 Bank' in pd[0]['d']['bancos'] and 'Inter' in pd[0]['d']['bancos'], 'pesquisa ampla manda os seus bancos')
        pg.screenshot(path=f'{OUT}/10-promo-bancos.png', full_page=True)
        aviso = pg.evaluate("""(()=>{ const m=MMStore.meta, antes={modo:m.modo,s:m.ultimaSync,v:m.versaoApi}; m.modo='nuvem'; m.ultimaSync=new Date().toISOString();
          m.versaoApi='1.8.0'; const velho=MMApp.TELAS.carteira(); m.versaoApi='1.25.0'; const novo=MMApp.TELAS.carteira(); m.modo=antes.modo; m.ultimaSync=antes.s; m.versaoApi=antes.v;
          return [velho.indexOf('Atualize o servidor')>=0, novo.indexOf('Atualize o servidor')>=0]; })()""")
        ok(aviso == [True, False], 'servidor publicado antigo: carteira avisa para atualizar (e some quando atualiza)')

        # ---- 9.9: Família — acesso "lança os próprios pontos" e "não mostrar os pontos dele"
        pg.evaluate("""MMStore.salvar('membros',{id:'m_aca',nome:'Acacio',cor:'#0CA678',ordem:9});
          MMStore.salvar('contas',{id:'c_aca9',membro_id:'m_aca',programa_id:'p_livelo'});
          MMStore.salvar('movimentos',{id:'mv_aca9',conta_id:'c_aca9',data:'2026-12-01',tipo:'saldo_inicial',pontos:30000});
          MMStore.salvar('cartoes',{id:'k_aca9',membro_id:'m_aca',nome:'Nubank do Acacio'}); true""")
        ir('membros')
        pg.fill('#me_m_aca', 'acacio@exemplo.com'); pg.locator('#me_m_aca').dispatch_event('change'); pg.wait_for_timeout(250)
        ok(pg.locator('[data-a="membroAcesso"][data-id="m_aca"][data-v="proprio"].on').count() == 1, 'com e-mail: padrão é lançar os próprios pontos')
        pg.click('[data-a="membroPrivado"][data-id="m_aca"]'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.membros.find(m=>m.id==='m_aca').privado") is True, 'marcado: não mostrar os pontos do Acácio')
        ok(pg.evaluate("!MMStore.db.contas.some(c=>c.id==='c_aca9') && !MMStore.db.cartoes.some(c=>c.id==='k_aca9')"), 'as contas e cartões do Acácio somem do seu aparelho')
        pg.screenshot(path=f'{OUT}/11-familia.png', full_page=True)
        # visão do Acácio (acesso próprio)
        r = pg.evaluate("""(()=>{ const m=MMStore.meta, antes={p:m.papel,a:m.acesso,id:m.membroAcesso};
          m.papel='membro'; m.acesso='proprio'; m.membroAcesso='m_aca';
          const conta=MMStore.salvar('contas',{id:'c_aca_novo',membro_id:'m_aca',programa_id:'p_smiles'});
          const okConta=MMStore.db.contas.some(c=>c.id==='c_aca_novo');
          const okMov=(MMStore.salvar('movimentos',{id:'mv_aca_novo',conta_id:'c_aca_novo',data:'2026-12-07',tipo:'credito',pontos:500}), MMStore.db.movimentos.some(x=>x.id==='mv_aca_novo'));
          const antesCartao=JSON.stringify(MMStore.db.cartoes.find(c=>c.membro_id!=='m_aca')||{});
          const alvo=MMStore.db.cartoes.find(c=>c.membro_id!=='m_aca'); if (alvo) MMStore.salvar('cartoes',Object.assign({},alvo,{nome:'HACK'}));
          const bloqueado=JSON.stringify(MMStore.db.cartoes.find(c=>c.membro_id!=='m_aca')||{})===antesCartao;
          const html=MMApp.TELAS.carteira();
          m.papel=antes.p; m.acesso=antes.a; m.membroAcesso=antes.id; return [okConta, okMov, bloqueado, html.indexOf('seu espaço')>=0]; })()""")
        ok(r == [True, True, True, True], 'Acácio grava conta e pontos dele, não mexe no que é seu, e vê "seu espaço" (%s)' % r)

        # ---- 9.10: anuidade com meta de gasto no mês
        ym = pg.evaluate("MMEngine.addMeses(MMEngine.hojeISO().slice(0,7)+'-01',-1).slice(0,7)")
        ir('cartoes')
        pg.click('[data-a="cartaoEditar"][data-id=""]'); pg.wait_for_timeout(200)
        pg.fill('#cn', 'Bradesco Visa Infinite')
        pg.click('[data-a="cartaoProximo"]'); pg.wait_for_timeout(200)
        pg.fill('#cA', ''); pg.type('#cA', '126000'); pg.locator('#cA').dispatch_event('change')
        pg.click('[data-a="cartaoAnuidade"][data-v="meta"]'); pg.wait_for_timeout(200)
        ok(pg.locator('#fxg0').input_value() == '5000' and pg.locator('#fxd1').input_value() == '100', 'meta de gasto já sugere as faixas 5 mil → 50% e 10 mil → isento')
        ok(pg.locator('#cAm').get_attribute('placeholder').endswith('105,00'), 'parcela sugerida = anuidade / 12 (%s / %s)' % (pg.locator('#cAm').get_attribute('placeholder'), pg.evaluate('MMApp.st.f.anuidade')))
        pg.fill('#gm' + ym, '12.000'); pg.wait_for_timeout(900)
        ok('isento em 1 de 1' in folha(pg), 'gasto de 12 mil no mês: isento')
        pg.click('[data-a="faixaAdd"]'); pg.wait_for_timeout(150)
        ok(pg.locator('#fxg2').count() == 1, 'dá para incluir outra faixa')
        pg.click('[data-a="faixaTirar"][data-i="2"]'); pg.wait_for_timeout(150)
        pg.screenshot(path=f'{OUT}/12-cartao-meta.png', full_page=True)
        etapa(pg, 2); pg.click('[data-a="cartaoSalvar"]'); pg.wait_for_timeout(300)
        k = pg.evaluate("MMStore.db.cartoes.find(c=>c.nome==='Bradesco Visa Infinite')")
        ok(k['anuidade_tipo'] == 'meta' and json.loads(k['anuidade_faixas']) == [{'gasto': 5000, 'desconto': 50}, {'gasto': 10000, 'desconto': 100}] and json.loads(k['gastos']) == {ym: 12000}, 'salva tipo meta, faixas e gasto do mês (%s)' % k.get('gastos'))
        ok('isento em' in pg.locator('button[data-a="cartaoEditar"]:has-text("Bradesco Visa Infinite")').inner_text(), 'lista mostra "isento" no mês passado')
        # carteira pergunta o gasto do mês anterior
        pg.evaluate("""(()=>{ const c=MMStore.db.cartoes.find(c=>c.nome==='Bradesco Visa Infinite'); MMStore.salvar('cartoes',Object.assign({},c,{gastos:'{}'})); return true; })()""")
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(250)
        ok('Quanto você gastou no Bradesco Visa Infinite' in txt(pg), 'carteira pergunta o gasto do mês anterior')
        pg.fill('#gastoMes', '6000'); pg.click('[data-a="gastoMesSalvar"]'); pg.wait_for_timeout(300)
        r = pg.evaluate("(()=>{ const c=MMStore.db.cartoes.find(c=>c.nome==='Bradesco Visa Infinite'); return MMEngine.anuidadeDoMes(c, '%s'); })()" % ym)
        ok(r['desconto'] == 50 and r['valor'] == 52.5, 'gasto de 6 mil: parcela com 50%% (%s)' % r)
        ok('Quanto você gastou no Bradesco' not in txt(pg), 'pergunta some depois de responder')
        ir('custo')
        if not pg.locator('details[data-sanfona="custoCartoes"][open]').count(): pg.click('details[data-sanfona="custoCartoes"] > summary'); pg.wait_for_timeout(150)
        ok('parcela R$ 105,00 · isento em 0 de' in txt(pg).replace('\xa0', ' '), 'custo do milheiro mostra a parcela e os meses isentos')

        # ---- 9.11: novidades relidas sozinhas quando a última leitura passou de 3 h
        r = pg.evaluate("""(()=>{ const m=MMStore.meta, antes=m.modo; m.modo='nuvem';
          const ler=(h)=>{ MMStore.salvar('config',{id:'noticias_ia',valor:JSON.stringify({data:MMEngine.hojeISO(),itens:[],lido_em:new Date(Date.now()-h*3600e3).toISOString()})}); return MMApp.H.noticiasVelhas(); };
          const r=[ler(4), ler(1)]; m.modo=antes; return r; })()""")
        ok(r == [True, False], 'relê sozinho só quando a última leitura tem mais de 3 h (%s)' % r)
        ir('novidades')
        ok('Atualizado ' in txt(pg) and 'O app lê os sites' not in txt(pg), 'Novidades: só a hora da leitura, sem o texto explicativo')

        # ---- 9.12: Carteira → Últimos lançamentos
        pg.evaluate("""(()=>{ const c=MMStore.db.contas.find(c=>c.programa_id==='p_smiles'&&!c.excluido);
          MMStore.salvar('movimentos',{id:'mv_ult1',conta_id:c.id,data:MMEngine.hojeISO(),tipo:'credito',origem:'cartao',descricao:'fatura velha',pontos:111});
          MMStore.salvar('movimentos',{id:'mv_ult2',conta_id:c.id,data:MMEngine.addDias(MMEngine.hojeISO(),-20),tipo:'credito',origem:'bonus',descricao:'bônus lançado agora',pontos:222});
          MMStore.db.movimentos.find(m=>m.id==='mv_ult1').criado_em=new Date(Date.now()-3600e3).toISOString(); return true; })()""")
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(250)
        pg.click('[data-a="ultimosLanc"]'); pg.wait_for_timeout(300)
        t = txt(pg)
        ok('Últimos lançamentos' in t and 'Do mais recente' in t, 'botão da Carteira abre o Extrato nos últimos lançamentos')
        ok(0 <= t.find('bônus lançado agora') < t.find('fatura velha'), 'ordem de lançamento: o último lançado vem primeiro, mesmo com data mais antiga')
        ok(pg.locator('[data-a="extratoPdf"]').count() == 0, 'sem botão de PDF nesse modo')
        pg.screenshot(path=f'{OUT}/13-ultimos.png', full_page=True)
        pg.click('[data-a="extModo"][data-v="programa"]'); pg.wait_for_timeout(250)
        ok(pg.locator('.doc-extrato').count() == 1, 'volta para o extrato por programa')

        # ---- 9.13: barra de notícias andando na Carteira, notícias em inglês traduzidas, atalhos com olhinho
        pg.evaluate("""(()=>{ const hj=MMEngine.hojeISO();
          MMStore.salvar('config',{id:'noticias_ia',valor:JSON.stringify({data:hj,lido_em:new Date().toISOString(),itens:[
            {tipo:'promocao',titulo:'ALL Accor: 5.000 pontos bônus',programas:['Accor ALL'],data:hj,fonte:'https://pp.com/accor',traduzido:true},
            {tipo:'resgate',titulo:'The best award sale to Asia',resumo:'Business class for 60k miles',programas:['AAdvantage'],data:hj,fonte:'https://omaat.com/x',idioma:'en'}]})});
          window._trad=null; MMStore.ia=function(a,d){ window._trad={a:a,d:d}; return Promise.resolve({textos:d.textos.map(t=>'Tradução: '+t)}); };
          MMStore.meta.modo='nuvem'; MMStore.meta.ultimaSync=new Date().toISOString(); MMApp.H.traduzirGuardadas(); return true; })()""")
        pg.wait_for_timeout(300)
        ok(pg.evaluate("window._trad && window._trad.a") == 'traduzir', 'notícia guardada em inglês vai para o tradutor')
        pg.evaluate("MMStore.meta.modo='local'; true")
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(300)
        tk = pg.locator('.ticker').inner_text()
        ok(pg.locator('.ticker .tk-faixa').count() == 1 and 'ALL Accor: 5.000 pontos bônus' in tk and 'Tradução: The best award sale' in tk, 'barra de notícias andando na Carteira, já traduzida')
        ok(pg.evaluate("getComputedStyle(document.querySelector('.tk-faixa')).animationName") == 'tkAndar', 'a barra anda (animação)')
        ok(pg.locator('.aviso[data-t="vip"]').count() == 0 and pg.locator('[data-a="atalhosOlho"]').count() == 1, 'Sala VIP e afins ficam escondidos atrás do olhinho')
        pg.screenshot(path=f'{OUT}/14-carteira-ticker.png', full_page=False)
        pg.click('[data-a="atalhosOlho"]'); pg.wait_for_timeout(250)
        ok(pg.locator('.aviso[data-t="vip"]').count() == 1, 'tocando no olhinho aparecem de novo')
        pg.click('[data-a="atalhosOlho"]'); pg.wait_for_timeout(250)
        ok(pg.locator('.aviso[data-t="vip"]').count() == 0, 'e escondem de novo')

        # ---- 9.14: Mais → resumo por e-mail com status e "Enviar agora"
        r = pg.evaluate("""(()=>{ const m=MMStore.meta, antes=m.modo; m.modo='nuvem';
          MMStore.salvar('config',{id:'resumo_status',valor:JSON.stringify({em:new Date(Date.now()-30*3600e3).toISOString(),ok:true,para:'eu@x.com'})});
          window._res=null; MMStore.ia=function(a,d){ window._res=a; return Promise.resolve({assunto:'ok',para:'eu@x.com',gatilho_recriado:true}); };
          const h=MMApp.TELAS.mais(); MMApp.A.resumoAgora(); m.modo=antes;
          return [h.indexOf('não saiu nas últimas 24 h')>=0, h.indexOf('data-a="resumoAgora"')>=0]; })()""")
        pg.wait_for_timeout(300)
        ok(r == [True, True], 'Mais mostra o status do resumo e o botão Enviar agora (%s)' % r)
        ok(pg.evaluate("window._res") == 'resumo_agora', 'Enviar agora chama o servidor')

        # ---- 9.15: pontos do Acácio dentro da conta Accor (saldo inicial, reserva meio a meio, ganhos divididos se quiser)
        info = pg.evaluate("""(()=>{ const eu=MMApp.H.membros().find(m=>m.id!=='m_aca'), acc=MMApp.H.programas().find(p=>/accor/i.test(p.nome));
          const ja=MMStore.db.contas.find(c=>c.membro_id===eu.id&&c.programa_id===acc.id&&MMEngine.vivo(c)); if(ja) MMStore.excluir('contas',ja.id);
          MMStore.salvar('contas',{id:'c_acc15',membro_id:eu.id,programa_id:acc.id});
          MMStore.db.movimentos.filter(m=>m.conta_id==='c_acc15').forEach(m=>MMStore.excluir('movimentos',m.id));
          const d=MMEngine.addDias(MMEngine.hojeISO(),-6);
          MMStore.salvar('movimentos',{id:'mv_acc15',conta_id:'c_acc15',data:d,tipo:'saldo_inicial',pontos:7000,origem:'inicial'});
          return {eu:eu.id, acc:acc.id, d:d}; })()""")
        pg.evaluate("MMApp.A.parteSaldoAbrir({id:'c_acc15'})"); pg.wait_for_timeout(200)
        pg.select_option('#psq', 'm_aca'); pg.fill('#psp', '5000'); pg.wait_for_timeout(900)
        ok('12.000' in folha(pg), 'mostra como a conta fica: 7.000 seus + 5.000 do Acácio')
        pg.click('[data-a="parteSaldoSalvar"]'); pg.wait_for_timeout(250)
        r = pg.evaluate("(()=>{ const m=MMStore.db.movimentos.find(m=>m.conta_id==='c_acc15'&&m.origem==='parte'); return [m.tipo,m.pontos,m.divide_com,m.divide_pts,m.data, MMApp.H.parteDe('c_acc15').m_aca]; })()")
        ok(r == ['saldo_inicial', 5000, 'm_aca', 5000, info['d'], 5000], 'parte do Acácio guardada no saldo inicial da conta (%s)' % r)
        # reserva paga com 2.000 pts: 1.000 saem da parte dele; ganhos não divididos
        pg.evaluate("""MMApp.H.abrirFolha('reserva',{membro_id:'%s',programa_id:'%s',hotel:'Ibis Teste',cidade:'SP',checkin:MMEngine.hojeISO(),checkout:MMEngine.addDias(MMEngine.hojeISO(),1),valor:'600',moeda:'BRL',pts_por_10:25,situacao:'prevista',comPontos:true,pts_usados:'2000',valor_pontos:'200',reservado_em:MMEngine.hojeISO()}); MMApp.st.reservaPasso=1; MMApp.render(); true""" % (info['eu'], info['acc']))
        pg.wait_for_timeout(250)
        pg.select_option('#rdv', 'm_aca'); pg.wait_for_timeout(300)
        ok(pg.locator('#rdp').input_value() in ('1000', '1.000'), 'sugere metade dos pontos usados da parte dele')
        ok('Acacio: −1.000' in folha(pg), 'mostra quanto sai de cada um')
        ok(pg.locator('[data-a="reservaDivGanho"][aria-pressed="false"]').count() == 1, 'pontos ganhos: por padrão não divide')
        pg.screenshot(path=f'{OUT}/15-reserva-dividida.png', full_page=True)
        pg.evaluate("MMApp.A.reservaSalvar()"); pg.wait_for_timeout(300)
        r = pg.evaluate("""(()=>{ const rv=MMStore.db.reservas.find(r=>r.hotel==='Ibis Teste'), m=MMStore.db.movimentos.find(m=>m.id===rv.mov_resgate);
          return [rv.divide_com, String(rv.divide_pct), rv.resgate_parte, m.tipo, m.pontos, m.divide_com, m.divide_pts, MMApp.H.parteDe('c_acc15').m_aca]; })()""")
        ok(r == ['m_aca', '', 1000, 'debito', 2000, 'm_aca', 1000, 4000], 'reserva: −2.000 na conta, 1.000 da parte do Acácio (%s)' % r)
        ok(pg.evaluate("(()=>{ const rv=MMStore.db.reservas.find(r=>r.hotel==='Ibis Teste'); MMApp.A.reservaCreditar && MMApp.A.reservaCreditar({id:rv.id}); return MMApp.st.f && MMApp.st.f.divide_com; })()") in ('', None), 'ao creditar a estadia, não divide os ganhos (não foi pedido)')
        pg.evaluate("MMApp.H.fecharFolha && MMApp.H.fecharFolha(); true")
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(300)
        lin = pg.locator('.linha-prog:has-text("Accor")').first.inner_text()
        ok('Acacio 4.000' in lin and 'na conta de' in lin, 'carteira mostra a parte do Acácio dentro da conta (%s)' % lin.replace('\n', ' | '))
        # extrato só da parte dele, para prestar contas
        pg.evaluate("MMApp.A.extratoParte({m:'m_aca', p:'%s'})" % info['acc']); pg.wait_for_timeout(300)
        t = txt(pg)
        ok('parte guardada na conta de' in t and 'Saldo inicial — parte de Acacio' in t and '4.000' in t, 'extrato da parte do Acácio (saldo inicial, reserva) pronto para PDF [%s]' % t[:900].replace('\n', ' | '))
        pg.evaluate("MMApp.st.filtro=''; true")
        # lançamento de saída também pode sair da parte dele, em pontos
        pg.evaluate("MMApp.H.abrirFolha('lancar', Object.assign({}, {sentido:'saida',membro:'%s',programa:'%s',qtd:'3000',origem:'resgate',data:MMEngine.hojeISO(),descricao:'',divide_com:'m_aca',divide_pct:50,divide_modo:'pts',divide_pts:'500'})); true" % (info['eu'], info['acc']))
        pg.wait_for_timeout(250)
        ok('sai também da parte de' in folha(pg).lower() and '500 da parte de Acacio' in folha(pg), 'saída avulsa também pode sair da parte dele (em pontos) [%s]' % folha(pg)[-400:].replace('\n', ' | '))
        pg.evaluate("MMApp.H.fecharFolha && MMApp.H.fecharFolha(); true")

        # ---- 9.18: notícias repetidas juntadas, tarefa a partir da notícia, promoção sem fim
        pg.evaluate("""(()=>{ const hj=MMEngine.hojeISO();
          MMStore.salvar('config',{id:'noticias_ia',valor:JSON.stringify({data:hj,lido_em:new Date().toISOString(),itens:[]})});
          window._lista=[
            {tipo:'promocao',titulo:'ALL Accor dá 5.000 pontos bônus em reservas até o dia 28',resumo:'Reserve até 28/12.',programas:['Accor ALL'],data:hj,fonte:'https://pp.com/accor5000',fonte_nome:'Passageiro de Primeira'},
            {tipo:'promocao',titulo:'Accor ALL dá 5.000 pontos bônus em reservas até dia 28',resumo:'',programas:['Accor ALL'],data:hj,fonte:'https://md.com/accor',fonte_nome:'Melhores Destinos'},
            {tipo:'resgate',titulo:'LATAM tem passagens nacionais a partir de 4.841 milhas',programas:['LATAM Pass'],data:hj,fonte:'https://pp.com/latam',fonte_nome:'Passageiro de Primeira'}];
          MMStore.ia=function(a){ return Promise.resolve({itens:window._lista,fontes:[],organizado:true,lidas:3}); };
          return true; })()""")
        ir('novidades'); pg.click('[data-a="notBuscar"]'); pg.wait_for_timeout(500)
        t = txt(pg)
        ok(t.count('5.000 pontos bônus') == 1 and 'também em 1 site' in t, 'a mesma notícia de dois sites aparece uma vez só (também em 1 site)')
        pg.click('[data-a="tarefaDaNoticia"][data-k="https://pp.com/accor5000"]'); pg.wait_for_timeout(250)
        prazo = pg.locator('#tfP').input_value()
        ok(prazo.endswith('-12-28'), 'tarefa já vem com o prazo da notícia (%s)' % prazo)
        pg.click('[data-a="tarefaSalvar"]'); pg.wait_for_timeout(250)
        ir('vencimentos'); pg.wait_for_timeout(200)
        ok(pg.locator('[data-tarefas] :text("ALL Accor dá 5.000")').count() >= 1, 'tarefa aparece em Vencimentos')
        pg.click('[data-tarefas] [data-a="tarefaFeita"]'); pg.wait_for_timeout(200)
        ok(pg.evaluate("JSON.parse(MMStore.db.config.find(c=>c.id==='tarefas').valor).itens[0].feita") is True, 'marca a tarefa como feita')
        # tarefa vencendo logo aparece na Carteira
        pg.evaluate("""(()=>{ const l=JSON.parse(MMStore.db.config.find(c=>c.id==='tarefas').valor).itens; l.push({id:'tf2',titulo:'Usar voucher Ibis',prazo:MMEngine.addDias(MMEngine.hojeISO(),2),feita:false}); MMStore.salvar('config',{id:'tarefas',valor:JSON.stringify({itens:l})}); return true; })()""")
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(250)
        ok('Tarefa:' in txt(pg) and 'Usar voucher Ibis' in txt(pg), 'carteira lembra a tarefa com prazo em 2 dias')
        # promoção sem fim: prazo pelo texto ou botão "informar fim"
        pg.evaluate("""(()=>{ MMStore.salvar('promocoes',{id:'pm_t1',origem:'Livelo',destino:'Smiles',bonus_pct:90,inicio:MMEngine.addDias(MMEngine.hojeISO(),-1),fim:'',condicao:'Bônus para transferências até 30/12'});
          MMStore.salvar('promocoes',{id:'pm_t2',origem:'Esfera',destino:'Smiles',bonus_pct:70,inicio:MMEngine.addDias(MMEngine.hojeISO(),-1),fim:'',condicao:'Bônus para clientes'}); return true; })()""")
        mais('Promoções'); pg.wait_for_timeout(250)
        t = txt(pg)
        ok('30/12/2026 (pelo texto)' in t or '30/12/2026' in t, 'fim lido da condição da promoção')
        ok(pg.locator('button:has-text("informar fim")').count() >= 1, 'promoção sem prazo tem "informar fim"')
        pg.click('button:has-text("informar fim")'); pg.wait_for_timeout(200)
        ok(pg.locator('#pmF').count() == 1, 'abre a promoção para colocar a data fim')
        pg.evaluate("MMApp.H.fecharFolha(); true")

        # ---- 9.19: imperdíveis e filtro por programa nas Novidades
        pg.evaluate("""(()=>{ const hj=MMEngine.hojeISO();
          MMStore.salvar('config',{id:'noticias_ia',valor:JSON.stringify({data:hj,lido_em:new Date().toISOString(),itens:[
            {tipo:'promocao',titulo:'ALL Accor lança promoção com 5.000 pontos bônus e sem estadia mínima',resumo:'Uma reserva já vale.',programas:['Accor ALL'],data:hj,fonte:'https://pp.com/a1'},
            {tipo:'transferencia',titulo:'Livelo dá 60% de bônus para a Smiles',bonus_pct:60,programas:['Livelo','Smiles'],data:hj,fonte:'https://pp.com/a2'},
            {tipo:'resgate',titulo:'LATAM tem passagens a partir de 4.841 milhas',programas:['LATAM Pass'],data:hj,fonte:'https://pp.com/a3'},
            {tipo:'noticia',titulo:'Iberia muda regras',programas:['Iberia Plus'],data:hj,fonte:'https://pp.com/a4'}]})}); return true; })()""")
        ir('novidades')
        ok(pg.locator('[data-a="notFiltro"][data-v="imperdivel"]').inner_text().strip().endswith('(1)'), 'chip Imperdíveis mostra quantas há')
        pg.click('[data-a="notFiltro"][data-v="imperdivel"]'); pg.wait_for_timeout(200)
        t = txt(pg)
        ok('5.000 pontos bônus' in t and 'Livelo dá 60%' not in t and '5.000 pontos extras numa ação só' in t, 'Imperdíveis: a da Accor (5 mil pts numa reserva) com o motivo')
        pg.screenshot(path=f'{OUT}/16-imperdiveis.png', full_page=False)
        pg.click('[data-a="notFiltro"][data-v=""]'); pg.wait_for_timeout(200)
        smiles = pg.evaluate("MMApp.H.programas().find(p=>p.nome==='Smiles').id")
        pg.select_option('#notProg', smiles); pg.wait_for_timeout(250)
        t = txt(pg)
        ok('Livelo dá 60%' in t and 'ALL Accor' not in t and 'LATAM tem' not in t, 'filtro por programa (Smiles)')
        opts = pg.locator('#notProg option').all_inner_texts()
        ok(any('Iberia Plus (não cadastrado)' in o for o in opts), 'lista também programa citado que não é seu')
        pg.select_option('#notProg', ''); pg.wait_for_timeout(200)

        # ---- 9.20: barra de baixo com Compras, compras pontuadas arquivadas, lançar sem teclado, sessão longa
        barra = [x.strip() for x in pg.locator('.nav > button:visible').all_inner_texts()]
        ok('Compras' in barra and 'Sala VIP' not in barra, 'barra de baixo: Compras no lugar da Sala VIP (%s)' % barra)
        pg.click('.nav button:has-text("Mais")'); pg.wait_for_timeout(200)
        ok(pg.locator('.linha:has-text("Sala VIP")').count() == 1, 'Sala VIP continua em Mais')
        pg.evaluate("""(()=>{ const m=MMApp.H.membros()[0], p=MMApp.H.programas()[0], hj=MMEngine.hojeISO();
          MMStore.salvar('compras',{id:'cp_ok',membro_id:m.id,programa_id:p.id,loja:'Loja Já Pontuou',data:MMEngine.addDias(hj,-40),valor:100,pts_por_real:5,pts_previstos:500,situacao:'creditada',pts_recebidos:500,prazo:MMEngine.addDias(hj,-5)});
          MMStore.salvar('compras',{id:'cp_ab',membro_id:m.id,programa_id:p.id,loja:'Loja Esperando',data:MMEngine.addDias(hj,-3),valor:100,pts_por_real:5,pts_previstos:500,situacao:'pendente',prazo:MMEngine.addDias(hj,20)}); return true; })()""")
        pg.click('.nav button:has-text("Compras")'); pg.wait_for_timeout(250)
        t = txt(pg)
        ok('Loja Esperando' in t and 'Loja Já Pontuou' not in t, 'compra já pontuada fica arquivada')
        pg.click('[data-a="comprasArquivo"]'); pg.wait_for_timeout(200)
        ok('Loja Já Pontuou' in txt(pg), '"Ver as já pontuadas" mostra o arquivo')
        pg.click('[data-a="comprasArquivo"]'); pg.wait_for_timeout(200)
        # lançar: sem teclado na tela, campo de pontos com foco, Enter lança, extras em "Mais opções"
        pg.click('.nav .mais'); pg.wait_for_timeout(450)
        ok(pg.locator('.folha .teclado').count() == 0, 'sem o teclado numérico na tela')
        ok(pg.evaluate("document.activeElement && document.activeElement.id") == 'qtd', 'o campo de pontos já abre com o cursor (teclado do celular)')
        ok(pg.locator('.mais-opcoes:not([open])').count() == 1 and pg.locator('#data:visible').count() == 0, 'data, observação, validade e divisão ficam em "Mais opções"')
        antes = pg.evaluate("MMStore.db.movimentos.length")
        pg.fill('#qtd', '1234'); pg.press('#qtd', 'Enter'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MMStore.db.movimentos.length") == antes + 1 and pg.locator('.folha').count() == 0, 'Enter no campo de pontos já lança')
        pg.screenshot(path=f'{OUT}/17-lancar.png', full_page=False)
        # sessão longa: com sessão guardada, o app não precisa do login do Google
        r = pg.evaluate("""(()=>{ localStorage.setItem('mm_token','g'); localStorage.setItem('mm_exp', String(Date.now()-1000));
          localStorage.setItem('mm_sessao','mms_x'); localStorage.setItem('mm_sessao_exp', String(Date.now()+59*864e5));
          const a = MMStore.auth.token(); localStorage.setItem('mm_sessao_exp', String(Date.now()-1)); const b = MMStore.auth.token();
          ['mm_token','mm_exp','mm_sessao','mm_sessao_exp'].forEach(k=>localStorage.removeItem(k)); return [a, b]; })()""")
        ok(r == ['mms_x', None], 'usa a sessão de 60 dias quando o login do Google (1 h) já expirou (%s)' % r)

        # ---- 11.1: topo da Carteira só com família e quem divide pontos; convidado não vê nomes
        pg.evaluate("""(()=>{ MMStore.salvar('membros',{id:'m_ana',nome:'Ana Amiga',privado:true,acesso:'proprio',email:'ana@x.com'}); return true; })()""")
        pg.click('.nav button:has-text("Carteira")'); pg.wait_for_timeout(250)
        chips = pg.locator('main .chips').first.inner_text()
        ok('Ana Amiga' not in chips and 'Acacio' in chips and 'Mãe' in chips, 'topo: sem a amiga privada que não divide nada; Acácio (divide) e Mãe aparecem (%s)' % chips.replace('\n', ' '))
        r = pg.evaluate("""(()=>{ const m=MMStore.meta, p=m.papel; m.papel='membro'; MMApp.render(); const main=document.querySelector('main').innerText; const tem=!!document.querySelector('main .chips [data-a="filtro"]'); m.papel=p; MMApp.render(); return [tem, /Olá, Denilson/.test(main)]; })()""")
        ok(r == [False, False], 'convidado não vê nomes no topo nem o nome do dono (%s)' % r)

        # ---- 11.8: Sala VIP por sala (vários cartões na mesma), filtros, United Club "(2 acessos/ano)"
        pg.evaluate("""(function(){ var S=MMStore;
          S.salvar('cartoes',{id:'k_plat',nome:'The Platinum Card',banco:'Bradesco',membro_id:'m_eu',cor:'#B0B0B0'});
          S.salvar('cartoes',{id:'k_hor',nome:'Bradesco Horizon',banco:'Bradesco',membro_id:'m_eu',cor:'#17151F'});
          var v=function(id,nome,item,cart,ac){ S.salvar('vip',{id:id,nome:nome,membro_id:'m_eu',cartao_id:cart,cartao_item:item,acessos_ano:ac,convidados:0,renova:'01-01',ordem:1}); };
          v('vx1','Bradesco Lounge · The Platinum Card','Bradesco Lounge','k_plat','');
          v('vx2','Bradesco Lounge · The Platinum Card','Bradesco Lounge','k_plat','');
          v('vx3','Bradesco Lounge · Bradesco Horizon','Bradesco Lounge','k_hor','');
          v('vx4','Salas Delta (voando pela companhia) · The Platinum Card','Salas Delta (voando pela companhia)','k_plat','');
          v('vx5','Salas VIP Delta (voando pela companhia) · The Platinum Card','Salas VIP Delta (voando pela companhia)','k_plat','');
          v('vx6','United Club (2 acessos/ano) · Bradesco Horizon','United Club (2 acessos/ano)','k_hor','');
          v('vx7','Priority Pass · Bradesco Horizon','','k_hor',4);
          MMApp.st.filtro=''; MMApp.st.vipFiltro=''; MMApp.st._migVipNome=false; MMApp.H.ir('vip'); })()"""); pg.wait_for_timeout(300)
        salas = pg.evaluate("Array.from(document.querySelectorAll('.vip-sala')).map(function(s){ return {n: s.querySelector('div[style*=\"font-weight:800\"]').innerText, a: s.querySelectorAll('.vip-acesso').length, t: s.innerText}; })")
        bl = [x for x in salas if x['n'] == 'Bradesco Lounge']
        ok(len(bl) == 1 and bl[0]['a'] == 2 and 'cadastrado 2×' in bl[0]['t'], 'Bradesco Lounge aparece uma vez, com o Platinum e o Horizon (%s)' % bl)
        ok(len([x for x in salas if 'Delta' in x['n']]) == 1, '"Salas Delta" e "Salas VIP Delta" viram uma sala só')
        uc = [x for x in salas if x['n'].startswith('United Club')]
        ok(uc and '2 de 2' in uc[0]['t'] and 'ilimitado' not in uc[0]['t'].split('\n')[0], 'United Club (2 acessos/ano) não aparece mais como ilimitado (%s)' % (uc and uc[0]['t'][:80]))
        ok(pg.evaluate("MMStore.db.vip.filter(function(v){return v.id==='vx6'})[0].acessos_ano") == 2, 'o número de acessos do nome foi gravado no cadastro')
        pg.screenshot(path=f'{OUT}/22-salavip.png', full_page=True)
        pg.click('[data-a="vipFiltro"][data-v="programas"]'); pg.wait_for_timeout(150)
        nomes = pg.evaluate("Array.from(document.querySelectorAll('.vip-sala')).map(function(s){return s.innerText.split('\\n')[0]})")
        ok(any('Priority Pass' in n for n in nomes) and not any('Bradesco Lounge' in n for n in nomes), 'filtro Programas: só Priority Pass e afins (%s)' % nomes)
        pg.click('[data-a="vipFiltro"][data-v="ilimitado"]'); pg.wait_for_timeout(150)
        nomes = pg.evaluate("Array.from(document.querySelectorAll('.vip-sala')).map(function(s){return s.innerText.split('\\n')[0]})")
        ok(any('Bradesco Lounge' in n for n in nomes) and not any('United' in n or 'Priority' in n for n in nomes), 'filtro Ilimitadas (%s)' % nomes)
        pg.click('[data-a="vipFiltro"][data-v="limitado"]'); pg.wait_for_timeout(150)
        nomes = pg.evaluate("Array.from(document.querySelectorAll('.vip-sala')).map(function(s){return s.innerText.split('\\n')[0]})")
        ok(any('United' in n for n in nomes) and any('Priority' in n for n in nomes) and not any('Bradesco Lounge' in n for n in nomes), 'filtro Com limite de usos (%s)' % nomes)
        pg.screenshot(path=f'{OUT}/23-salavip-limite.png', full_page=False)
        pg.evaluate("MMApp.st.vipFiltro=''; MMApp.render(); true"); pg.wait_for_timeout(100)
        if pg.locator('[data-vipbusca]').count():
            pg.fill('[data-vipbusca]', 'horizon'); pg.wait_for_timeout(100)
            vis = pg.evaluate("Array.from(document.querySelectorAll('.vip-sala')).filter(function(s){return s.style.display!=='none'}).length")
            ok(vis >= 3, 'busca por cartão mostra as salas do Horizon (%d)' % vis)
            pg.fill('[data-vipbusca]', ''); pg.evaluate("MMApp.st.vipBusca=''; true")
        pg.click('.vip-sala:has-text("United Club") [data-a="vipUsar"]'); pg.wait_for_timeout(150)
        pg.click('[data-a="vipSalvarUso"]'); pg.wait_for_timeout(200)
        ok('1 de 2' in pg.locator('.vip-sala:has-text("United Club")').inner_text(), 'registrar uso desconta (1 de 2)')

        # ---- 11.8: cartão que pontua em 2 programas (Horizon: MileagePlus + Marriott), nacional / internacional / na parceira
        pg.evaluate("MMApp.H.ir('cartoes'); MMApp.A.cartaoEditar({id:'k_hor'}); MMApp.A.etapaIr({k:'cartaoPasso', p:1}); true"); pg.wait_for_timeout(200)
        pg.select_option('#cp', 'p_smiles'); pg.fill('#cd', '0,5'); pg.fill('[data-pt="0:int"]', '1'); pg.fill('[data-pt="0:par"]', '1'); pg.fill('[data-pt="0:parceiro"]', 'GOL')
        pg.click('[data-a="cartaoPontAdd"]'); pg.wait_for_timeout(150)
        ok(pg.input_value('#cd') == '0,5' and pg.input_value('[data-pt="0:parceiro"]') == 'GOL', 'adicionar programa não apaga o que foi digitado')
        pg.select_option('[data-ptsel="1"]', 'p_accor'); pg.fill('[data-pt="1:nac"]', '1'); pg.fill('[data-pt="1:int"]', '2'); pg.fill('[data-pt="1:par"]', '2'); pg.fill('[data-pt="1:parceiro"]', 'Accor')
        pg.screenshot(path=f'{OUT}/24-cartao-pontuacao.png', full_page=False)
        pg.evaluate("MMApp.A.cartaoSalvar(); true"); pg.wait_for_timeout(250)
        k = pg.evaluate("MMStore.db.cartoes.filter(function(c){return c.id==='k_hor'})[0]")
        pt = json.loads(k['pontuacao'] or '[]')
        ok(len(pt) == 2 and pt[0]['nac'] == 0.5 and pt[1]['int'] == 2 and pt[1]['parceiro'] == 'Accor' and k['programa_id'] == 'p_smiles' and k['pts_por_dolar'] == 0.5, 'pontuação em 2 programas guardada (%s)' % pt)
        pg.evaluate("MMApp.H.fecharFolha(); MMApp.H.ir('cartoes'); true"); pg.wait_for_timeout(150)
        lt = pg.locator('button.linha', has_text='Bradesco Horizon').inner_text()
        ok('0,5 nac.' in lt and '1 int.' in lt and '2 na Accor' in lt, 'lista de cartões mostra a pontuação dos 2 programas (%s)' % lt.replace('\n', ' | ')[:160])
        pg.screenshot(path=f'{OUT}/25-cartoes-pontuacao.png', full_page=False)
        pg.evaluate("MMApp.st.qcValor=String(5.4*1000); MMApp.st.qcTipo='internacional'; MMApp.H.ir('qualcartao'); true"); pg.wait_for_timeout(200)
        qc = pg.locator('main').inner_text()
        cot = pg.evaluate("(MMApp.H.cotacao && MMApp.H.cotacao('USD','BRL')) || 5.5"); pg.evaluate("MMApp.st.qcValor=String(%s*1000); MMApp.render(); true" % cot); pg.wait_for_timeout(150); qc = pg.locator('main').inner_text()
        ok('+3.000' in qc and '+1.000' in qc and '+2.000' in qc, 'Qual cartão usar: internacional soma os 2 programas (+1.000 + 2.000)')
        pg.screenshot(path=f'{OUT}/26-qualcartao.png', full_page=False)
        pg.evaluate("MMApp.st.qcTipo='nacional'; MMApp.H.ir('carteira'); true")

        # ---- 11.5: cartão novo bloqueado (pendente de desbloqueio)
        pg.evaluate("MMApp.H.ir('cartoes'); MMApp.A.cartaoEditar({id:''}); true"); pg.wait_for_timeout(200)
        pg.fill('#cn', 'XP Visa Infinite')
        ok(pg.locator('[data-a="cartaoFuncao"].on').inner_text() == 'Crédito', 'cartão novo começa como Crédito')
        pg.click('[data-a="cartaoFuncao"][data-v="multiplo"]'); pg.wait_for_timeout(100)
        pg.click('[data-a="cartaoBloq"]'); pg.wait_for_timeout(150)
        ok(pg.locator('#cBr').is_visible() and pg.locator('#cBr').input_value() == pg.evaluate("MMApp.H.hoje()"), 'ligar "Cartão bloqueado" mostra "Recebido em" com a data de hoje')
        pg.screenshot(path=f'{OUT}/20-cartao-bloqueado-form.png', full_page=False)
        pg.type('#cVl', '0831'); pg.wait_for_timeout(100)
        ok(pg.locator('#cVl').input_value() == '08/31', 'validade põe a barra sozinha (%s)' % pg.locator('#cVl').input_value())
        pg.evaluate("MMApp.A.cartaoSalvar(); true"); pg.wait_for_timeout(250)
        kb = pg.evaluate("MMStore.db.cartoes.filter(function(c){return c.nome==='XP Visa Infinite'})[0]")
        ok(kb and kb['funcao'] == 'multiplo', 'função múltiplo guardada')
        ok(kb and kb['validade_mes'] == '2031-08' and kb['status_em'], 'validade guardada como mês/ano e situação marcada para o Finanças (%s)' % (kb and {k: kb.get(k) for k in ('validade_mes', 'status_em')}))
        ok(kb and kb['bloqueado'] is True and kb['recebido_em'], 'cartão salvo como bloqueado (%s)' % (kb and {k: kb[k] for k in ('bloqueado', 'recebido_em')}))
        pg.evaluate("MMApp.H.fecharFolha(); MMApp.H.ir('cartoes'); true"); pg.wait_for_timeout(200)
        linha = pg.locator('button.linha', has_text='XP Visa Infinite')
        ok(linha.count() == 1 and 'bloqueado' in linha.inner_text() and 'aguardando desbloqueio' in linha.inner_text(), 'lista mostra a etiqueta "bloqueado" e "aguardando desbloqueio"')
        pg.screenshot(path=f'{OUT}/21-cartoes-bloqueado.png', full_page=False)
        ok('val. 08/31' in linha.inner_text() and 'múltiplo' in linha.inner_text(), 'lista mostra a validade e a função')
        # validade perto do fim: etiqueta "vence MM/AA"
        pg.evaluate("(function(){ var c=MMStore.db.cartoes.filter(function(c){return c.nome==='XP Visa Infinite'})[0]; var ym=MMEngine.addMeses(MMApp.H.hoje().slice(0,7)+'-01',1).slice(0,7); MMStore.salvar('cartoes', Object.assign({}, c, {validade_mes: ym})); MMApp.render(); })()"); pg.wait_for_timeout(150)
        ok('vence ' in pg.locator('button.linha', has_text='XP Visa Infinite').inner_text(), 'validade no mês que vem: etiqueta "vence MM/AA"')
        linha = pg.locator('button.linha', has_text='XP Visa Infinite')
        linha.click(); pg.wait_for_selector('[data-a="cartaoDesbloquear"]')
        pg.click('[data-a="cartaoDesbloquear"]'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MMStore.db.cartoes.filter(function(c){return c.nome==='XP Visa Infinite'})[0].bloqueado") is False and pg.locator('[data-a="cartaoDesbloquear"]').count() == 0, '"Já desbloqueei" tira o bloqueio')
        pg.evaluate("MMApp.H.fecharFolha(); MMApp.H.ir('carteira'); true"); pg.wait_for_timeout(150)

        # ---- 11.2/11.3: "Enviar" gera o PDF do extrato e compartilha o ARQUIVO (resumo do mês do Acácio)
        pg.evaluate("""window._share=null; navigator.canShare=function(d){ return !!(d && d.files); };
          navigator.share=function(d){ window._share=d; if (d.files) { return d.files[0].slice(0,5).text().then(function(t){ window._pdfIni=t; window._pdfNome=d.files[0].name; window._pdfTam=d.files[0].size; window._pdfTipo=d.files[0].type; }); } return Promise.resolve(); }; true""")
        pg.evaluate("MMApp.A.resumoMesParte({m:'m_aca', p:'%s'})" % info['acc'])
        pg.wait_for_function("window._pdfIni", timeout=20000)
        pdf = pg.evaluate("({ini:window._pdfIni, nome:window._pdfNome, tam:window._pdfTam, tipo:window._pdfTipo, leg:window._share.text})")
        ok(pdf['ini'] == '%PDF-' and pdf['tipo'] == 'application/pdf' and pdf['tam'] > 8000 and pdf['nome'].startswith('Extrato - Acacio') and pdf['nome'].endswith('.pdf'), 'Enviar compartilha o ARQUIVO PDF do extrato (%s)' % pdf)
        ok('Extrato de Acacio' in (pdf['leg'] or ''), 'o PDF vai com uma legenda curta')
        # PDF de verdade, com o conteúdo do extrato (texto desenhado como imagem: confere páginas e tamanho)
        b64 = pg.evaluate("MMApp.st.pdfPronto.blob.arrayBuffer().then(function(b){ var s='',u=new Uint8Array(b); for (var i=0;i<u.length;i++) s+=String.fromCharCode(u[i]); return btoa(s); })")
        import base64; open(f'{OUT}/extrato-acacio.pdf', 'wb').write(base64.b64decode(b64))
        pg.screenshot(path=f'{OUT}/18-extrato-compartilhar.png', full_page=False)
        # celular que pede um novo toque: abre a folha com o botão "Compartilhar o PDF"
        pg.evaluate("window._pdfIni=null; navigator.share=function(d){ return Promise.reject(Object.assign(new Error('x'),{name:'NotAllowedError'})); }; true")
        pg.click('[data-a="extratoCompartilhar"]'); pg.wait_for_selector('[data-a="pdfCompartilhar"]', timeout=20000)
        ok(pg.locator('.folha .pdf-pronto').count() == 1, 'sem permissão na hora: folha com o PDF pronto e o botão de compartilhar')
        pg.evaluate("MMApp.H.fecharFolha(); true")
        # computador (sem compartilhar arquivos): baixa o PDF e oferece o texto
        pg.evaluate("navigator.canShare=undefined; true")
        pg.click('[data-a="extratoCompartilhar"]'); pg.wait_for_selector('.folha [data-a="pdfBaixar"]', timeout=20000)
        with pg.expect_download() as dl: pg.click('.folha [data-a="pdfBaixar"]')
        ok(dl.value.suggested_filename.endswith('.pdf'), 'no computador o PDF é baixado (%s)' % dl.value.suggested_filename)
        pg.click('.folha .mais-opcoes summary')
        ok(pg.locator('.folha a[href^="https://wa.me/?text="]').count() == 1 and 'Saldo em' in pg.locator('.folha textarea').input_value(), 'continua dando para mandar só o texto')
        pg.screenshot(path=f'{OUT}/19-extrato-pdf-folha.png', full_page=False)
        pg.evaluate("MMApp.H.fecharFolha(); MMApp.st.filtro=''; true")

        erros2 = [e for e in erros if 'ERR_FAILED' not in e and 'net::' not in e]
        ok(not erros2, 'sem erros no console: ' + '; '.join(erros2[:3]))
        b.close()
finally:
    srv.terminate()
print('\nFALHAS: %d' % len(falhas))
sys.exit(1 if falhas else 0)
