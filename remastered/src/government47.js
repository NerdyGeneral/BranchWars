/* All rules here are fictional game settings. No real statutes, political
   parties, officeholders or current state compliance rates are represented.
   Bills use the public seed, not the settlement RNG. A campaign contributes
   to a public debate at most once per bank and jurisdiction per quarter. */
(function(root){
'use strict';
const {round,min,max,ceil}=Math;
const states=Atlas47.states;
const areas=['US',...states.map(s=>s.code)];
const byCode=Object.fromEntries(states.map(s=>[s.code,s]));
const isRecord=o=>o&&typeof o==='object'&&!Array.isArray(o);
const federal=['interchange','assessment','capital'],wider=['interchange','cardrate','assessment','community','capital'],state=['supervision','capital','disclosure'];
const name=area=>area==='US'?'Federal':byCode[area]?.name;
const cash=n=>'$'+n.toLocaleString('en-US');
const headings={
 assessment:'Deposit insurance',interchange:'Interchange ceiling',capital:'Expansion capital',supervision:'Branch oversight',disclosure:'Card disclosure',
 cardrate:'Card interest ceiling',community:'Community lending rule'
};
const values={
 assessment:[2,4,7,10],interchange:[125,140,160,180],capital:[8,9,10,11],
 supervision:[90,180,300,450],disclosure:[0,5,10,20],
 cardrate:[18,23,29,36],community:[0,5,10,20]
};
const descriptions={
 assessment:'Annual assessment on opening deposits, paid monthly.',
 interchange:'Maximum interchange on bank-issued purchases. Partner referrals keep their rate.',
 capital:'New branches, purchases and expansions require the higher of the state and federal floors.',
 supervision:'Monthly charge per customer-facing branch. The highest tier adds 6 points of local demand at managed branches.',
 disclosure:'Monthly cost per opening card account. Each 5¢ adds 2% to new signups outside home markets.',
 cardrate:'The highest yearly interest any bank may charge on national cards.',
 community:'Minimum community share of new small-business loans. Each missing point costs 0.06% of small-business loans a month.'
};
const short=(k,n)=>['capital','cardrate','community'].includes(k)?n+'%':k==='supervision'?cash(n):k==='disclosure'?n+'¢':(n/100).toFixed(2)+'%';
const points={1000:6,3000:12,6000:18};
const amounts=Object.keys(points).map(Number);
const vote=g=>ceil(g.month/3)*3;
const laws=g=>g.national.government;
const rule=(g,area)=>laws(g).rules[area];
const home=g=>states[Nation.hometown(g.opts).state].code;
function initialState(i){
 return {supervision:values.supervision[(i*7+Math.floor(i/5))%4],
   capital:values.capital[(i*3+Math.floor(i/4))%4],disclosure:values.disclosure[(i+Math.floor(i/7))%4]};
}
function init(g,b){
 if(!g.national.government){
   const rules={US:{interchange:180,assessment:4,capital:8,...(g.opts.scale?{cardrate:36,community:0}:null)}};
   for(const s of states)rules[s.code]=initialState(s.id);
   g.national.government={rules,pressure:{},last:{}};
 }
 const x=b.private.nation;
 x.filings??={};x.lobbyLimit??=0;
}
const codeOf=i=>states[i].code;
const floor=(g,code)=>max(rule(g,'US').capital,rule(g,code).capital);
const ceiling=g=>rule(g,'US').interchange/10000;
const serviceBoost=(g,i)=>values.supervision.indexOf(rule(g,codeOf(i)).supervision)*2;
const signupBoost=(g,i)=>rule(g,codeOf(i)).disclosure*.004;
const oversight=(g,i)=>rule(g,codeOf(i)).supervision;
function blocked(g,b,code=home(g)){
 if(!g.opts.nation)return '';
 const required=floor(g,code),current=Econ.capital(b);
 if(current>=required)return '';
 const authority=rule(g,'US').capital>=rule(g,code).capital?'Federal':name(code);
 return authority+' expansion rules require '+required+'% capital. Your bank has '+current.toFixed(2)+'%.';
}
// Issuer ceilings use the actual rates on each product. State account fees
// are billed separately, using opening accounts, including partner cards.
function tally(g,b,p={}){
 const at=home(g),accounts=b.products.accounts,local=accounts-Nation.away(b.products);
 const localSites=Works.sites(b,p).filter(Works.customerFacing).length;
 const branchFee=rule(g,at).supervision*localSites;
 let cents=local*rule(g,at).disclosure;
 for(const [id,n] of Object.entries(b.products.away))cents+=n*rule(g,codeOf(+id)).disclosure;
 const disclosures=round(cents/100),deposit=round(b.deposits*rule(g,'US').assessment/120000);
 return {branchFee,disclosures,deposit,total:branchFee+disclosures+deposit};
}
function bill(g,area){
 const i=area==='US'?-1:byCode[area].id;
 const close=vote(g),quarter=close/3-1;
 const k=i<0?g.opts.scale?wider[quarter%5]:federal[quarter%3]:state[(quarter+i)%3];
 const levels=values[k],now=rule(g,area)[k],j=levels.indexOf(now);
 const direction=j===0?1:j===levels.length-1?-1:Nation.seed(g,i+5,7300+close)<.5?-1:1;
 const next=area==='US'&&close===3&&now===180?140:levels[j+direction];
 const base=37+Math.floor(Nation.seed(g,i+3,8500+close)*27);
 const data=laws(g).pressure[area]||{};
 const support=data.support||0,oppose=data.oppose||0;
 const pressure=(data.forPoints||0)-(data.againstPoints||0);
 return {area,close,k,now,next,base,support,oppose,pressure,chance:odds(base+pressure)};
}
const odds=n=>max(5,min(95,n));
// 4.8 power depends on bank size and on lasting relationships.
const force=(g,b,spend,area)=>g?.opts.scale?root.Policy48.strength(g,b,spend,area):points[spend];
const budgets=g=>g.opts.scale?root.Policy48.spends:amounts;
function chance(proposal,filing,g,b){
 return odds(proposal.base+proposal.pressure+(filing?(filing.stance==='support'?1:-1)*force(g,b,filing.spend,proposal.area):0));
}
function accountCount(g,b,area){
 if(g.opts.scale)return root.Scale48.cardholders(g,b)[byCode[area].id];
 return (b.products.away[byCode[area].id]||0)+(home(g)===area?b.products.accounts-Nation.away(b.products):0);
}
function branchCount(g,b,area,p={}){
 let n=home(g)===area?Works.sites(b,p).filter(Works.customerFacing).length:0;
 for(const d of b.footprint)if(Nation.stateFor(d).code===area)n++;
 for(const v of p.network||[])if(['open','acquire','exit'].includes(v.type)&&Nation.stateFor(v.site).code===area)n+=v.type==='exit'?-1:1;
 return n;
}
// The comparison holds volume fixed and never assumes an approval or a vote.
function change(g,b,z,p={}){
 if(z.k==='capital')return null;
 if(z.k==='cardrate'||z.k==='community'){
   const last=b.private.scale?.book.last;if(!last)return 0;
   if(z.k==='community'){const gap=n=>max(0,n-root.Scale48.config(b,p,'community').lending);return round(last.business.loans*(gap(z.now)-gap(z.next))*.0006)}
   const hit=n=>max(0,last.cards.fullApr-n)*last.cards.managed*.55/1200;return round(hit(z.now)-hit(z.next));
 }
 if(z.k==='assessment')return round(b.deposits*z.now/120000)-round(b.deposits*z.next/120000);
 if(z.k==='disclosure')return round(accountCount(g,b,z.area)*(z.now-z.next)/100);
 if(z.k==='supervision')return branchCount(g,b,z.area,p)*(z.now-z.next);
 if(g.opts.scale){const volume=b.private.scale.book.last?.cards.purchases||0;return round(volume*(min(z.next,180)-min(z.now,180))/10000)}
 const r=b.products.statement;
 if(r?.program!=='issued'||!r.lineup)return 0;
 const fees=limit=>Object.entries(r.lineup).reduce((n,[k,row])=>n+round(row.cleared*min(limit/10000,Products.cardOffers[k].fee)),0);
 return fees(z.next)-fees(z.now);
}
const filed=(g,b,area)=>b.private.nation.filings[area]?.vote===vote(g)?b.private.nation.filings[area]:null;
function validate(g,b,p){
 if(p.lobbyLimit===undefined&&p.lobbying===undefined)return '';
 if(!g.opts.nation||!b.private?.nation)return 'Government affairs require a U.S. campaign.';
 if(p.lobbyLimit!==undefined&&![0,...budgets(g)].includes(p.lobbyLimit))return 'Choose a valid lobbying limit.';
 if(p.lobbying===undefined)return '';
 if(!Array.isArray(p.lobbying)||p.lobbying.length>areas.length)return 'Check the lobbying orders.';
 const seen=new Set();
 for(const o of p.lobbying){
   if(!isRecord(o)||Object.keys(o).some(k=>!['area','vote','stance','spend'].includes(k))||
     !areas.includes(o.area)||!['support','oppose'].includes(o.stance)||!budgets(g).includes(o.spend))
     return 'Choose a jurisdiction, a position and a valid lobbying budget.';
   if(o.vote!==vote(g))return 'This proposal is no longer open.';
   if(seen.has(o.area)||filed(g,b,o.area))return 'Only one filing per bank on each proposal.';
   if(b.controls.restrictions||p.aid||b.distress)return 'Lobbying pauses during bank supervision or distress.';
   seen.add(o.area);
 }
 return '';
}
const cost=p=>(p.lobbying||[]).reduce((n,x)=>n+x.spend,0);
function prepare(g,b,p){
 const x=b.private.nation;
 x.lobbyLimit=p.lobbyLimit??x.lobbyLimit;
 x.levies=tally(g,b);
 x.advocacy=cost(p);
 for(const o of p.lobbying||[])x.filings[o.area]={...o,...(g.opts.scale?{filed:g.month}:null)};
}
// A delegated budget covers one filing, only at the vote and only when the
// frozen-volume value of the change in odds over 12 months covers the cost.
function suggestion(g,b,p={},limit=p.lobbyLimit??b.private.nation.lobbyLimit){
 if(!limit||vote(g)!==g.month||p.hold||b.controls.restrictions||b.distress||p.aid)return null;
 let best=null;
 for(const area of areas){
   if(filed(g,b,area)||p.lobbying?.some(x=>x.area===area))continue;
   const z=bill(g,area),delta=change(g,b,z,p);
   if(!delta)continue;
   for(const spend of budgets(g))if(spend<=limit){
     const order={area,vote:z.close,stance:delta>0?'support':'oppose',spend};
     const worth=round(12*delta*(chance(z,order,g,b)-z.chance)/100)-spend;
     if(worth>0&&(!best||worth>best.worth))best={order,worth};
   }
 }
 return best?.order||null;
}
function resolve(g,banks,orders,ctx){
 const law=laws(g),followed=new Set(['US',home(g)]);
 for(const b of banks)for(const o of orders[b.id].lobbying||[]){
   const v=law.pressure[o.area]??={support:0,oppose:0,forPoints:0,againstPoints:0};
   v[o.stance]+=o.spend;
   v[o.stance==='support'?'forPoints':'againstPoints']+=force(g,b,o.spend,o.area);
   b.private.nation.filings[o.area]={...o,...(g.opts.scale?{filed:g.month}:null)};
   if(g.players.some(z=>z.bank===b.id))ctx.log(name(o.area)+' · '+cash(o.spend)+' filed to '+o.stance+' '+headings[bill(g,o.area).k].toLowerCase()+'. Vote M'+o.vote+'.',b.id,'receipt');
 }
 if(vote(g)!==g.month)return;
 for(const player of g.players){
   const b=banks.find(t=>t.id===player.bank);
   if(!b)continue;
   for(const [id,v] of Object.entries(b.private.nation.filings))if(v.vote===g.month)followed.add(id);
 }
 // Resolve all ballots before changing any rule, after every bank has closed.
 const results=areas.map((area,i)=>{
   const v=bill(g,area);
   return {...v,passed:Nation.seed(g,i+32,9600+g.month)*100<v.chance};
 });
 law.last={};law.pressure={};
 for(const v of results){
   const {area,k,passed}=v;
   if(passed)law.rules[area][k]=v.next;
   law.last[area]=v;
   if(followed.has(area)){
     const msg=name(area)+' · '+headings[k]+(passed?' passed. '+short(k,v.now)+' → '+short(k,v.next)+' from M'+(g.month+1)+'.':' failed. '+short(k,v.now)+' remains in force.');
     // Federal and home-state votes are public. Other voting receipts go
     // only to the banks following that bill, avoiding fifty news popups.
     if(area==='US'||area===home(g))ctx.log(msg,null,'market');
     else for(const b of banks)if(b.private.nation.filings[area]?.vote===g.month)ctx.log(msg,b.id,'market');
   }
 }
}
root.Government47={force,budgets,areas,byCode,name,headings,descriptions,points,amounts,values,short,vote,laws,rule,home,initialState,init,floor,
 ceiling,serviceBoost,signupBoost,oversight,blocked,tally,bill,chance,change,branchCount,accountCount,filed,validate,
 cost,prepare,suggestion,resolve};
})(globalThis);
