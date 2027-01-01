'use strict';
// The 4.8 rules: national divisions, Treasury trades, exams, company credit and bidding.
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core'])require('../src/'+name+'.js');
require('../src/outlook.js');
const base={boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,scale:true};
const make=(opts={})=>BW.create({...base,seed:31,...opts});
const play=(g,months,plan=()=>({}))=>{
 for(let i=0;i<months&&!g.over;i++){
   const p=plan(g,g.banks[0],i),issue=BW.validate(g,'p0',p);
   assert.equal(issue,'');
   g=BW.settle(g,{p0:p});
 }
 return g;
};
const book=g=>g.banks[0].private.scale.book;
const teams={cards:{marketing:60000,analysts:3},acquiring:{sellers:3},business:{bankers:3},wealth:{advisers:2},insurance:{producers:2},community:{compliance:1}};

test('The 4.8 rules apply only when chosen, and older campaigns reject their orders',()=>{
 const old=BW.create({...base,scale:false,seed:31});
 assert.equal(old.opts.scale,undefined);
 assert.equal(old.banks[0].private.scale,undefined);
 for(const p of [{scale:{cards:{marketing:1000}}},{trade:{kind:'invest',amount:5000}}])assert.notEqual(BW.validate(old,'p0',p),'');
 assert.equal(make().opts.targets.earnings,10000000);
 assert.equal(make({targets:{earnings:5000000}}).opts.targets.earnings,5000000);
});
test('Each national division signs customers, and the monthly statement adds up',()=>{
 const g=play(make(),8,(_,__,i)=>i?{}:{scale:teams,nation:{reach:'nation'}}),x=book(g),s=x.last;
 assert.ok(x.cards.accounts>100&&x.firms.count>20&&x.wealth.assets>1e6);
 assert.ok(Object.values(x.merchants).some(Boolean)&&Object.values(x.policies).some(Boolean));
 const parts=['cards','acquiring','business','wealth','insurance'].reduce((n,k)=>n+s[k].net,0);
 const other=s.policy.overhead+s.lab.cost+s.hiring+s.wages.compliance;
 assert.ok(Math.abs(parts-other-s.net)<=5,parts-other+' '+s.net);
 for(const k of ['cards','acquiring','business','wealth','insurance'])assert.ok(Array.isArray(s[k].limit),k);
});
test('National card balances can pass the old $50 million limit, and a limit of zero stops them',()=>{
 assert.ok(Scale48.schema.cards.cap.hi>=1e11);
 const g=make(),b=g.banks[0];
 assert.equal(BW.validate(g,'p0',{scale:{cards:{cap:2000000000}}}),'');
 const shut=play(g,5,(_,__,i)=>i?{}:{scale:{cards:{...teams.cards,cap:0}},nation:{reach:'nation'}});
 assert.ok(book(shut).cards.held+book(shut).cards.trust<=b.private.scale.book.cards.held);
 assert.ok(book(shut).last.cards.limit.includes('card limit'));
});
test('Processing Centers and Payments Centers add card decisions',()=>{
 const g=make(),plain=Scale48.decisions(g,g.banks[0],{}).total;
 const rows=Scale48.decisions(g,g.banks[0],{}).rows.map(r=>r[0]);
 assert.ok(rows.includes('Processing centers')&&rows.includes('Payments centers'));
 const more=Scale48.decisions(g,g.banks[0],{scale:{cards:{analysts:10}}}).total;
 assert.ok(more>=plain);
});
test('Settings outside their range, wrong types and unknown orders are refused',()=>{
 const g=make();
 for(const p of [
   {scale:{cards:{marketing:-1}}},{scale:{cards:{marketing:1.5}}},{scale:{cards:{tier:'__proto__'}}},
   {scale:{cards:{nothing:1}}},{scale:{moon:{a:1}}},{scale:[]},{scale:{wealth:{fee:99}}},{scale:{treasury:{auto:'yes'}}},
   {trade:{kind:'invest',amount:-5}},{trade:{kind:'invest',amount:5000.5}},{trade:{kind:'steal',amount:5000}},
   {trade:{kind:'sell',amount:9e10}},{trade:{kind:'invest',amount:5000},funding:'invest'},
   {bidding:{loans:'no'}},{bidding:{pricing:'free'}},{bidding:{minimum:-1}},{typo:1}
 ])assert.notEqual(BW.validate(g,'p0',p),'',JSON.stringify(p));
});
test('A Treasury order of any size changes securities, and a standing target holds them',()=>{
 const g=make(),b=g.banks[0],n=12345;
 // Notes do not move with the automatic cash protection.
 const after=BW.settle(g,{p0:{trade:{kind:'long',amount:n}}}).banks[0];
 const had=Treasury.balances(b);
 assert.equal(Treasury.balances(after)-had,n);
 const view=BW.view(g,'p0').banks[0],f=Econ.forecast(BW.view(g,'p0'),view,{trade:{kind:'sell',amount:n}});
 assert.equal(f.securities,view.securities-n);
 const held=play(g,6,(_,__,i)=>i?{}:{scale:{treasury:{auto:true,target:20,term:'short'}}}).banks[0];
 assert.ok(Math.abs(held.securities/held.deposits-.2)<.03,held.securities/held.deposits);
});
test('The forecast uses the same division rules as the month end',()=>{
 const g=play(make(),4,(_,__,i)=>i?{}:{scale:teams,nation:{reach:'nation'}}),v=BW.view(g,'p0');
 const f=Econ.forecast(v,v.banks[0],{}),next=BW.settle(g,{p0:{}}),s=book(next).last;
 for(const k of ['acquiring','wealth','insurance'])assert.ok(Math.abs(f.national[k].net-s[k].net)<=Math.max(400,Math.abs(s[k].net)*.3),k+' '+f.national[k].net+' '+s[k].net);
 const live=Outlook.project(v,v.banks[0],{},3);
 assert.equal(live.error||'','');
});
test('A rival never sees another bank’s private division books',()=>{
 const g=play(make({humans:2,mode:'hotseat'}),0),v=BW.view(g,'p0');
 for(const b of v.banks.slice(1))assert.equal(b.private?.scale,undefined);
 assert.doesNotMatch(JSON.stringify(v.banks.slice(1)),/"marketing"|"analysts"/);
});
test('A settled month is the same after saving and loading',()=>{
 const plan=(_,__,i)=>i?{}:{scale:teams},a=play(make(),5,plan),copy=JSON.parse(JSON.stringify(a));
 assert.deepEqual(BW.settle(copy,{p0:{}}),BW.settle(a,{p0:{}}));
});
test('Exams follow a yearly date, record a grade and fine only weak banks',()=>{
 const g=play(make({goals:[],duration:0}),14),x=Policy48.peek(g.banks[0]);
 assert.ok(x.history.length>=1);
 const e=Policy48.exam(g,g.banks[0],{});
 assert.equal(e.rows.reduce((n,r)=>n+r[1],0),e.score);
 assert.equal(e.rows.reduce((n,r)=>n+r[2],0),100);
 if(['strong','sound'].includes(e.grade.key))assert.equal(e.fine,0);
 const risky=BW.clone(g);risky.banks[0].compliance=90;risky.banks[0].equity=1;
 assert.ok(Policy48.exam(risky,risky.banks[0],{}).fine>0);
});
test('Lobbying strength grows with spending and falls with the size of the bank',()=>{
 const g=make(),b=g.banks[0],small=Policy48.strength(g,b,1000,'US'),big=Policy48.strength(g,b,500000,'US');
 assert.ok(big>small);
 const giant=BW.clone(g);giant.banks[0].deposits*=500;
 assert.ok(Policy48.strength(giant,giant.banks[0],1000,'US')<=small);
});
test('Automatic bidding has a switch for each service',()=>{
 let g=make();
 g=BW.settle(g,{p0:{bidding:{payroll:false,loans:false}}});
 const rows=g.banks[0].private.bidReport.rows;
 assert.ok(rows.some(r=>r.why==='Automatic payroll bids are off'));
 // Renewals of a contract you hold follow the separate renewal switch.
 const held=new Set(make().companies.filter(c=>c.payroll===g.banks[0].id).map(c=>c.name+' · payroll'));
 assert.ok(!rows.some(r=>/ · (payroll|loan)$/.test(r.name)&&r.result==='won'&&!held.has(r.name)));
 assert.ok(!rows.some(r=>r.why==='Worth less than your minimum'),'A losing deal is named as one when no minimum is set.');
});
test('Companies ask for credit lines and refinancing, and a counteroffer stays private',()=>{
 let g=make({goals:[],duration:0,seed:12});const needs=new Set();let told=false;
 for(let i=0;i<30&&!g.over;i++){
   for(const c of g.companies)if(c.need)needs.add(c.need);
   const open=g.companies.find(c=>c.request&&c.status!=='Closed'&&c.request<g.banks[0].cash/4);
   const p=open&&i%2?{bids:[{company:open.id,service:'loan',amount:open.request,rate:16}]}:{};
   g=BW.settle(g,{p0:BW.validate(g,'p0',p)?{}:p});
   told=told||Object.keys(g.banks[0].private.counters||{}).length>0;
 }
 assert.ok(needs.has('term')&&needs.has('line'));
 assert.ok(told,'A refused loan names the rate the company would take.');
 // The company holds its request for a month, and meeting its rate usually wins.
 let waited=0,met=0;
 for(const seed of [3,5,8,12]){
   g=make({goals:[],duration:0,seed});
   for(let i=0;i<14;i++){
     const b=g.banks[0],c=g.companies.find(z=>z.request&&z.status!=='Closed'&&z.request<600000&&!b.private.counters?.[z.id]);
     if(!c){g=BW.settle(g,{p0:{}});continue}
     g=BW.settle(g,{p0:{bids:[{company:c.id,service:'loan',amount:c.request,rate:16}]}});
     const told=g.banks[0].private.counters[c.id],now=g.companies.find(z=>z.id===c.id);
     assert.equal(now.request,c.request,'No rival takes the loan while the company waits');waited++;
     const p={bids:[{company:c.id,service:'loan',amount:now.request,rate:told.rate}]};
     if(BW.validate(g,'p0',p))continue;
     g=BW.settle(g,{p0:p});met+=g.loans.some(l=>l.company===c.id&&l.bank===g.banks[0].id&&l.rate===told.rate);
   }
 }
 assert.ok(waited>8&&met>waited/3,waited+' waited, '+met+' met');
});
test('Bills bought toward the Treasury target are not reported as a forced sale',()=>{
 require('../src/planning-ui.js');
 const money=n=>'$'+Math.round(n),text=x=>String(x);
 const ui=createPlanningUI({esc:text,money,pct:text,short:money,btn:(act,label)=>label,kv:(a,c)=>a+c,nfmt:text,icon:()=>'',sel:()=>''});
 const g=make(),b=g.banks[0],p={scale:{treasury:{target:20,auto:true}}};
 assert.ok(Outlook.project(g,b,p).expected[0].sold<0,'The opening bank buys bills');
 assert.doesNotMatch(ui.urgent(g,b,p),/Automatic sale/);
});
