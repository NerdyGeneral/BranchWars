"""Exercise the real portable branch map in isolated Playwright profiles."""
from pathlib import Path
import sys

import ui45 as ui
from playwright.sync_api import expect, sync_playwright

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
SLOT = 'BranchWars.Remastered.IIII.1'


def exercise(browser, width, height, cities):
    touch = width == 390 and browser.browser_type.name == 'chromium'
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=touch)
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    dialog = page.locator('#box')
    stage = page.locator('#map-window')
    frame = page.locator('.mapframe')
    art = page.locator('.mapart')
    report = page.locator('.districtGrid45 aside')

    def button(action):
        root = dialog if dialog.is_visible() else stage if stage.is_visible() else page
        return root.locator(f'[data-act="{action}"]:visible').first

    def click(action):
        ui.action(page,action)

    def save():
        return page.evaluate('k=>JSON.parse(BWStorage.unpack(localStorage.getItem(k)))', SLOT)

    def zoom():
        return int(page.locator('.mapscale').inner_text().rstrip('%'))

    def fit():
        click('mapzoom:fit')
        assert zoom() == 100
        assert frame.evaluate("""el => {
            const f = el.getBoundingClientRect();
            return [...el.querySelectorAll('button')].filter(b => b.offsetWidth).every(b => {
                const r = b.getBoundingClientRect();
                return r.left >= f.left-1 && r.top >= f.top-1 &&
                       r.right <= f.right+1 && r.bottom <= f.bottom+1;
            });
        }"""), (width, height, 'marker clipped in Fit')

    def drag_branch():
        # Start on a real branch. Dragging must never issue a click or scroll the page.
        click('mapcity:0')
        frame.evaluate("el=>el.scrollIntoView({block:'center'})")
        marker = button('mapoffice:d2~0')
        x, y = marker.evaluate('b=>{const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}')
        old = art.bounding_box()
        scroll = page.evaluate('scrollY')
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x-140, y-10, steps=10)
        page.mouse.up()
        page.wait_for_function("x=>document.querySelector('.mapart').getBoundingClientRect().x<x-120", arg=old['x'])
        assert abs(page.evaluate('scrollY')-scroll) <= 1
        assert not dialog.is_visible()
        assert save()['district'] == 'd0' and save()['plan'] == {}
        # Wheel zoom is anchored at the pointer.
        x, y = x-140, y-10
        old = art.bounding_box()
        page.mouse.move(x, y)
        page.mouse.wheel(0, -130)
        page.wait_for_function("w=>document.querySelector('.mapart').getBoundingClientRect().width>w+30", arg=old['width'])
        now = art.bounding_box()
        for k, span, pos in [('x', 'width', x), ('y', 'height', y)]:
            assert abs(now[k] + (pos-old[k])*now[span]/old[span] - pos) < 3
        click('mapoffice:d2~0')
        expect(dialog).to_contain_text('University')
        page.keyboard.press('Escape')
        expect(dialog).to_be_hidden()

    def pinch():
        cdp = page.context.new_cdp_session(page)
        rect = frame.bounding_box()
        x, y = rect['x']+rect['width']/2, rect['y']+rect['height']/2

        def event(kind, span):
            points = [dict(x=x+d*span, y=y, id=d+2) for d in (-1, 1)] if span else []
            cdp.send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=points))

        event('Start', 25)
        for span in range(29, 75, 4):
            event('Move', span)
        event('End', 0)
        assert zoom() > 200 and not dialog.is_visible()

    try:
        ui.open_game(page,GAME)
        if cities == 4:
            click('largemap')
        elif cities == 2:
            ui.choose(page.locator('[data-key="s.cities"]'),'2')
        click('edition:nation')
        click('begin')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        expect(art.locator('.pin')).to_have_count(6*cities)
        expect(art.locator('.mapsite.owned')).to_have_count(12 if cities == 4 else 1)
        if cities == 4:
            expect(page.locator('.maplegend .rival b')).to_have_text('7')
        if width >= 1200:
            drag_branch()
        click('regionview' if cities == 4 else 'expandmap')
        if cities == 4:
            assert zoom() == 100
        expect(stage).to_be_visible()
        expect(page.locator('.mapcard')).to_have_count(1)
        fit()
        if touch:
            pinch()
            fit()
        if width >= 1200:
            drag_branch()
            fit()
        # At the smallest scales a tap on a compact pin reveals the offices.
        click('district:d0')
        expect(button('mapoffice:d0~0')).to_be_in_viewport()
        click('mapoffice:d0~0')
        expect(dialog).to_contain_text('Full-service branch')
        click('dismiss')
        if cities == 4:
            click('maprivals:d0')
            expect(dialog).to_contain_text('Rival branches')
            click('dismiss')
        expect(stage).to_be_visible()
        assert save()['plan'] == {}
        click('mapbuild:d0')
        click('branchok:satellite')
        expect(stage.locator('.mapsite.queued')).to_have_count(1)
        click('mapjob:d0~0')
        expect(dialog).to_contain_text('Draft')
        click('dismiss')
        assert save()['plan']['works'] == [dict(type='satellite', district='d0')]
        if cities > 1:
            ui.choose(stage.locator('[data-key="city"]'),str(cities-1))
            expect(stage.locator('.pin.active')).to_have_attribute('data-act', 'district:d'+str(6*cities-6))
        target = 'd'+str(6*cities-1)
        click('district:'+target)
        expect(stage.locator('.pin.active')).to_have_attribute('data-act', 'district:'+target)
        expect(stage.locator('.pin')).to_have_count(6*cities)
        click('focus')
        assert save()['plan']['policy']['focus'] == target
        fit()
        click('mapzoom:in')
        page.keyboard.press('+')
        assert zoom() == 200
        page.keyboard.press('-')
        assert zoom() == 150
        for _ in range(9):
            page.keyboard.press('+')
        assert zoom() == 600
        expect(button('mapzoom:in')).to_be_disabled()
        # Moving focus to a distant district should pan its entire label into view.
        page.keyboard.press('Tab')
        first = frame.locator('[data-act="district:d0"]')
        first.focus()
        expect(first).to_be_in_viewport(ratio=0.99)
        assert save()['district'] == target
        page.keyboard.press('0')
        assert zoom() == 100
        page.keyboard.press('Escape')
        expect(stage).to_have_count(0)
        expect(page.locator('.mapbrief h3')).to_contain_text('County Seat')
        click('expandmap')
        click('districtreport')
        expect(report).to_be_in_viewport()
        expect(report).to_be_focused()
        page.reload()
        click('resume')
        assert save()['district'] == target and save()['plan']['policy']['focus'] == target
        click('page:city')
        expect(page.locator('.mapsite.queued')).to_have_count(1)
        click('review')
        click('submit')
        click('page:city')
        expect(art.locator('.mapsite.owned')).to_have_count(13 if cities == 4 else 2)
        expect(art.locator('.mapsite.queued')).to_have_count(0)
        click('districtreport')
        expect(report.locator('svg.plot')).to_be_visible()
        click('page:city')
        click('expandmap')
        fit()
        click('district:d0')
        click('mapoffice:d0~1')
        expect(dialog).to_contain_text('Satellite')
        # A second site shares the district, not the first branch's roster.
        selected = dialog.locator('#staffSite').input_value()
        assert selected != 'd0'
        person = dialog.locator('[data-st-post]:enabled').first
        employee = person.get_attribute('data-st-post')
        person.click()
        assert save()['plan']['people']['posts'] == [{'id': employee, 'site': selected}]
        ui.choose(dialog.locator('#staffSite'),'d0')
        expect(dialog.locator(f'[data-st-post="{employee}"]')).to_have_text('Move here')
        ui.choose(dialog.locator('#staffSite'),selected)
        expect(dialog.locator(f'[data-st-post="{employee}"]')).to_have_text('Remove')
        click('mapmanage:1')
        expect(stage).to_have_count(0)
        bank = save()['game']['banks'][0]
        site = next(k for k, s in bank['sites'].items() if s['district'] == 'd0' and bank['facilities'][k] == 'satellite')
        expect(page.locator(f'[data-key="site.{site}"] + button')).to_be_focused()
        click('page:city')
        click('expandmap')
        expect(page.locator('.mapcard')).to_have_count(1)
        assert not errors, errors
        print('PASS', browser.browser_type.name, f'{width}x{height}', f'cities={cities}', flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ['chromium']:
            browser = ui.launch(getattr(pw, name))
            try:
                for config in [(1440, 900, 4), (1100, 800, 4), (1024, 720, 2)]:
                    exercise(browser, *config)
            finally:
                browser.close()
