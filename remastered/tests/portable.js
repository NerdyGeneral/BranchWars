// Optional UI suite. Set PLAYWRIGHT_PATH to a compatible installation of playwright-core.
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'..','BranchWars-Core-IIII.html')).href;
async function smoke(browserType){
 const b=await pw[browserType].launch(),e=[];
 try{
  const page=await b.newPage({viewport:{width:1220,height:838}});page.setDefaultTimeout(5000);
  page.on('pageerror',err=>e.push(err.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text())});
  const button=k=>page.locator('[data-act="'+k+'"]:visible').first(),act=k=>button(k).click(),field=k=>page.locator('[data-key="'+k+'"]');
  await page.goto(url);
  await act('mode:pass');await field('s.cities').selectOption('2');
  await act('setup:win');await field('s.rule').selectOption('majority');await act('begin');
  await act('page:desk');await field('p.focus').selectOption('d3');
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
  for(const pane of ['products','loans','cards','portfolio','accounts']){
   await act('pane:'+pane);
   assert(!/undefined|NaN/.test(await page.innerText('body')),'invalid Banking pane '+pane);
  }
  await act('page:city');await field('city').selectOption('1');await act('district:d8');
  await page.reload();await act('resume');await act('take');
  assert((await page.innerText('body')).includes('Review M2'));
  await act('exit');await act('home');await act('mode:solo');
  await act('setup:win');await field('s.rule').selectOption('lead');await act('setup:start');
  await field('s.duration').fill('3');await field('s.duration').press('Tab');await act('begin');await act('newok');
  for(let i=0;i<3;i++){await act('review');await act('submit')}
  assert((await page.innerText('body')).includes('Final standings'));
  assert.deepEqual(e,[]);console.log('PASS',browserType,'two-seat handoff, two cities, all tabs, autosave and campaign finish');
 }catch(err){console.error('FAIL',browserType,e,err);process.exitCode=1}
 finally{await b.close()}
}
(async()=>{for(const n of process.argv.slice(2))await smoke(n)})()
