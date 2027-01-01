'use strict';
const {test,assert,make,play}=require('./tools/world.cjs');
const f=(g,p={})=>Econ.forecast(g,g.banks[0],p).national;
function bid(g,...kinds){
 let p={};
 for(const k of kinds){
   const o=Bids49.offers(g,g.banks[0],p,k)[0];
   p=Bids49.put(p,o,Bids49.defaults(o));
 }
 return p;
}
test('each new distribution channel adds merchants without inventing sellers',()=>{
 const g=make(),base=f(g).acquiring;
 for(const key of Object.keys(Partners49.channels)){
   const n=f(g,{world:{channels:{[key]:key==='reps'?3:true}}}).acquiring;
   assert.ok(n.signed>base.signed,key);
   assert.ok(n.overhead>base.overhead);assert.equal(n.team,base.team);
 }
});
test('portfolios and paid channels share the merchant book, with exact state totals',()=>{
 let g=make(),p=bid(g,'portfolio');
 p.world.channels={dining:true,reps:3};g=play(g,1,p);
 assert.equal(Scale48.book(g.banks[0]).last.acquiring.bought,48);
 assert.equal(Bids49.offers(g,g.banks[0],{},'portfolio').length,0);
 const a=f(g).acquiring,z=Partners49.states(g,g.banks[0],{},a);
 assert.equal(z.length,50);
 for(const [k,v] of Object.entries({volume:'volume',count:'count',kept:'revenue',profit:'net'}))assert.equal(World49.sum(z,t=>t[k]),a[v]);
});
test('actual sponsor customers vary, apply for cards, leave in a crisis and trigger examiner action',()=>{
 let g=make({events:'off'}),p=bid(g,'app'),a=f(g).cards;
 g=play(g,1,p);
 const b=g.banks[0],r=b.private.world.last.channels;
 assert.ok(r.users>0&&r.users!==680&&r.deposits>0);
 assert.ok(Scale48.book(b).last.cards.fromPartners>a.fromPartners);
 assert.equal(Bids49.offers(g,b,{},'app').length,0);
 const clone=BW.clone(g);clone.world.sponsors[0].incident=2;
 const h=play(clone,1),z=play(g,1);
 assert.ok(h.banks[0].compliance>z.banks[0].compliance);
 assert.ok(h.banks[0].private.world.last.channels.deposits<r.deposits);
});
test('outsourced processing has a paying counterparty and a service cost',()=>{
 const g=make();g.banks[1].publicScale={sellers:120};
 const q=bid(g,'processing');assert.equal(BW.validate(g,'p0',q),'');
 const h=play(g,1,q);
 const a=h.banks[0].private.world.last.channels,z=h.banks[1].private.world.last.channels;
 assert.ok(a.income>a.cost&&z.cost===a.income);
});
