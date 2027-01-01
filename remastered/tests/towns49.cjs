'use strict';
const {test,make,assert,play}=require('./tools/world.cjs');
test('projects respond to terms, allow lender shares and create assets once',()=>{
 const g=make(),b=g.banks[0],o=Bids49.offers(g,b,{},'project')[0];
 const p=Bids49.put({},o,{price:30000,rate:4,share:60});
 const h=play(g,1,p),z=h.banks[0];
 const q=h.development.projects.find(q=>q.key===o.id);
 assert.ok(q&&q.funders.some(t=>t.bank===z.id&&t.share===60));
 const l=h.loans.find(l=>l.id===q.loan);
 assert.equal(l.principal,Math.round(o.cost*.6));assert.equal(l.rate,4);
 assert.equal(z.private.world.impact[o.town].loans,l.principal);
 assert.equal(z.private.world.last.desk.overhead,30000);
 assert.ok(BW.validate(g,'p0',Bids49.put({},o,{price:0,rate:4,share:200})));
 assert.ok(play(h,4).development.projects.find(t=>t.key===o.id).completion);
});
test('public mandates, farm cycles, family totals and proposals are connected',()=>{
 let g=make({hometown:Nation.cities.find(t=>t.small).id});
 const b=g.banks[0],town=Towns49.home(g)[0],o=Towns49.publicLots(g,b)[0];
 const p=Bids49.put({world:{towns:{town,district:2}}},o,{price:12000,rate:3});
 g=play(g,1,p);
 assert.ok(g.world.proposals.some(r=>r.sponsor===b.id));
 assert.ok(g.banks[0].private.world.civic.length);
 g=play(g,3);
 assert.ok(g.banks[0].private.world.farmLoans>0);
 g=play(g,5);
 const x=g.banks[0].private.world,f=x.family;
 assert.ok(x.last.towns.farmCash>0);
 assert.equal(f.young+f.owners+f.retired,Scale48.customers(g,g.banks[0]));
});
