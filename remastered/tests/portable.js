// Optional UI suite. Set PLAYWRIGHT_PATH to a compatible installation of playwright-core.
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'..','BranchWars-Core-IIII.html')).href;
async function smoke(browserType){
 const b=await pw[browserType].launch(browserType==='chromium'?{executablePath:process.env.CHROMIUM_PATH}:{}),e=[];
 try{
  const page=await b.newPage({viewport:{width:1220,height:838}});page.setDefaultTimeout(5000);
  page.on('pageerror',err=>e.push(err.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text())});
  const button=k=>page.locator('[data-act="'+k+'"]:visible').first();
 const act=async k=>{
   // The sidebar uses direct tasks instead of opening the first task in a department.
   k=({'page:desk':'pane:team','page:strategy':'pane:identity'})[k]||k;
   if(!await button(k).count()&&/^(page|pane):/.test(k))await button('page:manage').click();
   await button(k).click();
 };
 const field=k=>page.locator('[data-key="'+k+'"]');
 const pick=async(k,v)=>{
   const target=field(k),el=target.locator('xpath=following-sibling::*[1]');
   const index=(await target.locator('option').evaluateAll(items=>items.map(x=>x.value))).indexOf(v);
   if(await el.getAttribute('aria-haspopup')==='dialog'){
     await el.click();
     await page.locator('.pickerOptions45 button').nth(index).click();
   }else await el.locator('button').nth(index).click();
   if(k==='city')assert.equal(await page.locator('.pin.active').getAttribute('data-act'),'district:d'+Number(v)*6);
   else assert.equal(await field(k).inputValue(),v);
 };
 if(process.env.BW_TEST_HTTP==='1'){
   const address='http://localhost:3201/portable.html';
   await page.route(address,r=>r.fulfill({path:require('node:url').fileURLToPath(url),contentType:'text/html'}));
   await page.goto(address);
 }else await page.goto(url);
  await act('mode:pass');await pick('s.cities','2');
  await act('setup:win');await pick('s.rule','majority');await act('begin');
  await act('page:desk');await page.getByRole('button',{name:'Workload & coverage'}).click();await pick('p.focus','d3');
  await act('page:firms');await act('offer');await act('review');await act('submit');
  assert((await page.innerText('body')).includes('Player 2'));
  await act('take');await act('review');await act('submit');await act('take');
  for(const name of ['city','desk','firms','finance','compliance','strategy','board','report','rank']){
   await act('page:'+name);
   const body=await page.innerText('body');
   assert(!/undefined|NaN/.test(body),'bad content on '+name);
   assert((await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))<=1,'overflow on '+name);
  }
  await act('page:city');await act('pane:pricing');
  for(const k of ['loanRate','depositRate']){
   const el=field('p.'+k),prior=Number(await el.inputValue());
   await el.press('ArrowRight');
   assert.equal(+await el.inputValue(),Number((prior+.05).toFixed(2)));
  }
  await page.locator('.topics45').getByRole('button',{name:'Deposit products',exact:true}).click();
  assert.equal(await page.locator('.work45').getAttribute('data-view'),'Deposit products');
  assert(!/undefined|NaN/.test(await page.innerText('body')),'invalid deposit products');
  for(const pane of ['loans','cards','portfolio','accounts']){
   await act('pane:'+pane);
   assert(!/undefined|NaN/.test(await page.innerText('body')),'invalid Banking pane '+pane);
  }
  await act('page:city');await pick('city','1');await act('district:d8');
  await page.reload();await act('resume');await act('take');
  assert((await page.innerText('body')).includes('Review M2'));
  await act('exit');await act('home');await act('mode:solo');
  await act('setup:win');await pick('s.rule','lead');await act('setup:start');
  await field('s.duration').fill('3');await field('s.duration').press('Tab');await act('begin');await act('newok');
  for(let i=0;i<3;i++){await act('review');await act('submit')}
  assert((await page.innerText('body')).includes('Final standings'));
  assert.deepEqual(e,[]);console.log('PASS',browserType,'two-seat handoff, two cities, all tabs, autosave and campaign finish');
 }catch(err){console.error('FAIL',browserType,e,err);process.exitCode=1}
 finally{await b.close()}
}
(async()=>{for(const n of process.argv.slice(2))await smoke(n)})()
