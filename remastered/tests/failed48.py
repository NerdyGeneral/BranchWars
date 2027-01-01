"""A failed bank must leave the player on a working screen with a next step."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import ui45 as ui

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
SLOT = 'BranchWars.Remastered.IIII.1'


def run(browser, edition):
    page = browser.new_page(viewport={'width': 1366, 'height': 768}, reduced_motion='reduce')
    page.set_default_timeout(8000)
    errors = []
    page.on('pageerror', lambda e: errors.append(e.stack or str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    try:
        ui.open_game(page, GAME)
        ui.action(page, 'edition:' + edition)
        ui.action(page, 'begin')
        # Take a balanced loss large enough to leave the bank insolvent.
        page.evaluate("""slot => {
          const save=JSON.parse(BWStorage.unpack(localStorage.getItem(slot))),b=save.game.banks[0];
          const loss=Math.min(b.cash,b.equity+2000000);
          b.cash-=loss;b.equity-=loss;
          localStorage.setItem(slot,BWStorage.pack(JSON.stringify(save)));
        }""", SLOT)
        page.reload()
        ui.action(page, 'resume')
        for _ in range(6):
            ui.action(page, 'review')
            page.locator('#box [data-act="submit"]').click()
            page.wait_for_timeout(200)
            if page.evaluate("""slot => {
              const g=JSON.parse(BWStorage.unpack(localStorage.getItem(slot))).game;
              return !g.banks.find(b=>b.id===g.players[0].bank)}""", SLOT):
                break
        else:
            raise AssertionError('The bank did not fail')
        assert not errors, errors
        text = page.locator('.work45').inner_text()
        assert len(text) > 80 and 'Cannot read' not in page.locator('body').inner_text(), text
        ui.action(page, 'page:manage')
        routes = page.locator('.directory45 button:enabled').evaluate_all('e => e.map(x => x.dataset.act)')
        assert routes
        for index, route in enumerate(routes):
            if index:
                ui.action(page, 'page:manage')
            page.locator(f'.directory45 [data-act="{route}"]').click()
            assert not errors, (route, errors)
            body = page.locator('body').inner_text()
            assert not any(x in body for x in ['undefined', 'NaN', 'Cannot read']), route
        # Time keeps moving while the player looks for another role.
        if page.locator('[data-act="review"]:visible').count():
            ui.action(page, 'review')
            page.locator('#box [data-act="submit"]').click()
            page.wait_for_timeout(200)
        assert not errors, errors
        print('PASS', edition, 'bank failure,', len(routes), 'screens', flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as playwright:
        browser = ui.launch(playwright.chromium)
        try:
            for edition in ('world', 'scale', 'nation', 'divisions'):
                run(browser, edition)
        finally:
            browser.close()
