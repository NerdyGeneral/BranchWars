"""Portable file workflows using fresh local profiles only."""
from pathlib import Path
import tempfile, json
import ui45 as ui
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
target=(root/'BranchWars-Core-IIII.html').as_uri()
folder=Path(tempfile.gettempdir())/'bw43-executive-checks'
folder.mkdir(exist_ok=True)
slot='BranchWars.Remastered.IIII.1'
def exercise(browser,w):
 p=browser.new_page(viewport={'width':w,'height':950})
 p.set_default_timeout(3000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
 p.route('https://**/*',lambda r:r.abort())
 ui.open_game(p,target)
 ui.action(p,'edition:nation')
 def click(k):
    ui.action(p,k)
 def field(k):
    return p.locator(f'[data-key="{k}"]').first
 def check(label):
    assert not errors,(label,errors)
    assert p.evaluate('document.documentElement.scrollWidth-innerWidth')<=1, (label,w,'overflow',p.evaluate("Array.from(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+2&&e.clientWidth>30).slice(0,6).map(e=>[e.tagName,e.className,e.offsetWidth])"))
    assert not any(w in p.locator('body').inner_text() for w in ['undefined','NaN','[object Object]']), label
    if w!=320:p.screenshot(path=folder/f'{w}-{label}.png',full_page=False)
 def read():return json.loads(p.evaluate('(k)=>localStorage.getItem(k)',slot))
 try:
    click('setup:world')
    ui.choose(field('s.difficulty'),'expert')
    ui.choose(field('s.productRules'),'classic')
    field('s.policyRates').check()
    field('s.migration').check()
    check('settings')
    click('setup:control')
    field('s.groups').check()
    click('begin')
    check('first')
    click('page:districts')
    ui.choose(field('rank43'),'contribution')
    check('districts')
    click('help')
    p.locator('#finder').fill('department limits')
    click('pane:delegation')
    assert p.locator('#budgets').is_visible()
    field('p.serviceReserve').fill('3')
    field('p.serviceReserve').press('Tab')
    assert read()['plan']['policy']['serviceReserve']==3
    click('pane:managers')
    ui.choose(field('authority.development'),'suggest')
    ui.choose(field('authority.research'),'auto')
    ui.choose(field('authority.staffing'),'auto')
    ui.choose(field('authority.leadership'),'auto')
    field('ceiling.research').fill('50000')
    field('ceiling.research').press('Tab')
    field('ceiling.research').scroll_into_view_if_needed()
    check('authority')
    click('pane:research')
    ui.topic(p,'Manager queue')
    ui.choose(field('goalpath'),'digital')
    click('addgoal')
    check('queue')
    assert read()['plan']['mandates']['queue'][0]['path']=='digital'
    ui.topic(p,'Advanced research')
    assert p.locator('[data-st-project]').count()>=6
    check('studies')
    click('pane:marketing')
    check('marketing')
    click('page:firms')
    ui.topic(p,'Service contracts')
    click('support43:shift')
    click('support43:cover')
    assert read()['plan']['people']['shift']['from']=='retail'
    assert read()['plan']['people']['cover']=={'task':'service','units':1}
    ui.choose(field('price.treasury'),'value')
    ui.topic(p,'Company & credit')
    ui.choose(p.locator('#offerterm'),'24')
    click('offer')
    check('company')
    click('pane:treasury')
    ui.choose(field('o.funding'),'six')
    ui.topic(p,'Maturities & stress tests')
    ui.choose(field('shockRate'),'1')
    ui.choose(field('shockOut'),'20')
    assert 'shockOut' not in read()['plan']
    check('rates')
    click('pane:pricing')
    ui.topic(p,'Deposit products')
    check('products')
    for k in ['cards','investment','loans','accounts']:
      click('pane:'+k)
      check(k)
    click('page:board')
    check('industry')
    click('review')
    click('adopt:development')
    assert p.locator('#undo43').is_visible()
    click('undo43:bids~1')
    check('review')
    assert read()['plan']['bids'][0]['service']=='treasury'
    click('submit')
    check('journal')
    first=read()
    assert first['game']['month']==2
    b=first['game']['banks'][0]
    assert b['strategy']['research']['digital']['paid']==50000,b['strategy']
    assert b['private']['ladder'][0]['face']==250000
    assert any(x['training'] for x in b['people']['roster'])
    p.reload()
    click('resume')
    for i in range(4):
       click('review')
       click('submit')
    check('repeat')
    x=read()
    assert x['game']['month']==6
    assert x['game']['banks'][0]['strategy']['research']['digital']['paid']==175000
    click('page:rank')
    check('rank')
    print('PASS',w,'portable file, delegation, approval, review, market, research queue, contracts, Treasury, resume and five month ends',flush=True)
 except Exception:
    print('ERRORS',errors,p.locator('body').inner_text()[-440:].encode('ascii','replace'),flush=True)
    raise
 finally:p.close()
with sync_playwright() as pw:
 browser=ui.launch(pw.chromium)
 try:
    for w in [1440,1100,1024]:exercise(browser,w)
 finally:browser.close()
