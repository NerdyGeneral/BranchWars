'use strict';
const {test,assert,make,play}=require('./tools/world.cjs');
function bid(g,kinds,p){
 for(const k of kinds){
   const o=Bids49.offers(g,g.banks[0],p,k)[0];
   p=Bids49.put(p,o,Bids49.defaults(o));
 }
 return p;
}
const team={world:{advice:{junior:1,senior:1,robo:true,family:true,estates:true,fund:true,etf:true}}};
function audit(g){
 const x=Scale48.book(g.banks[0]).wealth;
 assert.equal(x.assets,World49.sum(Object.values(x.mix)));assert.ok(Math.min(...Object.values(x.mix))>=0);
 return g;
}
test('practice acquisitions and institutional contracts post once, including maturity',()=>{
 let g=make({events:'off'}),p=bid(g,['practice','institution'],team);
 const note=Bids49.offers(g,g.banks[0],p,'institution')[0];
 g=audit(play(g,1,p));
 let r=g.banks[0].private.world.last.advice;
 assert.ok(r.bought>0&&r.bought<9e6);
 assert.equal(r.institutional,note.assets);assert.equal(r.special,Math.round(note.assets*44/120000));
 assert.equal(r.senior,2);assert.equal(g.banks[0].private.world.balances.advice.deposits,0);
 g=audit(play(g,23));assert.equal(g.banks[0].private.world.last.advice.institutional,note.assets);
 g=audit(play(g,1));assert.equal(g.banks[0].private.world.last.advice.institutional,0);
});
test('a departing adviser can take clients, a funded retention plan keeps the team',()=>{
 const g=play(make({events:'off'}),3,team);g.banks[0].private.world.advisory.leaving='senior';
 const a=audit(play(g,1)),b=audit(play(g,1,{world:{advice:{retain:true}}}));
 assert.equal(a.banks[0].private.world.advisory.senior,0);
 assert.equal(b.banks[0].private.world.advisory.senior,1);
 assert.ok(Scale48.book(b.banks[0]).wealth.assets>Scale48.book(a.banks[0]).wealth.assets);
});
test('advisory clients cross into deposits and fund flows respond to market performance',()=>{
 const g=make({events:'off'}),a=play(g,4),z=play(g,4,team);
 assert.ok(z.banks[0].private.world.last.links.deposits>a.banks[0].private.world.last.links.deposits);
 const report=m=>{const h=BW.clone(z);h.world.change=m;return Econ.forecast(h,h.banks[0],{}).national.connected.book.advice};
 const high=report(.1),low=report(-.14);
 assert.ok(high.fund>low.fund&&high.etf>low.etf&&high.heirs>0);
});
