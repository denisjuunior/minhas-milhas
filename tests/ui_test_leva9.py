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
        pg.click('[data-a="clubePasso"][data-p="2"]'); pg.wait_for_timeout(150)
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
        ok(pg.evaluate("MMStore.db.compras.find(c=>c.id==='cp1').pts_recebidos") == 2119 and 'creditada' in pg.locator('section.cartao:has-text("Adcos")').inner_text(), 'soma ao que já caiu e fecha a compra')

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

        erros2 = [e for e in erros if 'ERR_FAILED' not in e and 'net::' not in e]
        ok(not erros2, 'sem erros no console: ' + '; '.join(erros2[:3]))
        b.close()
finally:
    srv.terminate()
print('\nFALHAS: %d' % len(falhas))
sys.exit(1 if falhas else 0)
