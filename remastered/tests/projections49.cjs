'use strict';
const {make,play,test,assert}=require('./tools/world.cjs');

test('opening insurance staffing recognizes the first company commissions in month two',()=>{
 const g=make({seed:1,established:false}),v=BW.view(g,'p0'),b=v.banks[0];
 const p={scale:{insurance:{producers:1}}},raw=JSON.stringify(v);
 const normal=Outlook.project(v,b,{},12),plan=Outlook.project(v,b,p,12);
 const controls=Outlook.project(v,b,{scale:{insurance:{producers:1,major:false}}},12);
 const insurance=(r,i)=>r.expected[i].businesses.insurance;
 assert.equal(insurance(plan,0),insurance(controls,0));
 assert.ok(insurance(plan,1)>insurance(controls,1));
 assert.equal(plan.downside[1].businesses.insurance,controls.downside[1].businesses.insurance);
 const quarter=plan.expected[2].cumulative-normal.expected[2].cumulative;
 const year=plan.expected[11].cumulative-normal.expected[11].cumulative;
 assert.ok(quarter<0&&year>0);
 const actual=play(g,12,p).banks[0].earnings-play(g,12).banks[0].earnings;
 assert.ok(Math.abs(year-actual)<Math.abs(actual)*.25);
 assert.equal(JSON.stringify(v),raw);
});
test('company policy projections use this desk’s capacity and public incumbents only',()=>{
 const g=make(),h=play(g,1,{scale:{insurance:{producers:1}}});
 const v=BW.view(h,'p0'),a=v.banks[0];
 const desk=Scale48.book(a),own=Scale48.companyPolicies(v,a);
 assert.equal(own.length,2);
 const original=JSON.stringify(v);
 const first=Outlook.project(v,a,{},12,false);
 assert.equal(first.downside,undefined);
 assert.equal(JSON.stringify(v),original);
 const other=BW.clone(v);
 other.random=999;
 for(const z of other.companies)for(const q of Object.values(z.register.cover))if(q.bank!==a.id){
   q.price=123456789;q.fee=123456;q.limit=1e9;
 }
 assert.deepEqual(Outlook.project(other,other.banks[0],{},12,false).expected,first.expected);
 for(let i=0;i<6;i++){
   Scale48.projectCover(v,a);
   assert.ok(desk.major.signed<=Scale48.signPace&&desk.major.count<=Scale48.perAgent);
   v.month++;
 }
});
test('short or interrupted campaigns show profit only for the available horizon',()=>{
 const g=make({duration:2}),b=g.banks[0];
 const changes=Links49.fixes(g,b,{},12);
 assert.equal(changes.length,5);
 assert.ok(changes.every(r=>r.months===2&&r.quarter===null));
 const noGroups=make({groups:false});
 assert.ok(Outlook.project(noGroups,noGroups.banks[0],{},12).expected.length);
});
