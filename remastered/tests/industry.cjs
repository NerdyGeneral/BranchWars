'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
for(const moduleName of ['economy','industry','core','board'])require('../src/'+moduleName+'.js')
const {BW,Industry,Econ}=globalThis;
const create=(opt={})=>BW.create({mode:'pass',banks:4,maxBanks:4,humans:4,ownership:true,governance:'full',hostile:true,career:true,goals:[],duration:0,...opt});
const act=orders=>({industry:orders})
const step=(g,orders={})=>BW.settle(g,Object.fromEntries(BW.players(g).map(id=>[id,act(orders[id]||[])])))
const clone=g=>JSON.parse(JSON.stringify(g))
const assets=b=>b.cash+b.loans+b.securities-b.debt-b.deposits
const check=g=>{
  const active=g.banks.filter(b=>b.active)
  for(const b of active){
    const i=g.issuers[b.id]
    assert.equal(assets(b),b.equity,b.name+' ledger')
    assert.equal(g.loans.reduce((n,x)=>n+(x.bank===b.id?x.principal:0),0)+g.districts.reduce((n,d)=>n+(d.loans[b.id]||0),0),b.loans)
    assert.equal(g.companies.reduce((n,c)=>n+(c.deposit===b.id?c.cash:0),0)+g.districts.reduce((n,d)=>n+(d.deposits[b.id]||0),0),b.deposits)
    assert.ok(i.units>=Object.values(i.holdings).reduce((a,x)=>a+x,0))
    assert.ok(i.outsideCash>=0)
    assert.equal(i.lastPrice,Industry.price(g,b.id))
  }
  assert.ok(active.length<=g.opts.maxBanks)
}
const listBank={type:'list',lot:{type:'bank'}}
function sale(opts={},premium=1.10){
  let g=BW.settle(create(opts),{p0:act([listBank]),p1:{policy:{reserve:4}},p2:{},p3:{}})
  const sale=g.listings.find(l=>l.lot.type==='bank')
  const price=Math.round(sale.value*premium)
  const offer={type:'bid',id:sale.id,price}
  const bids={p1:[offer]}
  const result=step(clone(g),bids)
  check(result)
  return {opening:g,result,price,bids}
}
test('whole-bank sale requires a vote, pays holders once, preserves institutional history and can be reloaded',()=>{
  const {opening,result,price,bids}=sale()
  assert.deepEqual(result,step(opening,bids))
  const motion=result.motions.find(x=>x.type==='sale')
  assert.ok(motion)
  assert.equal(result.players[0].cash,100000)
  assert.notEqual(motion.bank,motion.bidder)
  const plans={p0:[{type:'vote',id:motion.id,yes:true}]}
  const closed=step(result,plans)
  check(closed)
  assert.deepEqual(closed,step(clone(result),plans))
  const p=closed.players[0]
  assert.equal(p.active,true);assert.equal(p.bank,null)
  assert.equal(p.cash,100000+Math.floor(price/5))
  assert.equal(closed.banks[0].active,false)
  assert.equal(result.banks[0].active,true)
  assert.ok(BW.validate(closed,'p0',act(plans.p0)))
  assert.equal(closed.banks[0].earnings!==0,true)
  assert.equal(p.career.at(-1).bank,'b0')
  const redacted=BW.view(closed,'p1')
  assert.equal(redacted.players[0].receipts,undefined)
  assert.equal(redacted.players[0].cash,undefined)
  assert.equal(redacted.players[0].wealth,undefined)
  assert.equal(redacted.players[0].career,undefined)
  assert.throws(()=>step(redacted))
})
test('an abstention never lowers the approval threshold or counts as consent',()=>{
  const {result}=sale({},1.06)
  const motion=result.motions[0]
  assert.ok(motion)
  assert.ok(motion.outsideYes<motion.units/2)
  assert.ok(motion.outsideYes+motion.roll.p0>motion.units/2)
  const missed=step(result)
  assert.equal(missed.players[0].bank,'b0')
  assert.ok(missed.events.find(x=>x.text.includes('abstained')))
  const chosen=step(result,{p0:[{type:'vote',id:motion.id,yes:true}]})
  assert.equal(chosen.players[0].bank,null)
})
test('the whole-bank offer competes against individual portfolio premiums',()=>{
  const {opening,bids}=sale({},1.06)
  const branch=opening.listings.find(x=>x.lot.type==='branch')
  assert.ok(branch)
  const partial=step(opening,{...bids,p2:[{type:'bid',id:branch.id,price:200000}]})
  check(partial)
  assert.equal(partial.motions.length,0)
  assert.equal(partial.banks[0].active,true)
  assert.ok(partial.banks[2].branches.includes(branch.lot.district))
  assert.ok(!partial.banks[0].branches.includes(branch.lot.district))
  assert.equal(partial.players[0].cash,100000)
})
test('individual contracts and portfolios transfer once without moving unrelated contracts',()=>{
  for(const type of ['contract','deposits','loans']){
    let g=create()
    const l=Industry.inventory(g,g.banks[0]).find(x=>x.type===type&&Econ.quote(g,'b0',x).value<2300000)
    assert.ok(l,type)
    g=step(g,{p0:[{type:'list',lot:l}]})
    const listed=g.listings[0]
    assert.ok(listed,type)
    const bid={type:'bid',id:listed.id,price:listed.min+3000}
    const noBid=step(g)
    const bought=step(g,{p1:[bid],p2:[{...bid,price:listed.min+5000}]})
    check(bought)
    assert.equal(bought.banks[0].earnings,noBid.banks[0].earnings+listed.min+5000)
    assert.equal(bought.banks[1].cash,noBid.banks[1].cash)
    if(type==='contract'){
       const after=bought.companies.find(c=>c.id===l.company)
       assert.equal(after[l.service],'b2')
       assert.equal(after.deposit,noBid.companies.find(c=>c.id===l.company).deposit)
    }
    if(type==='loans'||type==='deposits'){
       const d=bought.districts.find(d=>d.id===l.district)
       assert.equal(d[type].b0,0)
    }
  }
})
test('ownership trades and issuance cannot create free personal cash',()=>{
  let g=create({governance:'passive'})
  const quote=g.issuers.b1.lastPrice
  g=step(g,{p0:[{type:'buy',target:'b1',units:10}],p1:[{type:'issue'}]})
  check(g)
  assert.equal(g.issuers.b1.units,12000)
  assert.equal(g.issuers.b1.holdings.p0,10)
  assert.equal(g.players[0].cash,100000-10*quote)
  const next=g.issuers.b1.lastPrice
  g=step(g,{p0:[{type:'sell',target:'b1',units:10}],p1:[{type:'dividend'}]})
  check(g)
  assert.equal(g.players[0].cash,100000-10*quote+10*next)
  assert.equal(g.issuers.b1.holdings.p0,0)
  assert.ok(g.players[1].cash>100000)
  assert.ok(BW.validate(g,'p0',act([{type:'sell',target:'b1',units:1}])))
  assert.ok(BW.validate(g,'p0',act([{type:'buy',target:'b1',units:-1}])))
  assert.ok(BW.validate(g,'p0',act([{type:'buy',target:'b1',units:2000}])))
  assert.ok(BW.validate(g,'p0',act([{type:'dividend'},{type:'issue'}])))
})
test('full governance respects the controlling stake, elects directors and replaces only the executive',()=>{
  let g=create({scenario:'founder',banks:3,humans:2,maxBanks:3})
  g=step(g,{p0:[{type:'director',candidate:'Growth'},{type:'issue'}]})
  const vote=g.motions.filter(x=>x.bank==='b0').map(m=>({type:'vote',id:m.id,yes:m.type==='director'}))
  g=step(g,{p0:vote})
  assert.equal(g.issuers.b0.director,'Growth')
  assert.equal(g.issuers.b0.units,10000)
  g=step(g,{p0:[{type:'recall',target:'b0'}]})
  const recall=g.motions.find(x=>x.type==='dismissal')
  assert.ok(recall)
  g=step(g,{p0:[{type:'vote',id:recall.id,yes:true}]})
  assert.equal(g.players[0].bank,null)
  assert.ok(g.banks[0].active)
  assert.equal(g.issuers.b0.holdings.p0,6000)
  g=step(g,{p0:[{type:'apply',target:'b2'}]})
  assert.equal(g.players[0].bank,'b2')
  assert.equal(g.players[0].tenure,0)
  assert.equal(g.players[0].started,g.month)
  check(g)
})
test('elimination and disabled investments/hostile options survive a reload',()=>{
  const {result}=sale({ownership:false,career:false,hostile:false})
  assert.equal(result.players[0].active,false)
  assert.ok(!BW.players(result).includes('p0'))
  assert.ok(BW.validate(result,'p1',act([{type:'takeover',target:'b2',price:3000000}])))
  assert.ok(BW.validate(result,'p1',act([{type:'buy',target:'b2',units:10}])))
  assert.ok(BW.validate(result,'p0',{}))
  const next=step(clone(result))
  check(next)
})
test('entry requires a sustained opportunity, cap room and no fabricated customers',()=>{
  let g=create({banks:2,humans:2,maxBanks:3,cities:2})
  for(let n=0;n<3;n++)g=step(g)
  assert.ok(g.entry)
  assert.equal(g.banks.length,2)
  g=step(g)
  check(g)
  assert.equal(g.banks.length,3)
  assert.equal(g.banks[2].deposits,0)
  assert.equal(g.banks[2].loans,0)
  assert.equal(g.banks[2].staff,0)
  for(let n=0;n<16;n++)g=step(g)
  assert.equal(g.banks.length,3)
  assert.equal(g.entry,null)
})
test('receivership transfers every balance, wipes investor stake, and protects bank books',()=>{
  let g=create()
  g.banks[0].distress=3
  const totals=g.banks.reduce((n,x)=>n+x.deposits,0)
  Industry.step(g,{},{rng:()=>.99,log:()=>{}},{})
  assert.equal(g.players[0].bank,null)
  assert.equal(g.players[0].portfolioValue,0)
  assert.equal(g.banks.filter(b=>b.active).reduce((n,x)=>n+x.deposits,0),totals)
  check(g)
})

test('a bidder cannot spend the same dollar twice and break its own funding floor',()=>{
 const {opening,bids}=sale()
 const result=BW.settle(opening,{p0:{},p1:{policy:{reserve:40},industry:bids.p1},p2:{},p3:{}})
 assert.equal(result.motions.some(x=>x.type==='sale'),false)
 assert.ok(result.banks[0].active)
 check(result)
})
test('hostile bids can reach shareholders without a listing and approval hands over control',()=>{
 let g=create()
 const attack={type:'takeover',target:'b0',price:2120000}
 g=BW.settle(g,{p0:{},p1:{policy:{reserve:4},industry:[attack]},p2:{},p3:{}})
 const motion=g.motions.find(m=>m.hostile)
 assert.ok(motion)
 const ownerVote={type:'vote',id:motion.id,yes:true}
 g=step(g,{p0:[ownerVote]})
 assert.equal(g.banks[0].active,false)
 assert.equal(g.players[0].cash,524000)
 check(g)
})
test('review labels for submitted orders and proposals include no placeholders',()=>{
 const g=create()
 for(const x of [
   {type:'buy',units:10,target:'b0'},{type:'sell',units:10,target:'b1'},
   {type:'issue'},{type:'dividend'},{type:'director',candidate:'Growth'},
   {type:'vote',id:'v1',yes:true},{type:'bid',id:'l1',price:65000},
   listBank,{type:'recall',target:'b0'},{type:'takeover',target:'b0',price:2200000},
   {type:'apply',target:'b0'},{type:'found'}
 ])assert.doesNotMatch(Industry.title(g,x),/NaN|undefined|null/)
})

