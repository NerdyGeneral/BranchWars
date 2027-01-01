"""End-to-end tests for the financial workspaces in the portable 4.5 build."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect
import ui45 as ui

target = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
folder = os.environ.get('BW_SCREENSHOTS')
if folder:
    Path(folder).mkdir(parents=True, exist_ok=True)


def exercise(browser, width, height, walk):
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=width < 700)
    page.set_default_timeout(4100)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    loc = page.locator

    def act(k):
        ui.action(page, k)

    def field(k):
        return loc(f'[data-key="{k}"]').first

    def check(name, capture=False):
        assert not errors, (name, errors)
        shape = page.evaluate("""() => {
            const root=document.documentElement,work=document.querySelector('.work45');
            const active=s=>[...document.querySelectorAll(s)].filter(el=>el.getClientRects().length);
            const visible=active('.work45 [data-topic45]');
            const nested=active('.work45:not(.mapspace45) *').filter(el =>
                el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY) &&
                el.scrollHeight>el.clientHeight+3);
            return [root.scrollWidth-innerWidth,root.scrollHeight-innerHeight,
                    work.scrollWidth-work.clientWidth, Math.min(0,work.clientHeight-50),
                    active('.shell45 summary,.shell45 select').length, Math.max(0, visible.length-1),
                    nested.length];
        }""")
        assert all(abs(d) <= 1 for d in shape), (width, name, shape)
        visible = loc('body').inner_text()
        assert not any(bad in visible for bad in ('undefined', 'NaN', '[object Object]', 'Infinity')), name
        if folder and capture:
            page.screenshot(path=Path(folder)/f'{width}-{name}.png', animations='disabled')

    def state():
        return page.evaluate("""() => {
            const s=JSON.parse(BWStorage.unpack(localStorage.getItem('BranchWars.Remastered.IIII.1')));
            const b=s.game.banks[0];
            return {month:s.game.month, plan:s.plan, receipts:b.private.outlooks||[], profit:b.profit};
        }""")

    def row(selector='.compare45'):
        return loc(selector + ' tbody tr').first.locator('td').all_inner_texts()

    def usd(n):
        return ('−' if n < 0 else '') + '$' + format(abs(n), ',')

    try:
        ui.open_game(page, target)
        act('edition:nation')
        act('begin')
        check('map', True)
        expect(loc('.home45' if width > 900 else '.phoneBank45')).to_be_visible()
        act('mapzoom:in')
        zoom = loc('.mapscale').inner_text()
        act('page:finance')
        standing, live, delta = row()
        assert standing == live and delta == '$0'
        slider = loc('#rate-depositRate')
        slider.press('ArrowRight')
        expect(loc('.compare45 tbody tr').first.locator('td').nth(1)).not_to_have_text(live)
        assert row()[0] == standing
        edited = row()[1]
        expect(loc('.rateReading45 small').first).to_be_visible()
        expect(loc('.rateReading45 small').first).to_contain_text('2.00%')
        if width <= 900:
            expect(loc('#priceImpact45 b')).to_have_text(row()[2])
        assert state()['plan']['policy']['depositRate'] == float(slider.input_value())
        act('page:compare')
        assert row()[1] == edited
        act('horizon:3')
        assert loc('.path45 tbody tr').count() == 3
        assert row()[1] != edited
        check('plan', True)
        act('scenario:downside')
        assert '1.5×' in loc('.assumptions45').inner_text()
        assert loc('.path45 tbody tr').count() == 3
        check('downside', True)
        # The first three measures and the change column must fit on phones
        # even before scrolling to the full assumptions and cash movements.
        if width <= 700:
            assert loc('.snapshot45 .numbers45').evaluate("""table => {
                const bottom = e => e.getBoundingClientRect().bottom;
                return table.scrollWidth <= table.clientWidth + 1 &&
                    bottom(table.querySelector('tbody tr:nth-child(3)')) <=
                    Math.min(bottom(table), bottom(document.querySelector('.work45')));
            }""")
        act('horizon:1')
        act('scenario:expected')
        act('undo45')
        assert row()[:2] == [standing, standing]
        # A preset edits this task in place, even down a long mobile screen.
        act('page:finance')
        ui.topic(page, 'Pricing presets')
        preset = loc('.product-preset[aria-pressed="false"]').last
        key = preset.get_attribute('data-product-preset')
        preset = loc(f'[data-product-preset="{key}"]')
        preset.scroll_into_view_if_needed()
        position = loc('.work45').evaluate('e=>e.scrollTop')
        preset.press('Space')
        expect(preset).to_have_attribute('aria-pressed', 'true')
        expect(preset).to_be_focused()
        expect(loc('.work45')).to_have_attribute('data-view', 'Pricing presets')
        ui.topic(page, 'Pricing presets')
        assert abs(loc('.work45').evaluate('e=>e.scrollTop')-position) <= 1
        act('undo45')
        ui.topic(page, 'Rates & comparison')
        assert row()[:2] == [standing, standing]
        act('page:city')
        assert loc('.mapscale').inner_text() == zoom
        act('mapzoom:fit')

        act('pane:managers')
        ui.choose(field('authority.research'), 'auto')
        act('pane:research')
        ui.topic(page, 'Manager queue')
        ui.choose(field('goalpath'), 'network')
        act('addgoal')
        act('pane:managers')
        act('hold')
        assert not loc('#box').is_visible() and state()['plan']['hold']
        act('hold')
        act('page:compare')
        approved = row()[1]
        assert row()[0] == standing and row()[2] == '−$40,000', row()
        act('horizon:3')
        check('research', True)
        act('review')
        assert row('.close45')[0] == approved
        act('hold')
        # A pause also suppresses routine bids, which can change fees.
        assert state()['plan']['hold'] and row('.close45')[0] != approved
        act('hold')
        expected, downside = row('.close45')
        assert expected == approved and expected != downside
        check('review', True)
        act('submit')
        expect(loc('.mapframe')).to_be_visible()
        expect(loc('.recap45' if width > 900 else '.phoneClose45')).to_be_visible()
        check('recap', True)
        first = state()
        assert first['month'] == 2 and len(first['receipts']) == 1
        quote = first['receipts'][0]
        assert usd(quote['expected'][0]['profit']) == expected
        assert usd(quote['downside'][0]['profit']) == downside
        assert quote['managers'] == 40000
        act('page:past')
        assert row('.work45 .table45')[:3] == [expected, downside, usd(first['profit'])]
        act('month45:1')
        ui.topic(page, 'Original forecast')
        assert 'Pending' in loc('.work45').inner_text()
        check('receipt', True)
        page.reload()
        act('resume')
        act('review')
        act('submit')
        after = state()
        assert after['month'] == 3 and after['receipts'][0] == quote
        act('page:past')
        act('month45:1')
        ui.topic(page, 'Original forecast')
        cells = loc('[data-topic45="Original forecast"] tbody tr').nth(1).locator('td')
        assert cells.nth(2).inner_text() == usd(after['profit'])
        act('page:rivals')
        assert loc('.banks45 tbody tr').count() == 3
        act('sort45:deposits')
        expect(loc('.banks45 [aria-sort="descending"]')).to_contain_text('Deposits')
        act('sort45:deposits')
        expect(loc('.banks45 [aria-sort="ascending"]')).to_contain_text('Deposits')
        act('bank45:b2')
        expect(loc('.pickBank45[aria-pressed="true"]')).to_have_attribute('data-act', 'bank45:b2')
        assert not set(['cash', 'capital', 'compliance', 'morale']).intersection(
            field('chart').locator('option').evaluate_all('all=>all.map(el=>el.value)'))
        assert field('chart').input_value() == 'deposits'
        check('rivals', True)
        ui.choose(field('display'), 'bars')
        assert loc('.historychart rect').count() >= 4
        ui.choose(field('display'), 'line')
        assert loc('.historychart polyline').count() == 2
        act('page:history')
        ui.choose(field('chart'), 'capital')
        check('private')
        assert not field('rivalchart').count()
        expect(loc('.trend45')).to_contain_text('Only your bank reports this figure.')
        act('page:rivals')
        assert field('chart').input_value() != 'capital'

        routes = []
        views = 0
        if walk:
            act('page:manage')
            assert loc('.directory45 h3').all_inner_texts() == [
                'Bank', 'Markets', 'Lending & risk', 'Customers', 'Operations', 'Strategy', 'Results']
            routes = loc('.directory45 button').evaluate_all('els=>els.map(el=>el.dataset.act)')
            assert len(routes) == len(set(routes)) and len(routes) >= 36
            for index, route in enumerate(routes):
                if index:
                    act('page:manage')
                loc(f'.directory45 [data-act="{route}"]').click()
                expect(loc('.work45')).to_have_attribute('data-route', route)
                check(route)
                topics = loc('.topics45 button')
                for i in range(topics.count()):
                    topics.nth(i).click()
                    expect(topics.nth(i)).to_have_attribute('aria-pressed', 'true')
                    check(route + '/' + topics.nth(i).inner_text())
                    views += 1
        assert not errors, errors
        print('PASS', width, 'live quotes, approvals, recap, forecast history, privacy,',
              len(routes), 'tasks,', views, 'topic switches', flush=True)
    except Exception:
        print('FAILED', width, errors, loc('body').inner_text()[:350], flush=True)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = ui.launch(pw.chromium)
        try:
            for size in [(1366, 768, True), (1100, 800, True), (1024, 720, True)]:
                exercise(browser, *size)
        finally:
            browser.close()
