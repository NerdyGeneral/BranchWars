/* One insurance business in 4.8. The parent's agency joins the bank's book. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/economy.js');require('../src/industry.js');require('../src/core.js');
const rules={boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,scale:true};
const make=(o={})=>BW.create({...rules,seed:11,...o}),me=g=>g.banks[0];
const play=(g,n,first={})=>{for(let i=0;i<n;i++)g=BW.settle(g,{p0:i?{}:first});return g};
const held=(g,b)=>Scale48.companyPolicies(g,b);

test('An agency from before the merge joins the bank with no money lost',()=>{
 const g=play(make(),3),b=me(g),h=b.private.group,x=b.private.scale;
 // Rebuild the state an earlier 4.8 save holds.
 delete x.cover;delete x.book.major;delete x.settings.insurance.reach;
 h.agency={cash:41234,reserve:5000,count:9,until:20,policy:{producers:1},personal:[{product:'Home',size:20},{product:'Auto',size:16}]};
 const c=g.companies[0];c.register.cover={Property:{bank:b.id,due:g.month+3,own:true,price:900,fee:300,limit:6000,remaining:6000,jobs:9,cede:50,cessionCost:55}};
 const was={parent:h.cash,cash:b.cash,equity:b.equity,home:x.book.policies.home,auto:x.book.policies.auto};
 Econ.upgrade(g);
 assert.equal(h.agency,null);assert.equal(h.cash,was.parent+41234);
 assert.equal(b.cash,was.cash);assert.equal(b.equity,was.equity);
 assert.equal(x.book.policies.home,was.home+20);assert.equal(x.book.policies.auto,was.auto+16);
 assert.equal(x.book.staff.producers,2);assert.equal(held(g,b).length,1);
 assert.deepEqual(Object.keys(c.register.cover.Property).filter(k=>['own','cede','cessionCost'].includes(k)),[]);
 const once=JSON.stringify(g);Econ.upgrade(g);assert.equal(JSON.stringify(g),once);
 assert.equal(BW.validate(g,'p0',{}),'');
});

test('Parent insurance orders are refused, and an old plan drops them',()=>{
 const g=make(),b=me(g);
 for(const o of [{type:'agency'},{type:'renew'},{type:'withdrawAgency'},{type:'fundAgency',amount:10},{type:'outreach',kind:'All'}])
   assert.match(BW.validate(g,'p0',{industry:[o]}),/Insurance belongs to the bank/);
 assert.deepEqual(Scale48.tidy(g,b,{industry:[{type:'agency'},{type:'buyStake',amount:5}]}),{industry:[{type:'buyStake',amount:5}]});
 assert.deepEqual(Scale48.tidy(g,b,{industry:[{type:'agency'}]}),{});
});

test('No 4.8 bank opens a second insurance business',()=>{
 const g=play(make({difficulty:'standard'}),8);
 for(const b of g.banks)if(b.private.group)assert.equal(b.private.group.agency,null,b.name);
});

test('Agents insure companies within their limits, and nobody is insured twice',()=>{
 let g=play(make(),1,{scale:{insurance:{producers:2}}});
 assert.ok(Scale48.book(me(g)).major.signed<=2*Scale48.signPace);
 for(let i=0;i<8;i++){
  g=BW.settle(g,{p0:{}});
  const b=me(g),m=Scale48.book(b).major;
  assert.equal(held(g,b).length,m.count);assert.ok(m.count<=2*Scale48.perAgent);
  assert.ok(m.signed<=2*Scale48.signPace);
 }
 assert.ok(held(g,me(g)).length>0);
 g=play(g,7,{scale:{insurance:{major:false}}});
 assert.equal(held(g,me(g)).length,0,'Contracts end at renewal when companies are off');
});

test('Company premiums are paid by companies and reach the bank at the next close',()=>{
 let g=play(make(),4,{scale:{insurance:{producers:3,keep:50}}});
 const m=structuredClone(Scale48.book(me(g)).major);
 assert.ok(m.count>0&&m.premium>0);
 assert.ok(m.kept+m.commission<m.premium);
 const expected=Econ.forecast(BW.view(g,'p0'),BW.view(g,'p0').banks[0],{});
 g=BW.settle(g,{p0:{}});
 const r=Scale48.book(me(g)).last.insurance;
 assert.equal(r.major.premium,m.premium);assert.equal(r.major.claims,m.claims);
 assert.ok(r.commission>=m.commission&&r.kept>=m.kept&&r.claims>=m.claims);
 assert.ok(Number.isFinite(expected.profit));
});

test('Keeping more risk earns more premiums and pays more claims',()=>{
 const g=play(make(),6,{scale:{insurance:{producers:4}}}),b=me(g);
 const at=keep=>Scale48.month(g,b,{scale:{insurance:{keep}}},{cash:1e7,capital:1e7}).insurance,low=at(0),high=at(100);
 assert.equal(low.claims-low.major.claims,0);
 assert.ok(high.kept>low.kept&&high.claims>low.claims&&high.commission<low.commission);
});

test('A wider reach sells more once the home market fills, and costs money',()=>{
 const g=play(make(),2,{scale:{insurance:{producers:5}}}),b=me(g),p=Scale48.book(b).policies;
 // Full for one state, with plenty of room across the country.
 Object.assign(p,{auto:5e6,home:3e6,life:5e6});
 const at=reach=>Scale48.month(g,b,{scale:{insurance:{reach}}},{cash:1e7,capital:1e7}).insurance,home=at('home'),nation=at('nation');
 assert.ok(nation.added>home.added);assert.equal(home.distribution,0);assert.equal(nation.distribution,Scale48.reaches.nation.cost);
 assert.ok(home.limit.includes('market share'));
});

test('Insurance works without a parent company',()=>{
 const g=play(make({groups:false}),4,{scale:{insurance:{producers:3}}}),x=Scale48.book(me(g));
 assert.ok(Scale48.policies(x)>0);assert.equal(x.major.count,0);
 require('../src/layout.js');
 assert.equal(BWLayout.allowed('pane:insurance',g,me(g)),true);
 assert.equal(BWLayout.meets('groups','jump45:claims',g),true);
 assert.equal(BWLayout.allowed('pane:insurance',{...g,opts:{...g.opts,scale:false}},me(g)),false);
});
