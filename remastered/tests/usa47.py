"""U.S. campaign coverage for small towns, state rules, lobbying and cash operations."""
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import ui45 as ui

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
OUT = os.getenv('BW_SCREENSHOTS')


def exercise(browser, width):
    phone = False
    height = {390: 844, 320: 640, 1440: 900}.get(width, 768)
    page = browser.new_page(viewport={'width':width,'height':height}, has_touch=phone, reduced_motion='reduce')
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    find = page.locator
    work = find('.work45')
    def act(key):
        ui.action(page,key)
    def press(selector):
        e = find(selector + ':visible').first
        e.tap() if phone else e.click()
    def order(value):
        press(f'[data-order47="{value}"]')
    def atlas(value):
        press(f'[data-atlas="{value}"]')
    def place(value):
        e = find('[data-find47]:visible')
        e.fill(value)
        e.press('Enter')
    def search(term):
        act('page:manage')
        e = find('#taskSearch')
        e.fill(term)
        e.press('Enter')
    def state():
        return page.evaluate("""()=>JSON.parse(BWStorage.unpack(
            localStorage.getItem('BranchWars.Remastered.IIII.1')))""")
    def check(name):
        assert not errors, (name,errors)
        if OUT:
            path = Path(OUT)
            path.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=path/f'{width}-{name}.png',animations='disabled')
        issues = page.evaluate("""()=>{
            const scope='.work45,.atlas47,.us47,.us47 button,.law47,.service47,.usSummary47,.file47,'
                       +'.atlasInfo47,.atlasTop47,.mapLayers47,.actions47,.legend47,.us47 .split47,.review45,.dialogbody,.regions47';
            return [document.documentElement,...document.querySelectorAll(scope)].filter(e=>
              e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[e.className||e.nodeName,e.clientWidth,e.scrollWidth]);
        }""")
        assert not issues,(name,issues)
        assert not any(t in find('body').inner_text() for t in ['undefined','NaN','Infinity','[object Object]']),(name,errors)
        assert page.evaluate('() => !scrollY && !scrollX'),name
    def route(key):
        expect(work).to_have_attribute('data-route','page:'+key)
    def close(month):
        act('review')
        act('submit')
        route('city')
        assert state()['game']['month']==month+1
    try:
        ui.open_game(page,GAME)
        act('hometown')
        for code,name in [('AK','Alaska'),('HI','Hawaii')]:
            place(code)
            expect(find('.pickTown47 .atlasInfo47 h2')).to_have_text(name)
            expect(find('.pickTown47 .town47')).to_have_count(5)
            expect(find('.pickTown47 .territory47')).to_have_count(1)
            check('state-'+code)
        for place_name,state_name in [('Portland OR','Oregon'),('Portland ME','Maine')]:
            place(place_name)
            expect(find('.pickTown47 .atlasInfo47 h2')).to_have_text(state_name)
        place('Astoria')
        expect(find('.pickTown47 .atlasInfo47')).to_contain_text('30% less')
        expect(find('.pickTown47 .quote47')).to_contain_text('OR opening rules')
        expect(find('.pickTown47 .quote47')).to_contain_text('$450 per branch and 5¢ per card')
        check('town-choice')
        atlas('select')
        act('edition:nation')
        act('begin')
        route('city')
        expect(find('.mapplot[data-district=d1] .pinfull')).to_contain_text('Main Street')
        expect(find('svg.map-landscape use[href="#bw-barn"]')).to_have_count(1)
        assert state()['game']['opts']['hometown']==9
        if not phone:
            assert find('.shortcuts45').evaluate('e=>e.clientHeight+1>=e.scrollHeight')
            for name in ['cashops','government','country']:
                expect(find(f'.shortcuts45 [data-act="page:{name}"]')).to_be_in_viewport()
        expect(find('.worldLink47')).to_have_accessible_name('U.S. map')
        check('town-home')
        act('branch')
        expect(find('#box .officeOffers45')).to_contain_text('28% lower rent')
        expect(find('#box [data-act="branchok:retail"]')).to_contain_text('$126,000')
        check('town-build')
        act('dismiss')
        act('atlas:country')
        route('country')
        place('Nevada City')
        expect(find('.atlasInfo47')).to_contain_text('35% lower setup')
        expect(find('.district47').nth(1)).to_have_attribute('aria-label', re.compile('Main Street'))
        check('town-remote')
        atlas('country')
        atlas('layer:rules')
        expect(find('.lawKey47')).to_have_count(4)
        assert find('.territory47[data-atlas]').evaluate_all('rows=>new Set(rows.map(x=>x.getAttribute("fill"))).size')==4
        check('rules-map')
        press('.atlasCode47[data-atlas="state:6"]')
        expect(find('.atlasInfo47 h2')).to_have_text('New York')
        expect(find('.atlas47')).to_have_attribute('data-level','country')
        check('rules-state')
        press('.atlasInfo47 [data-act="page:government"]')
        route('government')
        expect(find('#law47-NY')).to_contain_text('Branch oversight')
        expect(find('#law47-US')).to_contain_text('1.80% → 1.40%')
        expect(find('#jurisdiction47')).to_have_value('6')
        check('government')
        if width <= 760:
            press('[data-usjump="law47-NY"]')
            expect(find('#law47-NY')).to_be_focused()
            expect(find('#law47-NY .file47')).to_be_in_viewport()
        act('back45')
        route('country')
        expect(find('[data-atlas="layer:rules"]')).to_have_attribute('aria-pressed','true')
        expect(find('.atlasInfo47 h2')).to_have_text('New York')
        atlas('explore:6')
        expect(find('.town47')).to_have_count(5)
        search('state regulations')
        route('government')
        press('[data-choice45="jurisdiction47"]')
        find('dialog.picker45 input').fill('Washington')
        press('dialog.picker45 .pickerOptions45 button:not([hidden])')
        expect(find('#law47-WA')).to_be_attached()
        order('file:WA:support:3000')
        order('file:US:oppose:1000')
        draft=state()['plan']
        assert draft['lobbying']==[{'area':'WA','vote':3,'stance':'support','spend':3000},
                                    {'area':'US','vote':3,'stance':'oppose','spend':1000}]
        expect(find('#law47-US .vote47')).to_contain_text('→')
        order('file:US:oppose:6000')
        assert len(state()['plan']['lobbying'])==2
        act('undo45')
        assert state()['plan']==draft
        order('limit:3000')
        assert state()['plan']['lobbyLimit']==3000
        work.evaluate('e=>e.scrollTop=0')
        check('lobbying')
        search('cash processing center')
        route('cashops')
        expect(find('.regions47 button')).to_have_count(8)
        expect(find('.ops47 .service47')).to_have_count(3)
        expect(find('[data-ops-region="0"]')).to_have_attribute('aria-pressed','true')
        expect(find('#ops47-checks')).to_contain_text('≈3,000 checks/mo')
        expect(find('#ops47-vans')).to_contain_text('≈20 stops/mo')
        check('cash-ops')
        if width <= 760:
            for key in ('vans','checks'):
                press(f'[data-usjump="ops47-{key}"]')
                expect(find(f'#ops47-{key} h3')).to_be_in_viewport()
        order('set:checks:1')
        expect(find('.usSummary47')).to_contain_text('$34,000')
        if phone:
            find('#ops47-checks').evaluate('e=>e.scrollIntoView({block:"center"})')
        check('imaging')
        order('set:cash:1')
        order('set:vans:1')
        order('set:vans:2')
        assert state()['plan']['cashOps']=={'0':{'checks':1,'cash':1,'vans':2}}
        expect(find('.usSummary47')).to_contain_text('$137,000')
        press('[data-ops-region="3"]')
        order('set:checks:1')
        expect(find('.usSummary47')).to_contain_text('$171,000')
        check('other-region')
        act('review')
        check('ops-review')
        for key,tab,selector in [('lobbying~0','government','#law47-WA'),('lobbying~1','government','#law47-US'),
                                 ('lobbyLimit','government','#delegate47'),('cashOps~0~vans','cashops','#ops47-vans'),
                                 ('cashOps~3~checks','cashops','#ops47-checks')]:
            act('edit45:'+key)
            route(tab)
            expect(find(selector)).to_be_in_viewport()
            if key.startswith('cashOps'):
                expect(find('[data-ops-region="'+key.split('~')[1]+'"]')).to_have_attribute('aria-pressed','true')
            act('back45')
            expect(find('.review45')).to_be_visible()
        act('undo43:cashOps~0~cash')
        assert state()['plan']['cashOps']=={'0':{'checks':1,'vans':2},'3':{'checks':1}}
        act('undo43:cashOps~0~vans')
        act('undo43:cashOps~3~checks')
        act('undo43:lobbying~0')
        assert state()['plan']['cashOps']=={'0':{'checks':1}}
        assert len(state()['plan']['lobbying'])==1 and state()['plan']['lobbying'][0]['area']=='US'
        draft=state()['plan']
        page.reload()
        act('resume')
        assert state()['plan']==draft
        close(1)
        g=state()['game']
        private=g['banks'][0]['private']['nation']
        assert private['centers']['0']['checks']==1 and private['last']['processing']['setup']==34000
        assert private['last']['advocacy']==1000 and private['lobbyLimit']==3000
        assert g['national']['government']['pressure']['US']['oppose']==1000
        search('lobbying')
        expect(find('[data-order47="file:US:oppose:1000"]')).to_be_disabled()
        expect(find('#law47-US .status47')).to_contain_text('Filed')
        check('filed')
        search('cash logistics')
        press('[data-ops-region="0"]')
        order('set:checks:0')
        expect(find('#ops47-checks')).to_contain_text('No refund')
        order('set:checks:1')
        assert 'cashOps' not in state()['plan']
        act('page:report')
        ui.topic(page,'Income & balances')
        expect(work).to_contain_text('Processing sites & vehicles')
        expect(work).to_contain_text('−$34,000')
        expect(work).to_contain_text('−$1,000')
        work.evaluate('e=>e.scrollTop=e.scrollHeight')
        check('us-expenses')
        close(2)
        close(3)
        g=state()['game']
        assert len(g['national']['government']['last'])==51
        assert g['national']['government']['pressure']=={}
        search('federal regulations')
        route('government')
        expect(find('#law47-US .past47')).to_contain_text('M3 · Interchange ceiling')
        expect(find('#law47-US')).to_contain_text('Deposit insurance')
        expect(find('[data-order47="file:US:support:1000"]')).to_be_enabled()
        check('vote-result')
        act('atlas:rules')
        expect(find('[data-atlas="layer:rules"]')).to_have_attribute('aria-pressed','true')
        print('PASS',width,height,'town, rules map, vote, cash centers, Review, save and three closes',flush=True)
    except Exception:
        if OUT:
            page.screenshot(path=Path(OUT)/f'{width}-us-failure.png')
        print(errors,find('body').inner_text()[-710:],flush=True)
        raise
    finally:
        page.close()


def scale(browser, width, network=False):
    """Adding markets and opening more branches favor different investments."""
    key, title, months, savings, cost, used, overflow = (
        ('vans','Cash logistics',21,1736,36000,'42',10) if network else
        ('checks','Check imaging',28,1242,34000,'6,500',216)
    )
    phone = False
    page = browser.new_page(viewport={'width':width,'height':844 if phone else 768}, has_touch=phone, reduced_motion='reduce')
    errors = []
    page.on('pageerror',lambda error:errors.append(str(error)))
    find = page.locator
    try:
        ui.open_game(page,GAME)
        if network:
            ui.action(page,'largemap')
        else:
            ui.choose(find('[data-key="s.cities"]'),'4')
            # The home-market count also suggests a new number of rivals.
            starting = find('[data-key="s.banks"]')
            starting.fill('3')
            starting.press('Tab')
            expect(starting).to_have_value('3')
        ui.action(page,'edition:nation')
        ui.action(page,'begin')
        ui.action(page,'page:cashops')
        find('[data-ops-region="3"]').click()
        tip = find('[data-best47]')
        expect(tip).to_contain_text('Pacific · '+title)
        tip.click()
        expect(find('[data-ops-region="0"]')).to_have_attribute('aria-pressed','true')
        service = find('#ops47-'+key)
        expect(service).to_be_focused()
        expect(service.locator('h3')).to_be_in_viewport()
        expect(service).to_contain_text(f'Pays back in {months} months')
        expect(service).to_contain_text(f'+${savings:,}')
        service.locator(f'[data-order47="set:{key}:1"]').click()
        expect(service).to_contain_text(used+' / '+used)
        expect(service).to_contain_text(f'Vendor · {overflow}')
        expect(find('.usSummary47')).to_contain_text(f'${cost:,}')
        if OUT:
            page.screenshot(path=Path(OUT)/f'{width}-ops-{key}.png',animations='disabled')
        ui.action(page,'review')
        ui.action(page,'submit')
        stored = page.evaluate("""()=>JSON.parse(BWStorage.unpack(
          localStorage.getItem('BranchWars.Remastered.IIII.1')))""")
        last = stored['game']['banks'][0]['private']['nation']['last']['processing']
        assert last['saving']==savings and last['setup']==cost,last
        assert not errors,errors
        print('PASS',width,title,'four markets, recommendation, overflow and settled savings',flush=True)
    finally:
        page.close()


def map_targets(browser, width):
    """Check each hit area at the center of the rendered state or place name."""
    height = {390:844,320:640}.get(width,768)
    page = browser.new_page(viewport={'width':width,'height':height},
                            has_touch=width<900,reduced_motion='reduce')
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))

    def targets(selector, expected):
        labels = page.locator(selector)
        expect(labels).to_have_count(expected)
        missed = labels.evaluate_all("""labels=>labels.flatMap(node=>{
            const text = node.querySelector('text');
            const r = text.getBoundingClientRect(), box = node.querySelector('rect').getBoundingClientRect();
            const point = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
            const actual = point?.closest('[data-atlas]')?.dataset.atlas;
            if (actual === node.dataset.atlas && r.width+1 <= box.width) return [];
            return [[text.textContent, node.dataset.atlas, actual, r.width, box.width]];
        })""")
        assert not missed,(width,missed)

    try:
        ui.open_game(page,GAME)
        ui.action(page,'edition:nation')
        ui.action(page,'begin')
        ui.action(page,'atlas:country')
        targets('.atlasCode47',50)
        search = page.locator('[data-find47]:visible')
        for state in page.evaluate('()=>Nation.states.map(s=>s.name)'):
            search.fill(state)
            search.press('Enter')
            expect(page.locator('.atlasInfo47 h2')).to_have_text(state)
            outlines = page.locator('.atlas47 .territory47')
            expect(outlines).to_have_count(1 if state in ('Alaska','Hawaii') else 48)
            targets('.town47',5)
        assert not errors,errors
        print('PASS',width,'50 state labels and 250 market labels',flush=True)
    finally:
        page.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=ui.launch(pw.chromium)
        try:
            if sys.argv[1:2]==['--markets']:
                for width in map(int,sys.argv[2:] or [1366,1100,1024]):
                    map_targets(browser,width)
            else:
                for width in map(int,sys.argv[1:] or [1366,1100,1024]):
                    exercise(browser,width)
                    if width in (1366,1024):
                        scale(browser,width)
                        scale(browser,width,network=True)
        finally:
            browser.close()
