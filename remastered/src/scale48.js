/* 4.8 national divisions. Cards, merchants, small businesses, wealth and
   insurance are modelled as populations, not as individual customers.
   month() is pure. The forecast and the settlement both call it, so a plan
   screen can never promise a rule that settlement does not use.
   Sources of scale: about 335 million residents, $1.25 trillion of U.S. card
   balances and 33 million small firms. Every bank draws from that one market. */
(function(root){
'use strict';
const {min,max,round,floor,ceil}=Math;
const sum=(a,f=x=>x)=>a.reduce((s,x,i)=>s+f(x,i),0);
const clamp=(n,a,z)=>max(a,min(z,n));
const on=g=>g?.opts?.scale===true;
const cash=n=>{
 const a=Math.abs(n),s=n<0?'−$':'$';
 return a>=1e9?s+(a/1e9).toFixed(a>=1e10?1:2)+'B':a>=1e6?s+(a/1e6).toFixed(a>=1e8?0:2)+'M':s+round(a).toLocaleString('en-US');
};
// Residents in millions, in the order of Nation.states.
const people=[7.9,4.3,1.1,5.8,5.9,10.1,19.9,39.4,.74,2,.59,.8,12.7,6.9,.65,1.4,1.4,3.3,3.5,6,.92,2,11.9,13.1,9.5,1.4,7.1,7.6,2.1,4.6,3,3.2,1.8,8.8,3.7,4.1,31.3,1.05,6.3,6.2,7.2,11,5.5,1.1,3.1,2.9,4.6,5.2,11.2,23.4];
const residents=sum(people);
const US={cardDebt:1.25e12,cardVolume:5.6e12/12,firms:33e6,wealth:38e12,premiums:1.1e12/12};

// ---- choices ------------------------------------------------------------
const tiers={
 super:{name:'Excellent credit',note:'Low losses. Customers pay in full and expect rewards.',bal:2300,revolve:.37,markup:5,loss:.014,spend:1450,cpa:108,approve:.74},
 prime:{name:'Good credit',note:'The broad middle of the market.',bal:2900,revolve:.7,markup:8.5,loss:.033,spend:880,cpa:68,approve:.62},
 near:{name:'Fair credit',note:'Higher interest and much higher losses in a downturn.',bal:1900,revolve:.84,markup:13,loss:.08,spend:430,cpa:44,approve:.46},
 build:{name:'Credit builder · secured',note:'Small secured cards. Customer deposits cover most losses.',bal:520,revolve:.88,markup:14,loss:.055,spend:210,cpa:24,approve:.72}
};
const lines={low:{name:'Low limits',bal:.72,loss:.84,draw:.93},standard:{name:'Standard limits',bal:1,loss:1,draw:1},high:{name:'High limits',bal:1.34,loss:1.27,draw:1.1}};
const pos={basic:{name:'Card reader',fee:9,cost:5,churn:1,draw:1},terminal:{name:'Smart terminal',fee:29,cost:16,churn:.88,draw:1.06},suite:{name:'Store software',fee:69,cost:38,churn:.7,draw:.97}};
const disputes={merchant:{name:'Let merchants answer',cost:0,loss:1,churn:1.05},balanced:{name:'Review large disputes',cost:3,loss:.7,churn:1},bank:{name:'Fight every dispute',cost:8,loss:.45,churn:.9}};
// Average monthly card sales, processor spread, fraud and dispute loss, national firms.
const industries={
 retail:{name:'Shops',volume:41000,spread:.0037,loss:.0003,firms:2.7e6},
 food:{name:'Restaurants',volume:38000,spread:.0034,loss:.00016,firms:1.1e6},
 health:{name:'Health & services',volume:52000,spread:.0039,loss:.0002,firms:3.4e6},
 travel:{name:'Travel & events',volume:69000,spread:.0057,loss:.0021,firms:.5e6},
 online:{name:'Online stores',volume:58000,spread:.0061,loss:.0026,firms:1.9e6}
};
const offers={deposits:{name:'Checking and savings first',dep:1.3,loan:.45,fee:1.05},balanced:{name:'Full relationship',dep:1,loan:1,fee:1},credit:{name:'Credit first',dep:.72,loan:1.55,fee:.95}};
const standards={tight:{name:'Strict',loss:.62,draw:.84},standard:{name:'Standard',loss:1,draw:1},open:{name:'Open',loss:1.65,draw:1.17}};
const portfolios={income:{name:'Income',beta:.38,draw:.92,note:'Bonds and dividends. Small swings.'},balanced:{name:'Balanced',beta:.68,draw:1,note:'Stocks and bonds.'},growth:{name:'Growth',beta:1.12,draw:1.08,note:'Mostly stocks. Strong years and hard falls.'}};
const goals={retire:{name:'Retirement',best:'balanced',keep:1},college:{name:'Education & home',best:'income',keep:.95},wealth:{name:'Build wealth',best:'growth',keep:1.06}};
// Who advisers serve. Share of the client pool, fee against the one you set (in
// hundredths of a point) and how often they leave. The mix averages to zero.
const clients={
 households:{name:'Households',share:.5,fee:-5,leave:1.04},
 owners:{name:'Business owners',share:.2,fee:0,leave:1},
 private:{name:'Private clients',share:.2,fee:5,leave:1},
 trusts:{name:'Trusts',share:.1,fee:15,leave:.8}
};
const planFee=-20;
// Monthly premium, claims share, agency commission, monthly lapse, storm exposure.
const cover={
 auto:{name:'Auto',premium:152,claims:.71,commission:.125,lapse:.014,storm:.25,mix:1.2},
 home:{name:'Home',premium:168,claims:.6,commission:.145,lapse:.009,storm:1,mix:1},
 life:{name:'Life',premium:66,claims:.53,commission:.3,lapse:.007,storm:0,mix:.7},
 business:{name:'Business owner',premium:410,claims:.58,commission:.145,lapse:.012,storm:.55,mix:.45},
 workers:{name:'Workers’ comp',premium:360,claims:.63,commission:.1,lapse:.012,storm:.1,mix:.3},
 cyber:{name:'Cyber',premium:245,claims:.56,commission:.15,lapse:.015,storm:0,mix:.25}
};
const terms={short:{name:'Floating bills',months:0},six:{name:'6-month notes',months:6},long:{name:'24-month notes',months:24}};
const pay={analysts:5400,sellers:6900,bankers:7100,advisers:11500,producers:6600,compliance:6800};
const teamNames={analysts:'Underwriters',sellers:'Merchant sellers',bankers:'Small-business bankers',advisers:'Wealth advisers',producers:'Insurance agents',compliance:'Compliance staff'};
const teamOf={cards:'analysts',acquiring:'sellers',business:'bankers',wealth:'advisers',insurance:'producers',community:'compliance'};
const maxCap=250e9;
const prices={value:{name:'Value',bp:-10},standard:{name:'Standard',bp:0},premium:{name:'Premium',bp:12}};
const reaches={home:{name:'Home markets',cost:0},region:{name:'One region',cost:700},nation:{name:'Nationwide',cost:2600}};

// National research. Each line has four levels and only changes these divisions.
const labs={
 cards:{name:'Card credit',levels:[['Cash-flow underwriting','Reads bank activity, not only scores. Card losses −10%.'],['Early hardship plans','Finds struggling borrowers sooner. Card losses −10%.'],['Instant decisions','Each underwriter decides twice as many applications.'],['Portfolio trust desk','Investors charge 0.5 points less for card balances.']]},
 payments:{name:'Payments',levels:[['Own gateway','Merchant processing costs −25%.'],['Dispute automation','Merchant fraud and dispute losses −35%.'],['Partner app store','Merchants leave 20% less often.'],['Same-day settlement','Sellers sign 20% more merchants.']]},
 business:{name:'Small business',levels:[['Online applications','Bankers sign 20% more firms.'],['Sales-based credit','Small-business losses −20%.'],['Payroll and invoices','Fees per firm +40%.'],['Local industry teams','Firms leave 20% less often.']]},
 wealth:{name:'Wealth',levels:[['Planning software','Each adviser can manage 25% more.'],['Tax-aware portfolios','Clients leave 20% less often.'],['Digital advice','Advisers gather 30% more new money.'],['Private markets','Advice fees +6 basis points.']]},
 insurance:{name:'Insurance',levels:[['Online quotes','Agents sell 25% more policies.'],['Claims analytics','Claims −6%.'],['Renewal teams','Customers lapse 20% less often.'],['Storm models','Storm losses −35%.']]},
 treasury:{name:'Treasury & funding',levels:[['Cash forecasting','Securities earn 0.10 points more.'],['Deposit pricing tools','Customers leave 8% less often when your rate is low.'],['Hedging desk','Early bond sales lose 40% less.'],['Direct funding','Borrowing costs 0.5 points less.']]}
};
const labCost=[90000,260000,900000,3200000],labMonths=[3,5,7,9];

const num=(name,lo,hi,step=1,fmt=String)=>({name,type:'num',lo,hi,step,fmt});
const pick=(name,list)=>({name,type:'pick',list});
const flag=name=>({name,type:'flag'});
const head=name=>num(name,0,20000,1,n=>n.toLocaleString('en-US'));
const bp=n=>(n>0?'+':'')+n+' bp',pct=n=>n+'%';
const schema={
 cards:{open:flag('Accept new applications'),marketing:num('Card marketing a month',0,500000000,1,cash),tier:pick('Customers',tiers),line:pick('Credit limits',lines),
  rewards:num('Rewards on purchases',0,250,25,n=>(n/100).toFixed(2)+'%'),fee:num('Yearly card fee',0,100,5,cash),apr:num('Interest adjustment',-4,6,.5,n=>(n>0?'+':'')+n.toFixed(1)+' points'),
  transfer:flag('Balance transfers at 0% for a year'),business:flag('Business cards'),hold:num('Balances to keep on your books',5,100,5,pct),
  cap:num('Card balance limit',0,maxCap,1,cash),analysts:head('Underwriters')},
 acquiring:{sellers:head('Merchant sellers'),reach:pick('Where to sell',reaches),region:num('Sales region',0,7,1,n=>Nation.regions[n].name),price:pick('Base price',prices),focus:pick('Seek merchants in',{all:{name:'Every industry'},...industries}),
  retail:num('Shops price',-20,40,5,bp),food:num('Restaurants price',-20,40,5,bp),health:num('Health & services price',-20,40,5,bp),travel:num('Travel & events price',-20,40,5,bp),online:num('Online stores price',-20,40,5,bp),
  pos:pick('Equipment',pos),disputes:pick('Disputes',disputes),advances:flag('Cash advances to merchants')},
 business:{bankers:head('Small-business bankers'),offer:pick('Lead with',offers),standards:pick('Credit standards',standards),
  rate:num('Loan rate adjustment',-2,4,.5,n=>(n>0?'+':'')+n.toFixed(1)+' points'),guarantee:flag('Use government-backed loans')},
 wealth:{advisers:head('Wealth advisers'),portfolio:pick('Model portfolio',portfolios),goal:pick('Client goal',goals),fee:num('Yearly advice fee',40,150,5,n=>(n/100).toFixed(2)+'%'),
  households:flag('Serve households'),owners:flag('Serve business owners'),private:flag('Serve private clients'),trusts:flag('Serve trusts'),plans:flag('Run company retirement plans')},
 insurance:{producers:head('Insurance agents'),reach:pick('Where to sell insurance',reaches),region:num('Insurance region',0,7,1,n=>Nation.regions[n].name),major:flag('Insure major companies'),auto:flag('Sell auto'),home:flag('Sell home'),life:flag('Sell life'),business:flag('Sell business owner'),workers:flag('Sell workers’ comp'),cyber:flag('Sell cyber'),
  price:num('Premium adjustment',-20,30,5,n=>(n>0?'+':'')+n+'%'),keep:num('Risk you keep',0,100,25,pct),reinsure:flag('Buy storm reinsurance')},
 treasury:{target:num('Securities target, share of deposits',0,60,5,pct),term:pick('Buy',terms),auto:flag('Invest and sell to hold the target')},
 community:{compliance:head('Compliance staff'),lending:num('Community lending, share of new small-business loans',0,40,5,pct),relations:num('Government relations a month',0,5000000,1,cash)},
 research:{line:pick('National research',{none:{name:'None'},...labs})}
};
const defaults={
 cards:{open:true,marketing:0,tier:'prime',line:'standard',rewards:100,fee:0,apr:0,transfer:false,business:false,hold:30,cap:maxCap,analysts:0},
 acquiring:{sellers:0,reach:'home',region:0,price:'standard',focus:'all',retail:0,food:0,health:0,travel:0,online:0,pos:'basic',disputes:'balanced',advances:false},
 business:{bankers:0,offer:'balanced',standards:'standard',rate:0,guarantee:false},
 wealth:{advisers:0,portfolio:'balanced',goal:'retire',fee:85,households:true,owners:true,private:true,trusts:true,plans:true},
 insurance:{producers:0,reach:'home',region:0,major:true,auto:true,home:true,life:true,business:false,workers:false,cyber:false,price:0,keep:0,reinsure:true},
 treasury:{target:0,term:'short',auto:false},
 community:{compliance:0,lending:10,relations:0},
 research:{line:'none'}
};
const sections=Object.keys(schema);
const sectionNames={cards:'Credit cards',acquiring:'Merchant services',business:'Small businesses',wealth:'Wealth',insurance:'Insurance',treasury:'Treasury',community:'Compliance & community',research:'National research'};
// Cover for named companies, filled when their contracts are serviced.
const majorLines=['Property','Liability','Benefits','Construction'];
const noMajor=()=>({count:0,next:0,signed:0,premium:0,commission:0,kept:0,claims:0,expected:0,lines:Object.fromEntries(majorLines.map(k=>[k,{count:0,premium:0,claims:0}]))});
// Company retirement plans, filled when their contracts are serviced.
const noPlans=()=>({count:0,next:0,won:0,lost:0,workers:0,admin:0,money:0,joined:0,leaving:0});
const noMix=()=>({households:0,owners:0,private:0,trusts:0,workplace:0});
const empty=()=>({
 staff:{analysts:0,sellers:0,bankers:0,advisers:0,producers:0,compliance:0},
 cards:{accounts:0,home:0,held:0,trust:0,promo:0,strain:0,closed:0},
 merchants:Object.fromEntries(Object.keys(industries).map(k=>[k,0])),advances:0,
 firms:{count:0,deposits:0,loans:0},wealth:{assets:0,gain:0,mix:noMix()},plans:noPlans(),policies:Object.fromEntries(Object.keys(cover).map(k=>[k,0])),major:noMajor(),
 labs:{},lab:null,credit:60,last:null,history:[]
});
function init(g,b){
 if(!on(g)||!b.private)return;
 if(b.private.scale){unite(g,b);uniteCover(g,b);uniteWealth(g,b);return}
 b.private.scale={settings:JSON.parse(JSON.stringify(defaults)),book:empty(),policy:root.Policy48.fresh()};
 // Cash, capital and credit teams decide how much to lend. A player can still set a limit.
 Object.assign(b.policy,{commercialBudget:1e10,retailBudget:1e10,treasuryBudget:1e10,limit:max(600000,b.policy.limit)});
 unite(g,b);uniteCover(g,b);uniteWealth(g,b);
}
// A bank runs one card business. Branch cardholders and their balances join it
// once, in new campaigns and in 4.8 saves that kept two card books. Money does
// not move: each dollar leaves a district loan book and enters the card book.
function unite(g,b){
 const x=b.private.scale,s=b.products;
 if(x.one||!s)return;
 const c=x.book.cards,before=b.loans,old=x.book.last;
 let moved=0;
 for(const d of g.districts){
   const row=b.private.book[d.id];if(!row)continue;
   const n=row.cards?.principal||0;delete row.cards;
   d.loans[b.id]=(d.loans[b.id]||0)-n;moved+=n;
 }
 moved+=Nation.remoteDebt(b);if(b.private.book.national)delete b.private.book.national;
 c.home=s.accounts||0;c.accounts+=s.accounts||0;c.held+=moved;
 s.accounts=0;s.away={};s.cardOffers=['cashback'];s.cardIntake='steady';delete s.cardMonth;
 // The old statement counted branch cards only. The next close writes a full one.
 delete s.statement;
 for(const q of g.companies)if(q.brand?.bank===b.id)q.brand.product='cashback';
 const pay=b.private.payments;
 // Earlier 4.8 campaigns sold everywhere. Keep that reach and their usual price.
 if(old||merchants(x.book)){Object.assign(x.settings.acquiring,{reach:'nation',price:pay?.tier||'standard'})}
 if(pay)pay.terminals=0;
 x.one=1;
 root.Products.totals(g,b);
 if(b.loans!==before)throw Error('Card balances changed while joining the two books.');
}
// One insurance business too. The parent's agency closes, its cash returns to the
// parent, and its policies join the bank's book. Signed company contracts run on.
function uniteCover(g,b){
 const x=b.private.scale;
 if(x.cover)return;
 const h=b.private.group,a=h?.agency,k=x.book,q=x.settings.insurance;
 k.major??=noMajor();
 // Earlier 4.8 campaigns sold in every state.
 if(policies(k)||k.staff.producers)q.reach='nation';
 if(a){
   for(const r of a.personal||[])k.policies[r.product.toLowerCase()]+=r.size;
   if(a.count){
     const n=1+(a.policy?.producers||0);
     k.staff.producers=max(k.staff.producers,n);q.producers=max(q.producers,n);
   }
   h.cash+=a.cash;h.agency=null;
 }
 for(const c of g.companies)for(const v of Object.values(c.register?.cover||{}))if(v.bank===b.id){
   for(const f of ['own','cede','cessionCost'])delete v[f];
   k.major.count++;
 }
 x.cover=1;
}
// One wealth business too. The parent's investment firm and the bank's advice
// program join the advisers' book. Each client dollar keeps one owner, the firm's
// own cash returns to the parent, and signed company plans run on.
function uniteWealth(g,b){
 const x=b.private.scale;
 if(x.advice)return;
 const k=x.book,s=b.products,h=b.private.group,m=h?.brokerage,keys=Object.keys(clients),mix=noMix();
 root.Econ.divide(k.wealth.assets,keys.map(c=>clients[c].share)).forEach((n,i)=>{mix[keys[i]]+=n});
 k.plans??=noPlans();
 if(s){
   mix[({owners:'owners',private:'private'})[b.private.advisory?.focus]||'households']+=s.assets||0;
   Object.assign(s,{assets:0,wealth:'off',wealthFees:0,byDistrict:{},byOffice:{}});
 }
 if(b.private.advisory)b.private.advisory={...root.Specialists46.advisory};
 if(m){
   let left=root.Industry.groupStats(g,b).client;
   for(const [to,n] of [['workplace',m.pensions],['trusts',m.trusts],['private',m.privateAssets]]){const part=min(left,n||0);mix[to]+=part;left-=part}
   mix.households+=left;
   // Shares and city bonds held for clients go back to the market. Plans stay.
   const signed=g.companies.filter(c=>c.register?.retirement?.bank===b.id).map(c=>[c,c.register.retirement.due]);
   root.Groups44.release(g,b);
   for(const [c,due] of signed){c.register.retirement={bank:b.id,due,workers:c.employees};k.plans.count++;k.plans.workers+=c.employees}
   h.cash+=m.cash;h.brokerage=null;
 }
 k.wealth={...k.wealth,mix,assets:sum(Object.values(mix))};
 x.advice=1;
}
// A plan saved before the merge can hold settings that no longer exist.
function tidy(g,b,p){
 if(!on(g)||!p)return p;
 delete p.payments;delete p.commerce;delete p.advisory;
 if(p.industry){p.industry=p.industry.filter(o=>!agencyOrders.includes(o?.type)&&!firmOrders.includes(o?.type));if(!p.industry.length)delete p.industry}
 if(p.products){for(const k of [...retiredKeys,'wealth'])delete p.products[k];if(!Object.keys(p.products).length)delete p.products}
 if(p.brandBids)for(const v of p.brandBids)if(v.product)v.product='cashback';
 return p;
}
const agencyOrders=['agency','renew','fundAgency','outreach','withdrawAgency'];
const firmOrders=['brokerage','rebalance','cashout','withdrawBroker','fundFirm'];
const retiredKeys=['cardOffers','cardCap','cardIntake'];
const config=(b,p={},key)=>({...defaults[key],...b.private?.scale?.settings?.[key],...p.scale?.[key]});
const book=b=>b.private?.scale?.book;
const level=(b,key)=>book(b)?.labs[key]||0;

function validate(g,b,p={}){
 const v=p.scale;
 if(on(g)&&(p.payments!==undefined||p.commerce!==undefined))return 'Merchant prices and equipment are set in Merchant services.';
 if(on(g)&&retiredKeys.some(k=>p.products?.[k]!==undefined))return 'Card offers and limits are set in Credit cards.';
 if(on(g)&&(p.advisory!==undefined||p.products?.wealth!==undefined))return 'Advisers, fees and clients are set in Wealth.';
 if(v===undefined)return '';
 if(!on(g)||!b.private?.scale)return 'National divisions require a 4.8 campaign.';
 if(!v||typeof v!=='object'||Array.isArray(v))return 'Check the national division settings.';
 for(const [s,row] of Object.entries(v)){
   if(!Object.hasOwn(schema,s)||!row||typeof row!=='object'||Array.isArray(row))return 'Unknown national division.';
   for(const [k,x] of Object.entries(row)){
     if(!Object.hasOwn(schema[s],k))return 'Unknown '+sectionNames[s].toLowerCase()+' setting.';
     const f=schema[s][k];
     if(f.type==='flag'){if(typeof x!=='boolean')return f.name+' must be on or off.'}
     else if(f.type==='pick'){if(typeof x!=='string'||!Object.hasOwn(f.list,x))return 'Choose a listed option for '+f.name+'.'}
     else if(!Number.isFinite(x)||x<f.lo||x>f.hi||Math.abs(x/f.step-round(x/f.step))>1e-9)
       return f.name+' must be between '+f.fmt(f.lo)+' and '+f.fmt(f.hi)+(f.step===1?'.':', in steps of '+f.step+'.');
   }
 }
 const line=v.research?.line;
 if(line&&line!=='none'&&level(b,line)>=4)return 'That research line is complete.';
 return '';
}
function describe(b,s,k,x){const f=schema[s][k];return f.name+' · '+(f.type==='flag'?(x?'On':'Off'):f.type==='pick'?f.list[x].name:f.fmt(x))}
function summary(b,p={}){
 const out=[];
 for(const s of sections){const now=config(b,{},s);for(const [k,x] of Object.entries(p.scale?.[s]||{}))if(x!==now[k])out.push(describe(b,s,k,x))}
 return out;
}

// ---- shared measures ----------------------------------------------------
const loans=b=>{const x=book(b);return x?x.cards.held+x.firms.loans+x.advances+(b.private.world?.loans||0):0};
const deposits=b=>(book(b)?.firms.deposits||0)+(b.private?.world?.deposits||0);
const merchants=x=>sum(Object.values(x.merchants));
const policies=x=>sum(Object.values(x.policies));
const assets=b=>book(b)?.wealth.assets||0;
const managed=b=>{const c=book(b)?.cards;return c?c.held+c.trust:0};
// Share of all U.S. residents within the bank's chosen card distribution.
function reach(g,b,p={}){
 const q=Nation.config(b,p);
 if(q.reach==='nation')return 1;
 if(q.reach==='region')return sum(Nation.states,s=>s.region===q.region?people[s.id]:0)/residents;
 return sum([...new Set(Nation.local(g.opts).map(c=>c.state))],i=>people[i])/residents*.35;
}
function rivalsIn(g,b,f){return sum(g.banks,z=>z.active&&z.id!==b.id?(z.publicScale?.[f]||0):0)}
const customers=(g,b)=>sum(g.districts,d=>d.households[b.id]||0)+(b.private.nation?Nation.count(b):0);
function centers(b,p={}){
 const sites=root.Works.sites(b,p);
 return {processing:sum(sites,s=>s.type==='processing'?(s.level===2?1.6:1):0),payments:sum(sites,s=>s.type==='payments'?(s.level===2?1.6:1):0)};
}
// Each Payments Center runs 3,500 merchants, and 1,000 more for every banker
// assigned to it. Digital tools add a little capacity without a center.
const centerRuns=s=>round((3500+1000*s.staff.length)*(s.level===2?1.6:1));
function room48(g,b,p={}){
 const sites=root.People.coverage(b,p).filter(s=>s.type==='payments');
 const level=Object.fromEntries(root.Works.sites(b,p).map(s=>[s.id,s.level]));
 const rows=sites.map(s=>({...s,runs:centerRuns({...s,level:level[s.id]})}));
 const boost=1+b.digital/250,tools=round(b.digital*12*boost);
 return {sites:rows,tools,total:round(sum(rows,s=>s.runs)*boost)+tools};
}
const homeMerchants=(g,b)=>sum(g.companies,c=>c.merchant===b.id&&c.status!=='Closed'?1:0)+sum(g.districts,d=>d.small?.merchants[b.id]||0);
// Bankers a center still needs, in the units the staffing planner uses.
const centerNeed=(g,b,p)=>{const r=room48(g,b,p),base=r.total-round(sum(r.sites,s=>1000*s.staff.length)*(1+b.digital/250));return r.sites.length?ceil(max(0,homeMerchants(g,b)+merchants(book(b))-base)/250):0};
// The extra price a pooled shop pays, by what the shops in its district sell.
const trades=['health','food','retail','retail','health','travel'];
const tradeOf=d=>trades[Number(d.id.slice(1))%6];
const shopPrice=(b,d,p={})=>b.private?.scale?config(b,p,'acquiring')[tradeOf(d)]:0;
// Share of U.S. firms the sellers can visit.
function territory(g,q){
 if(q.reach==='nation')return 1;
 if(q.reach==='region')return sum(Nation.states,s=>s.region===q.region?people[s.id]:0)/residents;
 return sum([...new Set(Nation.local(g.opts).map(c=>c.state))],i=>people[i])/residents;
}
const quality=b=>clamp(.72+(b.rep-60)*.011+(b.digital-45)*.0035,.35,1.6);
const loss=(g,b,p={})=>root.People.effects(b,p).loss*root.Strategy.effects(b,p).loss*root.Strategy.credit(g)*(1+(root.Council.answer(b,p).loss||0)/100)*(g.world?1+.75*World49.slump(g.world):g.phase==='Downturn'?1.75:1)*(1-.018*min(10,b.training||0));
const grow=(now,want)=>want<=now?want:min(want,now+max(2,ceil(now*.25)));
const roll=(g,k)=>Nation.seed(g,k,9100+g.month*13);
// One public market return and at most one storm a month, from the campaign seed.
function market(g){
 if(g.world)return g.world.change;
 const noise=(roll(g,1)+roll(g,2)+roll(g,3)-1.5)*.052;
 return (g.phase==='Downturn'?-.011:.0085)+noise;
}
const expectedMarket=g=>g.world?g.world.change:g.phase==='Downturn'?-.011:.0085;
function storm(g){
 if(g.world)return g.world.storm||null;
 if(roll(g,4)>=.055)return null;
 const region=floor(roll(g,5)*Nation.regions.length);
 return {region,size:.9+roll(g,6)*2.6};
}
// Applications the bank can decide in one month, and where that capacity comes from.
function decisions(g,b,p={},staff=null){
 const c=centers(b,p),q=config(b,p,'cards');
 const people48=staff??grow(book(b).staff.analysts,q.analysts),each=level(b,'cards')>=3?520:260;
 const lenders=root.Econ.control(b,p).lending||0,tools=1+b.digital/200;
 const rows=[['Underwriters',people48*each],['Lending bankers',lenders*55],['Processing centers',c.processing*1400],['Payments centers',c.payments*700],['Automatic decisions',b.digital*3]];
 if(g.world)rows.push(['Card specialists',Services49.staff(b,p,'cards')*350]);
 return {rows:rows.map(([n,v])=>[n,round(v*(n==='Automatic decisions'?1:tools))]),total:round(sum(rows,([n,v])=>v*(n==='Automatic decisions'?1:tools)))};
}
// Card debt owed by this district's share of the bank's own customers.
function homeDebt(g,b,d){
 const c=book(b).cards;
 return c.accounts?round((c.held+c.trust)*c.home/c.accounts*(d.households[b.id]||0)/max(1,customers(g,b))):0;
}
const cardPartners=(g,b)=>Nation.contracts(g,b,'card');
// Applications one brand brings each month, before your offer changes them.
function brandApplications(v,q){
 const r=Nation.regions[v.brand],pop=sum(r.states,s=>people[s.id]);
 return round(pop*34*r.card/100*(v.tier==='priority'?1.25:1)*(q.tier==='super'?.7:1));
}
const partnerApplications=(g,b,q)=>sum(cardPartners(g,b),v=>brandApplications(v,q));
// Branch customers live in the home states. Everyone else is spread over the
// states where the bank takes applications.
function cardholders(g,b){
 const c=b.private?.scale?book(b).cards:{accounts:0,home:0},q=Nation.config(b),own=[...new Set(Nation.local(g.opts).map(x=>x.state))];
 const all=q.reach==='nation'?Nation.states.map(s=>s.id):q.reach==='region'?Nation.states.filter(s=>s.region===q.region).map(s=>s.id):own;
 const rows=Nation.states.map(()=>0),home=min(c.home,c.accounts);
 for(const [n,ids] of [[home,own],[c.accounts-home,all]]){
   const total=sum(ids,i=>people[i]);let run=0,done=0;
   for(const i of ids){run+=people[i];const end=round(n*run/total);rows[i]+=end-done;done=end}
 }
 return rows;
}

// Purchases on accounts open at the start of the month. New cards start
// spending next month. Brand deals lift spending by branch customers only.
function cardStatement(g,b,p={}){
 const q=config(b,p,'cards'),t=tiers[q.tier],c=book(b).cards,o=root.Products.options(b,p),program=o.cards,own=program==='issued';
 const home=c.accounts?min(1,c.home/c.accounts):0,lift=root.Affiliates46.lift(g,b,'cashback');
 const base=(g.world?g.world.confidence/100:1)*c.accounts*t.spend*(q.business?1.22:1)*clamp(1+(q.rewards-100)*.001,.9,1.15);
 const purchases=program==='off'?0:round(base*(1+home*((1+lift)*(o.retail==='rewards'?1.08:1)-1))),reversed=round(purchases*.008),cleared=purchases-reversed;
 const fee=own?min(Government47.rule(g,'US').interchange,180)/10000:.0055,reward=own?q.rewards/10000:0;
 const row={accounts:c.accounts,purchases,reversed,cleared,fee,reward,fees:round(cleared*fee),accountFees:0,rewards:round(cleared*reward),credit:0,financed:0,declined:0,support:0};
 return {month:g.month,program,lineup:{cashback:row},awayShare:1-home,purchases,reversed,cleared,fees:row.fees,accountFees:0,rewards:row.rewards,
   opening:c.held+c.trust,closing:c.held+c.trust,interest:0,loss:0,costs:row.rewards,net:row.fees-row.rewards};
}
// The settled statement once this month has cleared, and an estimate before that.
function issuer(g,b,p={}){
 const done=b.products?.statement;
 if(done?.month===g.month&&done.affiliate)return done;
 const r=cardStatement(g,b,p);root.Affiliates46.estimate(g,b,r);return r;
}
function cards(g,b,p,x,room){
 const q=config(b,p,'cards'),t=tiers[q.tier],l=lines[q.line],c=x.cards,program=root.Products.options(b,p).cards;
 const off=program==='off',own=program==='issued',shut=off||!q.open,s=issuer(g,b,p);
 const share=reach(g,b,p),pool=US.cardDebt*share*.16,now=c.held+c.trust,mine=customers(g,b);
 const taken=(now+rivalsIn(g,b,'cards')*share*.5)/pool,space=clamp(1-taken,0,1);
 const draw=quality(b)*clamp(1+(q.rewards-100)*.0024,.7,1.4)*clamp(1-q.apr*.07,.5,1.35)*clamp(1-q.fee*(q.tier==='super'?.004:.0085),.15,1)*l.draw*(q.transfer?1.28:1)*(q.business?1.08:1);
 const market48=share*150e6,spend=shut?0:q.marketing,spread=1/(1+spend/market48);
 const fromAds=round(spend/t.cpa*draw*space*spread);
 const fromPartners=shut?0:round((partnerApplications(g,b,q)+(g.world?Partners49.requests(g,b):0))*draw*space);
 // Bank customers apply without advertising until most of them hold the card.
 const fromOwn=shut?0:round((mine*.12+(g.world?Links49.leads(g,b,x).cards:0))*draw*space*clamp(1-c.home/max(1,mine*.55),0,1)*(1+.05*min(6,b.private.localRewards||0)));
 const applied=fromAds+fromPartners+fromOwn,capacity=decisions(g,b,p,x.staff.analysts),decided=min(applied,capacity.total);
 let opened=round(decided*t.approve),openedHome=min(opened,round(min(fromOwn,decided)*t.approve));
 const leave=min(.2,.0105+(q.rewards<75?.003:0)+q.fee*.00006+max(0,q.apr)*.0012+(b.rep<50?.004:0)+(off?.07:0));
 const left=min(c.accounts,ceil(c.accounts*leave));
 const each=own?t.bal*l.bal*(q.business?1.1:1)*clamp(1-q.apr*.02,.85,1.1):0;
 const factor=loss(g,b,p)*(1-.1*min(2,level(b,'cards')));
 const lossRate=t.loss*l.loss*factor*(g.world?Services49.protection(b,p,'cards'):1)/12*clamp(1+q.apr*.03,.9,1.25);
 const lost=round(now*lossRate),runoff=own?(c.accounts?round((now-lost)*left/c.accounts):0):round((now-lost)*.09);
 const kept=now-lost-runoff,need=max(0,(c.accounts-left)*each-kept);
 const limited=[];
 if(applied>capacity.total)limited.push('underwriting');
 let fresh=round(need*.1+opened*each*.38),moved=q.transfer&&own&&!shut?round(opened*each*.55):0;
 const wanted=kept+fresh+moved,cap=max(kept,q.cap);
 // Investors only buy from an established, healthy pool. The first balances stay with the bank.
 const canSell=wanted>=1000000&&!c.closed,goal=canSell?max(round(wanted*q.hold/100),min(wanted,1500000)):wanted;
 const mostHeld=max(0,c.held+room),least=canSell?.05:1;
 const ceiling=floor(mostHeld/least);
 let next=min(wanted,max(kept,min(cap,ceiling)));
 if(next<wanted){
   limited.push(cap<=ceiling?'card limit':'cash or capital');
   const scale=max(0,next-kept)/max(1,fresh+moved);
   fresh=round(fresh*scale);moved=round(moved*scale);opened=round(opened*min(1,scale));openedHome=min(opened,round(openedHome*min(1,scale)));next=kept+fresh+moved;
 }
 if(space<.12)limited.push('market share');
 if(shut)limited.push('applications paused');
 if(!limited.length)limited.push(spend||fromPartners?'applications':'marketing budget');
 const held=canSell?min(next,max(ceil(next*.05),min(goal,mostHeld))):min(next,max(c.held-lost-runoff,mostHeld));
 const trust=max(0,next-held),promo=max(0,round(c.promo*11/12-lost*c.promo/max(1,now))+moved);
 const fullApr=max(4,root.Econ.control(b,p).loanRate+t.markup+q.apr),apr=min(fullApr,Government47.rule(g,'US').cardrate??99),part=now?c.held/now:1;
 const earning=max(0,now-c.promo)*t.revolve,interest=round(earning*apr/1200);
 const accounts=c.accounts-left+opened,home=min(accounts,max(0,round(c.home-left*(c.accounts?c.home/c.accounts:0))+openedHome));
 const purchases=s.purchases,interchange=s.fees,rewards=s.rewards,transferFees=round(moved*.03),cardFees=own?round(c.accounts*q.fee/12):0;
 const ops=centers(b,p),efficient=clamp(1-.07*(ops.processing+ops.payments)-(accounts>1e6?.12:accounts>1e5?.06:0),.55,1);
 const service=(off?0:own?3700:1300)+round((c.accounts+accounts)/2*(own?2.9:.4)*efficient),sold=c.trust;
 const coupon=g.baseRate+1.1-(level(b,'cards')>=4?.5:0);
 const heldInterest=round(interest*part),soldGross=interest-heldInterest,heldLost=round(lost*part),soldLost=lost-heldLost;
 const excess=soldGross-soldLost-round(sold*coupon/1200),trustIncome=max(0,excess);
 // Every way of winning a customer is paid for here: reach, partners and brand deals.
 const distribution=off?0:reaches[Nation.config(b,p).reach].cost,partners=Nation.partnerCost(g,b),brand=s.affiliate||{sponsor:0,bonus:0,guarantee:0};
 const deals=partners+brand.bonus+brand.guarantee-brand.sponsor,bounty=applied?round(opened*fromPartners/applied*45):0;
 const overhead=spend+rewards+service+bounty+distribution+partners+brand.bonus+brand.guarantee+round(opened*(own?14:5));
 const fees=interchange+transferFees+trustIncome+cardFees+brand.sponsor;
 return {applied,fromAds,fromPartners,fromOwn,capacity,decided,declined:decided-opened,opened,left,accounts,home,held,trust,promo,managed:next,purchases,interchange,rewards,service,bounty,distribution,deals,cardFees,transferFees,marketing:spend,setup:round(opened*(own?14:5)),
   apr,fullApr,lossRate:lossRate*1200,lost,heldLost,heldInterest,trustIncome,excess,coupon,sold,limit:limited,share:next/US.cardDebt,acquire:opened?round((spend+opened*14)/opened):0,canSell,program,
   interest:heldInterest,fees,overhead,losses:heldLost,net:heldInterest+fees-overhead-heldLost,strain:sold&&excess<0?c.strain+1:0};
}
function acquiring(g,b,p,x,room){
 const q=config(b,p,'acquiring'),z=pos[q.pos],d=disputes[q.disputes],team=x.staff.sellers,rows={};
 const held=merchants(x),c=centers(b,p),base=prices[q.price].bp,part=territory(g,q);
 // Merchants in your cities use the same equipment first.
 const capacity=room48(g,b,p).total,inHouse=max(0,capacity-homeMerchants(g,b));
 const near=1+min(.5,b.branches.length*.03+(b.footprint?.length||0)*.02)*({home:1,region:.5,nation:.25})[q.reach];
 const keys=Object.keys(industries),weights=keys.map(k=>industries[k].firms*(q.focus===k?6:1)*(q.focus==='all'||q.focus===k?1:.35));
 const channel=g.world?Partners49.distribution(g,b,p,keys):null;
 const total=sum(weights),power=(g.world?Regions49.lift(g,b,p,q):1)*(team*7+(g.world?Links49.leads(g,b,x).shops+channel.leads:0))*quality(b)*z.draw*(level(b,'payments')>=4?1.2:1)*(1+.2*min(3,c.payments))*near;
 let used=0;let count=0,revenue=0,losses=0,volume=0,signed=0,gone=0;
 for(const [i,k] of keys.entries()){
   const s=industries[k],n=x.merchants[k],extra=base+q[k],space=clamp(1-n/(s.firms*part*.12),0,1);used+=(1-space)*weights[i]/total;
   const add=round((power*weights[i]/total+(channel?.extra[i]||0))*clamp(1-extra*.018,.25,1.5)*space)+(channel?.purchased[i]||0);
   const lapse=clamp((.0175+max(-.006,extra*.00032))*z.churn*d.churn*(level(b,'payments')>=3?.8:1)*(b.rep<50?1.2:1)*(held>inHouse*1.5?1.12:1)*(c.payments?.9:1),.004,.08);
   const lose=min(n,ceil(n*(lapse+(g.world?Events49.pressure(b,'merchant')*.5:0)))),next=n-lose+add,avg=(n+next)/2;
   const sales=round(avg*s.volume*(g.world&&Events49.active(g,'pandemic')?(k==='online'?1.5:k==='travel'?.4:.82):1)*(g.world?(g.world.confidence*.65+g.world.trade*.35)/100:g.phase==='Downturn'?.91:1));
   const income=round(sales*(s.spread+extra/10000)+avg*z.fee),hurt=round(sales*s.loss*d.loss*(level(b,'payments')>=2?.65:1)*(g.world?1+.3*World49.slump(g.world):g.phase==='Downturn'?1.3:1));
   rows[k]={count:next,added:add,left:lose,volume:sales,revenue:income,losses:hurt,lapse,net:0};
   count+=next;revenue+=income;losses+=hurt;volume+=sales;signed+=add;gone+=lose;
 }
 const own=min(count,inHouse),out=count-own,cheap=level(b,'payments')>=1?.75:1;
 const processing=round((own*11+out*29)*cheap),equipment=round(count*z.cost+count*d.cost);
 for(const k of keys){const r=rows[k];r.net=r.revenue-r.losses-round((processing+equipment)*r.count/max(1,count))}
 const target=q.advances?round(count*2600):0,lossAdv=round(x.advances*.0042*loss(g,b,p)),kept=x.advances-lossAdv-round(x.advances*.13);
 const advances=max(0,kept+clamp(target-kept,0,max(0,room+x.advances-kept))),interest=round(x.advances*.0155);
 const distribution=team?reaches[q.reach].cost:0,overhead=processing+equipment+losses+distribution+(channel?.cost||0);
 const limit=!team?'no sellers':used>.7?'market share':x.staff.sellers<q.sellers?'hiring':'team size';
 return {rows,...(channel?{channelCost:channel.cost,bought:sum(channel.purchased)}:{}),merchants:Object.fromEntries(keys.map(k=>[k,rows[k].count])),count,signed,left:gone,volume,revenue,processing,equipment,merchantLosses:losses,inHouse,capacity,outside:out,advances,distribution,
   limit:[limit],interest,fees:revenue,overhead,losses:lossAdv,net:revenue+interest-overhead-lossAdv};
}
function business(g,b,p,x,room){
 const q=config(b,p,'business'),o=offers[q.offer],s=standards[q.standards],team=x.staff.bankers,f=x.firms,com=config(b,p,'community');
 const space=clamp(1-(f.count+rivalsIn(g,b,'firms')*.5)/(US.firms*.1),0,1),near=1+min(.5,(b.footprint?.length||0)*.02+b.branches.length*.03);
 const added=round((g.world?Regions49.lift(g,b,p,{reach:'nation'}):1)*(team*11.5+(g.world?Links49.leads(g,b,x).business:0))*quality(b)*near*s.draw*clamp(1-q.rate*.07,.6,1.2)*(level(b,'business')>=1?1.2:1)*space);
 const rate=root.Econ.control(b,p).depositRate;
 const lapse=clamp((.0125+max(0,g.baseRate-2.25-rate)*.0018+(b.rep<55?.003:0))*(level(b,'business')>=4?.8:1)*(team?f.count>team*420?1.5:1:2),.004,.06);
 const left=min(f.count,ceil(f.count*(lapse+(g.world?Events49.pressure(b,'firm'):0)))),count=f.count-left+added;
 const wantDeposits=count*19500*o.dep*clamp(1+(rate-2)*.1,.75,1.2)*(g.world?Links49.savings(g,b,rate)*g.world.jobs/100:g.phase==='Downturn'?.93:1);
 const moved=round((g.world?1+(b.private.world.flight||0)/100-Events49.pressure(b,'firm'):1)*(f.deposits+(wantDeposits-f.deposits)*.14-(f.count?f.deposits*left/f.count*.5:0)));
 const lossRate=.021*s.loss*loss(g,b,p)*(g.world?Services49.protection(b,p,'business'):1)*(1-(level(b,'business')>=2?.2:0))*(q.guarantee?.45:1)*(1+com.lending*.004)/12;
 const lost=round(f.loans*lossRate),paid=round(f.loans*.027),kept=f.loans-lost-paid;
 const wantLoans=count*17500*o.loan*(q.guarantee?1.15:1)*clamp(1-q.rate*.05,.7,1.15);
 const fresh=round(clamp((wantLoans-kept)*.16,0,max(0,room+f.loans-kept))),want=round(max(0,(wantLoans-kept)*.16));
 const coupon=max(3,root.Econ.control(b,p).loanRate+1.6+q.rate-(q.guarantee?.9:0)),interest=round(f.loans*coupon/1200);
 const fees=round((f.count+count)/2*24*o.fee*(level(b,'business')>=3?1.4:1)),overhead=round((f.count+count)/2*11)+round(com.lending*fresh*.0001)+(q.guarantee?round(f.loans*.0004):0);
 const limit=[];if(!team)limit.push('no bankers');else if(fresh<want)limit.push('cash or capital');else if(f.count>team*420)limit.push('bankers are overloaded');else limit.push(team<q.bankers?'hiring':'team size');
 return {count,added,left,deposits:moved,loans:kept+fresh,fresh,lost,paid,coupon,lossRate:lossRate*1200,community:round(fresh*com.lending/100),limit,
   share:count/US.firms,interest,fees,overhead,losses:lost,net:interest+fees-overhead-lost,funding:round(f.deposits*rate/1200)};
}
// Branch bankers and wealth centers serve clients too. Three bankers staff a
// center. Premium identity and wealth research lift everything a branch does here.
function desk(b,p={}){
 const level=Object.fromEntries(root.Works.sites(b,p).map(s=>[s.id,s.level])),sites=root.People.coverage(b,p).filter(s=>s.type==='private');
 const lift=root.Strategy.effects(b,p).wealth||1,manned=sum(sites,s=>min(1,s.staff.length/root.Works.projects.private.bankers)*(level[s.id]===2?1.6:1));
 return {centers:sites.length,manned,lift,capacity:round(root.Products.wealthCapacity(b,p)*3+manned*centerServes*lift),finds:round(manned*centerFinds*lift)};
}
const centerServes=27e6,centerFinds=12e6;
function wealth(g,b,p,x,actual){
 const mandates=g.world?sum(b.private.world.advisory.mandates,m=>m.assets):0;
 const q=config(b,p,'wealth'),k=portfolios[q.portfolio],aim=goals[q.goal],team=x.staff.advisers,a=x.wealth.assets-mandates,mix=mandates?{...x.wealth.mix,trusts:x.wealth.mix.trusts-mandates}:x.wealth.mix,plans=x.plans;
 const personal=sum(g.districts,d=>(d.deposits[b.id]||0))+(b.private.nation?Nation.balance(b):0)+deposits(b);
 const owned=(personal*(g.world?1.05*clamp(1+(.066*(root.Econ.control(b,p).depositRate-Links49.market(g))),.7,1.26):.85)+(g.world?Links49.leads(g,b,x).wealth:0))*clamp(.55+b.rep/150,.6,1.2),each=g.world?(level(b,'wealth')>=1?98e6:82e6):level(b,'wealth')>=1?69e6:55e6,branch=desk(b,p);
 const found=round(team*9e6*quality(b)*(g.world?Regions49.lift(g,b,p,{reach:'nation'}):1)),potential=round(owned+branch.finds)+found,capacity=team*each+branch.capacity,mine=a-mix.workplace;
 const space=max(0,min(potential-mine,capacity-a));
 const fit=aim.best===q.portfolio?1:.86,price=clamp(1-(q.fee-85)*.006,.55,1.3);
 const keys=Object.keys(clients),open=keys.filter(c=>q[c]),weight=c=>clients[c].share*(c==='owners'?1+min(1,x.firms.count/(g.world?800:3000)):1),all=sum(keys,weight);
 // Advisers work where there is room, so a full group never wastes their time.
 const room=Object.fromEntries(open.map(c=>[c,max(0,potential*weight(c)/all-mix[c])])),free=sum(Object.values(room));
 const power=(team*(g.world?4.4e6:2.6e6)*quality(b)*(level(b,'wealth')>=3?1.3:1)+branch.capacity*.04)*price*k.draw*fit*(.85+.05*max(0,open.length-1)),want=min(power,space*(g.world?.31:.2),free*(g.world?.35:.25));
 const move=(actual?market(g):expectedMarket(g))*k.beta;
 const unhappy=(g.world?Events49.pressure(b,'wealth')*.45:0)+clamp(.0055+max(0,q.fee-85)*.00006+(fit<1?.0025:0)+max(0,-x.wealth.gain)*.05+(a>capacity?.012:0),.002,.05)*(level(b,'wealth')>=2?.8:1)/aim.keep;
 const rows={},extra=level(b,'wealth')>=4?6:0;
 let gathered=0,out=0,returns=0,next=0,billed=0;
 const row=(c,n,add,lose,fee)=>{
   const gain=round(n*move),count=max(0,n+add+gain-lose);
   rows[c]={assets:count,added:add,left:lose,returns:gain,fee:q.fee+fee+extra};
   gathered+=add;out+=lose;returns+=gain;next+=count;billed+=(n+count)/2*(q.fee+fee+extra);
 };
 for(const c of keys)row(c,mix[c],free&&q[c]?round(want*room[c]/free*(g.world?1+(b.private.world.flight||0)/100:1)):0,min(mix[c],round(mix[c]*unhappy*clients[c].leave)),clients[c].fee);
 // Workers' savings move only when a company pays in, joins or leaves.
 row('workplace',mix.workplace,plans.money+plans.joined,min(mix.workplace,plans.leaving),planFee);
 const clientFees=round(billed/120000),fees=clientFees+plans.admin,overhead=round((a+next)/2*9/120000);
 const limit=[!open.length&&!q.plans?'no clients sought':a>=capacity*.97?'adviser capacity':!team?'no advisers':mine>=potential*.8&&capacity>a*2?'idle advisers':mine>=potential*.9?'client pool':team<q.advisers?'hiring':'team size'];
 return {assets:next,mix:Object.fromEntries(Object.keys(rows).map(c=>[c,rows[c].assets])),rows,plans,gathered,returns,move,out,capacity,potential,owned:round(owned),found,branch,fit:fit===1,clientFees,fees,overhead,interest:0,losses:0,net:fees-overhead,limit,
   gain:round((x.wealth.gain*.75+move*.25)*1e5)/1e5};
}
// A company plan pays $60 a month and $3 a worker. Each worker saves $24 a month
// and brings about $8,000 from an earlier plan. A bank runs six plans, three more
// for each staffed wealth center and six for each adviser.
const planAdmin=c=>60+3*c.employees,workerSaves=24,workerBrings=8000;
const planRoom=(b,p={})=>({places:6+floor(3*desk(b,p).manned)+6*book(b).staff.advisers,pace:1+2*book(b).staff.advisers});
function companyPlans(g,banks,ctx,debit){
 const {openForBusiness}=root.Groups44,signed={};
 for(const c of g.companies){const r=c.register.retirement;if(r)signed[r.bank]=(signed[r.bank]||0)+(r.workers||c.employees)}
 const desks=new Map(banks.map(b=>[b.id,{b,q:config(b,{},'wealth'),team:book(b).staff.advisers,...planRoom(b),m:book(b).plans=noPlans()}]));
 const cost=c=>c.employees*workerSaves+planAdmin(c),canPay=c=>c.employees>0&&c.cash-c.employees*4300>=cost(c);
 function leave(c){
   const r=c.register.retirement,v=desks.get(r?.bank);
   if(v){v.m.lost++;v.m.leaving+=round(book(v.b).wealth.mix.workplace*(r.workers||c.employees)/max(1,signed[r.bank]))}
   delete c.register.retirement;
 }
 function serve(v,c){
   v.m.count++;v.m.workers+=c.employees;
   if(c.register.retirement.due===g.month+1)v.m.next++;
   if(canPay(c)&&debit(g,c,cost(c))){v.m.money+=c.employees*workerSaves;v.m.admin+=planAdmin(c)}
 }
 const review=[];
 // Plans in force come first, so a new client never takes a place already promised.
 for(const c of g.companies){
   const r=c.register.retirement;
   if(!openForBusiness(g,c)){if(r)leave(c);continue}
   if(r&&desks.has(r.bank)&&r.due>g.month)serve(desks.get(r.bank),c);else review.push(c);
 }
 for(const c of review){
   const r=c.register.retirement,own=desks.get(r?.bank);
   const score=v=>v.b.rep/5+(v.b.id===c.payroll?10:0)+(root.Works.hasFrontOffice(v.b,c.district)?6:0)+(v===own?4:0)+min(6,v.team)-(v.q.fee-85)/5-v.m.count/(1+v.team);
   const v=!canPay(c)?null:[...desks.values()].filter(v=>v.q.plans&&!v.b.distress&&v.m.count<v.places&&(v===own||v.m.won<v.pace)).sort((x,y)=>score(y)-score(x)||x.b.id.localeCompare(y.b.id))[0];
   if(r&&v!==own)leave(c);
   if(!v){delete c.register.retirement;continue}
   if(v!==own){v.m.won++;v.m.joined+=c.employees*workerBrings}
   c.register.retirement={bank:v.b.id,due:g.month+6,workers:c.employees};serve(v,c);
 }
 for(const {b,m} of desks.values())if(m.won||m.lost)ctx.log('Company retirement plans · '+[m.won&&m.won+' won',m.lost&&m.lost+' lost'].filter(Boolean).join(', ')+'. You run '+m.count+'.',b.id,'board');
}
const plansOf=(g,b)=>g.companies.filter(c=>c.status!=='Closed'&&c.register?.retirement?.bank===b.id).sort((x,y)=>x.register.retirement.due-y.register.retirement.due);
// Each agent looks after six company policies, and can sign or renew two a month.
// An ordinary claim is a quarter of the cover. Riskier companies claim more often.
const perAgent=6,signPace=2,claimSize=.25,claimOdds=c=>clamp(.16+c.risk*.0035,.16,.5);
// Policies one line can reach where the agents sell, at a tenth of the market.
const market48={auto:230e6,home:88e6,life:140e6,business:33e6,workers:6e6,cyber:12e6};
// A storm reaches the whole country's book in part, and a local book in full.
function struck(g,q,event){
 if(!event||q.reach==='nation')return event?1:0;
 const at=q.reach==='region'?[q.region]:[...new Set(Nation.local(g.opts).map(c=>Nation.states[c.state].region))];
 return at.includes(event.region)?min(3,Nation.regions.length/at.length):0;
}
function insurance(g,b,p,x,actual){
 const q=config(b,p,'insurance'),team=x.staff.producers,keys=Object.keys(cover).filter(k=>q[k]),big=x.major||noMajor(),part=territory(g,q);
 const heavy=k=>k==='business'||k==='workers'?1+min(2,x.firms.count/(g.world?900:3000)):1,mix=sum(keys,k=>cover[k].mix*heavy(k));
 const own=customers(g,b)+x.cards.accounts*.4+x.firms.count,warm=clamp(.75+own/(team*900+4000)*.5,.75,1.35);
 const near=1+min(.4,b.branches.length*.03+(b.footprint?.length||0)*.015)*({home:1,region:.5,nation:0})[q.reach];
 const power=(g.world?Regions49.lift(g,b,p,q):1)*(team*38+(g.world?Links49.leads(g,b,x).cover:0))*quality(b)*warm*near*(1+.05*max(0,keys.length-1))*clamp(1-q.price*.023,.3,1.5)*(level(b,'insurance')>=1?1.25:1);
 const event=actual||g.world?storm(g):null,hits=struck(g,q,event),rows={};
 let premium=big.premium,commission=big.commission,claims=big.claims,stormLoss=0,count=big.count,added=0,left=0,used=0,keptBase=0;
 const equity=max(0,b.equity),inForce=sum(Object.keys(cover),k=>x.policies[k]*cover[k].premium)*(1+q.price/100)+big.premium;
 // Keeping risk needs capital. A small bank keeps only part of a large book.
 const allowed=inForce?clamp(equity*.9/(inForce*12),0,1):1,keep=min(q.keep/100,allowed);
 for(const k of Object.keys(cover)){
   const c=cover[k],n=x.policies[k],space=clamp(1-n/(market48[k]*part*.1),0,1);
   if(q[k]&&mix)used+=(1-space)*c.mix*heavy(k)/mix;
   const add=q[k]&&mix?round(power*c.mix*heavy(k)/mix*space):0,lapse=clamp(c.lapse+q.price*.00028,.003,.05)*(level(b,'insurance')>=3?.8:1),lose=min(n,ceil(n*lapse)),next=n-lose+add,avg=(n+next)/2;
   const written=round(avg*c.premium*(1+q.price/100)),base=avg*c.premium*c.claims*(level(b,'insurance')>=2?.94:1);
   const luck=actual&&!g.world?.88+Nation.seed(g,k.length*7+k.charCodeAt(0),9300+g.month)*.24:1;
   const hit=hits&&c.storm?avg*c.premium*c.storm*event.size*hits*(level(b,'insurance')>=4?.65:1):0;
   const specialist=g.world?Services49.protection(b,p,'adjusters'):1;
   const ordinary=round(base*luck*keep*specialist*(g.world?Services49.protection(b,p,'insurance'):1)),extra=round(hit*keep*(q.reinsure?.25:1)*specialist);
   rows[k]={count:next,added:add,left:lose,premium:written,claims:ordinary+extra};
   premium+=written;keptBase+=written;commission+=round(written*c.commission*(1-keep));claims+=ordinary;stormLoss+=extra;count+=next;added+=add;left+=lose;
 }
 // Company premiums and claims arrive one month after the agents collect them.
 const kept=round(keptBase*keep)+big.kept,admin=round(kept*.08)+round(count*1.6),cover48=q.reinsure?round(keptBase*keep*.055):0;
 const distribution=team?reaches[q.reach].cost:0,fees=commission+kept,overhead=admin+cover48+claims+stormLoss+distribution;
 return {policies:Object.fromEntries(Object.keys(cover).map(k=>[k,rows[k].count])),rows,major:big,count,added,left,premium,commission,kept,claims,stormLoss,event:hits?event:null,admin,distribution,reinsurance:cover48,keep,allowed,
   interest:0,fees,overhead,losses:0,net:fees-overhead,limit:[!team?'no agents':!keys.length&&!q.major?'no policies on sale':used>.7?'market share':team<q.producers?'hiring':'team size']};
}
// Companies buy cover from one bank for each risk. The bank keeps the share of
// risk set in Insurance. Another insurer carries the rest. Money a company pays
// this month is waiting for the bank's next close, so a forecast can count on it.
function companyCover(g,banks,ctx,debit){
 const {loss,payClaim,openForBusiness}=root.Groups44,pool=g.groupMarket,work=g.development?.projects||[];
 const exhausted=new Set((pool.exhausted||[]).filter(id=>work.some(p=>p.id===id&&p.status==='building')));
 const desk=new Map(banks.map(b=>[b.id,{b,q:config(b,{},'insurance'),keep:book(b).last?.insurance.keep||0,places:book(b).staff.producers*perAgent,pace:book(b).staff.producers*signPace,m:book(b).major=noMajor()}]));
 const spare=c=>c.cash-c.employees*4300;
 function collect(v,c,k,q){
   if(spare(c)<q.price||!debit(g,c,q.price))return false;
   const kept=round(q.price*v.keep),commission=round(q.fee*(1-v.keep)),row=v.m.lines[k];
   pool.paid+=q.price-kept-commission;
   v.m.count++;v.m.premium+=q.price;v.m.kept+=kept;v.m.commission+=commission;row.count++;row.premium+=q.price;
   if(q.due===g.month+1)v.m.next++;
   v.m.expected+=round(q.limit*claimSize*claimOdds(c)*v.keep);
   return true;
 }
 for(const [i,c] of g.companies.entries())for(const [k,q] of Object.entries(c.register.cover)){
   const v=desk.get(q.bank),p=q.project&&work.find(x=>x.id===q.project);
   if(!v||q.due<=g.month){delete c.register.cover[k];continue}
   // Ordinary claims leave the limit for a large loss untouched.
   const usual=c.status!=='Closed'&&Nation.seed(g,i*4+majorLines.indexOf(k),9800+g.month)<claimOdds(c)?round(q.limit*claimSize):0;
   if(usual){
     const mine=round(usual*v.keep),other=min(usual-mine,max(0,pool.paid));
     pool.paid-=other;v.m.claims+=mine;v.m.lines[k].claims+=mine;payClaim(g,c,mine+other);
   }
   const claim=loss(g,c,k,q,p);
   if(claim){
     const mine=round(claim*v.keep),other=min(claim-mine,max(0,pool.paid)),paid=mine+other;
     pool.paid-=other;v.m.claims+=mine;v.m.lines[k].claims+=mine;payClaim(g,c,paid);q.remaining-=paid;
     if(q.remaining<=0&&p?.status==='building')exhausted.add(p.id);
     if(paid)ctx.log(c.name+' · '+k+' claim of '+cash(paid)+(mine?'. Your share is '+cash(mine)+'.':' paid by another insurer.'),q.bank,'board');
   }
   if(c.status==='Closed'||q.remaining<=0||(k==='Construction'&&p?.status!=='building')||!collect(v,c,k,q))delete c.register.cover[k];
 }
 pool.exhausted=[...exhausted];
 const quotes=[];
 for(const [i,c] of g.companies.entries())if(openForBusiness(g,c))for(const k of majorLines){
   if(c.register.cover[k])continue;
   const p=k==='Construction'?work.find(x=>x.company===c.id&&x.status==='building'):null;
   if(k==='Construction'&&(!p||exhausted.has(p.id)))continue;
   const base=root.Industry.commission(c,k);
   if(!base)continue;
   for(const v of desk.values()){
     // A higher price costs you companies. At +30% half of them look elsewhere.
     if(!v.q.major||!v.pace||v.m.count>=v.places||v.q.price>0&&Nation.seed(g,i*4+majorLines.indexOf(k),9700+g.month)*60<v.q.price)continue;
     const fee=round(base*(1+v.q.price/100)),price=3*fee;
     if(spare(c)<price)continue;
     quotes.push({v,c,k,p,fee,price,limit:20*base,score:(root.Works.hasFrontOffice(v.b,c.district)?8:0)+Number(c.deposit===v.b.id)*5+Number(k==='Benefits'&&c.payroll===v.b.id)*5+v.b.rep/6-v.q.price*.5});
   }
 }
 quotes.sort((x,y)=>y.score-x.score||y.fee-x.fee||x.v.b.id.localeCompare(y.v.b.id)||x.c.id.localeCompare(y.c.id)||x.k.localeCompare(y.k));
 for(const {v,c,k,p,fee,price,limit} of quotes){
   if(v.m.count>=v.places||v.m.signed>=v.pace||c.register.cover[k])continue;
   const q={bank:v.b.id,due:g.month+6,price,fee,limit,remaining:limit,jobs:c.employees,...(p?{project:p.id}:{})};
   if(collect(v,c,k,q)){c.register.cover[k]=q;v.m.signed++}
 }
 for(const {b,m} of desk.values())if(b.publicScale)b.publicScale.policies=policies(book(b))+m.count;
}
// For an outlook only. Future company commissions are paid a month after
// writing cover. Carry known policies, replace one-off claims with expected
// claims and estimate new work from public vacancies and this desk's capacity.
// Never simulate other players' private prices or draw future claim outcomes.
function projectCover(g,b,downside=false){
 if(!g.world||!g.opts.groups)return;
 const x=book(b),q=config(b,{},'insurance'),agents=x.staff.producers,keep=x.last.insurance.keep;
 if(!agents&&!x.major?.count)return;
 const m=x.major=noMajor(),quotes=[],room=new Map(),work=g.development?.projects||[];
 function post(c,k,v,ongoing){
   const spare=room.get(c);
   if(v.price>spare)return false;
   room.set(c,spare-v.price);
   m.count++;m.premium+=v.price;m.kept+=round(v.price*keep);
   m.commission+=round(v.fee*(1-keep));
   if(v.due===g.month+1)m.next++;
   const expected=round(v.limit*claimSize*claimOdds(c)*keep);
   m.expected+=expected;
   if(ongoing)m.claims+=expected;
   m.lines[k].count++;m.lines[k].premium+=v.price;
   return true;
 }
 for(const c of g.companies){
   if(!root.Groups44.openForBusiness(g,c)||!c.register?.cover)continue;
   room.set(c,c.cash-c.employees*4300);
   for(const k of majorLines){
     const current=c.register.cover[k];
     // An incumbent at another bank is assumed to renew. A masked policy
     // reveals its owner and due date only.
     if(current&&current.bank!==b.id)continue;
     const project=k==='Construction'?work.find(v=>v.company===c.id&&v.status==='building'):null;
     if(k==='Construction'&&!project)continue;
     if(current&&current.due>g.month){post(c,k,current,true);continue}
     if(!q.major||!agents||downside&&!current)continue;
     const base=root.Industry.commission(c,k),fee=round(base*(1+q.price/100));
     if(!base||room.get(c)<fee*3)continue;
     const score=(root.Works.hasFrontOffice(b,c.district)?8:0)+Number(c.deposit===b.id)*5+Number(k==='Benefits'&&c.payroll===b.id)*5;
     quotes.push({c,k,score,fee,price:fee*3,limit:20*base,due:g.month+6});
   }
 }
 const pace=round(agents*signPace*clamp(1-q.price/60,0,1));
 quotes.sort((a,z)=>z.score-a.score||z.fee-a.fee||a.c.id.localeCompare(z.c.id)||a.k.localeCompare(z.k));
 for(const v of quotes){
   if(m.signed>=pace||m.count>=agents*perAgent)break;
   const {c,k,fee,price,limit,due}=v;
   if(!post(c,k,v,false))continue;
   c.register.cover[k]={bank:b.id,fee,price,limit,due};m.signed++;
 }
}
const companyPolicies=(g,b)=>g.companies.flatMap(c=>c.status==='Closed'?[]:Object.entries(c.register?.cover||{}).filter(([,q])=>q.bank===b.id).map(([k,q])=>({c,k,q}))).sort((x,y)=>x.q.due-y.q.due);
// The national plan for one month. actual=true adds this month's market and storm draws.
function month(g,b,p={},room={cash:0,capital:0},actual=false){
 const old=book(b),x={...old,staff:{}};
 let hired=0;
 for(const [s,k] of Object.entries(teamOf)){x.staff[k]=grow(old.staff[k],config(b,p,s)[k]);hired+=max(0,x.staff[k]-old.staff[k])}
 let left=max(0,floor(min(room.cash,room.capital)*.92));
 const firms=business(g,b,p,x,left);left=max(0,left-max(0,firms.loans-old.firms.loans));
 const shops=acquiring(g,b,p,x,left);left=max(0,left-max(0,shops.advances-old.advances));
 const card=cards(g,b,p,x,left),money=wealth(g,b,p,x,actual),risk=insurance(g,b,p,x,actual);
 const wages=Object.fromEntries(Object.entries(x.staff).map(([k,n])=>[k,n*pay[k]])),hiring=hired*3500;
 const lab=research(g,b,p,old),rows={cards:card,acquiring:shops,business:firms,wealth:money,insurance:risk};
 for(const [s,r] of Object.entries(rows)){r.team=x.staff[teamOf[s]];r.wages=wages[teamOf[s]];r.net-=r.wages}
 const total={interest:0,fees:0,overhead:sum(Object.values(wages))+hiring+lab.cost,losses:0};
 for(const r of Object.values(rows))for(const k of Object.keys(total))total[k]+=r[k];
 const policy=root.Policy48.month(g,b,p);total.overhead+=policy.overhead;
 const connected=g.world?World49.quote(g,b,p,rows,left-max(0,card.held-old.cards.held),actual):null;
 if(connected)for(const k of Object.keys(total))total[k]+=connected.totals[k];
 return {month:g.month,...rows,...(connected?{connected}:{}),policy,staff:x.staff,wages,hiring,lab,total,net:total.interest+total.fees-total.overhead-total.losses,
   deposits:firms.deposits-old.firms.deposits+(connected?.totals.deposits||0),loans:card.held+firms.loans+shops.advances-loans(b)+(b.private.world?.loans||0)+(connected?.totals.loans||0)-(connected?.book.services?.sold||0),room:{...room}};
}
function research(g,b,p,x){
 const want=config(b,p,'research').line,active=x.lab;
 if(active){const n=labMonths[active.level-1];return {...active,cost:round(labCost[active.level-1]/n),left:active.left-1,done:active.left<=1}}
 if(want==='none'||level(b,want)>=4)return {cost:0};
 const next=level(b,want)+1,n=labMonths[next-1];
 return {line:want,level:next,left:n-1,cost:round(labCost[next-1]/n),done:n<=1};
}
function prepare(g,b,p){
 if(!on(g))return;
 const x=b.private.scale;
 for(const s of sections)x.settings[s]=config(b,p,s);
}
function commit(g,b,r,ctx){
 const x=book(b),s=b.private.scale;
 x.staff=r.staff;
 const was=x.cards;
 x.cards={accounts:r.cards.accounts,home:r.cards.home,held:r.cards.held,trust:r.cards.trust,promo:min(r.cards.promo,r.cards.managed),strain:r.cards.strain,closed:max(0,was.closed-1)};
 if(x.cards.strain>=3&&!x.cards.closed){x.cards.closed=6;x.cards.strain=0;ctx.log('Card investors stopped buying new balances for 6 months. Losses are higher than the trust can cover.',b.id,'risk')}
 x.merchants=r.acquiring.merchants;x.advances=r.acquiring.advances;
 x.firms={count:r.business.count,deposits:r.business.deposits,loans:r.business.loans};
 x.wealth={assets:r.wealth.assets,gain:r.wealth.gain,mix:r.wealth.mix};x.policies=r.insurance.policies;
 if(r.lab.line){
   x.lab=r.lab.done?null:{line:r.lab.line,level:r.lab.level,left:r.lab.left};
   if(r.lab.done){
     x.labs[r.lab.line]=r.lab.level;
     ctx.log('National research finished · '+labs[r.lab.line].levels[r.lab.level-1].join('. '),b.id,'deal');
     if(r.lab.level>=4&&s.settings.research.line===r.lab.line)s.settings.research={line:'none'};
   }
 }
 if(r.insurance.event&&r.insurance.stormLoss)ctx.log('A storm hit the '+Nation.regions[r.insurance.event.region].name+'. Your insurance claims rose by '+cash(r.insurance.stormLoss)+'.',b.id,'risk');
 const {capacity,...card}=r.cards;
 const {check,...rule}=r.policy;
 x.last={...r,policy:rule,cards:{...card,capacity:capacity.total}};
 if(g.world)delete x.last.connected; // The detailed breakdown lives under private.world.last.
 x.history.push([r.month,r.cards.managed,r.acquiring.count,r.business.count,r.wealth.assets,r.insurance.count,r.net]);
 if(x.history.length>60)x.history.shift();
 // Rivals and the league table see only the public size of each division.
 root.Policy48.settle(g,b,r.policy,ctx);
 if(g.world)World49.commit(g,b,r,ctx);
 b.publicScale={cards:r.cards.managed,sellers:r.acquiring.count,merchants:r.acquiring.count+homeMerchants(g,b),firms:r.business.count,assets:r.wealth.assets,policies:r.insurance.count};
 if(r.net||r.loans||r.deposits)ctx.log('Divisions · '+(r.net<0?'−':'+')+cash(Math.abs(r.net))+' this month. Cards '+cash(r.cards.managed)+', small firms '+r.business.count.toLocaleString('en-US')+', wealth '+cash(r.wealth.assets)+'.',b.id,'receipt');
}
function post(g,b,room,ctx,actual=true){
 if(!on(g))return null;
 const r=month(g,b,{},room,actual);
 for(const k of ['interest','fees','overhead','losses'])b.income[k]+=r.total[k];
 commit(g,b,r,ctx);
 // A forecast knows the claims already filed. Later months use the usual rate.
 if(!actual){const m=book(b).major;book(b).major={...m,claims:m.expected};Object.assign(book(b).plans={...book(b).plans},{won:0,lost:0,joined:0,leaving:0})}
 return r;
}
// Every bank is priced on the same opening market before any result posts.
function settle(g,banks,room,ctx){
 const rows=banks.map(b=>[b,month(g,b,{},room(b),true)]);
 for(const [b,r] of rows){for(const k of ['interest','fees','overhead','losses'])b.income[k]+=r.total[k];commit(g,b,r,ctx)}
}
// A whole-bank sale carries every population across.
function transfer(g,a,b){
 if(!on(g)||!book(a)||!book(b))return;
 const x=book(a),y=book(b);
 if(g.world)World49.transfer(g,a,b);
 for(const k of ['accounts','home','held','trust','promo'])y.cards[k]+=x.cards[k];
 for(const k of Object.keys(y.merchants))y.merchants[k]+=x.merchants[k];
 for(const k of Object.keys(y.policies))y.policies[k]+=x.policies[k];
 // Contracts change hands here. Money already collected follows at the next close.
 for(const k of ['count','next','premium','commission','kept','claims','expected'])y.major[k]+=x.major[k];
 for(const k of majorLines)for(const f of ['count','premium','claims'])y.major.lines[k][f]+=x.major.lines[k][f];
 for(const k of ['count','deposits','loans'])y.firms[k]+=x.firms[k];
 y.advances+=x.advances;y.wealth.assets+=x.wealth.assets;
 for(const k of Object.keys(y.wealth.mix))y.wealth.mix[k]+=x.wealth.mix[k];
 for(const k of Object.keys(y.plans))y.plans[k]+=x.plans[k];
 for(const k of Object.keys(y.staff))y.staff[k]+=x.staff[k];
 for(const [s,k] of Object.entries(teamOf)){
   const s2=b.private.scale.settings[s];
   s2[k]=min(20000,max(s2[k],y.staff[k]));
   y.staff[k]=min(20000,y.staff[k]);
 }
 for(const [k,n] of Object.entries(x.labs))y.labs[k]=max(y.labs[k]||0,n);
 a.private.scale={settings:JSON.parse(JSON.stringify(defaults)),book:empty(),one:1,cover:1,advice:1};delete a.publicScale;
}
// Estimated accounts by state for the U.S. map. Home offices pull more locals.
function spread(g,b,n){
 const q=Nation.config(b),near={};
 for(const d of b.footprint||[])near[floor(d/30)]=(near[floor(d/30)]||0)+1;
 const home=new Set(Nation.local(g.opts).map(c=>c.state));
 const w=Nation.states.map(s=>(q.reach==='nation'||q.reach==='region'&&s.region===q.region||home.has(s.id)?people[s.id]:0)*(1+.15*(near[s.id]||0)+(home.has(s.id)?.3:0)));
 return root.Econ.divide(n,w);
}
// Computer banks run the same divisions through the same settings.
const favorites={Digital:['cards','acquiring','insurance'],Commercial:['business','acquiring','wealth'],Premium:['wealth','insurance','cards'],Community:['business','insurance','wealth']};
function ai(g,b,plan){
 if(!on(g)||!book(b))return plan;
 const x=book(b),headroom=b.cash-root.Econ.ratioReserve(b,b.policy),ratio=root.Econ.capital(b),scale={};
 const weak=b.distress||ratio<9.2||headroom<0,index=Number(b.id.slice(1)),all=['cards','acquiring','business','wealth','insurance'];
 const set=(s,k,v)=>{if(config(b,{},s)[k]!==v)(scale[s]??={})[k]=v};
 // New teams run at a loss first. That combined loss stays inside an allowance
 // drawn from profit, or from opening capital for a young bank.
 const losing=x.last?-sum(all,s=>min(0,x.last[s].net)):0,share=({relaxed:.14,standard:.22,expert:.34,legacy:.16})[g.opts.difficulty];
 const allowance=max(max(0,b.profit+losing)*share,max(0,headroom-900000)*(g.opts.difficulty==='standard'?.0035:.0055)),now48=config(b,{},'cards').marketing;
 if(weak||losing>allowance*1.3){
   if(x.last?.cards.net<0)set('cards','marketing',floor(now48*.75/1000)*1000);
   for(const s of Object.keys(teamOf))if(s!=='community'&&s!=='cards'){const k=teamOf[s],n=config(b,{},s)[k];if(n>1&&x.last&&x.last[s]?.net<0)set(s,k,floor(n*.8))}
 }
 // More deposits than the bank has capital to lend belong in securities.
 if(headroom>b.deposits*.08){set('treasury','target',min(60,config(b,{},'treasury').target+5));set('treasury','auto',true)}
 if(!weak&&losing<allowance&&(g.month+index)%(g.opts.difficulty==='relaxed'?3:2)===0){
   const spend=allowance-losing;
   for(const [i,s] of (favorites[b.style]||favorites.Community).entries()){
     const part=spend*[.6,.35,.25][i],k=teamOf[s],now=config(b,{},s)[k],r=x.last?.[s];
     if(ratio<10.5&&s==='business')continue;
     if((s==='acquiring'||s==='insurance')&&r?.limit.includes('market share'))set(s,'reach','nation');
     if(s==='cards'){
       set('cards','marketing',min(500000000,floor((now48+min(part,max(8000,now48*.35)))/1000)*1000));
       if(r&&r.applied>(r.capacity||0))set('cards','analysts',min(20000,now+max(1,ceil((r.applied-r.capacity)/300))));
       if(b.style==='Premium')set('cards','tier','super');
     }else{
       const add=floor(part/pay[k]);
       if(add>0)set(s,k,min(20000,now+min(add,max(1,ceil(now*.3)))));
     }
   }
 }
 const staffing=root.Policy48.coverage(b);
 if(staffing.need>staffing.have)set('community','compliance',min(20000,staffing.need));
 if(!weak)set('community','lending',max(b.style==='Community'?20:10,Government47.rule(g,'US').community||0));
 if(!x.lab&&!weak){
   const line=({Digital:'cards',Commercial:'business',Premium:'wealth',Community:'business'})[b.style]||'cards',n=level(b,line);
   const key=teamOf[line],size=line==='cards'?x.cards.accounts:x.staff[key]*300;
   set('research','line',n<4&&headroom>labCost[n]*3&&size>900*(n+1)?line:'none');
 }
 if(!Object.keys(scale).length)return plan;
 const trial={...plan,scale:{...plan.scale,...scale}};
 return root.Econ.validate(g,b,trial)?plan:trial;
}
root.Scale48={unite,uniteCover,uniteWealth,agencyOrders,firmOrders,clients,desk,companyPlans,planRoom,plansOf,centerServes,centerFinds,workerBrings,companyCover,projectCover,companyPolicies,majorLines,perAgent,signPace,brandApplications,cardholders,homeDebt,tidy,cardStatement,issuer,prices,reaches,room48,centerRuns,homeMerchants,centerNeed,shopPrice,tradeOf,territory,on,cash,people,residents,US,tiers,lines,pos,disputes,industries,offers,standards,portfolios,goals,cover,terms,pay,teamNames,teamOf,labs,labCost,labMonths,schema,defaults,sections,sectionNames,maxCap,
 init,config,book,level,validate,describe,summary,loans,deposits,assets,managed,merchants,policies,reach,customers,centers,quality,decisions,partnerApplications,market,storm,month,prepare,post,settle,transfer,spread,ai,favorites,grow};
})(globalThis);
