"""Exercise decisions in the same portable build used by players."""
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
import ui45 as ui

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
CAPTURES = os.environ.get('BW_SCREENSHOTS')


def exercise(browser, width, height):
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=width < 600,
                            reduced_motion='reduce')
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    loc = page.locator
    preview = loc('.projectPreview45')
    work = loc('.work45')
    invest = loc('[data-key="o.invest"]')
    platform = loc('[data-key="o.platform"]')

    def act(key):
        ui.action(page, key)

    def snap(name):
        if CAPTURES:
            path = Path(CAPTURES)
            path.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=path / f'{width}-{name}.png', animations='disabled')
        assert not errors, (width, name, errors)
        assert page.evaluate("""() => {
          const items = document.querySelectorAll('.shell45,.work45,.topics45,.projects45,.projectLine45,'
              +'.instant45,.platform45,.projectPreview45,.software45,.study-grid,.researchEditor45,'
              +'.officecard,.officeActions45,.officeOffers45,.officeQuote45,.directory45,dialog[open]');
          return !window.scrollY && document.documentElement.scrollWidth<=innerWidth+1 &&
              [...items].filter(e=>e.offsetWidth).every(e=>e.scrollWidth<=e.clientWidth+1);
        }"""), (width, name)
        assert not any(word in loc('body').inner_text() for word in ('NaN', 'undefined', 'Infinity', '[object Object]'))

    def state():
        return page.evaluate("""() => {
          const s=JSON.parse(BWStorage.unpack(localStorage.getItem('BranchWars.Remastered.IIII.1')));
          const b=s.game.banks[0];
          return {plan:s.plan,month:s.game.month,level:b.digital,research:b.strategy.research.digital,
                  platform:b.private.platform,study:b.strategy.studies?.digitalArchitecture};
        }""")

    def geometry():
        return work.evaluate("""e=>[e.scrollHeight,e.scrollTop,...['.instant45','.projectPreview45','.software45',
          '.platform45','.projectChoices45 button:nth-child(2)'].map(s=>Math.round(e.querySelector(s).getBoundingClientRect().top))]""")

    try:
        ui.open_game(page, GAME)
        act('edition:nation')
        act('begin')
        act('page:manage')
        search = loc('#taskSearch')
        search.fill('digital centers')
        expect(loc('.taskMatches45 button')).to_have_count(1)
        expect(loc('.taskMatches45 button')).to_contain_text('Digital studio')
        search.press('Enter')
        expect(work).to_have_attribute('data-view', 'Construction')
        act('page:manage')
        search.fill('digital software')
        expect(loc('.taskMatches45 button')).to_have_count(1)
        search.fill('digital')
        expect(loc('.taskMatches45 button')).to_have_count(4)
        snap('search')
        search.press('Enter')
        expect(work).to_have_attribute('data-route', 'pane:projects')
        expect(preview).to_contain_text('Compare improvements')
        expect(loc('.platformChoices45 button')).to_have_count(3)
        expect(loc('.projects45 .lookup45')).to_have_count(0)
        snap('compare')
        original = geometry()
        for key, label, expected in [
            ('digital', 'App quality · bank-wide', ('48 → 58', '+4 points', '+1.2', '+$260')),
            ('training', 'Underwriting training', ('3.5%', 'losses avoided', 'payback')),
            ('marketing', 'Short ad', ('Northside', 'M1 – M3', '+50 points')),
            ('audit', 'Compliance audit', ('12 → 0', '12 of 32 possible')),
            ('', 'Compare improvements', ('saved this month', 'risk removed')),
        ]:
            ui.choose(invest, key)
            expect(preview).to_contain_text(label)
            for text in expected:
                expect(preview).to_contain_text(text)
            expect(preview.locator('.loan-training')).to_have_count(1 if key == 'training' else 0)
            assert state()['plan'].get('invest', '') == key
            if key:
                price = loc('.live45 button:first-child b').inner_text()
                expect(loc('.projectProfit45')).to_contain_text(price)
            current = geometry()
            assert all(abs(a-b)<=1 for a,b in zip(original,current)), (width,key,original,current)
            snap(key or 'clear')
        # Preserve focus after a keyboard edit, and restore the current view
        # when switching topics. No order should be charged twice.
        digital = loc('.projectChoices45 button').nth(1)
        digital.focus()
        digital.press('Space')
        expect(digital).to_be_focused()
        expect(digital).to_have_attribute('aria-pressed','true')
        act('undo45')
        assert state()['plan'] == {}
        ui.choose(invest,'digital')
        ui.choose(platform,'license')
        expect(loc('.platform45')).to_contain_text('starts M2')
        expect(loc('.platform45')).to_contain_text('+20 reviews/mo')
        expect(loc('.platform45')).to_contain_text('5 of 6 districts')
        snap('remote')
        work.evaluate('e=>e.scrollTop=0.75*(e.scrollHeight-e.clientHeight)')
        previous = work.evaluate('e=>e.scrollTop')
        ui.topic(page,'Construction')
        expect(work).to_have_attribute('data-view','Construction')
        ui.topic(page,'Technology & training')
        assert work.evaluate('e=>e.scrollTop') == previous
        ui.choose(platform,'build')
        expect(loc('.platform45')).to_contain_text('starts M4')
        snap('inhouse')
        ui.choose(platform,'license')
        act('software:research')
        expect(loc('.st-paths [data-st-path="digital"]')).to_have_attribute('aria-pressed','true')
        expect(loc('.researchEditor45')).to_contain_text('Mobile Onboarding')
        expect(loc('.researchLock45')).to_contain_text('Customer experience')
        expect(loc('.researchLock45')).to_contain_text('overhead +4%')
        snap('software')
        loc('[data-st-model="1"]').click()
        expect(loc('.researchLock45')).to_contain_text('Back-office automation')
        loc('.primary[data-st-budget]').click()
        assert state()['plan']['strategy']['research']['digital']['fund'] == 65000
        act('upgrades')
        expect(loc('.softwareRow45').first).to_contain_text('Planned')
        act('software:studies')
        expect(loc('[data-st-family="digital"]')).to_have_attribute('aria-pressed','true')
        expect(loc('.study-plan')).to_contain_text('Digital Architecture')
        snap('advanced')
        loc('[data-st-max="digitalArchitecture"]').click()
        act('upgrades')
        expected = state()['plan']
        assert expected['platform']=='license' and expected['invest']=='digital'
        assert expected['strategy']['study']=={'fund':100000,'id':'digitalArchitecture'}
        ui.topic(page,'Construction')
        act('branch')
        expect(loc('#box [data-act="branchok:digital"]')).to_contain_text('Studio reach stays local')
        expect(loc('#box [data-act="branchok:processing"]')).to_contain_text('whole bank')
        snap('build')
        act('dismiss')
        ui.topic(page,'Existing offices')
        # Searching the conversion list keeps the cost and effect visible
        # for the first matching option. Closing it never spends any cash.
        compare = loc('.officecard .lookup45').first
        compare.click()
        dialog = loc('dialog.picker45')
        first = dialog.locator('.choiceNote45').first
        which = first.locator('b').inner_text().split(' · ')[0]
        q = dialog.locator('input')
        initial = q.bounding_box()
        q.fill('no-such-office-42')
        expect(first).to_be_hidden()
        assert q.bounding_box()==initial
        expect(dialog.locator(':scope > small')).to_be_visible()
        q.fill(which)
        expect(first.locator('small')).to_be_visible()
        expect(dialog.locator(':scope > small')).to_be_hidden()
        assert q.bounding_box()==initial
        snap('office-options')
        first.press('Escape')
        expect(dialog).not_to_be_visible()
        expect(compare).to_be_focused()
        assert state()['plan']==expected
        loc('.officecard [data-act="refit45:expand"]').first.click()
        expect(loc('.officeCrew45').first).to_contain_text('/ 6 bankers')
        snap('expand')
        loc('.officecard [data-act="refit45:expand"]').first.click()
        assert state()['plan']==expected
        page.reload()
        act('resume')
        assert state()['plan']==expected
        act('review')
        expect(loc('.review45')).to_contain_text('$60,000 once · App quality 48 → 58')
        expect(loc('.review45')).to_contain_text('+4 household appeal points')
        snap('review')
        act('submit')
        expect(loc('.mapspace45')).to_be_visible()
        s=state()
        assert s['month']==2 and s['level']==58 and s['research']['paid']==65000
        assert s['platform']['left']==0 and s['study']==100000
        act('pane:projects')
        ui.topic(page,'Technology & training')
        expect(loc('.platform45')).to_contain_text('Live')
        expect(loc('.softwareRow45').first).to_contain_text('Active')
        expect(loc('.studyLink45')).to_contain_text('Self-Service Onboarding')
        snap('activated')
        ui.choose(platform,'cancel')
        expect(loc('.platform45')).to_contain_text('+0 reviews/mo')
        snap('stopping')
        print('PASS', width, height, 'project guides, geometry, keyboard, research, funding, remote service, refits, save and close')
    except Exception:
        if CAPTURES:
            page.screenshot(path=Path(CAPTURES) / f'{width}-failure.png')
        if errors:
            print(errors)
        raise
    finally:
        page.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=ui.launch(pw.chromium)
        try:
            for w,h in [(1440,900),(1366,768),(1100, 800),(1024, 720)]:
                if not sys.argv[1:] or str(w) in sys.argv[1:]:
                    exercise(browser,w,h)
        finally:
            browser.close()
