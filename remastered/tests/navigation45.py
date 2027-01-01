"""Regression walks for named returns and independently editable monthly orders."""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright, expect
import ui45 as ui

game = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
folder = os.getenv('BW_SCREENSHOTS')


def exercise(browser, width, height):
    mobile = False
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=mobile, reduced_motion='reduce')
    page.set_default_timeout(5500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    find = page.locator
    work = find('.work45')

    def click(el):
        el.tap() if mobile else el.click()

    def act(key):
        root = 'dialog[open] ' if find('dialog[open]').count() else ''
        target = find(root + f'[data-act="{key}"]:visible').first
        if not target.count() and key.startswith(('pane:', 'page:')):
            act('page:manage')
            find('#taskSearch').fill('')
            target = find(f'.directory45 [data-act="{key}"]')
        click(target)

    def state():
        return page.evaluate("""() => JSON.parse(BWStorage.unpack(
          localStorage.getItem('BranchWars.Remastered.IIII.1'))).plan""")

    def check(label):
        assert not errors, errors
        assert page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth+1 &&
             document.documentElement.scrollHeight <= innerHeight+1 &&
             [...document.querySelectorAll('.topbar,.work45,.review45,.dialogbody,.dialogfoot,.order45,.topics45,.shortcuts45')]
              .filter(e=>e.clientWidth).every(e=>e.scrollWidth<=e.clientWidth+1)"""), (width, label)
        assert not any(word in find('body').inner_text() for word in ('NaN','undefined','[object Object]','Infinity'))
        if folder:
            Path(folder).mkdir(exist_ok=True, parents=True)
            page.screenshot(path=Path(folder)/f'{width}-nav-{label}.png', animations='disabled')

    def back(destination):
        button = find('.return45')
        expect(button).to_have_attribute('aria-label', 'Back to ' + destination)
        click(button)

    try:
        ui.open_game(page, game)
        act('edition:nation')
        act('begin')
        act('mapzoom:in')
        zoom = find('.mapscale').inner_text()
        if not mobile:
            assert find('.shortcuts45 [data-act="pane:projects"]').is_visible()
            assert not find('.departments45,.tasks45').count()
        act('page:manage')
        find('#taskSearch').fill('digital software')
        click(find('.taskMatches45 button').first)
        expect(find('.researchEditor45')).to_contain_text('Mobile Onboarding')
        back('Search results')
        expect(find('#taskSearch')).to_have_value('digital software')
        expect(find('.taskMatches45 button').first).to_be_focused()
        check('return')
        find('#taskSearch').fill('')
        act('pane:projects')
        expect(work).to_have_attribute('data-view', 'Technology & training')
        click(find('.projectChoices45 button').nth(1))
        act('software:studies')
        click(find('[data-st-max="digitalArchitecture"]'))
        assert state()['strategy']['study']['fund'] == 100000
        act('review')
        # The national start adds $953 in assessments and $2,014 in
        # processing costs to both forecasts. Undo leaves these costs intact.
        expect(find('.commit45 strong')).to_have_text('−$114,718')
        expect(find('.order45')).to_have_count(2)
        check('review')
        act('edit45:strategy~study')
        expect(find('#study-fund')).to_have_value('100000')
        expect(find('.study-plan')).to_contain_text('Digital Architecture')
        check('order')
        click(find('[data-st-part="digitalArchitecture"]'))
        back('Review')
        expect(find('[data-order="strategy~study"]')).to_contain_text('$25,000')
        expect(find('[data-act="edit45:strategy~study"]')).to_be_focused()
        assert state()['invest'] == 'digital'
        act('edit45:invest')
        expect(work).to_have_attribute('data-view','Technology & training')
        expect(find('.projectPreview45')).to_contain_text('48 → 58')
        page.keyboard.press('Escape')
        expect(find('.review45')).to_be_visible()
        act('dismiss')
        act('upgrades')
        act('software:research')
        click(find('.primary[data-st-budget]'))
        draft = state()
        assert draft['strategy']['research']['digital']['fund'] == 65000
        act('review')
        expect(find('.order45')).to_have_count(3)
        check('both')
        act('edit45:research~digital')
        expect(find('#st-fund')).to_have_value('65000')
        back('Review')
        act('undo43:strategy~study')
        assert 'study' not in state()['strategy'] and state()['strategy']['research'] == draft['strategy']['research']
        act('dismiss')
        act('undo45')
        assert state() == draft
        act('review')
        act('undo43:research~digital')
        assert state()['strategy'] == {'study': draft['strategy']['study']}
        act('undo43:strategy~study')
        assert state() == {'invest':'digital'}
        act('undo43:invest')
        assert state() == {}
        expect(find('.commit45 strong')).to_have_text('$45,537')
        act('dismiss')
        act('page:city')
        assert find('.mapscale').inner_text() == zoom
        act('page:finance')
        find('#rate-depositRate').press('ArrowRight')
        edited = state()
        act('page:compare')
        act('horizon:3')
        act('scenario:downside')
        check('compare')
        assert find('.snapshot45 .numbers45').evaluate('e=>e.scrollHeight<=e.clientHeight+1')
        # Physical pointer events avoid the test driver's automatic reveal,
        # which can scroll an already visible sticky control back to the top.
        work.evaluate('e=>e.scrollTop=145')
        expect(find('.snapshot45 .compare45 thead th').first).to_be_in_viewport()
        assert work.evaluate("""root => {
            const bounds=sel=>root.querySelector(sel).getBoundingClientRect();
            const header=bounds('.snapshot45>.between');
            const labels=bounds('.compare45 thead th');
            return Math.abs(header.top-root.getBoundingClientRect().top)<2 &&
                   Math.abs(labels.top-header.bottom)<2;
        }""")
        for scenario in ['expected','downside']:
            control = find(f'[data-act="scenario:{scenario}"]')
            rect = control.bounding_box()
            pointer = page.touchscreen.tap if mobile else page.mouse.click
            pointer(rect['x'] + rect['width']/2, rect['y'] + rect['height']/2)
            expect(control).to_have_attribute('aria-pressed','true')
            assert abs(work.evaluate('e=>e.scrollTop')-145) < 2
        check('scrolled')
        act('review')
        act('edit45:policy~depositRate')
        expect(find('#rate-depositRate')).to_be_focused()
        back('Review')
        act('dismiss')
        expect(find('[data-act="scenario:downside"]')).to_have_attribute('aria-pressed','true')
        expect(find('[data-act="horizon:3"]')).to_have_attribute('aria-pressed','true')
        assert state() == edited
        act('review')
        act('submit')
        expect(find('.mapspace45')).to_be_visible()
        assert not find('.return45').count() and state() == {}
        check('recap')
        print('PASS', width, 'direct tasks, review edits, scoped undo, search, comparisons and settlement')
    except Exception:
        print('ERRORS',width,errors,find('body').inner_text()[:250])
        if folder:
            page.screenshot(path=Path(folder)/f'{width}-nav-failure.png')
        raise
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = ui.launch(pw.chromium)
        try:
            for w,h in [(1440,900),(1366,768),(1100, 800),(1024, 720)]:
                if not sys.argv[1:] or str(w) in sys.argv[1:]:
                    exercise(browser,w,h)
        finally:
            browser.close()
