"""Capturador da Central de Ajuda.

Abre o sistema com o Supabase simulado (ferramentas/supabase_simulado.js) e o cenário de
demonstração (ferramentas/cenario_ajuda.js: nomes, telefones e valores inventados), tira os
prints de cada tela e mede, no mesmo instante, onde fica cada ponto do passo a passo
(em % da imagem). Grava as imagens em ajuda/*.webp e os pontos em ajuda_pontos.js.

Uso:  python3 ferramentas/ajuda_prints.py
Precisa de: playwright (Chromium) e Pillow.
"""
import json, os, shutil, subprocess, sys, tempfile, time, io
from playwright.sync_api import sync_playwright
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'ajuda')
W = 1366

def montar_site():
    d = tempfile.mkdtemp(prefix='ajuda-site-')
    for f in ['index.html', 'app.js', 'supa.js', 'tabela.js', 'config.js', 'logo.jpg', 'ajuda_conteudo.js', 'sw.js', 'manifest.webmanifest', 'icone-192.png']:
        if os.path.exists(os.path.join(RAIZ, f)): shutil.copy(os.path.join(RAIZ, f), d)
    if os.path.exists(os.path.join(RAIZ, 'ajuda_pontos.js')): shutil.copy(os.path.join(RAIZ, 'ajuda_pontos.js'), d)
    else: open(os.path.join(d, 'ajuda_pontos.js'), 'w').write('window.AJ_PONTOS={};')
    if os.path.isdir(os.path.join(RAIZ, 'fonts')): shutil.copytree(os.path.join(RAIZ, 'fonts'), os.path.join(d, 'fonts'))
    os.makedirs(os.path.join(d, 'vendor'))
    shutil.copy(os.path.join(RAIZ, 'ferramentas', 'supabase_simulado.js'), os.path.join(d, 'vendor', 'supabase.js'))
    if os.path.isdir(SAIDA): shutil.copytree(SAIDA, os.path.join(d, 'ajuda'))
    return d

CENARIO = open(os.path.join(RAIZ, 'ferramentas', 'cenario_ajuda.js'), encoding='utf-8').read()
pontos, faltas = {}, []

def entrar(b, email, mobile=False):
    kw = dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2) if mobile else dict(viewport={'width': W, 'height': 860})
    ctx = b.new_context(color_scheme='light', locale='pt-BR', timezone_id='America/Fortaleza', **kw)
    pg = ctx.new_page()
    pg.goto('http://localhost:8776/'); pg.wait_for_timeout(600); pg.evaluate(CENARIO)
    pg.evaluate("localStorage.setItem('atelie-tema','claro')")
    pg.fill('#lgEmail', email); pg.fill('#lgSenha', 'senha1234'); pg.click('#lgForm button[type=submit]'); pg.wait_for_timeout(1500)
    return ctx, pg

def ir(pg, h, t=900):
    pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(t)

def tela(pg, nome, pts, topo=0, altura=860, alvo_topo=None, escala=1, recorte=None):
    """Print da janela com 'altura' px de altura, rolada até 'topo' (ou até o elemento alvo_topo),
    e os pontos medidos nela no mesmo instante."""
    vw = pg.viewport_size['width']
    if vw < 600: altura = pg.viewport_size['height']
    pg.set_viewport_size({'width': vw, 'height': altura}); pg.wait_for_timeout(250)
    pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(100)
    if alvo_topo:
        bb = pg.locator(alvo_topo).first.bounding_box()
        topo = max(0, int(bb['y']) - 84) if bb else 0
    pg.evaluate(f'window.scrollTo(0,{topo})'); pg.wait_for_timeout(250)
    png = pg.screenshot()
    im = Image.open(io.BytesIO(png)).convert('RGB')
    x0, y0, x1, y1 = 0, 0, vw, altura
    if recorte:
        rb = pg.locator(recorte).first.bounding_box()
        if rb:
            x0, y0 = max(0, int(rb['x']) - 12), max(0, int(rb['y']) - 12)
            x1, y1 = min(vw, int(rb['x'] + rb['width']) + 12), min(altura, int(rb['y'] + rb['height']) + 12)
            im = im.crop((x0 * im.width // vw, y0 * im.height // altura, x1 * im.width // vw, y1 * im.height // altura))
    if im.width > 1400: im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    im.save(os.path.join(SAIDA, nome + '.webp'), 'WEBP', quality=86, method=6)
    for k, sel in pts.items():
        loc = pg.locator(sel).first
        try: bb = loc.bounding_box(timeout=1500)
        except Exception: bb = None
        if not bb: faltas.append(f'{nome}:{k} ({sel})'); continue
        x = (bb['x'] + bb['width'] / 2 - x0) / (x1 - x0) * 100
        y = (bb['y'] + bb['height'] / 2 - y0) / (y1 - y0) * 100
        if not (0 <= y <= 100): faltas.append(f'{nome}:{k} fora da imagem y={y:.0f}%'); continue
        pontos[k] = {'x': round(x, 2), 'y': round(y, 2)}
    pg.evaluate('window.scrollTo(0,0)')
    pg.set_viewport_size({'width': vw, 'height': 860 if vw > 600 else 844})

def capturar():
    os.makedirs(SAIDA, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--lang=pt-BR'])

        # ---------- administrador ----------
        ctx, pg = entrar(b, 'dono@x.com')
        ir(pg, '#painel', 1200)
        tela(pg, 'painel', {
            'painel.menu': '.sd-nav', 'painel.ajuda': '#btAjuda', 'painel.busca': '#busca', 'painel.unid': '#unitSel',
            'painel.eu': '.sd-eu-a', 'painel.acoes': '.acoes .lst', 'painel.kpis': '.kgrid .kpi >> nth=0', 'painel.pipe': '.pipe',
            'painel.hoje': '.pn-row > .card >> nth=1', 'painel.lista': '.dash table', 'painel.parados': '.pn-par a:has-text("Avisar") >> nth=0'}, altura=1300)
        pg.click('#btNotif'); pg.wait_for_timeout(700)
        tela(pg, 'sino', {'sino.botao': '#btNotif', 'sino.abas': '.sn-tabs', 'sino.item': '#sino .sn-i >> nth=1', 'sino.lida': '#sino .sn-i [data-act=sinoLer] >> nth=0',
            'sino.config': '[data-act=sinoConfig]'}, altura=620)
        pg.click('[data-act=sinoFechar]'); pg.wait_for_timeout(300)
        pg.click('#btAjuda'); pg.wait_for_timeout(500)
        tela(pg, 'ajuda_janela', {'ajuda.campo': '.ajb-campo input', 'ajuda.tela': '.ajb-lista .ajb-item >> nth=0', 'ajuda.todos': '[data-ajb-todos]'}, recorte='.ajb')
        pg.keyboard.press('Escape')

        ir(pg, '#producao', 1200)
        tela(pg, 'fluxo', {
            'fluxo.coluna1': '.cols-prod > div >> nth=0 >> h3', 'fluxo.lacre': '.cols-prod b.click >> nth=0', 'fluxo.prazo': '.cols-prod .k-pz, .cols-prod .kard .row span >> nth=0',
            'fluxo.romaneio': '[data-act=romaneio] >> nth=0', 'fluxo.enviarTodos': '[data-act=lote][data-e=recebido] >> nth=0',
            'fluxo.enviar1': 'button:has-text("Enviar à central") >> nth=1', 'fluxo.recebido': 'button:has-text("Recebido, iniciar") >> nth=1',
            'fluxo.concluir': 'button:has-text("Concluir") >> nth=0', 'fluxo.chegou': 'button:has-text("Chegou no box") >> nth=1',
            'fluxo.romaneioVolta': '[data-act=romaneio] >> nth=2', 'fluxo.avisar': '.col-cli a:has-text("Avisar") >> nth=0', 'fluxo.cliente': '.col-cli .kard >> nth=0', 'fluxo.nicho': '.col-cli .nicho >> nth=0', 'fluxo.conferencia': '[data-act=confNicho] >> nth=0'}, altura=900)

        ir(pg, '#ordens')
        tela(pg, 'ordens', {'ordens.busca': 'main input >> nth=0', 'ordens.situacao': 'main select >> nth=0', 'ordens.linha': 'tr.click >> nth=0', 'ordens.ordenar': '[data-act=ordSort][data-k=entrada]'}, altura=760)

        # OS pronta para entrega
        pg.click('tr.click:has-text("CTU-0096")'); pg.wait_for_timeout(700)
        pg.evaluate("document.querySelector('#modal').scrollTo(0,0)")
        tela(pg, 'os_pronto', {'osp.avisar': '#sheet a:has-text("avisar que está pronto")', 'osp.nicho': '.os-nicho', 'osp.voltar': '#sheet button:has-text("Voltar etapa")',
            'osp.forma': '#sheet select >> nth=1', 'osp.receber': '[data-act=receberEntregar]'}, altura=1100, recorte='#sheet')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)

        ir(pg, '#avisos', 1200)
        tela(pg, 'avisos', {'avisos.lista': '.av-it >> nth=0', 'avisos.detalhe': '.av-cab', 'avisos.agora': '[data-act=recarregarAvisos]'}, altura=860)

        ir(pg, '#relatorios', 1400)
        tela(pg, 'relatorios', {'rel.periodo': 'main button:has-text("7 dias")', 'rel.kpis': 'main .kpi >> nth=0', 'rel.evo': '[data-act=relEvo] >> nth=0'}, altura=2350)

        ir(pg, '#clientes', 1200)
        tela(pg, 'clientes', {'cli.kpis': 'main .kpi >> nth=0', 'cli.busca': '#cliQ', 'cli.ordem': '[data-act=cliOrd] >> nth=0', 'cli.linha': 'main tbody tr >> nth=0'}, altura=860)

        ir(pg, '#financeiro', 1200)
        tela(pg, 'financeiro', {'fin.mes': 'main input[type=month], main select >> nth=0', 'fin.kpis': 'main .kpi >> nth=0', 'fin.csv': '[data-act=csv]', 'fin.fechar': '[data-act=fecharMes]',
            'fin.despesa': '[data-act=addDesp]'}, altura=1500)

        ir(pg, '#notas', 1200)
        tela(pg, 'notas', {'notas.emitir': '[data-act=abrirNFE] >> nth=0'}, altura=860)
        pg.click('[data-act=abrirNFE] >> nth=0'); pg.wait_for_timeout(700)
        tela(pg, 'nfe', {'nfe.copiar': '[data-act=copiarCampo] >> nth=0', 'nfe.portal': '#sheet a:has-text("Emissor Nacional")', 'nfe.numero': '[data-act=nfeOK]'}, altura=1400, recorte='#sheet')
        pg.keyboard.press('Escape')

        # configurações
        ir(pg, '#config', 900)
        pg.click('.cfg-sec[data-sec=unidades] .cfg-h'); pg.wait_for_timeout(500)
        pg.click('[data-act=editUnid][data-id=cu] >> nth=0'); pg.wait_for_timeout(800)
        tela(pg, 'cfg_unid', {'unid.sigla': '[data-uf=sigla]', 'unid.cor': '[data-uf=cor]', 'unid.envia': '[data-uf=enviarPadrao]', 'unid.etq': '.etqprev', 'unid.feriado': '[data-act=addFer]'}, altura=1500, recorte='#sheet')
        pg.locator('.etqprev').first.screenshot(path='/tmp/etq.png', scale='device')
        Image.open('/tmp/etq.png').convert('RGB').save(os.path.join(SAIDA, 'etiqueta.webp'), 'WEBP', quality=92)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        ir(pg, '#config', 900)
        for sec, nome, pts, alt in [
            ('servicos', 'cfg_serv', {'serv.novo': '.cfg-sec[data-sec=servicos] tbody tr >> nth=0 >> input >> nth=1', 'serv.desde': '.cfg-sec[data-sec=servicos] tbody tr >> nth=0 >> input[type=date]',
                                      'serv.prazo': '.cfg-sec[data-sec=servicos] tbody tr >> nth=0 >> input >> nth=3', 'serv.salvar': '.cfg-sec[data-sec=servicos] [data-act=salvarServ] >> nth=0'}, 860),
            ('mensagens', 'cfg_msg', {'msg.novo': '[data-act=msgNovo]', 'msg.nome': '#mfNome', 'msg.vars': '.var-chip >> nth=0', 'msg.prev': '#mfPrev', 'msg.salvar': '[data-act=msgSalvar]'}, 1200),
            ('usuarios', 'cfg_usu', {'usu.funcao': 'tr[data-usu=u-bia] [data-uu=papel]', 'usu.loja': 'tr[data-usu=u-bia] [data-uu=unidade]', 'usu.salvar': 'tr[data-usu=u-bia] [data-act=salvarUsu]'}, 760),
            ('permissoes', 'cfg_perm', {'perm.marca': 'input[data-perm=atendente][data-tela=relatorios]', 'perm.padrao': '[data-act=permPadrao]', 'perm.salvar': '[data-act=salvarPerm]'}, 1300),
            ('notif', 'cfg_notif', {'notif.ativar': '[data-act=ativarPush], .cfg-sec[data-sec=notif] p.err, .cfg-sec[data-sec=notif] p.warn', 'notif.teste': '[data-act=testePush], [data-act=ativarPush], .cfg-sec[data-sec=notif] p.err', 'notif.prefs': '[data-ntpref] >> nth=0'}, 900),
        ]:
            ir(pg, '#config', 700)
            pg.click(f'.cfg-sec[data-sec={sec}] .cfg-h'); pg.wait_for_timeout(600)
            tela(pg, nome, pts, alvo_topo=f'.cfg-sec[data-sec={sec}]', altura=alt)
            pg.click(f'.cfg-sec[data-sec={sec}] .cfg-h'); pg.wait_for_timeout(300)

        ir(pg, '#perfil', 900)
        tela(pg, 'perfil', {'perfil.foto': 'main .btn:has-text("Trocar foto")', 'perfil.nome': '#pfNome', 'perfil.senha': '#snAtual'}, altura=860)
        ctx.close()

        # ---------- atendente (Center Um) ----------
        ctx, pg = entrar(b, 'bia@x.com')
        ir(pg, '#nova', 1000)
        tela(pg, 'nova_vazia', {'nova.tel': '[data-nf=tel]', 'nova.nome': '[data-nf=nome]', 'nova.item': '.item[data-i="0"] select >> nth=0',
            'nova.central': '.item[data-i="0"] label:has-text("Enviar este par")', 'nova.servico': '.item[data-i="0"] button[data-sid=s01]'}, altura=980)
        pg.fill('[data-nf=tel]', '(85) 98123-1676'); pg.wait_for_timeout(900)
        if not pg.input_value('[data-nf=nome]'): pg.fill('[data-nf=nome]', 'Camila Freitas')
        for campo, v in [('cor', 'Branco'), ('tam', '40'), ('marca', 'Nike')]:
            el = pg.query_selector(f'.item[data-i="0"] [data-it={campo}]')
            if el: el.fill(v)
        pg.evaluate("document.querySelector('.item[data-i=\"0\"] button[data-sid=\"s01\"]').click()"); pg.wait_for_timeout(250)
        pg.evaluate("document.querySelector('.item[data-i=\"0\"] button[data-sid=\"s04\"]')?.click()"); pg.wait_for_timeout(250)
        pg.click('[data-act=pagModo][data-m=total], .seg button >> nth=1'); pg.wait_for_timeout(300)
        tela(pg, 'nova_cheia', {'nova2.addPar': '[data-act=addItem]', 'nova2.pag': '.seg >> nth=0', 'nova2.resumo': '.pg-res', 'nova2.salvar': '#barNova [data-act=salvarNova]'},
             alvo_topo='[data-act=addItem]', altura=860)
        pg.evaluate("document.querySelector('#barNova [data-act=salvarNova]').click()"); pg.wait_for_timeout(1500)
        print('após salvar:', pg.evaluate("(document.querySelector('#toast')?.textContent||'')+' | modal:'+!document.querySelector('#modal').hidden"))
        pg.evaluate("document.querySelector('#modal').scrollTo(0,0)")
        tela(pg, 'os_nova', {'os.whats': '#sheet a:has-text("enviar OS")', 'os.copiar': '[data-act=copiarMsg]', 'os.pdf': '[data-act=pdfOS]',
            'os.etq': '[data-act=pdfEtq]:not([data-m])', 'os.a4': '[data-act=pdfEtq][data-m=a4]'}, altura=1100, recorte='#sheet')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)

        ir(pg, '#caixa', 1100)
        tela(pg, 'caixa', {'caixa.dia': 'main input[type=date] >> nth=0', 'caixa.kpis': 'main .kpi >> nth=0', 'caixa.formas': 'main h2:has-text("forma"), main h3:has-text("forma") >> nth=0',
            'caixa.produto': '[data-vf=item]', 'caixa.qtd': '[data-vf=qtd]', 'caixa.vender': '[data-act=vender]',
            'caixa.saidaDesc': '[data-sx=desc]', 'caixa.saidaValor': '[data-sx=valor]', 'caixa.saida': '[data-act=saida]', 'caixa.mov': 'main tbody tr >> nth=-1'}, altura=1500)
        ctx.close()

        # ---------- celular ----------
        ctx, pg = entrar(b, 'bia@x.com', mobile=True)
        ir(pg, '#painel', 1200)
        tela(pg, 'celular', {'cel.nova': '.bn-nova', 'cel.mais': '[data-act=abrirMais]', 'cel.ajuda': '#btAjuda'}, altura=844)
        ctx.close()
        b.close()

def main():
    d = montar_site()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8776', '-d', d], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try: capturar()
    finally: srv.terminate(); shutil.rmtree(d, ignore_errors=True)
    with open(os.path.join(RAIZ, 'ajuda_pontos.js'), 'w', encoding='utf-8') as f:
        f.write('/* Onde cada passo do passo a passo aponta, em % do print.\n   Medido na tela real, no mesmo instante da captura.\n   Gerado por ferramentas/ajuda_prints.py: não edite à mão. */\nwindow.AJ_PONTOS = ' + json.dumps(pontos, indent=1, ensure_ascii=False) + ';\n')
    print(f'{len(pontos)} pontos gravados.')
    if faltas: print('NÃO ENCONTRADOS:\n  ' + '\n  '.join(faltas))

if __name__ == '__main__': main()
