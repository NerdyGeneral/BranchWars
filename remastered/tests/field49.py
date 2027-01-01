"""Open the offline guide, download its examples and continue each in the actual game."""
import json, os, subprocess, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
import ui45 as ui

root=Path(__file__).resolve().parents[1]
guide=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'docs/visual-guide/Branch-Wars-4.9-Field-Guide.html'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'BranchWars-Core-IIII.html'
slot='BranchWars.Remastered.IIII.1'
out=Path(tempfile.gettempdir())/'BW49-dev'
out.mkdir(exist_ok=True)

def check_guide(browser,directory):
    page=browser.new_page(viewport=dict(width=1440,height=900))
    page.set_default_timeout(9500)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(guide.as_uri())
    with page.expect_popup() as result:page.locator('.launch').click()
    launched=result.value
    launched.locator('[data-act="edition:world"].on').wait_for()
    assert launched.url==game.as_uri(),(launched.url,game.as_uri())
    launched.close()
    articles=page.locator('article')
    assert articles.count()==7
    for width,height in ((1440,900),(1024,768),(1920,1080)):
        page.set_viewport_size(dict(width=width,height=height))
        for i in range(7):
            page.locator('nav a').nth(i).click()
            active=articles.nth(i)
            assert active.is_visible() and page.locator('article:visible').count()==1
            assert not page.evaluate("()=>document.documentElement.scrollWidth>innerWidth+1")
            assert active.locator('img').evaluate('img=>img.complete&&img.naturalWidth===1280')
            if i in (0,2,3,6):page.screenshot(path=out/f'guide-{width}-{i}.png')
            active.locator('.zoom').click()
            assert page.locator('dialog').is_visible()
            page.keyboard.press('Escape')
            if width==1440 and i in (2,6):
                name='branch' if i==2 else 'crisis'
                with page.expect_download() as result:active.locator('.download').click()
                result.value.save_as(directory/(name+'.json'))
        page.locator('#next').click()
        assert articles.first.is_visible()
        page.keyboard.press('ArrowRight')
        assert articles.nth(1).is_visible()
        page.go_back()
        assert articles.first.is_visible()
    assert not errors,errors
    page.close()
    print('PASS field guide links, navigation, screenshots and downloads at 1024 / 1440 / 1920',flush=True)

def play(browser,path,key,expected):
    data=json.loads(path.read_text(encoding='utf-8'))
    assert data['plan']=={} and data['game']['month']==(7 if key=='branch' else 9)
    assert data==expected, 'The example no longer matches the opening orders'
    page=browser.new_page(viewport=dict(width=1280,height=900))
    page.set_default_timeout(12500)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def click(act):ui.action(page,act)
    def read():return page.evaluate('s=>JSON.parse(BWStorage.unpack(localStorage.getItem(s)))',slot)
    page.goto(game.as_uri())
    page.locator('#load').set_input_files(path)
    page.locator('[data-act="import43"], .shell45').first.wait_for(state='visible')
    if page.locator('[data-act="import43"]').is_visible():click('import43')
    page.wait_for_selector('.shell45')
    assert read()['game']['opts']['world']
    if key=='branch':
        click('pane:outlook');click('w49:tab.world.regional');click('w49:regional.view.0')
        team=page.locator('[data-w49="regional.0.team"]')
        assert team.input_value()=='2'
        team.fill('3');team.press('Tab')
        assert '180000'==page.locator('[data-w49="regional.0.budget"]').input_value()
        click('undo45')
        click('pane:services49')
        ui.choose(page.locator('[data-w49="international.0"]'),'office')
        assert '$95,000' in page.locator('.world49').inner_text()
        click('undo45')
        click('w49:tab.services.channels')
        assert 'SwiftPay' in page.locator('.world49').inner_text()
        click('pane:bidding');click('w49:desk.kind.project')
        row=page.locator('.ledger49 tr').filter(has_text='Market hall').first
        assert '$120,000' in row.inner_text()
        share=row.locator('input[data-w49$=".share"]')
        share.fill('50');share.press('Tab')
        assert '$60,000' in row.inner_text()
    else:
        click('pane:outlook')
        assert 'Housing crash' in page.locator('.world49').inner_text()
        click('w49:tab.world.risks')
        assert '3 months remaining' in page.locator('.world49').inner_text()
        click('w49:tab.world.safety')
        click('w49:safety.relief')
    click('review');click('submit')
    assert read()['game']['month']==data['game']['month']+1
    if key=='branch':
        click('pane:bidding');click('w49:tab.bids.history')
        assert 'Market hall' in page.locator('.world49').inner_text()
    assert not errors,errors
    print('PASS continued',key,'through month',data['game']['month'],flush=True)
    page.close()

with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    browser=ui.launch(pw.chromium)
    try:
        directory=Path(folder)
        check_guide(browser,directory)
        expected=json.loads(subprocess.check_output(['node','tests/tools/examples49.cjs'],cwd=root))
        for key in ('branch','crisis'):play(browser,directory/(key+'.json'),key,expected[key])
    finally:browser.close()
