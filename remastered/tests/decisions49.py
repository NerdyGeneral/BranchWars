"""Skip, large starts, draft undo and an actual offer between two local seats."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import tempfile, ui45 as ui

root=Path(__file__).resolve().parents[1]
out=Path(tempfile.gettempdir())/'BW49-dev'
out.mkdir(exist_ok=True)
slot='BranchWars.Remastered.IIII.1'

def run(browser,width,mode):
    page=browser.new_page(viewport={'width':width,'height':900})
    page.set_default_timeout(12500)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def click(key):ui.action(page,key)
    def change(key,value):ui.choose(page.locator('[data-key="s.'+key+'"]'),value)
    def read(expr):
        return page.evaluate("s=>{const data=JSON.parse(BWStorage.unpack(localStorage.getItem(s))),g=data.game;return "+expr+"}",slot)
    def save(tag):
        page.screenshot(path=out/(str(width)+'-'+tag+'.png'))
        assert not errors,errors
        assert not page.evaluate("()=>[document.documentElement,...document.querySelectorAll('.world49,.world49 .ledger49')].some(x=>x.scrollWidth-x.clientWidth>2)")
    def close():
        click('review')
        click('submit')
    try:
        ui.open_game(page,(root/'BranchWars-Core-IIII.html').as_uri())
        if mode=='board':
            click('setup:world')
            change('boardCalls','required')
            click('begin')
            click('pane:outlook')
            click('w49:tab.world.risks')
            assert 'board needs a response' in page.locator('.world49').inner_text()
            assert not page.locator('[data-act="skip49"]').count()
        if mode=='skip':
            click('setup:world')
            change('events','off')
            change('boardCalls','off')
            click('begin')
            click('pane:outlook')
            click('help')
            assert 'One connected economy' in page.inner_text('#box')
            page.keyboard.press('Escape')
            click('w49:tab.world.safety')
            click('w49:safety.relief')
            click('w49:tab.world.risks')
            assert not page.locator('[data-act="skip49"]').count()
            click('undo45')
            click('skip49')
            month=read('g.month')
            assert 2<=month<=13 and read('g.world.month')==month
            assert read("g.opts.events")=='off'
            save('skipped')
            click('exit');click('home');click('resume')
            assert 'Month '+str(month) in page.inner_text('.topbar')
        if mode=='network':
            click('largemap')
            click('setup:world');change('events','severe')
            click('begin')
            assert read('g.opts.cities')==4 and read('g.opts.events')=='severe'
            click('pane:outlook');click('w49:tab.world.regional')
            click('w49:regional.view.0')
            click('w49:regional.0.move')
            click('review')
            assert page.locator('[data-order="world~regional"]').count()==1, page.inner_text('#box')[-500:]
            click('undo43:world~regional')
            assert not page.locator('[data-order="world~regional"],[data-order="hire"]').count()
            click('dismiss')
            click('w49:regional.0.move')
            close()
            assert read('g.banks[0].private.world.teams[0]')>=1
            for _ in range(2):close()
            assert read('g.month')==4
            click('pane:development')
            save('fourcities')
            click('pane:outlook');click('w49:tab.world.rivals')
            save('large-rivals')
        if mode=='pass':
            click('mode:pass')
            click('begin')
            click('pane:people49');click('w49:tab.people.recruit')
            click('w49:leaders.recruit.cards')
            close()
            assert page.locator('.handoff').is_visible()
            assert not page.locator('.world49').count()
            click('take')
            click('pane:people49')
            assert page.locator('[data-act="w49:tab.people.heads"].on').count()
            click('pane:outlook');click('w49:tab.world.risks')
            assert not page.locator('[data-act="skip49"]').count()
            close();click('take')
            close();click('take')
            assert 'Month 2' in page.inner_text('.topbar')
            save('offer')
            assert page.locator('.alerts48').get_by_text('Rival job offer').is_visible()
            click('w49:goto.people.heads')
            assert page.locator('[data-act="w49:tab.people.heads"].on').count()
            assert 'an extra $2,400/month' in page.locator('.world49 .bullet49').first.inner_text()
            save('counteroffer')
            pay=page.locator('[data-w49="leaders.raise.cards"]')
            pay.fill('2500');pay.press('Tab')
            close();click('take')
            assert read('g.month')==3
        assert not errors,errors
        print('PASS',width,mode,flush=True)
    except Exception:
        page.screenshot(path=out/(str(width)+'-failure-'+mode+'.png'))
        print('FAIL',mode,errors,page.locator('#toast').all_text_contents(),flush=True)
        raise
    finally:page.close()

with sync_playwright() as pw:
    browser=ui.launch(pw.chromium)
    try:
        for width in (1280,1920):
            for mode in ('board','skip','network','pass'):run(browser,width,mode)
    finally:browser.close()
