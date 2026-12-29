/* Optional parity test. Pass the src directory from the prior 4.4 build.
   Run the same orders in separate game contexts. Compare every settlement,
   allowing only the session ID, renamed staff destination and the private
   planning estimates to differ. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
if(!process.argv[2])throw Error('Pass the prior build’s src directory as an argument.');
function engine(src){
 const context=vm.createContext({});
 for(const file of ['studies','strategy','people','products','opportunities','network-office','works',
    'council','managers','treasury','recovery','markets43','development','payments44','street',
    'outlook','economy','groups44','industry','core']){
   const filename=path.join(src,file+'.js');
   if(file==='outlook'&&!fs.existsSync(filename))continue;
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
   if((k==='why'||k==='text')&&typeof v==='string')return v.replace(' in Network → Bankers.',' in Operations.').replace(/Forecast profit [^·]+ · actual/,'Forecast profit · actual');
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
