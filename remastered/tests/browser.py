"""Browser smoke tests. Run in a new Playwright browser context with no real user data."""
from pathlib import Path
import ui45 as ui
from playwright.sync_api import sync_playwright
import tempfile, sys
game = Path(__file__).resolve().parent.parent/'BranchWars-Core-IIII.html'
out = Path(tempfile.gettempdir())/'bw4-local-tests'
out.mkdir(exist_ok=True)
def smoke(browser, width, height):
    page=browser.new_page(viewport=dict(width=width,height=height))
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    page.set_default_timeout(3500)
    def shot(n):
        page.screenshot(path=out/(f'{width}-'+n+'.png'),full_page=True)
        overflow=page.evaluate("document.documentElement.scrollWidth-innerWidth")
        if overflow>1: print(n,'overflow',overflow)
    def act(k):
        ui.action(page,k)
    try:
        ui.open_game(page,game.as_uri())
        shot('setup')
        act('begin')
        shot('city')
        act('district:d3')
        act('focus')
        act('page:firms')
        act('company:c3')
        shot('company')
        act('offer')
        act('review')
        shot('review')
        act('submit')
        assert page.locator('.recap45:visible,.phoneClose45:visible').first.is_visible()
        assert 'vs. plan' in page.locator('.recap45:visible,.phoneClose45:visible').first.inner_text()
        act('page:report')
        shot('journal')
        for name in ['desk','finance','board','rank','report','city']:
            act('page:'+name)
            shot(name+'2')
        for t in range(4):
            act('review')
            act('submit')
        assert 'Month 6' in page.locator('.topbar').inner_text()
        act('exit')
        act('home')
        act('resume')
        assert 'Month 6' in page.locator('.topbar').inner_text()
        assert not errors,errors
        print("OK",width,height,flush=True)
    finally:
        if errors:print('errors',errors)
        page.close()
if __name__=="__main__":
    print(out,flush=True)
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ['chromium']:
            br=ui.launch(getattr(pw,name))
            smoke(br,1440,900)
            smoke(br,390,844)
            br.close()
