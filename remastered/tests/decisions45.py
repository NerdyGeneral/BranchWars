"""Exercise cross-task edits with real controls on a fresh local campaign."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import ui45 as ui

target = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
folder = os.getenv("BW_SCREENSHOTS")


def exercise(browser, width):
    phone = False
    height = {320: 640, 390: 844, 1440: 900}.get(width, 768)
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=phone)
    page.set_default_timeout(5500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda e: errors.append(e.text) if e.type == 'error' else None)
    find = page.locator
    work = find('.work45')

    def press(node):
        node.tap() if phone else node.click()

    def act(key):
        root = '#box ' if find('#box').is_visible() else ''
        control = find(root + f'[data-act="{key}"]:visible').first
        if not control.count() and key.startswith(('pane:', 'page:')):
            act('page:manage')
            find('#taskSearch').fill('')
            control = find(f'.directory45 [data-act="{key}"]')
        press(control)

    def task(words):
        act('page:manage')
        search = find('#taskSearch')
        search.fill(words)
        search.press('Enter')

    def snapshot(name):
        assert not errors, (name, errors)
        assert page.evaluate("""() => document.documentElement.scrollWidth<=innerWidth+1 &&
            document.documentElement.scrollHeight<=innerHeight+1 &&
            [...document.querySelectorAll('.work45,.dialogbody,.order45')].every(e=>e.scrollWidth<=e.clientWidth+1)"""), name
        if folder:
            page.screenshot(path=Path(folder)/f'{width}-edit-{name}.png', animations='disabled')

    def plan():
        return page.evaluate("""() => JSON.parse(BWStorage.unpack(
            localStorage.getItem('BranchWars.Remastered.IIII.1'))).plan""")

    def editor(order):
        act('edit45:'+order)
        expect(find('.return45')).to_have_attribute('aria-label', 'Back to Review')

    try:
        ui.open_game(page, target)
        act('edition:nation')
        act('begin')
        task('fraud')
        expect(work).to_have_attribute('data-view', 'Pricing & staff')
        expect(find('[data-pay44=fraud]+.choices45 [aria-pressed=true]')).to_be_focused()
        ui.choose(find('[data-pay44=fraud]'), 'growth')
        ui.choose(find('[data-pay44=tier]'), 'premium')
        packs = find('#packCount45')
        packs.fill('2')
        expect(find('.packQuote45')).to_have_text('8 terminals · $8,000 once')
        packs.press('Tab')
        assert plan()['payments']=={'fraud':'growth','tier':'premium','packs':2}
        snapshot('merchants')
        act('review')
        expect(find('.order45')).to_have_count(3)
        editor('payments~packs')
        expect(packs).to_be_focused()
        expect(packs).to_have_value('2')
        packs.fill('1')
        packs.press('Tab')
        act('review')
        expect(find('[data-act="edit45:payments~packs"]')).to_be_focused()
        snapshot('fees')
        if phone:
            assert find('#undo43').evaluate("e=>e.offsetWidth>=e.closest('.review45').clientWidth-2")
        act('undo43:payments~fraud')
        assert plan()['payments']=={'tier':'premium','packs':1}
        editor('payments~tier')
        expect(find('[data-pay44=tier]+.choices45 [aria-pressed=true]')).to_be_focused()
        # Editing back to the standing price removes this one order.
        # Return to the next Edit, never to a destructive action.
        ui.choose(find('[data-pay44=tier]'), 'standard')
        act('back45')
        expect(find('[data-order="payments~tier"]')).to_have_count(0)
        expect(find('[data-act="edit45:payments~packs"]')).to_be_focused()
        act('undo43:payments~packs')
        expect(find('.order45')).to_have_count(0)
        act('dismiss')
        task('chargebacks')
        expect(work).to_have_attribute('data-view','Processing statement')
        task('digital architecture')
        expect(find('.study-plan h2')).to_have_text('Digital Architecture')
        act('back45')
        expect(find('#taskSearch')).to_have_value('digital architecture')
        find('#taskSearch').fill('advisory desk')
        find('#taskSearch').press('Enter')
        expect(find('.study-plan h2')).to_have_text('Advisory Desk')
        search = find('#study-search')
        search.fill('overhead')
        filtered = find('.studyItem45:visible')
        assert 0 < filtered.count() < 48
        press(filtered.first)
        expect(find('.study-plan')).to_contain_text('overhead')
        expect(search).to_have_value('overhead')
        snapshot('research')
        search.fill('')
        expect(filtered).to_have_count(48)
        if phone:
            expect(search).to_be_in_viewport()
        press(find('.studyItem45[data-st-project="integratedNetwork"]'))
        expect(find('.study-plan')).to_contain_text('Fund Market Planning first')
        if phone:
            press(find('[data-st-jump=tree]'))
            active = find('.studyItem45[data-st-project="integratedNetwork"]')
            expect(active).to_be_focused()
            expect(active).to_be_in_viewport()
            press(active)
        press(find('.study-plan [data-st-part="marketPlanning"]'))
        assert plan()['strategy']['study']=={'id':'marketPlanning','fund':25000}
        act('review')
        editor('strategy~study')
        expect(find('.study-plan h2')).to_have_text('Market Planning')
        expect(find('#study-fund')).to_have_value('25000')
        act('back45')
        act('undo43:strategy~study')
        act('dismiss')
        act('pane:team')
        post = find('[data-banker=post][data-person="b0-0"]')
        ui.choose(post, 'd0')
        filter_box = find('.staff-planner .staff-filter input')
        filter_box.fill('no matching banker')
        assert post.locator('xpath=following-sibling::*[1]').is_hidden()
        act('review')
        editor('people~posts-0')
        expect(post.locator('xpath=following-sibling::*[1]')).to_be_focused()
        expect(post).to_have_value('d0')
        act('back45')
        expect(filter_box).to_have_value('no matching banker')
        act('undo43:people~posts-0')
        act('dismiss')
        act('page:firms')
        if phone:
            act('choosecompany')
            expect(find('.companyList45')).to_be_focused()
        act('company:c0')
        expect(find('.client45 h2').first).to_contain_text('Northside Medical')
        snapshot('company')
        task('local deposit')
        expect(work).to_have_attribute('data-view','Local offers')
        local = lambda i: find(f'[data-local-field=offer][data-local-district="d{i}"]')
        for i in (0,2):
            ui.choose(local(i), 'everyday')
        act('review')
        editor('localOffers~d2')
        expect(find('[data-local-district=d2]+.choices45 [aria-pressed=true]').first).to_be_focused()
        act('back45')
        act('undo43:localOffers~d2')
        assert set(plan()['products']['localOffers']) == {'d0'}
        act('undo43:localOffers~d0')
        act('dismiss')
        act('page:board')
        press(find('[data-ib="tab:Investments"]'))
        ui.choose(find('#ibissuer'),'b1')
        find('#ibunits').fill('3')
        press(find('[data-ib=buy]'))
        assert plan()['industry'][0]['target']=='b1'
        act('review')
        editor('industry~0')
        expect(find('#ibissuer')).to_have_value('b1')
        expect(find('#ibunits')).to_have_value('3')
        expect(find('#ibunits')).to_be_focused()
        snapshot('shares')
        find('#ibunits').fill('5')
        press(find('[data-ib=buy]'))
        assert plan()['industry']==[{'type':'buy','target':'b1','units':5}]
        act('back45')
        expect(find('[data-order="industry~0"]')).to_contain_text('Buy 5')
        act('undo43:industry~0')
        expect(find('.order45')).to_have_count(0)
        snapshot('clean')
        print('PASS', width, 'merchant edits, named projects, prerequisites, banker filters, company, deposits, shares', flush=True)
    except Exception:
        print('FAIL', width, errors, str(plan())[:180], flush=True)
        if folder:
            page.screenshot(path=Path(folder)/f'{width}-edit-failure.png')
        raise
    finally:
        page.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        browser = ui.launch(pw.chromium)
        try:
            for width in map(int,sys.argv[1:] or [1366,1100,1024]):
                exercise(browser,width)
        finally:
            browser.close()
