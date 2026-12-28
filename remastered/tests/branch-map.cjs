'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const k of ['economy','industry','core','region-art'])require('../src/'+k+'.js');
const {BW,Works,RegionArt}=globalThis;
const large={scenario:'network',cities:4,banks:8,maxBanks:16,districtTarget:16};

test('Each campaign district appears once on a single landscape, without changing the seed',()=>{
 for(const cities of [1,2,4]){
   const g=BW.create({cities}),before=g.random;
   const layout=RegionArt.layout(cities),points=Object.values(layout.districts);
   assert.equal(layout.cities.length,cities);
   assert.deepEqual(Object.keys(layout.districts),g.districts.map(d=>d.id));
   assert.equal(new Set(points.map(p=>[p.x,p.y].join(','))).size,cities*6);
   for(const d of g.districts){
     const p=layout.districts[d.id];
     assert.equal(p.city,d.city);
     assert.ok(p.x>0&&p.x<layout.width&&p.y>0&&p.y<layout.height);
   }
   const svg=RegionArt.draw(layout);
   assert.equal(svg,RegionArt.draw(layout));
   assert.doesNotMatch(svg,/undefined|NaN/);
   assert.equal(g.random,before);
 }
});

test('The large map opens 12 working sites and leaves room for 60 more',()=>{
 const g=BW.create(large),b=g.banks[0];
 assert.equal(Works.sites(b).length,12);
 assert.equal(Works.limit*g.districts.length-Works.sites(b).length,60);
 assert.equal(g.banks.slice(1).flatMap(t=>Works.sites(t)).length,7);
 assert.equal(BW.validate(g,'p0',{}),'');
 const orders={works:['d1','d6','d13','d18'].map(district=>({district,type:'satellite'}))};
 assert.equal(BW.validate(g,'p0',orders),'');
 const next=BW.settle(g,{p0:orders});
 assert.equal(Works.sites(next.banks[0]).length,16);
 for(const {district} of orders.works)assert.equal(Works.count(next.banks[0],district),1);
 const fill=n=>({works:Array.from({length:n},()=>({district:'d0',type:'retail'}))});
 assert.equal(BW.validate(g,'p0',fill(2)),'');
 assert.match(BW.validate(g,'p0',fill(3)),/three offices/);
});

test('Every player gets three distinct sites per city, while rival orders stay private',()=>{
 for(const cities of [1,2,4]){
   const g=BW.create({...large,cities,mode:'pass',humans:8});
   for(const [i,b] of g.banks.entries()){
     assert.ok(b.branches.includes(b.policy.focus));
     assert.equal(Works.coverage(b).length,3*cities);
     for(let c=0;c<cities;c++)assert.equal(g.districts.filter(d=>d.city===c&&Works.count(b,d.id)===1).length,3);
     assert.equal(BW.validate(g,'p'+i,{}),'');
   }
   const v=BW.view(g,'p0');
   assert.deepEqual(v.banks[0].queue,[]);
   for(const b of v.banks.slice(1)){
     assert.equal(Works.sites(b).length,cities*3);
     assert.equal(b.queue,undefined);
   }
 }
});

test('Other starting positions and staged construction keep their normal rules',()=>{
 for(const [scenario,count] of [['founder',0],['community',1],['regional',3]]){
   const g=BW.create({...large,scenario});
   assert.equal(Works.sites(g.banks[0]).length,count);
 }
 const g=BW.create({...large,staged:true});
 const plan={works:[{type:'satellite',district:'d23'}]};
 assert.match(BW.validate(g,'p0',plan),/month 19/);
 assert.equal(Works.sites(g.banks[0]).length,12);
});
