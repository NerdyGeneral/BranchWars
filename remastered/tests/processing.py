"""Exercise the loan center from the portable file, with isolated saves."""
import sys
from pathlib import Path
import ui45 as ui
from playwright.sync_api import expect, sync_playwright

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()


def exercise(browser, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=width < 600)
    errors = []
    page.set_default_timeout(9000)
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    box = page.locator('#box')

    def click(key):
        ui.action(page,key)

    def check_width():
        assert not errors, errors
        assert page.evaluate("""()=>[document.documentElement,...document.querySelectorAll(
          '.loan-stats,.loan-desk,.loan-site,.loan-training,.loan-warning,#box[open]'
        )].every(e=>e.scrollWidth<=e.clientWidth+1)""")

    def processing():
        click('page:finance')
        click('pane:processing')
        check_width()

    try:
        ui.open_game(page,GAME)
        # Resolve the original 4.3 portfolio with the current shared forecast.
        click('edition:classic')
        click('largemap')
        click('begin')
        click('pane:team')
        click('pane:projects')
        ui.topic(page,'Technology & training')
        preview = page.locator('.projectPreview45')
        expect(preview).to_contain_text('3.5%')
        expect(preview).to_contain_text('$350')
        expect(preview.locator('.loan-training')).to_have_count(0)
        invest = page.locator('[data-key="o.invest"]')
        ui.choose(invest,'training')
        card = preview.locator('.loan-training')
        expect(card).to_contain_text('Planned')
        expect(card).to_contain_text('3.5%')
        expect(card).to_contain_text('$350')
        check_width()
        displayed = page.locator('.live45 button:first-child b').inner_text()
        profit = int(displayed.replace('−', '-').replace('$', '').replace(',', ''))
        assert -60000 < profit < 0
        click('review')
        expect(box.locator('.close45 tbody tr:first-child td').first).to_have_text(displayed)
        expect(box.locator('.loan-warning')).to_contain_text(f'${profit+60000:,} before $60,000 in one-time costs')
        expect(box.locator('.loan-warning')).to_contain_text('leaving ' + displayed)
        click('dismiss')
        ui.choose(invest,'')
        processing()
        stats = page.locator('.loan-stats strong')
        expect(stats).to_have_text(['4', '+0', '4'])
        ui.choose(page.locator('[data-key="build.district"]'),'d1')
        click('centerquote')
        expect(box).to_contain_text('$90,000')
        check_width()
        click('branchok:processing')
        expect(page.locator('.loan-desk')).to_contain_text('1 queued')
        for _ in range(2):
            click('review')
            click('submit')
            page.locator('.mapspace45').wait_for()
        processing()
        expect(page.locator('.loan-site')).to_contain_text('Needs Lending')
        click('staff')
        expect(box.locator('.staff-places')).to_contain_text('0 / 3 bankers')
        box.locator('[data-act="autostaff"][data-site]').click()
        expect(box.locator('.auto-row')).to_contain_text('+2 loan slots')
        box.locator('[data-auto-apply]').click()
        click('dismiss')
        expect(stats).to_have_text(['6', '+2', '6'])
        check_width()
        click('review')
        click('submit')
        page.reload()
        click('resume')
        processing()
        expect(stats.nth(1)).to_have_text('+2')
        assert not errors, errors
        print('PASS', browser.browser_type.name, width, 'training, warnings, build, staff and reload')
    finally:
        if errors:
            print(errors)
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ['chromium']:
            browser = ui.launch(getattr(pw, name))
            try:
                for size in [(1440, 900), (1100, 800), (1024, 720)]:
                    exercise(browser, *size)
            finally:
                browser.close()
