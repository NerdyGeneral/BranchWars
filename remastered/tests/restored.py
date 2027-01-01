"""Browser regressions for the controls restored in 4.2. Optional prior 4.1 JSON path."""
from pathlib import Path
import tempfile,sys,json
import ui45 as ui
from playwright.sync_api import sync_playwright
game=Path(__file__).resolve().parents[1]/'BranchWars-Core-IIII.html'
folder=Path(tempfile.gettempdir())/'bw4-local-tests'
folder.mkdir(exist_ok=True)
def exercise(browser,w):
 page=browser.new_page(viewport={'width':w,'height':900})
 page.set_default_timeout(3500)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 def shot(name):
    assert not errors,errors
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1,name
    text=page.locator('body').inner_text()
    assert 'undefined' not in text and 'NaN' not in text, name
    page.evaluate('scrollTo(0,0)')
    page.screenshot(full_page=True,path=folder/f'{w}-{name}.png')
 def click(key):
    ui.action(page,key)
 def select(key,value):
    ui.choose(page.locator(f'[data-key="{key}"]').first,value)
 def state():
    return page.evaluate("JSON.parse(localStorage.getItem('BranchWars.Remastered.IIII.1'))")
 def bank():
    return state()['game']['banks'][0]
 def finish():
    click('review')
    assert page.locator('[data-act="submit"]').is_disabled()
    click('page:board')
    click('answer:b')
    click('review')
    assert page.locator('[data-act="submit"]').is_enabled(),page.locator('dialog').inner_text()
    click('submit')
 try:
    ui.open_game(page,game.as_uri())
    ui.action(page,'edition:nation')
    click('setup:win')
    select('s.contest','classic')
    select('s.personal','people')
    click('setup:world')
    select('s.boardCalls','required')
    select('s.climate','variable')
    select('s.productRules','classic')
    page.locator('[data-key="s.raids"]').check()
    assert page.locator('.st-setup .st-rates').is_visible()
    shot('simulation')
    click('begin')
    assert state()['game']['opts']['productRules']=='classic'
    click('district:d0')
    click('branch')
    shot('picker')
    click('branchok:commercial')
    click('branch')
    click('branchok:satellite')
    click('branch')
    assert page.locator('[data-act="branchok:retail"]').is_disabled()
    click('pane:projects')
    click('pausejob:0')
    click('upjob:1')
    shot('queue')
    click('pane:team')
    ui.topic(page,'Hiring & morale')
    ui.choose(page.locator('[data-banker="care"]'),'bonus')
    shot('morale')
    click('page:strategy')
    click('pane:outlook')
    shot('outlook')
    click('page:rank')
    ui.topic(page,'Competitive actions')
    assert 'Employer of Choice' in page.locator('body').inner_text()
    click('action:retentionDefense')
    shot('competition')
    click('review')
    shot('boardcall')
    click('page:board')
    click('answer:b')
    click('review')
    click('edit45:people~care')
    assert page.locator('.work45').get_attribute('data-view')=='Hiring & morale'
    assert 'Retention package' in page.locator('.bw-morale').inner_text()
    click('review')
    click('submit')
    assert len(bank()['sites'])==2 and len(bank()['queue'])==1
    assert bank()['people']['morale']>68
    assert bank()['queue'][0]['progress']==0
    click('page:desk')
    click('pane:projects')
    click('pausejob:0')
    page.reload()
    click('resume')
    assert state()['plan']['works'][0]['paused']==False
    finish()
    assert bank()['queue'][0]['progress']==1
    for i in range(2): finish()
    assert len(bank()['sites'])==3 and bank()['queue']==[]
    click('page:report')
    click('page:history')
    select('chart','share')
    select('rivalchart','b1')
    select('display','bars')
    shot('compare')
    click('page:desk')
    click('pane:projects')
    shot('offices42')
    click('page:finance')
    click('pane:accounts')
    click('slow')
    assert state()['plan']['policy']['growth']==20
    shot('forecast42')
    seed=state()['game']['seed']
    click('exit')
    click('restart')
    click('restartok')
    assert state()['game']['seed']==seed and state()['game']['month']==1
    assert state()['game']['opts']['personal']=='people' and not bank()['queue'] and not state()['plan']
    if len(sys.argv)>1:
      click('exit')
      click('home')
      file=Path(sys.argv[1])
      old=json.loads(file.read_text(encoding='utf-8-sig'))
      page.locator('#load').set_input_files(file)
      page.locator('[data-act="import43"], .shell45').first.wait_for(state='visible')
      if page.locator('[data-act="import43"]').is_visible():page.locator('[data-act="import43"]').click()
      page.wait_for_selector('.shell45')
      assert old['game']['banks'][0]['cash']==bank()['cash']
      assert bank()['people']['morale']==68 and bank()['queue']==[]
      click('review')
      click('submit')
      assert bank()['queue'][0]['type']=='commercial' and bank()['queue'][0]['progress']==1
    print('PASS',w,'settings, classic rules, monthly board, morale, queue, 3 sites, competition, reports, forecast and save')
    assert not errors,errors
 finally:
    if errors: print(errors)
    page.close()
with sync_playwright() as pw:
 b=ui.launch(pw.chromium)
 for w in (1440,1100,1024):exercise(b,w)
 b.close()
