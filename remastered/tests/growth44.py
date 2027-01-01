"""Play the built expansion, including reloads and an original campaign.

Uses a loopback URL fulfilled in memory so this works without a web server.
"""
import os
from pathlib import Path
import ui45 as ui
from playwright.sync_api import sync_playwright, expect

GAME = Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html'


def exercise(browser, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=width < 600)
    errors = []
    page.on('pageerror', lambda x: errors.append(str(x)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.set_default_timeout(6000)
    url = 'http://localhost:3201/'
    page.route(url, lambda r: r.fulfill(path=GAME))
    ui.open_game(page,url)

    def act(k):
        ui.action(page,k)

    def check(name):
        assert not errors, errors
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), name
        assert all(s not in page.locator('body').inner_text() for s in ['NaN','undefined','[object Object]']), name
        if os.getenv('BW_SCREENSHOTS'):
            page.screenshot(path=f"{os.environ['BW_SCREENSHOTS']}/bw{name}{width}.png", full_page=True)

    def advance():
        act('review')
        expect(page.locator('#box [data-act="submit"]')).to_be_enabled()
        act('submit')
        page.locator('.mapspace45').wait_for()
        assert not errors,errors

    def group():
        act('pane:overview')
        act('financialgroup')

    try:
        check('opening')
        act('edition:boom')
        act('begin')
        act('pane:overview')
        check('overview')
        act('pane:development')
        ui.choose(page.locator('[data-development=role]'),'finance')
        ui.choose(page.locator('[data-development=focus]'),'commercial')
        limit=page.locator('[data-development=cap]')
        limit.fill('360000')
        limit.press('Tab')
        expect(page.locator('.growth44')).to_contain_text('$360,000 available')
        check('proposals')
        act('page:finance')
        act('pane:cards')
        for offer in ['lowRate','premium']:
            page.locator(f'[data-card-offer="{offer}"]').check()
        card=page.locator('[data-product-field="cardCap"]')
        card.fill('1340000')
        card.press('Tab')
        check('lineup')
        group()
        for kind in ['agency','brokerage']:
            page.locator(f'[data-ib="{kind}"]').click()
        act('pane:overview')
        act('pane:payments')
        page.locator('[data-pay44-build]').click()
        expect(page.locator('[data-pay44=packs]')).to_be_visible()
        page.locator('[data-pay44=packs]').fill('1')
        expect(page.locator('.packQuote45')).to_contain_text('4 terminals · $4,000 once')
        page.locator('[data-pay44=packs]').press('Tab')
        ui.choose(page.locator('[data-pay44=fraud]'),'growth')
        check('merchant')
        page.reload()
        act('resume')
        act('review')
        expect(page.locator('#box')).to_contain_text('$360,000')
        expect(page.locator('#box')).to_contain_text('terminals')
        act('dismiss')
        advance()
        group()
        act('pane:insurance')
        page.locator('[data-div46="agency.mode"][data-value="underwrite"]').click()
        page.locator('[data-div46="agency.kind"][data-value="Construction"]').click()
        act('pane:investment')
        page.locator('[data-div46="firm.kind"][data-value="Growth"]').click()
        check('parents')
        advance()
        act('page:city')
        expect(page.locator('.landmark44')).to_have_count(1)
        check('building')
        act('pane:payments')
        page.locator('.pay44-site [data-act=autostaff]').first.click()
        page.locator('[data-auto-apply]').click()
        act('dismiss')
        advance()
        advance()
        page.reload()
        act('resume')
        act('page:city')
        expect(page.locator('.landmark44')).to_have_count(1)
        check('completed')
        page.locator('.landmark44').click()
        expect(page.locator('.project-line44')).to_contain_text('Opened M4')
        expect(limit).to_have_value('360000')
        check('town')
        act('pane:payments')
        check('staffed')
        act('page:finance')
        act('pane:cards')
        expect(card).to_have_value('1340000')
        for offer in ['lowRate','premium']:
            expect(page.locator(f'[data-card-offer="{offer}"]')).to_be_checked()
        check('activecards')
        group()
        act('pane:insurance')
        expect(page.locator('[data-div46="agency.mode"][aria-pressed=true]')).to_have_attribute('data-value','underwrite')
        expect(page.locator('[data-div46="agency.kind"][aria-pressed=true]')).to_have_attribute('data-value','Construction')
        act('pane:investment')
        expect(page.locator('[data-div46="firm.kind"][aria-pressed=true]')).to_have_attribute('data-value','Growth')
        check('businesses')
        page.evaluate('localStorage.clear()')
        page.reload()
        act('edition:classic')
        act('begin')
        expect(page.locator('[data-act="pane:overview"]')).to_have_count(0)
        act('pane:loans')
        expect(page.locator('.main')).to_contain_text('Cards may use up to 8')
        advance()
        check('classic')
        page.evaluate('localStorage.clear()')
        page.reload()
        act('largemap')
        # The legacy city's financing role and shared cap belong to 4.8.
        act('edition:scale')
        act('begin')
        act('pane:overview')
        act('pane:development')
        ui.choose(page.locator('[data-development=role]'),'finance')
        act('copycity')
        act('cityplan:3')
        expect(limit).to_have_value('500000')
        ui.choose(page.locator('[data-development=focus]'),'residential')
        act('cityplan:0')
        expect(page.locator('[data-development=focus]')).to_have_value('balanced')
        check('regional')
        print('PASS',width,'city, cards, payments, financial groups, saved drafts and 4.3')
    finally:
        if errors:
            print(errors)
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = ui.launch(pw.chromium)
        try:
            for dims in [(1440,960),(1100, 800),(1024, 720)]:
                exercise(browser,*dims)
        finally:
            browser.close()
