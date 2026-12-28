"""Test staffing proposals and capacity in the distributed file, in isolated profiles."""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
SLOT = 'BranchWars.Remastered.IIII.1'


def exercise(browser, width, height):
    p = browser.new_page(viewport={'width': width, 'height': height}, has_touch=width < 600)
    p.set_default_timeout(9000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    box, stage = p.locator('#box'), p.locator('#map-window')
    accept, undo = box.locator('[data-auto-apply]'), box.locator('[data-auto-undo]')
    occupancy = box.locator('.staff-places')
    work = p.locator('[data-key="site.d0"]')

    def act(key):
        root = box if box.is_visible() else stage if stage.is_visible() else p
        root.locator(f'[data-act="{key}"]:visible').first.click()

    def save():
        return p.evaluate('k=>JSON.parse(BWStorage.unpack(localStorage.getItem(k)))', SLOT)

    def width_ok():
        assert p.evaluate("""()=>[document.documentElement,...document.querySelectorAll(
            '.auto-list,.auto-office,.staff-office,.staff-list,.staff-planner,.maplegend'
        )].every(e=>e.scrollWidth<=e.clientWidth+1)""")
        assert not errors, errors

    def candidate(idx):
        return box.locator(f'[data-st-post="b0-{idx}"]')

    try:
        p.goto(GAME)
        act('largemap')
        act('begin')
        act('expandmap')
        act('autostaff')
        expect(box.locator('.auto-row')).to_have_count(12)
        expect(accept).to_have_text('Assign 3 bankers')
        expect(box.locator('.auto-summary')).to_contain_text('3 / 48')
        width_ok()
        box.locator('.auto-filter input').fill('Maya')
        expect(box.locator('.auto-row:visible')).to_have_count(1)
        box.locator('.auto-filter input').fill('')
        box.locator('.auto-filter select').select_option('change')
        expect(box.locator('.auto-row:visible')).to_have_count(2)
        act('dismiss')
        assert save()['plan'] == {}
        act('autostaff')
        accept.click()
        assert len(save()['plan']['people']['posts']) == 3
        expect(stage.locator('[data-act="mapoffice:d0~0"] b')).to_have_text('2')
        expect(stage.locator('[data-act="mapoffice:d0~0"] b')).to_have_attribute('data-max', '4')
        undo.click()
        assert save()['plan'] == {}
        accept.click()
        act('dismiss')
        expect(stage).to_be_visible()
        act('mapclose')
        act('staff')
        expect(occupancy).to_contain_text('2 / 4 bankers')
        candidate(1).click()
        act('pane:team')
        p.reload()
        act('resume')
        act('pane:team')
        # Manual edits survive undoing the automatic batch, even after a local reload.
        act('autoundo')
        assert save()['plan']['people']['posts'] == [{'site': 'd0', 'id': 'b0-1'}]
        act('staff')
        box.locator('[data-act="autostaff"][data-site="d0"]').click()
        expect(box.locator('.auto-row')).to_have_count(1)
        expect(accept).to_have_text('Assign 2 bankers')
        accept.click()
        act('staff')
        expect(occupancy).to_contain_text('3 / 4 bankers')
        assert all(x['site'] == 'd0' for x in save()['plan']['people']['posts'])
        candidate(2).click()
        expect(occupancy).to_contain_text('4 / 4 bankers')
        expect(candidate(3)).to_be_disabled()
        expect(candidate(1)).to_be_enabled()
        expect(box.locator('.staff-room')).to_contain_text('Branch full')
        act('dismiss')
        expect(p.locator('[data-banker="post"][data-person="b0-3"] option[value="d0"]')).to_have_js_property("disabled", True)
        expect(p.locator('[data-banker="post"][data-person="b0-1"] option[value="d0"]')).to_have_js_property("disabled", False)
        width_ok()
        act('pane:careers')
        p.locator('[data-banker="select"][value="b0-3"]').first.click()
        expect(p.locator('[data-banker="post"] option[value="d0"]')).to_have_js_property("disabled", True)
        act('pane:projects')
        work.select_option('satellite')
        expect(work).to_have_value('')
        expect(p.locator('#toast')).to_contain_text('room for 2')
        work.select_option('expand')
        p.locator('.officecard [data-act=staff][data-site=d0]').click()
        expect(occupancy).to_contain_text('4 / 6 bankers')
        candidate(3).click()
        expect(occupancy).to_contain_text('5 / 6 bankers')
        act('dismiss')
        work.select_option('')
        expect(work).to_have_value('expand')
        act('review')
        act('submit')
        act('page:city')
        act('staff')
        expect(occupancy).to_contain_text('5 / 6 bankers')
        assert save()['game']['banks'][0]['sites']['d0']['level'] == 2
        assert not save().get('autoPostIds')
        width_ok()
        print('PASS', browser.browser_type.name, width, height, 'auto, undo, full, expand and settle', flush=True)
    finally:
        if errors:
            print(errors)
        p.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ['chromium']:
            browser = getattr(pw, name).launch()
            try:
                for viewport in [(1440, 900), (390, 844)]:
                    exercise(browser, *viewport)
            finally:
                browser.close()
