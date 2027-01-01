"""Player controls in isolated Chromium profiles at the two supported desk widths."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, tempfile, ui45 as ui, sys
root=Path(__file__).resolve().parents[1]
out=Path(tempfile.gettempdir())/'BW49-dev'
out.mkdir(exist_ok=True)
def check(browser,width):
    page=browser.new_page(viewport=dict(width=width,height=900 if width==1280 else 1080))
    page.set_default_timeout(4500)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    ui.open_game(page,(root/'BranchWars-Core-IIII.html').as_uri())
    def click(key):ui.action(page,key)
    def shot(key):
        page.screenshot(path=out/(str(width)+'-'+key+'.png'))
        overflow=page.evaluate("""()=>[document.documentElement,...document.querySelectorAll('.work45,.world49,.world49 .panel,.world49 .ledger49')].filter(e=>e.scrollWidth-e.clientWidth>2).map(e=>[e.className,e.scrollWidth-e.clientWidth])""")
        assert not overflow,(key,overflow)
        assert not errors,errors
    try:
        assert page.locator('[data-act="edition:world"].on').count()
        click('begin')
        click('pane:outlook')
        assert page.locator('.headline49').is_visible()
        shot('world')
        click('w49:tab.world.links')
        page.locator('[data-act^="w49:links."]:enabled').first.click()
        shot('links')
        click('w49:tab.world.limits')
        shot('limits')
        page.locator('[data-act^="w49:hire."]:enabled').first.click()
        click('undo45')
        click('w49:tab.world.risks');shot('risks')
        click('w49:tab.world.safety');shot('trust')
        click('w49:safety.relief')
        click('w49:tab.world.rivals');shot('rivals')
        click('w49:diplomacy.truce.b1')
        click('w49:tab.world.regional');shot('regions')
        click('w49:regional.view.0')
        click('w49:regional.0.train')
        click('pane:services49');shot('international')
        ui.choose(page.locator('[data-w49="international.0"]'),'partner')
        assert page.locator('[data-w49="international.0"]').input_value()=='partner'
        click('w49:tab.services.channels');click('w49:channels.checkout');shot('channels')
        click('w49:tab.services.states');click('w49:channels.sort.profit');shot('states')
        click('w49:tab.services.channels');click('w49:tender.app');shot('sponsors')
        click('w49:desk.bid.app-0')
        click('pane:services49');click('w49:tab.services.advice')
        page.locator('[data-w49="advice.senior"]').fill('1')
        page.locator('[data-w49="advice.senior"]').press('Tab')
        click('w49:advice.robo');shot('advice')
        click('w49:tender.institution');shot('institutions')
        click('pane:development');shot('cities')
        click('w49:towns.propose.1')
        click('w49:tab.cities.work');shot('construction')
        click('pane:bidding');shot('bids')
        click('w49:desk.fill');shot('filled')
        click('w49:desk.kind.invite')
        click('w49:desk.kind.failure')
        click('w49:desk.kind.project');shot('projects')
        click('w49:desk.kind.civic')
        click('review')
        assert 'Company services' in page.inner_text('#box')
        click('submit')
        assert 'Month 2' in page.inner_text('.topbar')
        click('exit');click('home');click('resume')
        assert 'Month 2' in page.inner_text('.topbar')
        assert not errors,errors
        print('PASS world',width,flush=True)
    finally:
        if errors:print(errors)
        page.screenshot(path=out/(str(width)+'-last.png'))
        page.close()
with sync_playwright() as pw:
    browser=ui.launch(pw.chromium)
    for width in (1280,1920):check(browser,width)
    browser.close()
