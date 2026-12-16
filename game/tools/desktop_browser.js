'use strict';
// Serve the exact portable document in a fresh origin. Block all remote requests
// and sockets, including the online lobby's public directory.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const html=fs.readFileSync(path.resolve(__dirname,'../BRANCH_WARS.html'),'utf8');

async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:html}):route.abort());
  await page.routeWebSocket('**/*',socket=>socket.close());
  await page.goto('http://localhost/');
  page.setDefaultTimeout(25000);
  const click=selector=>page.locator(selector).first().click();
  const show=async selector=>{
   const b=await page.locator(selector).first().boundingBox();
   assert.ok(b&&b.y>=0&&b.y+b.height<=page.viewportSize().height+1,selector+' should be in view '+JSON.stringify(b));
  };
  const fixed=async()=>{
   const size=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
   assert.deepEqual(size,[page.viewportSize().width,page.viewportSize().height]);
   await show('#interfaceHeader');await show('[data-interface-review]');
  };
  await show('#startAi');await click('#deskPreferences');await click('#deskStatic');await page.keyboard.press('Escape');
  assert(await page.locator('body.desk-static').count());await click('#moreLinks');await show('[data-mode=lan]');await click('#moreLinks');
  await click('[data-mode=online]');await show('#onlineCode');await show('#onlineHostBtn');await click('#onlineUnlisted');
  await click('[data-mode=ai]');await click('[data-feature-mode=expanded]');if(await page.locator('#featureSelectionConfirm').isVisible())throw Error('Local edition selection should be immediate.');await click('#startAi');
  await page.locator('.desk-brief').waitFor();await fixed();
  await click('.desk-rival [data-desk-go]');await click('#interfaceBack');
  await click('[data-interface-workspace=markets]');
  const focus=await page.locator('.desk-sub b').first().innerText();
  await click('[data-desk-map=list]');await page.selectOption('#deskLayer','customers');
  assert.equal(await page.locator('.im-market-row:visible').count(),6);
  await click('.im-market-row[data-im-market=northside]');
  assert.equal(await page.locator('.desk-sub b').first().innerText(),focus);
  await click('[data-desk-map=map]');await page.selectOption('#deskLayer','staff');
  await click('.im-tabs [data-im-view=build]');
  for(const [width,height] of [[1280,720],[1366,768],[1440,900],[1920,1080]]){
   await page.setViewportSize({width,height});await fixed();await show('[data-im-action=project]');
   const top=await page.locator('.im-directory').evaluate(el=>el.getBoundingClientRect().top);
   await page.locator('.im-inspector').focus();await page.keyboard.press('End');
   assert.equal(await page.locator('.im-directory').evaluate(el=>el.getBoundingClientRect().top),top);
   await show('[data-im-action=project]');
  }
  await page.setViewportSize({width:1366,height:768});
  await click('[data-interface-workspace=people]');await click('[data-ips-view=leadership]');await click('[data-ips-item=service]');
  assert.equal(await page.locator('.desk-people svg').count(),3);
  assert.match(await page.locator('.desk-people').innerText(),/\$4,500/);
  await click('[data-interface-workspace=strategy]');await page.selectOption('#deskTarget','standardOfficeRollout');
  await page.selectOption('#deskPace','50000');
  assert.match(await page.locator('.desk-goal').innerText(),/9 funding months/);
  assert.equal(await page.locator('.desk-on-path').count(),3);
  await click('[data-interface-review]');await show('#interfaceSubmitActions [data-interface-issue]');
  await click('#interfaceSubmitActions [data-interface-issue]');await click('[data-interface-decision=b]');await show('#interfaceDecisionAdd');
  await click('#interfaceDecisionAdd');await show('#readyBtn');await fixed();
  await page.waitForFunction(()=>document.activeElement?.id==='readyBtn');
  assert.match(await page.locator('#submitMsg').innerText(),/Required decisions complete/);
  await click('#readyBtn');await page.locator('#resolutionContinue').waitFor({timeout:120000});await show('#resolutionContinue');
  await click('#resolutionContinue');await fixed();
  assert.equal(await page.locator('#deskMain').evaluate(el=>el.scrollTop),0);
  assert.deepEqual(errors,[]);
  console.log('Desktop controls, four viewport sizes, map focus, research estimates, leadership, review and settlement passed.');
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
