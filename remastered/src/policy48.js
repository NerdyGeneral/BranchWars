/* Exams, community lending and lasting government relationships for 4.8.
   All rules are fictional. The planner runs the same exam on today's
   figures, so its preview is close to the final grade. */
(function(root){
'use strict';
const {min,max,round,ceil,floor}=Math;
const clamp=(n,a,b)=>min(b,max(a,n));
const sum=(xs,f=x=>x)=>xs.reduce((n,x)=>n+f(x),0);
const on=g=>g?.opts?.scale===true;
const fresh=()=>({ties:{},exam:null,next:0,discount:0,frozen:0,fines:0,history:[]});
const book=b=>b.private?.scale?(b.private.scale.policy??=fresh()):null;
const peek=b=>b.private?.scale?.policy||fresh();
// Banks are examined once a year, in different months.
const due=(g,b)=>{const i=Number(b.id.slice(1)),first=9+i%4;return g.month<=first?first:first+ceil((g.month-first)/12)*12};
const grades=[
 {at:80,key:'strong',name:'Strong',text:'Deposit insurance costs 30% less for a year. Reputation +1.'},
 {at:60,key:'sound',name:'Sound',text:'No action.'},
 {at:45,key:'weak',name:'Weak',text:'A fine of 0.02% of deposits and card balances.'},
 {at:-1,key:'poor',name:'Poor',text:'A fine of 0.10% of deposits and card balances. New lending limits for 3 months.'}
];
const communityGrades=[[80,'Outstanding'],[60,'Satisfactory'],[40,'Needs work'],[-1,'Poor']];
const size=b=>b.deposits+root.Scale48.managed(b)+round(root.Scale48.assets(b)*.05);
// Work created by every national customer. One person covers this much.
const loads={cards:30000,firms:6000,merchants:9000,policies:60000,assets:600000000};
function workload(b){
 const x=root.Scale48.book(b);if(!x)return 0;
 return (b.private.world?Partners49.customers(b)/4800:0)+x.cards.accounts/loads.cards+x.firms.count/loads.firms+root.Scale48.merchants(x)/loads.merchants+root.Scale48.policies(x)/loads.policies+x.wealth.assets/loads.assets;
}
function coverage(b,p={}){
 const need=workload(b),have=root.Scale48.config(b,p,'community').compliance;
 return {need:ceil(need-.25),have,share:need<.25?1:clamp(have/need,0,1)};
}
function community(g,b,p={}){
 const q=root.Scale48.config(b,p,'community');
 const deposits=sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0)),loans=sum(g.districts,d=>d.loans[b.id]||0)+sum(g.loans,l=>l.bank===b.id?l.principal:0);
 const ratio=deposits?loans/deposits:0,offices=b.branches.length,projects=g.development?g.development.projects.filter(x=>x.financier===b.id).length:0;
 const rows=[
  ['Home loans compared with home deposits',clamp(round(ratio/.65*35),0,35),35,round(ratio*100)+'% · full points at 65%'],
  ['Community lending target',clamp(round(q.lending*1.2),0,30),30,q.lending+'% of new small-business loans · full points at 25%'],
  ['Local offices',min(15,offices*5),15,offices+' of 3'],
  ['City projects financed',min(10,projects*5),10,projects+' of 2'],
  ['Reputation',round(b.rep/10),10,round(b.rep)+' of 100']];
 const score=sum(rows,r=>r[1]);
 return {score,grade:communityGrades.find(r=>score>=r[0])[1],rows};
}
function exam(g,b,p={}){
 const capital=root.Econ.capital(b),team=coverage(b,p),local=community(g,b,p),liquid=b.deposits?(b.cash+b.securities)/b.deposits:1;
 const rows=[
  ['Capital',round(clamp((capital-6)/6,0,1)*30),30,capital.toFixed(1)+'% · full points at 12%'],
  ['Compliance risk',round((100-b.compliance)*.3),30,round(b.compliance)+' of 100 · lower is better'],
  ['Compliance staff',round(team.share*20),20,team.have+' of '+team.need+' needed'],
  ['Cash and securities',round(clamp(liquid/.15,0,1)*10),10,round(liquid*100)+'% of deposits · full points at 15%'],
  ['Community lending',round(local.score/10),10,local.grade+' · '+local.score]];
 if(g.world&&g.opts.scandals&&b.private.world.leadership.cases.length){
   const risk=min(rows[1][1],b.private.world.leadership.cases.length*7);
   rows[1][1]-=risk;rows[1][3]+=' · −'+risk+' for conduct risk';
 }
 const score=sum(rows,r=>r[1]),grade=grades.find(r=>score>=r.at),ties=tie(g,b,'US');
 const rate={weak:.0002,poor:.001}[grade.key]||0,discount=min(.25,ties*.0025),fine=round(size(b)*rate*(1-discount));
 return {score,grade,rows,fine,discount,due:due(g,b),now:due(g,b)===g.month};
}
// Relationships last. They fade 3% a month and grow with filings and contact.
const tie=(g,b,area)=>round((peek(b).ties[area]||0)*10)/10;
const contact=(b,n)=>n?min(6,1.2*Math.log2(1+n/max(1500,size(b)*.00004))):0;
// Lobbying power depends on the money compared with the size of the bank.
const spends=[1000,3000,6000,25000,100000,500000,2500000];
function strength(g,b,spend,area){
 const scale=3500*max(1,Math.pow(size(b)/40000000,.75));
 return round(4+22*(1-Math.exp(-spend/scale))+tie(g,b,area)*.08);
}
// Everything this module adds to one month's income statement.
function month(g,b,p={}){
 const q=root.Scale48.config(b,p,'community'),x=root.Scale48.book(b),law=root.Government47.rule(g,'US'),state=peek(b);
 const check=exam(g,b,p),fine=check.now?check.fine:0;
 const insured=root.Government47.tally(g,b,p).deposit,saving=state.discount>0?round(insured*.3):0;
 const disclosure=x.cards.accounts?round(root.Scale48.cardholders(g,b).reduce((n,v,i)=>n+(v?v*Government47.rule(g,Nation.states[i].code).disclosure:0),0)/100):0;
 const short=max(0,(law.community||0)-q.lending),levy=round(x.firms.loans*short*.0006);
 const relations=q.relations||0;
 return {check,fine,saving,disclosure,levy,short,relations,overhead:fine+disclosure+levy+relations-saving};
}
// National average of the state card-disclosure fees, weighted by residents.
function average(g){
 const P=root.Scale48.people,G=root.Government47;
 return sum(root.Nation.states,s=>G.rule(g,s.code||G.areas[s.id+1]).disclosure*P[s.id])/root.Scale48.residents;
}
function settle(g,b,r,ctx){
 const x=book(b),home=root.Government47.home(g);
 for(const k of Object.keys(x.ties)){x.ties[k]=round(x.ties[k]*.97*100)/100;if(x.ties[k]<.5)delete x.ties[k]}
 if(r.relations)for(const k of ['US',home])x.ties[k]=min(100,round(((x.ties[k]||0)+contact(b,r.relations))*100)/100);
 const filings=b.private.nation?.filings||{};
 for(const [area,f] of Object.entries(filings))if(f.filed===g.month)x.ties[area]=min(100,round(((x.ties[area]||0)+strength(g,b,f.spend,area)*.35)*100)/100);
 if(x.discount)x.discount--;
 const team=coverage(b);
 if(team.share<.5&&team.need>=1&&b.compliance<92){b.compliance=min(92,b.compliance+2);if(g.month%3===0)ctx.log('Compliance staff cover only '+round(team.share*100)+'% of national accounts. Risk rises 2 points a month until you hire.',b.id,'risk')}
 if(!r.check.now)return;
 const e=r.check;
 x.exam={month:g.month,score:e.score,grade:e.grade.key,name:e.grade.name,fine:e.fine,rows:e.rows};
 x.history.push([g.month,e.score,e.grade.key,e.fine]);if(x.history.length>12)x.history.shift();
 x.fines+=e.fine;
 if(e.grade.key==='strong'){x.discount=12;b.rep=min(100,b.rep+1);x.ties.US=min(100,(x.ties.US||0)+4)}
 if(e.grade.key==='poor'){b.controls.restrictions=max(b.controls.restrictions||0,3);b.rep=max(0,b.rep-3)}
 if(e.grade.key==='weak')b.rep=max(0,b.rep-1);
 ctx.log('Yearly exam · '+e.grade.name+' ('+e.score+' of 100). '+(e.fine?'Fine '+root.Scale48.cash(e.fine)+'. ':'')+'Lowest area: '+e.rows.slice().sort((a,z)=>a[1]/a[2]-z[1]/z[2])[0][0].toLowerCase()+'.',b.id,e.fine?'risk':'deal');
}
root.Policy48={on,fresh,peek,book,due,grades,loads,workload,coverage,community,exam,tie,contact,spends,strength,month,average,settle,size};
})(globalThis);
