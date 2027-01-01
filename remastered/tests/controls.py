"""Exercise actual orders from the standalone HTML. Optional argument is a previous Core IIII save."""
from pathlib import Path
import ui45 as ui
from playwright.sync_api import sync_playwright
import sys,tempfile,json
url=(Path(__file__).resolve().parent.parent/'BranchWars-Core-IIII.html').as_uri()
out=Path(tempfile.gettempdir())/'bw4-local-tests'
out.mkdir(exist_ok=True)
def check(browser,w):
    page=browser.new_page(viewport={'width':w,'height':870})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.set_default_timeout(3000)
    def state():
        return page.evaluate("JSON.parse(localStorage.getItem('BranchWars.Remastered.IIII.1'))")
    def shot(name):
        assert not errors,errors
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),name
        text=page.locator('body').inner_text()
        assert not ('NaN' in text or 'undefined' in text),name
        page.screenshot(full_page=True,path=out/f'{w}-{name}.png')
    def hit(v,key='act'):
        if key=='act': return ui.action(page,v)
        page.locator(f'[data-{key}="{v}"]:visible').first.click()
    def navigate(tab):
        hit('page:'+tab)
    def section(pane):
        hit('pane:'+pane)
    def product(v):
        hit(v,'product-action')
    def drag(k):
        field=page.locator('#rate-'+k)
        assert field.get_attribute('type')=='range'
        field.scroll_into_view_if_needed()
        box=field.bounding_box()
        before=float(field.input_value())
        page.mouse.move(box['x']+box['width']*.25,box['y']+10)
        page.mouse.down()
        page.mouse.move(box['x']+box['width']*.41,box['y']+10,steps=6)
        page.mouse.up()
        n=float(field.input_value())
        assert n!=before and state()['plan']['policy'][k]==n
        field.press('ArrowRight')
        assert round(n+.05,2)==float(field.input_value())
        assert page.locator('output[for="rate-'+k+'"]').inner_text()==f'{n+.05:.2f}%'
    try:
        ui.open_game(page,url)
        hit('edition:nation')
        hit('begin')
        shot('markets')
        navigate('opportunities')
        page.locator('[data-act^="pursue:"]:enabled').first.click()
        navigate('city')
        hit('district:d1')
        hit('branch')
        hit('branchok:satellite')
        navigate('desk')
        ui.topic(page,'Hiring & morale')
        hit('hire','banker')
        assert state()['plan']['hire']==1
        section('careers')
        shot('careers')
        section('projects')
        shot('offices')
        section('delegation')
        shot('authority')
        navigate('finance')
        drag('depositRate')
        drag('loanRate')
        page.get_by_role('button',name='Decrease loan rate').click()
        page.locator('#rate-growth').press('End')
        section('treasury')
        page.locator('#rate-reserve').press('ArrowRight')
        shot('pricing')
        section('pricing')
        ui.topic(page,'Accounts & services')
        product('retail:rewards')
        ui.topic(page,'Deposit products')
        product('license:cd')
        shot('deposits')
        section('loans')
        product('preset:local')
        shot('loans')
        section('cards')
        product('cards:partner')
        section('investment')
        ui.topic(page,'Wealth management')
        product('wealth:advice')
        shot('cards')
        section('portfolio')
        shot('portfolio')
        section('accounts')
        shot('accounts')
        navigate('strategy')
        hit('75','st-mix')
        section('research')
        hit('digital','st-path')
        page.locator('.primary[data-st-budget]').first.click()
        shot('research')
        navigate('compliance')
        hit('remedy:review')
        shot('controls')
        before=state()['plan']
        assert before['remedy']=='review'
        assert before['products']['cards']=='partner'
        assert before['strategy']['mix']==75
        page.reload()
        hit('resume')
        assert state()['plan']==before
        hit('review')
        shot('newreview')
        assert not page.locator('[data-act="submit"]').is_disabled(),page.locator('dialog').inner_text()
        hit('submit')
        after=state()['game']
        assert after['month']==2, errors
        bank=after['banks'][0]
        assert bank['products']['cards']=='partner' and bank['products']['cds']
        assert bank['products']['mix']==[0,0,0,65,35]
        assert len(bank['people']['roster'])==bank['staff']==8
        assert bank['strategy']['mix']==75
        assert any(s['district']=='d1' and bank['facilities'][k]=='satellite' for k,s in bank['sites'].items())
        for k in ['depositRate','loanRate','growth','reserve']:
            assert bank['policy'][k]==before['policy'][k]
        navigate('desk')
        section('projects')
        ui.topic(page,'Existing offices')
        ui.choose(page.locator('[data-key="site.d0"]'),'expand')
        assert state()['plan']['refit']==dict(district='d0',site='d0',action='expand')
        hit('review')
        hit('submit')
        assert state()['game']['banks'][0]['sites']['d0']['level']==2
        navigate('rank')
        ui.topic(page,'Rival intelligence')
        assert page.get_by_role('heading',name='Rival intelligence').is_visible()
        shot('intel')
        if len(sys.argv)>1:
            old=Path(sys.argv[1])
            v=json.loads(old.read_text(encoding='utf-8-sig'))
            hit('exit')
            hit('home')
            page.locator('#load').set_input_files(old)
            page.locator('[data-act="import43"], .shell45').first.wait_for(state='visible')
            if page.locator('[data-act="import43"]').is_visible():page.locator('[data-act="import43"]').click()
            page.wait_for_selector('.shell45')
            migrated=state()['game']
            for k in ['deposits','cash','loans','equity','earnings','staff']:
                assert migrated['banks'][0][k]==v['game']['banks'][0][k]
            navigate('desk')
            assert page.get_by_text('Regular bankers',exact=True).count()==1
            hit('review')
            hit('submit')
            assert state()['game']['month']==v['game']['month']+1
        assert not errors,errors
        print('PASS',w,'orders, slider drag, keyboard, autosave, settlement', 'and older save' if len(sys.argv)>1 else '')
    finally:
        if errors: print(errors)
        page.close()
with sync_playwright() as pw:
    browser=ui.launch(pw.chromium)
    for width in (1440,1024):
        check(browser,width)
    browser.close()
