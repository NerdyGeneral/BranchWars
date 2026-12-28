"""Run the portable staffing UI in fresh Playwright profiles. Pass browser names as arguments."""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
SLOT = 'BranchWars.Remastered.IIII.1'


def exercise(browser, width, height):
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=width < 600)
    page.set_default_timeout(8000)
    box = page.locator('#box')
    stage = page.locator('#map-window')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

    def action(key):
        root = box if box.is_visible() else stage if stage.is_visible() else page
        root.locator(f'[data-act="{key}"]:visible').first.click()

    def saved():
        return page.evaluate('k=>JSON.parse(BWStorage.unpack(localStorage.getItem(k)))', SLOT)

    def time(key):
        return page.locator(f'[data-st="{key}"]')

    def size(n):
        return page.locator(f'[data-st="units"][value="{n}"]')

    def check_width():
        assert page.evaluate("""()=>[document.documentElement,...document.querySelectorAll(
            '.staff-planner,.staff-list,.staff-editor,.staff-candidates,.staff-office,.mapcard'
        )].every(e=>e.scrollWidth<=e.clientWidth+1)""")
        assert not errors, errors

    try:
        page.goto(GAME)
        action('largemap')
        action('begin')
        bank = saved()['game']['banks'][0]
        roster = bank['people']['roster']
        maya = next(x for x in roster if x['team'] == 'retail')
        leo = next(x for x in roster if x['team'] == 'service')
        donor = maya['id']
        here = box.locator(f'[data-st-post="{donor}"]')
        post = page.locator(f'[data-banker="post"][data-person="{donor}"]')
        department = page.locator(f'[data-banker="department"][data-person="{donor}"]')
        branch = box.locator('#staffSite')
        action('expandmap')
        action('district:d0')
        zoom = stage.locator('.mapscale').inner_text()
        action('mapoffice:d0~0')
        expect(branch).to_have_value('d0')
        expect(box.locator('.staff-coverage')).to_contain_text('Retail needed')
        check_width()
        here.click()
        expect(here).to_have_text('Remove')
        expect(box.locator('.staff-coverage')).to_contain_text('✓ Retail')
        assert saved()['plan']['people']['posts'] == [{'id': donor, 'site': 'd0'}]
        box.locator('[data-st-undo]').click()
        assert saved()['plan'] == {}
        here.click()
        branch.select_option('d2')
        expect(here).to_have_text('Move here')
        box.locator('input[type="search"]').fill(maya['name'])
        expect(box.locator('.staff-candidate:visible')).to_have_count(1)
        here.click()
        assert saved()['plan']['people']['posts'] == [{'id': donor, 'site': 'd2'}]
        box.locator('[data-st-undo]').click()
        action('dismiss')
        expect(stage).to_be_visible()
        expect(stage.locator('.mapscale')).to_have_text(zoom)
        expect(stage.locator('[data-act="mapoffice:d0~0"] b')).to_have_text('1')
        action('mapclose')
        action('staff')
        action('pane:team')
        expect(stage).to_have_count(0)
        expect(post).to_have_value('d0')
        expect(time('source')).to_have_value(donor)
        check_width()
        if width < 600:
            page.locator('.staff-tools [data-st-jump="workTransfers"]').tap()
            expect(time('source')).to_be_in_viewport()
        expect(size(4)).to_be_disabled()
        size(2).click()
        expect(page.locator('.staff-split')).to_contain_text('Branch 25%')
        expect(page.locator('.staff-split')).to_contain_text('Task 50%')
        expect(page.locator('.staff-impact')).to_contain_text('Company service slots')
        assert 'shift' not in saved()['plan']['people']
        time('apply').click()
        expect(time('clear')).to_be_in_viewport()
        assert saved()['plan']['people']['shift'] == {'from': 'retail', 'id': donor, 'task': 'service', 'units': 2}
        # A failed edit must restore the actual department and must not leak into the next order.
        department.select_option('service')
        expect(department).to_have_value('retail')
        expect(page.locator('#toast')).to_contain_text('Undo the time move')
        page.locator(f'[data-st-person="{leo["id"]}"]').click()
        expect(time('source')).to_have_value(leo['id'])
        time('task').select_option('treasury')
        size(4).click()
        assert saved()['plan']['people']['shift']['id'] == donor
        time('apply').click()
        assert saved()['plan']['people']['shift']['id'] == leo['id']
        assert 'assign' not in saved()['plan']['people']
        action('staff')
        expect(box.locator(f'[data-st-post="{leo["id"]}"]')).to_be_disabled()
        action('dismiss')
        time('clear').click()
        assert 'shift' not in saved()['plan']['people']
        expect(post).to_have_value('d0')
        # Both direct fields edit the selected banker, including when the list is filtered.
        find = page.locator('.staff-roster input[type="search"]')
        find.fill(maya['name'])
        expect(page.locator('.staff-row:visible')).to_have_count(1)
        department.select_option('service')
        post.select_option('d2')
        expect(post).to_have_value('d2')
        expect(department).to_have_value('service')
        expect(find).to_have_value(maya['name'])
        page.locator(f'[data-st-person="{donor}"]').click()
        time('task').select_option('sales')
        size(3).click()
        time('apply').click()
        before = saved()['plan']
        page.reload()
        action('resume')
        action('pane:team')
        assert saved()['plan'] == before
        expect(page.locator('.staff-active')).to_contain_text(maya['name'])
        expect(size(3)).to_have_attribute('aria-pressed', 'true')
        action('review')
        expect(box).to_contain_text('75% of one month')
        action('submit')
        action('page:desk')
        action('pane:team')
        after = saved()
        assert after['game']['month'] == 2
        assert not after['plan'].get('people', {}).get('shift')
        expect(time('clear')).to_have_count(0)
        expect(department).to_have_value('service')
        expect(post).to_have_value('d2')
        expect(page.locator(f'[data-st-person="{donor}"]')).to_contain_text('75%')
        action('pane:projects')
        page.locator('.officecard [data-act="staff"][data-site="d2"]').click()
        expect(here).to_have_text('Remove')
        here.click()
        action('dismiss')
        action('pane:team')
        expect(post).to_have_value('')
        expect(size(4)).to_be_enabled()
        check_width()
        print('PASS', browser.browser_type.name, width, height, 'branch and time orders', flush=True)
    finally:
        if errors:
            print(errors)
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ['chromium']:
            browser = getattr(pw, name).launch()
            try:
                for viewport in [(1440, 900), (390, 844)]:
                    exercise(browser, *viewport)
            finally:
                browser.close()
