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
  await click('[data-feature-mode=expanded]');
  assert(!await page.locator('#featureSelectionConfirm').isVisible());
  await click('#exRulesOpt');await click('#startAi');
  await page.locator('.desk-brief').waitFor();await fixed();
  await click('[data-interface-workspace=people]');
  assert.equal(await page.locator('.ex-team tbody tr').count(),4);
  await click('[data-ips-view=leadership]');await click('[data-ips-item=service]');
  await page.selectOption('#exSuccessor','delivery');
  assert.match(await page.locator('.desk-people').innerText(),/Preferred/);
  await click('[data-interface-workspace=markets]');
  await click('.im-map [data-im-market=downtown]');
  await click('.im-inspector [data-im-view=staff]');
  await click('.im-tabs [data-im-view=financials]');
  assert.match(await page.locator('.im-inspector').innerText(),/Office economics/);
  await click('[data-interface-workspace=banking]');
  await click('#financeRecord0');await click('#financeField0Choice2');await show('#financeStage');
  const price=await page.locator('#exCost').innerText();
  assert.match(price,/Draft.*cost at current balances/);const cost=price.match(/\+[\$][0-9,]+/)[0];
  await click('#financeStage');assert.match(await page.locator('#exCost').innerText(),/In plan/);
  await click('[data-interface-workspace=strategy]');
  await page.selectOption('#deskTarget','wealthNetwork');await page.selectOption('#deskPace','50000');
  await click('#exQueue');await click('#exAuto');
  assert.match(await page.locator('[data-interface-review]').innerText(),/1 planned/);
  await click('#exFund');await click('[data-interface-review]');
  const plan=await page.locator('.interface-plan-list').innerText();
  assert(plan.includes(cost));assert.match(plan,/0.25 percentage points/);assert.match(plan,/Advisory Desk/);
  await click('#interfaceSubmitActions [data-interface-issue]');await click('[data-interface-decision=b]');
  await click('#interfaceDecisionAdd');await show('#readyBtn');
  const hit=await page.locator('#readyBtn').evaluate(el=>{const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));});
  assert(hit,'Ready must be clickable immediately');
  await click('#readyBtn');await page.locator('#resolutionContinue').waitFor({timeout:120000});
  const report=await page.locator('#resolutionSummary').innerText();
  assert.match(report,/Actual direct cost/);assert.match(report,/50,000 funded/);
  await page.keyboard.press('Escape');await fixed();
  assert.match(await page.locator('.ex-brief').innerText(),/In plan.*50,000/);
  await click('#exLastMonth');
  assert.equal(await page.locator('#resolutionSummary').innerText(),report);
  await click('#exInspect');await page.locator('.im-inspector').waitFor();
  await click('[data-interface-workspace=strategy]');await click('#exAuto');
  await click('[data-interface-review]');await click('[data-interface-remove]');
  assert.match(await page.locator('[data-interface-review]').innerText(),/0 planned/);
  assert.deepEqual(errors,[]);
  console.log('Executive start, successor, staffing, pricing, research, settlement, editable automation and return passed.');
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
