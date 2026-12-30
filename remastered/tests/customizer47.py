"""Exercise the portable UI customizer with real clicks, drags, typing and downloads."""
import json
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
import ui45 as ui

root = Path(__file__).resolve().parents[1]
target = (root / 'BranchWars-Core-IIII.html').as_uri()
folder = os.environ.get('BW_SCREENSHOTS')
if folder:
    Path(folder).mkdir(parents=True, exist_ok=True)


def campaign(page):
    return page.evaluate("() => localStorage.getItem('BranchWars.Remastered.IIII.1')")


class Editor:
    def __init__(self, browser, width=1440, height=900, touch=False):
        self.page = p = browser.new_page(viewport={'width': width, 'height': height}, has_touch=touch,
                                         reduced_motion='reduce')
        p.set_default_timeout(15000)
        self.errors = []
        p.on('pageerror', lambda e: self.errors.append(str(e)))
        p.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.loc = p.locator
        self.dialog = p.locator('#layout47')
        self.frame = self.dialog.frame_locator('iframe')
        self.touch = touch
        ui.open_game(p, target)

    def press(self, node):
        node.tap() if self.touch else node.click()

    def act(self, key):
        self.press(self.loc(f'[data-act="{key}"]:visible').first)

    def click(self, key):
        self.press(self.dialog.locator(f'[data-ed="{key}"]').first)

    def open(self):
        self.act('customize')
        self.frame.locator('.shell45').wait_for(timeout=25000)

    def check(self, key):
        assert not self.errors, (key, self.errors)
        shape = self.page.evaluate("""() => {
            const list = [document.documentElement, ...document.querySelectorAll(
                '.topbar,.tools45,.work45,.desk45,.mobile45,.rail45,.topics45,#layout47,.lc-edit,.lc-scroll,.lc-row,.lc-stage,'+
                '.lc-caption,.lc-modes,.lc-files,.lc-head,.lc-devices,.lc-title,.lc-body,.lc-picker,.lc-previewbar,.lc-actions')];
            return list.filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+2)
                .map(e=>[e.className,e.clientWidth,e.scrollWidth]);
        }""")
        assert not shape, (key, shape)
        if folder:
            self.page.screenshot(path=Path(folder) / (key+'.png'), animations='disabled')

    def pick(self, action, name):
        self.click(action)
        field = self.loc('#layoutFind47')
        field.fill(name)
        if self.touch:
            self.press(self.dialog.locator('.lc-picker button:enabled:not([hidden])').first)
        else:
            field.press('Enter')

    def drag(self, src, target, horizontal=False):
        target.scroll_into_view_if_needed()
        a, z = src.bounding_box(), target.bounding_box()
        assert a and z
        mouse = self.page.mouse
        mouse.move(a['x']+a['width']*.33, a['y']+a['height']*.43)
        mouse.down()
        mouse.move(z['x']+z['width']*(.77 if horizontal else .51), z['y']+z['height']*.82, steps=9)
        mouse.up()

    def export(self):
        with self.page.expect_download() as event:
            self.click('export')
        download = event.value
        assert download.suggested_filename == 'Branch-Wars-UI-4.7.json'
        return json.loads(download.path().read_text())

    def load(self, data):
        self.loc('#layoutImport47').set_input_files({
            'name': 'layout.json', 'mimeType': 'application/json',
            'buffer': json.dumps(data).encode()
        })

    def close(self):
        try:
            assert not self.errors, self.errors
        finally:
            self.page.close()


def desktop(browser):
    e = Editor(browser)
    p, loc, frame, ed = e.page, e.loc, e.frame, e.dialog
    try:
        e.act('begin')
        e.act('page:finance')
        loc('#rate-depositRate').press('ArrowRight')
        e.act('page:city')
        original = campaign(p)
        assert original
        e.open()
        e.check('01-designer')
        # Both the tools and the game preview can be used to move shortcuts.
        for area, start, end, expected in [
            (ed, 'link:0:0', 'link:0:2', 'U.S. map'),
            (frame, 'link:0:0', 'link:0:1', 'Government')
        ]:
            e.drag(area.locator(f'[data-move="{start}"]'), area.locator(f'[data-move="{end}"]'))
            expect(ed.locator('.lc-group .lc-rowtitle').nth(1)).to_have_text(expected)
        e.click('undo')
        e.click('redo')
        e.click('undo')
        e.click('undo')
        # Dragging to the workspace copies a shortcut as a linked tab.
        e.drag(ed.locator('[data-move="link:0:2"] .lc-handle'), frame.locator('.work45'))
        expect(frame.locator('.work45')).to_have_attribute('data-route', 'page:government')
        expect(frame.locator('.topics45')).to_have_attribute('data-for', 'page:city')
        e.click('undo')
        e.click('mode:menu')
        e.click('newGroup')
        loc('#layoutText47').fill('Daily numbers')
        loc('#layoutText47').press('Enter')
        e.pick('add:4', 'Deposit products')
        expect(frame.locator('.work45')).to_have_attribute('data-view', 'Deposit products')
        e.click('edit:link:4:0')
        loc('#layoutText47').fill('Deposits')
        e.click('saveEdit')
        e.pick('add:4', 'Compare plan')
        for i in (4, 3, 2, 1):
            e.click(f'edit:group:{i}')
            e.click(f'up:group:{i}')
        expect(ed.locator('.lc-groupname .lc-rowtitle').first).to_have_text('Daily numbers')
        e.click('mode:panels')
        e.click('showMap')
        e.click('position:bank:left')
        e.click('position:sidebar:right')
        e.drag(frame.locator('[data-move="block:summary:0"]'), frame.locator('[data-move="block:summary:2"]'), True)
        expect(frame.locator('.bankrow45 button').first).to_contain_text('Risk')
        e.check('02-moved')
        e.pick('screens', 'Rates & growth')
        expect(ed.locator('.lc-block').first).to_contain_text('Plan comparison')
        e.click('position:figures:bottom')
        e.click('down:block:figures:0')
        e.click('mode:tabs')
        e.drag(frame.locator('[data-move="tab:0"]'), frame.locator('[data-move="tab:2"]'), True)
        expect(ed.locator('.lc-tabrow').first).to_contain_text('Accounts & services')
        e.click('undo')
        e.pick('screens', 'Merchant services')
        e.pick('addTab', 'Merchant bids')
        e.pick('screens', 'Credit cards')
        e.pick('addTab', 'Affiliate cards')
        e.drag(ed.locator('[data-move="tab:1"] .lc-handle'), frame.locator('[data-pin-group="0"] h3'))
        expect(frame.locator('.rail45 [data-place="pane:affiliates"]')).to_have_count(1)
        e.click('undo')
        e.pick('screens', 'Credit cards')
        e.click('mode:tabs')
        e.click('edit:tab:1')
        loc('#layoutText47').fill('Partners')
        e.click('saveEdit')
        frame.locator('.topics45 [data-place="pane:affiliates"]').click()
        expect(frame.locator('.work45')).to_have_attribute('data-route', 'pane:affiliates')
        e.check('03-linked')
        e.click('mode:comments')
        frame.locator('.live45 button').nth(1).click()
        e.click('kind:2')
        note = 'Could this show profit change since last month?'
        loc('#layoutText47').fill(note)
        e.click('cancel')
        e.click('back')
        expect(loc('#layoutText47')).to_have_value(note)
        e.click('saveNote')
        expect(frame.locator('.lc-marker')).to_have_text('1')
        e.check('04-pinned')
        e.click('device:phone')
        e.click('mode:menu')
        e.click('edit:dock:1')
        e.pick('replace:1', 'Credit cards')
        e.click('saveEdit')
        e.click('summary')
        e.check('05-review')
        out = e.export()
        assert out['type'] == 'BranchWars.UI' and set(out) == {'type', 'version', 'game', 'changes', 'layout', 'comments'}
        assert out['comments'][0]['text'] == note and out['comments'][0]['kind'] == 'Question'
        assert out['comments'][0]['host'] == 'pane:cards' and out['comments'][0]['pin']['x'] > 0
        assert out['layout']['tabs']['pane:cards'][1] == {'id': 'pane:affiliates', 'label': 'Partners'}
        assert out['layout']['orders']['summary'] == [1, 2, 0]
        assert out['layout']['dock'][1] == {'id': 'pane:cards', 'label': 'Cards'}
        assert 'depositRate' not in json.dumps(out)
        if folder:
            (Path(folder) / 'edited.json').write_text(json.dumps(out, ensure_ascii=False, indent=2)+'\n')
        assert original == campaign(p)
        assert not p.evaluate('() => localStorage.getItem(BWLayout.slot)')
        e.click('apply')
        assert original == campaign(p)
        expect(loc('.shell45')).to_have_attribute('data-sidebar', 'right')
        expect(loc('.bankrow45 button').first).to_contain_text('Risk')
        assert loc('.home45').bounding_box()['x'] < loc('.mapdock').bounding_box()['x'] < loc('.rail45').bounding_box()['x']
        loc('.rail45 [data-place="pane:pricing#Deposit products"]').click()
        expect(loc('.work45')).to_have_attribute('data-view', 'Deposit products')
        expect(loc('.rail45 [aria-current]')).to_have_text('Deposits')
        e.act('pane:cards')
        loc('.topics45 [data-place="pane:affiliates"]').click()
        expect(loc('.work45')).to_have_attribute('data-route', 'pane:affiliates')
        expect(loc('.topics45 [aria-pressed=true]')).to_have_text('Partners')
        expect(loc('.rail45 [aria-current]')).to_have_text('Credit cards')
        assert loc('.pulse45').bounding_box()['y'] > loc('.work45').bounding_box()['y']
        e.check('06-real')
        e.act('pane:treasury')
        e.act('back45')
        expect(loc('.topics45 [aria-pressed=true]')).to_have_text('Partners')
        loc('.topics45 [data-place="pane:cards"]').click()
        expect(loc('.work45')).to_have_attribute('data-route', 'pane:cards')
        e.act('pane:payments')
        loc('.topics45 [data-place="pane:merchantBids"]').click()
        expect(loc('.work45')).to_have_attribute('data-route', 'pane:merchantBids')
        loc('.openOriginal47').click()
        expect(loc('.openOriginal47')).to_have_count(0)
        e.act('page:manage')
        loc('#taskSearch').fill('partners')
        expect(loc('.taskMatches45')).to_contain_text('Affiliate cards')
        e.act('page:finance')
        loc('#rate-depositRate').press('ArrowRight')
        expect(loc('.live45 button').nth(1)).to_contain_text('profit')
        # A JSON file, a reload, and a cancelled import must preserve the live bank.
        saved = campaign(p)
        p.reload()
        e.open()
        assert e.export() == out
        e.click('mode:comments')
        e.click('note:0')
        expect(frame.locator('.lc-marker')).to_have_text('1')
        loc('#layoutText47').fill('Export directly from the form.')
        assert e.export()['comments'][0]['text'] == 'Export directly from the form.'
        e.click('delete:0')
        e.click('reset')
        assert e.export()['changes'] == []
        e.load({'type': 'BW4', 'game': {}})
        expect(loc('.lc-message')).to_contain_text('campaign')
        e.load(out)
        expect(loc('.lc-message')).to_contain_text('loaded as a draft')
        assert e.export() == out
        e.click('undo')
        e.click('cancel')
        e.click('discardAll')
        assert saved == campaign(p)
        assert p.evaluate('() => JSON.parse(localStorage.getItem(BWLayout.slot))') == out
        print('Desktop edits, pin, linked tasks, export, reload and recovery passed.', flush=True)
        return out
    except Exception:
        if folder:
            p.screenshot(path=Path(folder)/'error-desktop.png')
        raise
    finally:
        e.close()


def screens(browser):
    e = Editor(browser, 1366, 768)
    p = e.page
    try:
        e.open()
        # Exercise every preview at both breakpoints, including conditional
        # native views. Reorder each group even when some peers are absent.
        for device, w, h in (('desktop', 1366, 768), ('phone', 390, 844)):
            e.click('device:'+device)
            report = p.evaluate("""([w,h]) => {
              const iframe=document.querySelector('#layout47 iframe'),win=iframe.contentWindow;
              const {document:d,BWLayout:L}=win,layout=L.defaults();
              for(const k in L.panels)layout.orders[k]=L.order(layout,k).reverse();
              layout.positions={bank:'left',sidebar:'right',figures:'bottom'};
              const failures=[],seen=new Set();
              if(win.innerWidth!==w||win.innerHeight!==h)failures.push('Wrong dimensions');
              for(const id of L.screens){
                try {
                  win.renderLayoutSample(layout,id,null);
                  const work=d.querySelector('.work45');
                  if(id==='setup'){
                    if(!d.querySelector('.home'))failures.push(id);
                  }else if(id==='review'){
                    if(!d.querySelector('#box[open] .review45'))failures.push(id);
                  }else {
                    if(work?.dataset.route!==L.route(id))failures.push([id,'wrong route']);
                    if(L.view(id)&&work?.dataset.view!==L.view(id))failures.push([id,'wrong view']);
                  }
                  for(const [key,[,owner]] of Object.entries(L.panels)){
                    if(owner!==id&&owner!=='*')continue;
                    const list=[...d.querySelectorAll('[data-move-block^="'+key+':"]')]
                      .map(n=>Number(n.dataset.moveBlock.split(':')[1]));
                    if(!list.length){if(owner===id)failures.push([id,'missing '+key]);continue}
                    seen.add(key);
                    if(list.some((v,i)=>i>0&&v>=list[i-1]))failures.push([id,key,list]);
                  }
                }catch(err){failures.push([id,String(err)])}
              }
              return {screens:L.screens.length,panels:seen.size,total:Object.keys(L.panels).length,failures};
            }""", [w, h])
            assert report['panels'] == report['total'] and not report['failures'], (device, report)
            assert p.evaluate("()=>Object.keys(localStorage)") == []
            print(device, report, flush=True)
    finally:
        e.close()


def phone(browser, width):
    e = Editor(browser, width, 844 if width == 390 else 640, True)
    p, loc, frame = e.page, e.loc, e.frame
    try:
        e.check(f'{width}-intro')
        assert loc('.atlasPoster47').evaluate('el=>el.getBoundingClientRect().bottom<=el.nextElementSibling.getBoundingClientRect().top+1')
        e.open()
        expect(e.dialog).to_have_attribute('data-device', 'phone')
        e.check(f'{width}-phone')
        e.click('edit:dock:1')
        e.check(f'{width}-edit')
        e.pick('replace:1', 'Credit cards')
        e.click('saveEdit')
        e.click('mode:tabs')
        e.click('addTab')
        e.check(f'{width}-picker')
        loc('#layoutFind47').fill('Affiliate cards')
        e.press(loc('.lc-picker button:enabled:not([hidden])').first)
        e.click('mode:comments')
        e.click('expand')
        e.check(f'{width}-expanded')
        frame.locator('.mobile45 [data-place="pane:cards"]').tap()
        expect(loc('#layoutText47')).to_be_visible()
        note = 'Move this further left on my phone.'
        loc('#layoutText47').fill(note)
        e.check(f'{width}-note')
        e.click('saveNote')
        e.click('summary')
        e.check(f'{width}-feedback')
        data = e.export()
        assert data['comments'][0]['device'] == 'phone'
        assert data['comments'][0]['pin']['key'] == 'data-place=pane:cards'
        assert campaign(p) is None
        e.click('apply')
        e.act('begin')
        e.check(f'{width}-live')
        e.press(loc('.mobile45 [data-place="pane:cards"]'))
        e.press(loc('.topics45 [data-place="pane:affiliates"]'))
        expect(loc('.work45')).to_have_attribute('data-route', 'pane:affiliates')
        e.check(f'{width}-affiliate')
        e.act('page:manage')
        e.check(f'{width}-tasks')
        e.open()
        e.click('mode:comments')
        e.click('note:0')
        expect(frame.locator('.lc-marker')).to_have_text('1')
        expect(loc('#layoutText47')).to_have_value(note)
        e.click('back')
        e.click('reset')
        assert e.export()['comments'] == data['comments']
        e.click('delete:0')
        e.click('apply')
        assert not p.evaluate('() => localStorage.getItem(BWLayout.slot)')
        expect(loc('.mobile45 [data-place="pane:pricing"]')).to_be_visible()
        print(width, 'Touch edits, attached note, export and recovery passed.', flush=True)
    except Exception:
        if folder:
            p.screenshot(path=Path(folder)/f'error-{width}.png')
        raise
    finally:
        e.close()


def profiles(browser):
    e = Editor(browser, 1366, 768)
    p, loc = e.page, e.loc
    example = root / 'docs' / 'Branch-Wars-UI-Example.json'
    data = json.loads(example.read_text())
    try:
        e.open()
        loc('#layoutImport47').set_input_files(example)
        expect(loc('.lc-message')).to_contain_text('loaded as a draft')
        assert e.export() == data
        # Imported display text stays literal everywhere, including aliases
        # and comments. Hidden tasks cannot be activated in older campaigns.
        data['layout']['dock'][0] = {'id': 'page:government', 'label': 'Rules'}
        data['layout']['sidebar'][0]['name'] = '<b>Numbers</b>'
        data['layout']['sidebar'][0]['links'][0]['label'] = '<em>My deposits</em>'
        data['layout']['tabs']['pane:cards'][0]['label'] = '<u>My cards</u>'
        data['comments'] = [{'screen': 'setup', 'kind': 'Suggestion', 'text': '<i>Review name</i>', 'device': 'desktop'}]
        e.load(data)
        expect(loc('.lc-reviewnote')).to_contain_text('<i>Review name</i>')
        expect(loc('.lc-reviewnote i')).to_have_count(0)
        e.click('apply')
        e.act('edition:classic')
        e.act('begin')
        expect(loc('.rail45 .pinset45 h3').first).to_have_text('<b>Numbers</b>')
        expect(loc('.rail45 h3 b,.rail45 button em')).to_have_count(0)
        expect(loc('.rail45 [data-place="page:government"]')).to_have_count(0)
        expect(loc('.rail45 [data-place="pane:payments"]')).to_have_count(0)
        e.act('pane:cards')
        expect(loc('.work45')).to_have_attribute('data-route', 'pane:cards')
        expect(loc('.topics45 [data-place="pane:affiliates"]')).to_have_count(0)
        e.act('page:manage')
        loc('#taskSearch').fill('My deposits')
        expect(loc('.taskMatches45 button').first).to_contain_text('<em>My deposits</em>')
        expect(loc('.taskMatches45 button em')).to_have_count(0)
        loc('#taskSearch').press('Enter')
        expect(loc('.work45')).to_have_attribute('data-view', 'Deposit products')
        for w, h in [(1400, 820), (1100, 768), (1024, 768), (901, 710), (768, 1024), (390, 844), (320, 640)]:
            p.set_viewport_size({'width':w,'height':h})
            e.check('classic-'+str(w))
        expect(loc('.mobile45 [data-place="page:city"]')).to_be_visible()
        expect(loc('.mobile45 [data-place="page:government"]')).to_have_count(0)
        expect(loc('.mobile45 [data-act="review"]')).to_be_visible()
        e.act('page:city')
        e.act('review')
        e.act('submit')
        expect(loc('.when45')).to_contain_text('Month 2')
        expect(loc('.mobile45 [data-act="page:manage"]')).to_be_visible()
        e.check('classic-close')
        print('Example import, literal labels, legacy campaign rules, responsive shortcuts and close passed.', flush=True)
    finally:
        e.close()


if __name__ == '__main__':
    with sync_playwright() as playwright:
        browser = ui.launch(playwright.chromium)
        cases = sys.argv[1:] or ['desktop', 'screens', '390', '320', 'profiles']
        try:
            for case in cases:
                if case == 'desktop':
                    desktop(browser)
                elif case == 'profiles':
                    profiles(browser)
                elif case == 'screens':
                    screens(browser)
                else:
                    phone(browser, int(case))
        finally:
            browser.close()
