"""Open a 20-year 4.9 campaign through the file chooser, close one more month,
then compare browser storage, an exported save and a new session. Profiles
are temporary. Optionally supply a file created by tests/tools/measure49.cjs.
"""
from pathlib import Path
import json
import os
import subprocess
import sys
import tempfile
from playwright.sync_api import sync_playwright
import ui45 as ui

root = Path(__file__).resolve().parents[1]
slot = 'BranchWars.Remastered.IIII.1'


def check(browser, width, path, temp):
    page = browser.new_page(viewport={'width': width, 'height': 900})
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    ui.open_game(page, (root / 'BranchWars-Core-IIII.html').as_uri())

    def click(key):
        ui.action(page, key)

    def read():
        return json.loads(page.evaluate('s=>BWStorage.unpack(localStorage.getItem(s))', slot))

    try:
        page.locator('#load').set_input_files(path)
        page.locator('[data-act="import43"], .shell45').first.wait_for(state='visible')
        if page.locator('[data-act="import43"]').is_visible():
            click('import43')
        page.wait_for_selector('.shell45')
        before = read()
        assert before['game']['month'] == 241 and before['game']['opts']['world']
        click('pane:outlook')
        assert page.locator('[data-act="w49:tab.world.conditions"]').count()
        click('review')
        click('submit')
        assert 'Month 242' in page.inner_text('.topbar')
        assert not page.locator('#saveFailed').count()
        raw = page.evaluate('s=>{let v=localStorage.getItem(s);return [v.slice(0,6),v.length]}', slot)
        assert raw[0] == 'BW43Z|'
        current = read()
        assert current['game']['month'] == 242
        assert current['game']['history'][:-1] == before['game']['history']
        assert not current['game']['over']
        click('exit')
        with page.expect_download() as result:
            click('save')
        exported = Path(temp) / ('browser-export-' + str(width) + '.json')
        result.value.save_as(exported)
        assert current == json.loads(exported.read_text('utf-8-sig'))
        page.reload()
        click('resume')
        assert 'Month 242' in page.inner_text('.topbar')
        assert read()['game'] == current['game']
        assert not errors, errors
        print('PASS long save', width, 'export bytes', exported.stat().st_size,
              'local code units', raw[1], flush=True)
    finally:
        if errors:
            print(errors)
        page.close()


with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    if len(sys.argv) > 1:
        source = Path(sys.argv[1]).resolve()
    else:
        source = Path(temp) / 'campaign.json'
        subprocess.run(['node', 'tests/tools/measure49.cjs', '240'], cwd=root, check=True,
                       env={**os.environ, 'BW_SAMPLE': str(source)})
    br = ui.launch(pw.chromium)
    try:
        for width in (1280, 1920):
            check(br, width, source, temp)
    finally:
        br.close()
