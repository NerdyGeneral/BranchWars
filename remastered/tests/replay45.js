/* Optional parity test. Pass the src directory from the prior 4.4, 4.5 or 4.6 build.
   Run the same orders in separate game contexts. Compare every settlement,
   allowing only the session ID, the staff destination and research labels,
   and private planning estimates to differ. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
if(!process.argv[2])throw Error('Pass the prior build’s src directory as an argument.');
function engine(src){
 const context=vm.createContext({});
 for(const file of ['studies','strategy','people','products','opportunities','network-office','works',
    'council','managers','treasury','recovery','markets43','development','payments44','street','commerce46','affiliates46','specialists46','atlas47','cash-ops47','government47','nation47','policy48','scale48','world49','links49','regions49','bids49','events49','people49','services49','wealth49','partners49','global49','rivals49','towns49',
    'outlook','economy','groups44','industry','core']){
   const filename=path.join(src,file+'.js');
   if(['outlook','commerce46','affiliates46','specialists46','atlas47','cash-ops47','government47','nation47','policy48','scale48','world49','links49','regions49','bids49','events49','people49','services49','wealth49','partners49','global49','rivals49','towns49'].includes(file)&&!fs.existsSync(filename))continue;
   vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
 }
 return context.BW;
}
const before=engine(path.resolve(process.argv[2])),after=engine(path.resolve(__dirname,'../src'));
function comparable(g){
 // Compare new events and statistics once, without rechecking prior history.
 const banks=g.banks.map(b=>{
   const book={...b.private};
   delete book.outlooks;
   if(book.bridge)book.bridge={...book.bridge,forecast:undefined};
   return {...b,private:book};
 });
 return JSON.stringify({...g,banks,id:null,history:g.history.slice(-1)},(k,v)=>{
   if((k==='why'||k==='text')&&typeof v==='string')return v
     .replace(/ in (?:(?:Network|Operations) → )?Bankers\./,' in Operations.')
     .replace(/Digital platform(?= · | tier [1-4]\b)/g,'Digital software')
     .replace(/Forecast profit [^·]+ · actual/,'Forecast profit · actual');
   return v;
 });
}
const expanded={boomtowns:true,mainStreet:true,groups:true};
const cases=[
 ['Original', {seed:4167}],
 ['Boomtowns', {seed:821,boomtowns:true,scenario:'regional',cities:2,banks:6}],
 ['Main Street', {...expanded,seed:4167}],
 ['Two seats', {...expanded,seed:108,mode:'pass',humans:2,cities:2,banks:5,covenants:true}],
 ['Four cities', {...expanded,seed:237,cities:4,banks:16,maxBanks:16,scenario:'network',difficulty:'expert'}],
 ['Variable rates', {...expanded,seed:488,scenario:'turnaround',climate:'variable',policyRates:true,migration:true}]
];
if(process.argv.includes('--divisions'))cases.push(['Financial services',{...expanded,divisions:true,cities:2,banks:5,seed:733}]);
for(const [title,opts] of cases){
 let a=before.create({...opts,duration:12,contest:'classic'}),b=after.create({...opts,duration:12,contest:'classic'});
 for(let month=1;month<=12&&!a.over;month++){
   const orders={};
   for(const pid of before.players(a)){
     const first=month===1&&pid==='p0',policy={growth:month*7,depositRate:1.5+(month%3)*.25};
     const plan=first?{invest:'training',mandates:{research:{mode:'auto',budget:40000}}}:
       month===2?{bids:[{company:'c1',service:'deposit',price:'value'}]}:
       month===4?{funding:'sell'}:month===8?{hold:true}:{policy};
     orders[pid]=before.validate(a,pid,plan)?{}:plan;
   }
   a=before.settle(a,orders);b=after.settle(b,orders);
   const old=comparable(a),now=comparable(b);
   if(old!==now)assert.deepEqual(JSON.parse(now),JSON.parse(old),title+' M'+month);
 }
 assert.equal(a.month-1,12,title+' ended early');
 console.log('PASS',title,a.month-1,'unchanged settlements');
}

/* Add --projects to compare the complete upgrade sequence against the
   previous 4.5 build. A failed order here must never fall back to a hold. */
if(process.argv.includes('--projects')){
 const steps=[
   {invest:'digital',platform:'license',works:[{type:'digital',district:'d2',paused:false}],
     strategy:{research:{digital:{fund:65000,model:1,route:0}},study:{id:'digitalArchitecture',fund:100000}}},
   {invest:'training',strategy:{research:{digital:{fund:110000,model:1,route:0}}}},
   {invest:'marketing',policy:{focus:'d1'}},
   {invest:'audit',platform:'cancel'},
   {invest:'digital',platform:'build'},
   {invest:'digital'},{invest:'training'},
   {invest:'digital'},{invest:'digital'},{invest:'digital'},
   {invest:'training'},{platform:'cancel'}
 ];
 for(const [title,options] of [['Original',{}],['Expanded',expanded],['Four cities',{...expanded,cities:4}]]){
   const cfg={...options,seed:4121,mode:'pass',banks:2,humans:2,maxBanks:2,goals:[],duration:0,boardCalls:'off',contest:'sandbox'};
   let a=before.create(cfg),b=after.create(cfg);
   for(const [i,plan] of steps.entries()){
     const orders={p0:plan,p1:{}},label=title+' projects M'+(i+1);
     assert.equal(before.validate(a,'p0',plan)||'','',label);
     assert.equal(after.validate(b,'p0',plan)||'','',label);
     a=before.settle(a,orders);b=after.settle(b,orders);
     const old=comparable(a),now=comparable(b);
     if(old!==now)assert.deepEqual(JSON.parse(now),JSON.parse(old),label);
   }
   const bank=b.banks[0];
   assert.equal(bank.digital,100);
   assert.equal(bank.training,3);
   assert.equal(bank.private.platform,undefined);
   console.log('PASS',title,b.month-1,'unchanged project settlements');
 }
}
