"""Play two real seats against an isolated loopback room with the packaged HTML."""
import os
import sys
from pathlib import Path
import subprocess
import tempfile

from playwright.sync_api import sync_playwright, expect

import ui45 as ui

base = Path(__file__).resolve().parents[1]
world = '--world' in sys.argv
edition = 'edition:world' if world else 'edition:nation'
server = """
const s = require('./server.cjs').start({dir:process.argv[1]});
s.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+s.address().port+'/'));
process.stdin.resume();
process.stdin.on('end',()=>s.close(()=>process.exit()));
"""


def net(page, action):
    page.locator(f'.netbox [data-net="{action}"]:visible').first.click()


def tab(page, label):
    page.locator('.netTabs45').get_by_role('button', name=label, exact=True).click()
    assert page.locator('.netMain45:visible').count() == 1
    assert page.locator('.netMain45:visible').get_attribute('aria-label') == label
    assert page.evaluate("""() => {
        const root = document.documentElement;
        const pane = document.querySelector('.netMain45:not([hidden])');
        const footer = document.querySelector('.netfooter');
        return root.scrollHeight <= innerHeight + 1 && root.scrollWidth <= innerWidth + 1 &&
          pane.scrollWidth <= pane.clientWidth + 1 && footer.getBoundingClientRect().bottom <= innerHeight;
    }"""), label


def shot(page, label):
    folder = os.getenv('BW_SCREENSHOTS')
    if folder:
        page.screenshot(path=Path(folder)/f'room-{label}-{page.viewport_size["width"]}.png')


def exercise(browser, url, directory, width, height):
    errors = []
    def seat(w,h):
        page = browser.new_page(viewport={'width': w, 'height': h}, has_touch=w < 700)
        page.set_default_timeout(12500)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text[:90]) if m.type=='error' else None)
        page.goto(url)
        return page

    host, guest = seat(width,height), seat(1100, 800)
    views=[[],[]]
    def capture(response,seat):
        if 'application/json' not in response.headers.get('content-type',''):return
        try:body=response.json()
        except Exception:return
        if not isinstance(body,dict):return
        game=body.get('packet',body).get('game',{})
        if not game.get('privateSeat'):return
        bank=next(p['bank'] for p in game['players'] if p['id']=='p'+str(seat))
        hidden=('random' not in game and all(
            not set(b).intersection({'private','cash','people','policy','income','securities'})
            for b in game['banks'] if b['id']!=bank))
        owner=next(b for b in game['banks'] if b['id']==bank)
        personal=bool(owner.get('private',{}).get('world',{}).get('leadership'))
        views[seat].append((game['month'],hidden,personal,game['privateSeat']=='p'+str(seat)))
    if world:
        host.on('response',lambda r:capture(r,0))
        guest.on('response',lambda r:capture(r,1))
    try:
        ui.action(host,'mode:github')
        ui.action(host,edition)
        ui.action(host,'begin')
        host.locator('#nw-repo').fill('sample/game')
        tab(host,'Instructions')
        tab(host,'Restore')
        tab(host,'Connection')
        expect(host.locator('#nw-repo')).to_have_value('sample/game')
        net(host,'back')

        ui.action(host,'mode:hosted')
        ui.action(host,edition)
        ui.action(host,'setup:room')
        host.locator('[data-key="s.lobby"]').check()
        host.locator('[data-key="s.recall"]').check()
        ui.action(host,'begin')
        tab(host,'Restore')
        shot(host,'restore')
        tab(host,'Connection')
        expect(host.locator('#nw-server')).to_have_value(url.rstrip('/'))
        net(host,'connect')
        tab(host,'Settings')
        settings=host.locator('.netSettings45').inner_text()
        assert 'Harbor Bank' in settings and 'Main Street' in settings
        if world:
            assert 'World events' in settings and 'Executive scandals' in settings
            assert 'Economic cycle' not in settings
        assert not any(k in settings for k in ('undefined','[object Object]','NaN'))
        shot(host,'settings')
        tab(host,'Private codes')
        invitations=host.locator('.netMain45:visible textarea')
        assert invitations.count()==2
        code=invitations.nth(1).input_value()
        tab(host,'Room')
        shot(host,'lobby')
        ui.action(guest,'mode:hosted')
        ui.action(guest,'join')
        guest.locator('#nw-code').fill(code)
        net(guest,'connect')
        tab(guest,'Private codes')
        assert guest.locator('.netMain45:visible textarea').count()==1
        tab(guest,'Room')
        net(host,'ready')
        expect(host.locator('[data-net="ready"]')).to_have_count(0)
        net(guest,'ready')
        net(guest,'enter')
        if host.locator('[data-net="sync"]:visible').count():
            net(host,'sync')
        net(host,'enter')
        for page in (host,guest):
            expect(page.locator('.mapframe')).to_be_visible()
            if world:
                if page is host:
                    ui.action(page,'pane:people49')
                    ui.action(page,'w49:tab.people.recruit')
                    ui.action(page,'w49:leaders.recruit.cards')
                else:
                    ui.action(page,'pane:services49')
                    ui.choose(page.locator('[data-w49="international.0"]'),'partner')
            ui.action(page,'page:finance')
        host.locator('#rate-depositRate').press('ArrowRight')
        guest.locator('#rate-loanRate').press('ArrowLeft')
        forecasts=[]
        for page in (host,guest):
            ui.action(page,'review')
            forecasts.append(page.locator('.close45 tbody tr').first.locator('td').first.inner_text())
            ui.action(page,'submit')
            if page is host:
                expect(host.locator('.finish45')).to_contain_text('locked')
                ui.action(host,'connection')
                tab(host,'Backup')
                shot(host,'recovery')
                with host.expect_download() as dl:
                    net(host,'backup')
                backup = Path(directory)/f'host-{width}.json'
                dl.value.save_as(backup)
                net(host,'dismiss')
        for index,page in enumerate((host,guest)):
            expect(page.locator('.mapframe')).to_be_visible(timeout=11500)
            expect(page.locator('.recap45:visible').first).to_be_visible()
            ui.action(page,'page:past')
            actual=page.locator('.work45 .table45 tbody tr').first.locator('td').first.inner_text()
            assert actual==forecasts[index],(actual,forecasts[index])
        if world:
            for history in views:
                assert {m for m,*rest in history}>={1,2},history
                assert all(all(rest) for m,*rest in history),history
            ui.action(guest,'page:city')
            ui.action(guest,'w49:goto.people.heads')
            assert 'an extra $2,400/month' in guest.locator('.world49 .bullet49').first.inner_text()
        ui.action(guest,'connection')
        assert not guest.locator('[data-net="backup"]').count()
        net(guest,'dismiss')
        netpage=seat(width,height)
        try:
            ui.action(netpage,'mode:hosted')
            ui.action(netpage,edition)
            ui.action(netpage,'begin')
            tab(netpage,'Restore')
            netpage.locator('#nw-restore').set_input_files(backup)
            expect(netpage.locator('[data-backup-summary]')).to_contain_text('1 locked')
            tab(netpage,'Connection')
            expect(netpage.locator('[data-net="connect"]')).to_have_text('Rehost saved campaign')
            tab(netpage,'Restore')
            net(netpage,'clearFile')
            expect(netpage.locator('[data-net="connect"]')).to_have_text('Create room')
        finally:
            netpage.close()
        assert not errors,errors
        print('PASS',width,'two seats, lobby, private invitations, lock, backup, close, rehost form and saved quotes')
    finally:
        guest.close()
        host.close()


with tempfile.TemporaryDirectory() as directory, sync_playwright() as pw:
    proc=subprocess.Popen(['node','-e',server,directory],cwd=base,stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True)
    try:
        url=proc.stdout.readline().strip()
        assert url.startswith('http://127.0.0.1:')
        with ui.launch(pw.chromium) as browser:
            for width,height in [(1366,768),(1024, 720)]:
                exercise(browser,url,directory,width,height)
    finally:
        proc.stdin.close()
        try:
            proc.wait(timeout=4)
        except subprocess.TimeoutExpired:
            proc.terminate()
            proc.wait()
