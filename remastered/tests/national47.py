"""End-to-end national campaign and consolidated banking controls in the portable build."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect
import ui45 as ui

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
OUT = os.getenv('BW_SCREENSHOTS')


def exercise(browser, width, height):
    phone = False
    page = browser.new_page(viewport={'width': width, 'height': height},
                            has_touch=phone, reduced_motion='reduce')
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    find = page.locator
    work = find('.work45')

    def act(key):
        ui.action(page, key)

    def press(selector):
        el = find(selector + ':visible').first
        el.tap() if phone else el.click()

    def atlas(key):
        press(f'[data-atlas="{key}"]')

    def place(text):
        field = find('[data-find47]:visible')
        field.fill(text)
        field.press('Enter')

    def pick(label, value, control='div46'):
        press(f'[data-{control}="{label}"][data-value="{value}"]')

    def task(term):
        act('page:manage')
        field = find('#taskSearch')
        field.fill(term)
        field.press('Enter')

    def state():
        return page.evaluate("""()=>JSON.parse(BWStorage.unpack(
            localStorage.getItem('BranchWars.Remastered.IIII.1')))""")

    def route(key, subject=None):
        expect(work).to_have_attribute('data-route', key)
        if subject is not None:
            expect(work).to_have_attribute('data-view', subject)

    def check(name):
        if OUT:
            path = Path(OUT)
            path.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=path / f'{width}-{name}.png', animations='disabled')
        assert not errors, (name, errors)
        text = find('body').inner_text()
        assert not any(x in text for x in ['undefined', 'NaN', 'Infinity', '[object Object]']), name
        overflow = page.evaluate("""() => {
          const scope = '.shell45,.work45,.topics45,.directory45,.atlas47,.atlasBoard47,'
            +'.mapLayers47,.actions47,.atlasInfo47,.issuance47,.dData46,.multi47,.review45,.dialogbody';
          return [document.documentElement,...document.querySelectorAll(scope)]
             .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1)
             .map(el=>[el.className||el.nodeName,el.scrollWidth,el.clientWidth]);
        }""")
        assert not overflow, (name, overflow)
        assert page.evaluate('() => !scrollY && !scrollX'), name

    def editor(key):
        act('edit45:' + key)

    def undo(key):
        act('undo43:' + key)

    try:
        ui.open_game(page, GAME)
        check('opening')
        act('hometown')
        expect(find('.pickTown47 .territory47')).to_have_count(50)
        assert page.evaluate("""()=>{const ids=[...document.querySelectorAll('.geo47 [id]')].map(x=>x.id);
                                      return new Set(ids).size===ids.length}""")
        check('choose')
        place('New York')
        expect(find('.pickTown47 .town47')).to_have_count(5)
        press('.town47[data-atlas="town:32"]')
        expect(find('.chooseTown47')).to_have_text('Choose Buffalo')
        check('choose-state')
        atlas('select')
        act('origin:established')
        act('edition:nation')
        act('begin')
        g = state()['game']
        assert g['opts']['hometown'] == 32 and g['opts']['established']
        assert len(g['banks'][0]['footprint']) == 3
        expect(work).to_contain_text('Buffalo')
        check('home')
        act('atlas:country')
        route('page:country')
        expect(find('.territory47[data-atlas]')).to_have_count(50)
        assert page.evaluate("""()=>[...document.querySelectorAll('.atlasCode47 text')].every((el,i)=>{
            const r=el.getBoundingClientRect();
            return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-atlas]')?.dataset.atlas==='state:'+i;
        })"""), 'A state label must point to its own territory'
        check('country')
        surface, scale = find('.pan47'), find('.zoom47 output')
        atlas('plus')
        expect(scale).to_have_text('135%')
        surface.focus()
        surface.press('+')
        expect(scale).to_have_text('182%')
        start = find('.view47').get_attribute('transform')
        xy = surface.bounding_box()
        x, y = xy['x'] + xy['width'] / 2, xy['y'] + xy['height'] / 2
        if phone:
            # Exercise touch panning and two-finger zoom in Chromium.
            channel = page.context.new_cdp_session(page)
            def touch(kind, points):
                channel.send('Input.dispatchTouchEvent', {
                    'type': 'touch' + kind, 'touchPoints': [
                        {'x': px, 'y': py, 'id': i} for i, (px, py) in enumerate(points)]})
            touch('Start', [(x, y)])
            touch('Move', [(x+22, y+9)])
            touch('Move', [(x+40, y+12)])
            touch('End', [])
            assert find('.view47').get_attribute('transform') != start
            touch('Start', [(x-36, y), (x+36, y)])
            touch('Move', [(x-53, y), (x+53, y)])
            touch('End', [])
            expect(scale).not_to_have_text('182%')
            channel.detach()
        else:
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x+50, y+16, steps=5)
            page.mouse.up()
            assert find('.view47').get_attribute('transform') != start
            page.mouse.wheel(0, -100)
            expect(scale).not_to_have_text('182%')
        route('page:country')
        assert find('.atlas47').get_attribute('data-level') == 'country'
        last = find('.view47').get_attribute('transform')
        act('page:finance')
        act('back45')
        assert find('.view47').get_attribute('transform') == last
        atlas('layer:cards')
        assert find('.view47').get_attribute('transform') == last
        atlas('fit')
        expect(scale).to_have_text('100%')
        for layer in ['cards', 'rivals', 'demand', 'network']:
            atlas('layer:' + layer)
            expect(find(f'[data-atlas="layer:{layer}"]')).to_have_attribute('aria-pressed', 'true')
        # Use keyboard activation as well as the city labels and state search.
        find('.territory47[data-atlas="state:1"]').press('Enter')
        expect(find('.atlas47')).to_have_attribute('data-level', 'state')
        check('state')
        press('.town47[data-atlas="town:9"]')
        expect(find('.district47')).to_have_count(6)
        assert page.evaluate("""()=>[...document.querySelectorAll('.district47 rect')].every(el=>{
            const r=el.getBoundingClientRect();
            return el.parentElement.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        })"""), 'All six district buttons must be exposed'
        check('city')
        atlas('district:4')
        atlas('move:open:58')
        assert state()['plan']['network'] == [{'site': 58, 'type': 'open'}]
        expect(find('.quote47')).to_contain_text('After setup · M1')
        check('office')
        atlas('manager')
        atlas('move:hq:0')
        pick('Manager authority', 'either', 'nation')
        budget = find('[data-reg47="budget"]')
        budget.fill('90000')
        budget.press('Tab')
        assert state()['plan']['regions']['0']['budget'] == 90000
        check('manager')
        atlas('ads')
        pick('Advertising reach', 'nation', 'nation')
        act('jump45:national')
        expect(find('#nationalCards47')).to_be_in_viewport()
        pick('Where to issue', 'region', 'nation')
        ui.choose(find('[data-region47="target"]'), '1')
        assert state()['plan']['nation']['region'] == 1
        pick('Where to issue', 'nation', 'nation')
        assert state()['plan']['nation']['reach'] == 'nation'
        expect(find('#nationalCards47')).to_contain_text('$2,600')
        check('nationwide')
        act('atlas:deals')
        atlas('bid:card:priority')
        assert state()['plan']['rights'][0]['brand'] == 0
        expect(find('.offers47').first).to_contain_text('$7,800 total')
        check('national-bids')
        act('review')
        check('draft')
        old = state()['plan']
        for key, side in [('network~0','market'), ('network~1','manager'),
                          ('regions~0','manager'), ('rights~0','deals'), ('nation~advert','ads')]:
            editor(key)
            route('page:country')
            expect(find('.atlasInfo47')).to_have_attribute('data-info47', side)
            expect(find('.atlasInfo47')).to_be_in_viewport()
            act('back45')
            expect(find('.review45')).to_be_visible()
        editor('nation~reach')
        route('pane:cards')
        expect(find('#nationalCards47')).to_be_in_viewport()
        act('back45')
        undo('network~0')
        assert state()['plan']['network'] == old['network'][1:]
        act('undo45')
        assert state()['plan'] == old
        page.reload()
        act('resume')
        assert state()['plan'] == old
        act('page:compare')
        act('horizon:3')
        expect(find('.divisionStatement46')).to_contain_text('Branches & ads')
        act('review')
        act('submit')
        g = state()['game']
        assert g['month'] == 2
        b = g['banks'][0]
        assert 58 in b['footprint'] and b['private']['nation']['hq']['0'] == 1
        assert b['private']['nation']['reach'] == 'nation'
        assert len(b['products']['away']) == 50
        assert b['products']['statement']['national']['cleared'] == 0
        check('recap')
        act('atlas:country')
        atlas('layer:cards')
        expect(find('.atlasSummary47')).to_contain_text('50 of 50 states')
        assert find('.territory47').evaluate_all('items=>new Set(items.map(e=>e.getAttribute("fill"))).size') >= 3
        check('card-coverage')
        for phrase,side in [('regional hq','manager'),('national network','ledger')]:
            task(phrase)
            expect(find('.atlasInfo47')).to_have_attribute('data-info47', side)
            check(side+'-search')
        place('Buffalo')
        atlas('district:2')
        atlas('local:d2')
        route('page:city')
        expect(find('.pin.active')).to_have_attribute('data-act','district:d2')
        act('page:manage')
        expect(find('#taskSearch')).to_have_value('')
        expect(find('.directory45')).to_be_visible()
        expect(find('.directory45 [data-act="pane:products"],.directory45 [data-act="pane:studies"]')).to_have_count(0)
        bank = find('.directory45 section').filter(has=find('h3', has_text='Bank'))
        for dest in ['insurance','investment','cards','pricing','payments']:
            expect(bank.locator(f'[data-act="pane:{dest}"]')).to_have_count(1)
        if width >= 1250:
            expect(find('.directory45')).to_be_in_viewport(ratio=0.99)
        check('tasks')
        act('pane:pricing')
        ui.topic(page,'Deposit products')
        route('pane:pricing', 'Deposit products')
        check('deposits')
        press('[data-product-action="license:cd"]')
        act('pane:research')
        ui.topic(page, 'Advanced research')
        route('pane:research','Advanced research')
        check('research')
        press('[data-st-part="marketPlanning"]')
        act('review')
        editor('products~order')
        route('pane:pricing','Deposit products')
        act('back45')
        editor('strategy~study')
        route('pane:research','Advanced research')
        act('back45')
        undo('products~order')
        assert 'strategy' in state()['plan']
        act('back45' if find('#box [data-act="back45"]:visible').count() else 'dismiss')
        task('deposits')
        route('pane:pricing','Deposit products')
        task('advanced research')
        route('pane:research','Advanced research')
        task('nationwide cards')
        route('pane:cards')
        task('insurance')
        pick('order','agency')
        act('pane:investment')
        pick('order','brokerage')
        act('review')
        act('submit')
        bank = state()['game']['banks'][0]
        assert bank['products']['statement']['national']['interchange'] > 0
        assert bank['private']['group']['agency']['personal']
        act('pane:insurance')
        pick('policy.sell','Personal')
        assert 'Personal' not in state()['plan']['industry'][0]['policy']['sell']
        pick('policy.sell','all')
        pick('agency.mode','underwrite')
        expect(find('#insurance46')).to_contain_text('Full until')
        amount = find('[data-num46="policy.producers"]')
        amount.fill('1')
        amount.press('Tab')
        pick('policy.lines','Personal')
        pick('policy.lines','all')
        check('insurance')
        act('pane:investment')
        pick('strategy.markets','personal')
        assert 'personal' not in state()['plan']['industry'][-1]['strategy']['markets']
        pick('strategy.markets','all')
        pick('firm.kind','Growth')
        check('wealth')
        ui.topic(page, 'Wealth management')
        pick('advisory.focus','all')
        act('review')
        editor('advisory')
        route('pane:investment','Wealth management')
        act('back45')
        act('submit')
        h = state()['game']['banks'][0]['private']['group']
        assert len(h['agency']['policy']['sell']) == len(h['agency']['policy']['lines']) == 5
        assert h['agency']['policy']['producers'] == 1
        assert len(h['brokerage']['strategy']['markets']) == 4
        assert h['brokerage']['kind'] == 'Growth'
        check('close')
        print('PASS',width,height,'atlas, cards, review, save, deposits, research and both specialist firms',flush=True)
    except Exception:
        if OUT:
            page.screenshot(path=Path(OUT)/f'{width}-failure.png')
        print(errors,find('body').inner_text()[:780],flush=True)
        raise
    finally:
        page.close()


def national_checkout(browser, width, height):
    """Issue without offices. Win and service a brand despite full local demand."""
    page = browser.new_page(viewport={'width':width,'height':height},has_touch=width<900,reduced_motion='reduce')
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    find = page.locator

    def act(key):
        ui.action(page,key)

    def choice(key,value):
        find(f'[data-div46="{key}"][data-value="{value}"]').click()

    def close():
        act('review')
        act('submit')

    def bank():
        return page.evaluate("""()=>JSON.parse(BWStorage.unpack(
          localStorage.getItem('BranchWars.Remastered.IIII.1'))).game.banks[0]""")

    def capture(name):
        if OUT:
            page.screenshot(path=Path(OUT)/f'{width}-{name}.png',animations='disabled')
        assert not errors,errors
        assert page.evaluate("""()=>[document.documentElement,...document.querySelectorAll(
          '.work45,.atlasInfo47,.pick46,.tender47,.dData46,.review45')].every(e=>!e.clientWidth||e.scrollWidth<=e.clientWidth+1)""")

    try:
        ui.open_game(page,GAME)
        act('edition:nation')
        act('begin')
        act('pane:cards')
        find('[data-nation="Where to issue"][data-value="nation"]').click()
        capture('issuing')
        close()
        first = bank()
        assert not first['footprint'] and len(first['products']['away'])==50
        assert first['products']['statement']['national']['interchange']==0
        act('atlas:country')
        expect(find('.atlasSummary47')).to_contain_text('1 branch · 1 state')
        expect(find('.placeList47')).to_contain_text('Home · 1 branch')
        find('[data-atlas="layer:cards"]').click()
        capture('reach')
        act('pane:insurance')
        capture('agency')
        choice('order','agency')
        act('pane:investment')
        choice('order','brokerage')
        act('review')
        capture('launches')
        act('submit')
        second = bank()
        assert not second['footprint'] and second['products']['statement']['national']['interchange']>0
        act('pane:insurance')
        capture('policies')
        act('pane:investment')
        capture('mandate')
        act('pane:payments')
        find('[data-pay44-build]').click()
        close()
        close()
        act('pane:payments')
        act('autostaff')
        find('[data-auto-apply]').click()
        act('dismiss')
        act('atlas:deals')
        ui.choose(find('[data-region47="brand"]'),'2')
        deal = find('.tender47').last
        expect(deal).to_contain_text('No spare capacity')
        choice('commerce.priority','brands')
        find('[data-atlas="bid:merchant:priority"]').click()
        expect(deal).to_contain_text('Other processing change')
        expect(deal).to_contain_text('Total gain if won')
        expect(deal).not_to_contain_text('No spare capacity')
        deal.evaluate("e=>e.scrollIntoView({block:'center'})")
        capture('checkout')
        act('review')
        act('edit45:commerce~priority')
        expect(find('[data-div46="commerce.priority"][data-value="brands"]')).to_have_attribute('aria-pressed','true')
        act('back45')
        act('edit45:rights~0')
        expect(deal).to_contain_text('Undo')
        act('back45')
        act('submit')
        assert not bank()['private']['nation']['last']['merchants']['rows']
        close()
        act('pane:payments')
        ui.topic(page,'Processing statement')
        find('#nationalPay47').evaluate("e=>e.scrollIntoView({block:'center'})")
        capture('checkout-results')
        report=bank()['private']['nation']['last']['merchants']
        assert report['used']==report['screened']==1
        assert report['net']==report['gross']-report['network']-report['losses']-report['rent']>0
        print('PASS',width,height,'unbranched cards, staffed brand priority and checkout reconciliation',flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = ui.launch(pw.chromium)
        try:
            for size in [(1366,768), (1100, 800), (1024, 720), (1024,768)]:
                exercise(browser,*size)
            for size in [(1366,768), (1100, 800)]:
                national_checkout(browser,*size)
        finally:
            browser.close()
