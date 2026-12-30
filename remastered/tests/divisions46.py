"""Play the integrated 4.6 campaign through visible controls in the portable build."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
import ui45 as ui

GAME = (Path(__file__).resolve().parents[1] / 'BranchWars-Core-IIII.html').as_uri()
CAPTURES = os.getenv('BW_SCREENSHOTS')


def exercise(browser, width, height, journey):
    page = browser.new_page(viewport={'width': width, 'height': height},
                            has_touch=width < 600, reduced_motion='reduce')
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    find = page.locator
    work = find('.work45')

    def act(name):
        ui.action(page, name)

    def via(term):
        act('page:manage')
        search = find('#taskSearch')
        search.fill(term)
        search.press('Enter')

    def select(key, value):
        el = find(f'[data-div46="{key}"][data-value="{value}"]:visible').first
        el.tap() if width < 600 else el.click()

    def amount(selector, value):
        find(selector).fill(str(value))
        find(selector).press('Tab')

    def saved():
        return page.evaluate("""() => JSON.parse(BWStorage.unpack(
            localStorage.getItem('BranchWars.Remastered.IIII.1')))""")

    def check(name):
        if CAPTURES:
            path = Path(CAPTURES)
            path.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=path / f'{width}-{name}.png', animations='disabled')
        assert not errors, (width, name, errors)
        assert not any(x in find('body').inner_text() for x in
                       ['undefined', 'NaN', 'Infinity', '[object Object]']), name
        overflow = page.evaluate("""() => {
          const items = [document.documentElement, ...document.querySelectorAll(
           '.shell45,.work45,.live45,.urgent46,.dData46,.dStats46,.dHead46,.quoteHead46,.dFields46,'
           +'.business46,.order45,.review45,.priceButtons46,.marketIndex46,.dialogbody,.adviceCompare46')];
          return items.filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1)
            .map(e=>[e.className||e.tagName,e.scrollWidth,e.clientWidth]);
        }""")
        assert not overflow, (width, name, overflow)
        assert page.evaluate('() => !window.scrollY && !window.scrollX'), name

    def company():
        return find('.orderList46 [aria-pressed=true]').get_attribute('data-act').split(':')[1]

    def group():
        act('begin')
        assert saved()['game']['opts']['divisions']
        act('pane:overview')
        assert find('.hub46 .business46:not(.col46)').count() == 7
        check('divisions')
        act('league46')
        act('rank46:brands')
        expect(find('#ranks46')).to_contain_text('Ranked by brands')
        check('ranking')
        act('back45')
        act('pane:insurance')
        select('order', 'agency')
        act('pane:investment')
        select('order', 'brokerage')
        act('financialgroup')
        find('#ibmove').fill('25000')
        expect(find('#ibmovePreview')).to_contain_text('$9,000')
        expect(find('[data-ib=support]')).to_be_disabled()
        find('#ibmove').fill('16000')
        expect(find('[data-ib=support]')).to_be_enabled()
        act('review')
        cash = find('.review45 .parent46')
        for value in ('$120,000', '$104,000', '$16,000', '$24,000', '$80,000'):
            expect(cash).to_contain_text(value)
        check('parent-review')
        act('undo43:industry~0')
        expect(cash).to_contain_text('$58,000')
        assert [o['type'] for o in saved()['plan']['industry']] == ['brokerage']
        act('undo45')
        expect(cash).to_contain_text('$104,000')
        act('submit')
        expect(find('.recap45:visible,.phoneClose45:visible').first).to_be_visible()
        assert saved()['game']['banks'][0]['private']['group']['cash'] == 18787
        act('help')
        find('#finder').fill('claims')
        find('#finder').press('Enter')
        expect(work).to_have_attribute('data-route', 'pane:insurance')
        select('agency.mode', 'underwrite')
        select('agency.kind', 'Liability')
        select('policy.treaty', 'half')
        amount('[data-num46="policy.floor"]', 2000)
        expect(find('#insurance46')).to_contain_text('In Review')
        check('underwriting')
        act('page:finance')
        via('retirement')
        expect(work).to_have_attribute('data-route', 'pane:investment')
        select('strategy.focus', 'workplace')
        select('firm.kind', 'Growth')
        check('retirement')
        orders = saved()['plan']['industry']
        assert [o['type'] for o in orders] == ['outreach', 'rebalance']
        assert orders[0]['policy']['floor'] == 2000 and orders[0]['kind'] == 'Liability'
        act('review')
        act('edit45:industry~0')
        expect(find('[data-div46="policy.treaty"][data-value=half]')).to_have_attribute('aria-pressed', 'true')
        act('back45')
        act('undo43:industry~0')
        assert saved()['plan']['industry'] == [orders[1]]
        act('undo45')
        act('submit')
        via('wealth management')
        expect(work).to_have_attribute('data-route', 'pane:investment')
        expect(work).to_have_attribute('data-view', 'Wealth management')
        managed = find('[data-product-action="wealth:managed"]')
        margin = managed.locator('.return46')
        expect(margin).to_contain_text('$1,980')
        expect(margin).to_contain_text('$2,300')
        expect(margin).to_contain_text('−$320/mo')
        expect(find('[data-product-action="wealth:advice"] .return46')).to_contain_text('+$222/mo')
        managed.click()
        expect(margin).to_be_in_viewport(ratio=1)
        check('break-even')
        amount('[data-num46="advisory.team"]', 1)
        select('advisory.focus', 'private')
        expect(find('.adviceCompare46')).to_contain_text('3 mo total')
        check('advice')
        act('review')
        act('edit45:advisory')
        act('back45')
        act('submit')
        act('page:report')
        expect(find('.divisionStatement46')).to_contain_text('Bank advice')
        check('receipts')
        act('page:compare')
        act('horizon:3')
        expect(find('.divisionStatement46')).to_contain_text('Period totals')
        check('comparison')

    def large():
        act('largemap')
        act('begin')
        act('pane:payments')
        act('pane:merchantBids')
        assert find('.orderList46 button').count() == 48
        act('select46:c47')
        assert company() == 'c47'
        expect(find('.quoteHead46')).to_contain_text('48 of 48')
        act('quote46:standard')
        assert saved()['plan']['bids'][0]['company'] == 'c47'
        act('select46:prev')
        act('quote46:value')
        assert company() == 'c46'
        assert saved()['plan']['bids'][1]['company'] == 'c46'
        check('last-merchant')
        act('review')
        act('edit45:bids~0')
        assert company() == 'c47'
        expect(work).to_have_attribute('data-route', 'pane:merchantBids')
        act('quote46:premium')
        act('back45')
        expect(find('[data-act="edit45:bids~0"]')).to_be_focused()
        act('undo43:bids~1')
        assert saved()['plan']['bids'] == [{'company': 'c47', 'price': 'premium', 'service': 'merchant'}]
        act('dismiss')
        assert company() == 'c46'
        act('filter46:open')
        find('.orderList46 button').nth(3).click()
        original = company()
        work.evaluate('e=>e.scrollTop=120')
        pos = work.evaluate('e=>e.scrollTop')
        act('review')
        act('edit45:bids~0')
        act('back45')
        act('dismiss')
        expect(find('[data-act="filter46:open"]')).to_have_attribute('aria-pressed', 'true')
        assert company() == original
        assert work.evaluate('e=>e.scrollTop') == pos, (pos, work.evaluate('e=>e.scrollTop'))
        check('merchant-return')
        act('page:firms')
        ui.topic(page, 'Service contracts')
        act('company:c1')
        expect(work).to_have_attribute('data-view', 'Service contracts')
        find('.relationships46 [data-act^="merchant46:"]').click()
        assert company() == 'c1'
        act('back45')
        expect(find('.relationships46')).to_contain_text(saved()['game']['companies'][1]['name'])
        check('relationships')

    def service():
        act('begin')
        act('page:finance')
        find('#rate-growth').press('ArrowLeft')
        via('reserve')
        find('#rate-reserve').press('End')
        act('page:city')
        work.evaluate('e=>e.scrollTop=900')
        urgent = find('#exception46 .urgent46')
        expect(urgent).to_contain_text('Emergency funds')
        expect(urgent).to_be_in_viewport(ratio=1)
        check('emergency')
        act('jump45:reserve')
        act('unreserve46')
        act('back45')
        expect(urgent).to_have_count(0)
        assert list(saved()['plan']['policy']) == ['growth']
        act('undo45')
        act('review')
        expect(find('dialog[open] .urgent46')).to_contain_text('Emergency funds')
        act('jump45:reserve')
        act('unreserve46')
        act('back45')
        act('dismiss')
        via('merchant bids')
        expect(find('#merchantQuote46')).to_contain_text('$1,827')
        check('pricing')
        act('pane:payments')
        expect(find('#return46')).to_contain_text('break-even')
        location = find('[data-pay44-location]')
        options = location.locator('option').evaluate_all('xs=>xs.map(x=>x.value)')
        ui.choose(location, options[-1])
        amount('#packCount45', 1)
        expect(location).to_have_value(options[-1])
        expect(find('#terminalTiming46')).to_contain_text('Idle purchase')
        ui.choose(location, options[0])
        find('[data-pay44-build]').click()
        expect(find('#terminalTiming46')).to_contain_text('Earliest use M3')
        act('jump45:shops')
        select('commerce.mode.0', 'both')
        amount('[data-num46="commerce.margin.0"]', 10)
        act('review')
        act('edit45:shops~0')
        act('back45')
        act('submit')
        act('review')
        act('submit')
        act('pane:payments')
        act('autostaff')
        find('[data-auto-apply]').click()
        act('dismiss')
        act('refit45:expand')
        expect(find('.expand46')).to_contain_text('Undo expansion')
        check('extra-capacity')
        act('review')
        act('undo43:refit')
        draft = saved()['plan']
        assert len(draft['people']['posts']) and 'refit' not in draft
        act('submit')
        act('pane:payments')
        expect(find('#pay44')).to_contain_text('One more pack')
        ui.topic(page, 'Merchant coverage')
        find('#pay44-list [data-act^="merchant46:"]').first.click()
        expect(work).to_have_attribute('data-route', 'pane:merchantBids')
        check('coverage')

    def partners():
        act('begin')
        via('innerchange')
        expect(find('#issuer46')).to_be_visible()
        for offer in ['premium', 'lowRate']:
            find(f'[data-card-offer={offer}]').click()
        check('card-pricing')
        via('affiliate')
        select('partner.cashback', 'shared')
        select('affiliates.mode', 'auto')
        check('partner-choice')
        act('review')
        expect(find('.review45')).to_contain_text('Card guarantees')
        act('edit45:brandBids~0')
        act('back45')
        act('submit')
        act('review')
        act('submit')
        via('interchange')
        r = saved()['game']['banks'][0]['products']['statement']
        assert r['interchange'] > 0 and r['referrals'] == 0
        assert r['affiliate']['guarantee'] > 0
        check('issuer')
        act('pane:affiliates')
        act('filter46:signed')
        check('partnerships')

    def earlier():
        act('edition:boom')
        act('begin')
        assert 'divisions' not in saved()['game']['opts']
        act('page:manage')
        find('#taskSearch').fill('affiliate')
        expect(find('.taskMatches45')).to_contain_text('4.6')
        check('older-rules')

    try:
        ui.open_game(page, GAME)
        act('edition:divisions')
        flows = {flow.__name__: flow for flow in (large, group, partners, service, earlier)}
        flows[journey]()
        assert not errors, (width, journey, errors)
        print('PASS', width, height, journey, flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = ui.launch(pw.chromium)
        try:
            for w, h in [(1366, 768), (390, 844), (320, 640)]:
                for flow in ['large', 'group', 'partners', 'service', 'earlier']:
                    exercise(browser, w, h, flow)
        finally:
            browser.close()
