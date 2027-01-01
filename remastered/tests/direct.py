"""Exercise the packaged Direct UI in two independent Chromium profiles.

Run with python tests/direct.py after building. CHROMIUM_PATH may select a
system browser. The two tabs use the real game and a deterministic fake RTC
transport and folder. No external service, personal browser data or real codes
are needed. Physical device / NAT connectivity is outside this test.
"""
from pathlib import Path
import json
import sys
import re
import traceback

from playwright.sync_api import sync_playwright, expect

import ui45 as ui

HERE = Path(__file__).resolve().parent
GAME = HERE.parent / 'BranchWars-Core-IIII.html'
URL = 'http://localhost:3201/BranchWars-Core-IIII.html'
CONNECTION = '[data-act="connection"]:visible'
TIMEOUT = 10000


class Pair:
    def __init__(self, browser):
        self.errors = []
        self.files = {}
        self.host = browser.new_page(viewport={'width': 1366, 'height': 768})
        self.guest = browser.new_page(viewport={'width': 1100, 'height': 800})
        self.inbox = {self.host: [], self.guest: []}
        self.seat(self.host, self.guest)
        self.seat(self.guest, self.host)

    def file(self, op, name, text=None):
        if op == 'has':
            return name in self.files
        if op == 'write':
            if text and set(json.loads(text)) - {'protocol', 'role', 'id', 'to', 'code'}:
                self.errors.append('unexpected data in shared folder')
            self.files[name] = text
        if op == 'read':
            return self.files.get(name)
        if op == 'remove':
            return self.files.pop(name, None) is not None

    def seat(self, page, other):
        def receive():
            messages, self.inbox[page] = self.inbox[page], []
            return messages

        def send(frame):
            self.inbox[other].append(frame)

        page.set_default_timeout(TIMEOUT)
        page.on('pageerror', lambda error: self.errors.append('uncaught browser exception'))
        page.on('console', lambda m: self.errors.append('console error') if m.type == 'error' else None)
        page.route('**/*', lambda r: r.fulfill(path=GAME, content_type='text/html')
                   if r.request.url == URL else r.abort())
        page.expose_function('directFrame', send)
        page.expose_function('directRead', receive)
        page.expose_function('directFile', self.file)
        page.add_init_script(path=HERE / 'direct-peer.js')
        page.goto(URL)

    def close(self):
        self.guest.close()
        self.host.close()
        assert not self.errors, self.errors


def net(page, key):
    page.locator(f'[data-net="{key}"]:visible').first.click()


def geometry(page):
    assert page.evaluate("""() => {
        const root = document.documentElement;
        const pane = document.querySelector('.netMain45:not([hidden])');
        return root.scrollHeight <= innerHeight + 1 && root.scrollWidth <= innerWidth + 1 &&
               (!pane || pane.scrollWidth <= pane.clientWidth + 1);
    }"""), 'Unexpected page or panel overflow'


def code(page):
    return page.locator('textarea[readonly]:visible').first.input_value()


def submit(page):
    ui.action(page, 'review')
    ui.action(page, 'submit')


def host_offer(page, resume=False):
    ui.action(page, 'mode:peer')
    ui.action(page, 'resumePeer' if resume else 'begin')
    if resume:
        net(page, 'resumePeer')
    invite = code(page)
    assert invite.startswith('BWD1.')
    geometry(page)
    return invite


def join(page):
    ui.action(page, 'mode:peer')
    ui.action(page, 'join')


def reply(guest, invite):
    guest.locator('#nw-code').fill(invite)
    net(guest, 'answer')
    answer = code(guest)
    assert answer.startswith('BWD1.') and answer != invite
    geometry(guest)
    return answer


def accept(host, answer):
    host.locator('#nw-code').fill(answer)
    net(host, 'accept')


def ready(pair, count=0):
    for page in (pair.host, pair.guest):
        expect(page.locator('.mapframe')).to_be_visible(timeout=TIMEOUT)
        locked(page, count)
        geometry(page)


def locked(page, count):
    expect(page.locator(CONNECTION)).to_contain_text(f'{count}/2 locked', use_inner_text=True, timeout=TIMEOUT)


def chat(page, text):
    ui.action(page, 'connection')
    page.locator('.netTabs45').get_by_role('button', name='Chat', exact=True).click()
    page.locator('#nw-chat').fill(text)
    net(page, 'sendChat')


def no_route(pair):
    host = pair.host
    host.evaluate('window.noDirectRoute = true')
    ui.action(host, 'mode:peer')
    ui.action(host, 'edition:world' if '--world' in sys.argv else 'edition:nation')
    ui.action(host, 'begin')
    expect(host.locator('[data-net-error]')).to_contain_text(re.compile('network|route', re.I))
    assert not host.locator('textarea[readonly]:visible').count()
    geometry(host)
    host.evaluate('window.noDirectRoute = false')
    net(host, 'offer')
    assert code(host).startswith('BWD1.')
    print('PASS Direct detects an unusable route and allows retry')


def direct(pair):
    host, guest = pair.host, pair.guest
    old = host_offer(host)
    join(guest)
    stale = reply(guest, old)
    net(host, 'offer')
    fresh = code(host)
    assert fresh != old
    accept(host, stale)
    expect(host.locator('[data-net-error]')).to_contain_text(re.compile('invite', re.I))
    assert code(host) == fresh
    guest.reload()
    join(guest)
    # Simulate a private message wrapping a long code.
    wrapped = ' \n'.join(fresh[i:i+53] for i in range(0, len(fresh), 53))
    accept(host, reply(guest, wrapped))
    ready(pair)
    print('PASS stale answer rejected and fresh pairing accepted')

    greeting = 'Ready for the next month?'
    response = 'Yes, checking my rates.'
    chat(host, greeting)
    chat(guest, response)
    for page in (host, guest):
        log = page.locator('.netMain45:visible')
        expect(log).to_contain_text(greeting)
        expect(log).to_contain_text(response)
        geometry(page)
        net(page, 'dismiss')
    print('PASS two-way chat on desktop and phone')

    ui.action(guest, 'page:finance')
    rate = guest.locator('#rate-depositRate')
    original = rate.input_value()
    rate.press('ArrowLeft')
    draft = rate.input_value()
    assert draft != original
    guest.wait_for_function("sessionStorage.getItem('bw4.direct.tab-draft') !== null")
    # Browser unload can drop a queued bridge event. Drop the test channel
    # explicitly, then reload the same tab so its session storage survives.
    guest.evaluate('breakLink()')
    guest.reload()
    expect(host.locator(CONNECTION)).to_contain_text('Reconnect', use_inner_text=True, timeout=TIMEOUT)
    ui.action(host, 'connection')
    net(host, 'rejoin')
    join(guest)
    accept(host, reply(guest, code(host)))
    ready(pair)
    ui.action(guest, 'page:finance')
    expect(rate).to_have_value(draft)
    ui.action(guest, 'page:city')
    print('PASS disconnect detection, rejoin and same-tab guest draft recovery')

    # The current link must keep carrying orders until both seats switch.
    ui.action(host, 'connection')
    net(host, 'rejoin')
    replacement = code(host)
    submit(guest)
    locked(host, 1)
    locked(guest, 1)
    ui.action(guest, 'connection')
    net(guest, 'rejoin')
    accept(host, reply(guest, replacement))
    for page in (host, guest):
        expect(page.locator('.netdlg:visible')).to_have_count(0, timeout=TIMEOUT)
        locked(page, 1)
    print('PASS active link carries orders while preparing its replacement')

    ui.action(host, 'connection')
    expect(host.locator('[data-net-state]')).to_contain_text('1/2 locked')
    net(host, 'dismiss')
    submit(host)
    for page in (host, guest):
        expect(page.locator('.when45')).to_contain_text('Month 2', timeout=TIMEOUT)
    ready(pair)
    ui.action(guest, 'page:finance')
    expect(rate).to_have_value(draft)
    assert guest.evaluate("sessionStorage.getItem('bw4.direct.tab-draft') === null")
    ui.action(guest, 'page:city')
    print('PASS live locked count and first-month settlement')

    submit(host)
    locked(guest, 1)
    host.evaluate('breakLink()')
    host.reload()
    expect(guest.locator(CONNECTION)).to_contain_text('Reconnect', use_inner_text=True, timeout=TIMEOUT)
    invite = host_offer(host, resume=True)
    ui.action(guest, 'connection')
    net(guest, 'rejoin')
    accept(host, reply(guest, invite))
    ready(pair, 1)
    expect(host.locator('.finish45')).to_contain_text('locked')
    submit(guest)
    for page in (host, guest):
        expect(page.locator('.when45')).to_contain_text('Month 3', timeout=TIMEOUT)
    ready(pair)
    print('PASS resumed host, guest rejoin and locked order preserved')

    # Guest submitted last in month 2. The next plan must be editable
    # immediately, without waiting for the previous order's timeout.
    ui.action(guest, 'page:finance')
    rate.press('ArrowLeft')
    assert rate.input_value() != draft
    submit(guest)
    for page in (guest, host):
        expect(page.locator(CONNECTION)).to_contain_text('1/2 locked', use_inner_text=True, timeout=5000)
    print('PASS next guest plan edits and locks immediately after settlement')


def folder(pair):
    host, guest = pair.host, pair.guest
    host_offer(host)
    net(host, 'folder')
    join(guest)
    net(guest, 'folder')
    for page in (host, guest):
        expect(page.locator('.mapframe')).to_be_visible(timeout=30000)
    ready(pair)
    assert set(pair.files) == {'BranchWars-Direct-host.json', 'BranchWars-Direct-guest.json'}
    # The two peers retire their respective code once the channel is open.
    host.wait_for_function("""async () => {
        for (const role of ['host', 'guest']) {
            const file = await directFile('read', 'BranchWars-Direct-' + role + '.json');
            if (!file || 'id' in JSON.parse(file)) return false;
        }
        return true;
    }""", timeout=TIMEOUT)
    # Force a transport interruption without reselecting the directory.
    host.evaluate('breakLink()')
    for page in (host, guest):
        page.wait_for_function('openCount >= 2', timeout=30000)
    ready(pair)
    submit(guest)
    locked(host, 1)
    submit(host)
    for page in (host, guest):
        expect(page.locator('.when45')).to_contain_text('Month 2', timeout=TIMEOUT)
    ready(pair)
    print('PASS shared folder pairing, automatic reconnect and next month')


def main():
    with sync_playwright() as pw, ui.launch(pw.chromium) as browser:
        for scenario in (no_route, direct, folder):
            pair = Pair(browser)
            try:
                scenario(pair)
            except Exception as error:
                # Playwright failure logs may include input values or private codes.
                calls = traceback.extract_tb(error.__traceback__)
                location = ' / '.join(f'{f.name} at line {f.lineno}' for f in calls
                                      if Path(f.filename).name == 'direct.py')
                raise RuntimeError(f'{scenario.__name__} failed: {type(error).__name__}, {location}') from None
            finally:
                pair.close()


if __name__ == '__main__':
    main()
