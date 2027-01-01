/* Physical expansion is gated independently of trading. Existing branches,
   commercial accounts, digital access and loans remain in service. */
(function(root){
'use strict';
const {min,max,floor}=Math;
const districtCosts=[
  // Local construction index, rent index, first expansion month.
  [105,110,1], [120,130,1], [95,100,4],
  [85,80,1], [90,85,7], [100,95,10]
];
const cityOffsets=[0,5,-5,10];
const index=id=>/^d\d+$/.test(id)?Number(id.slice(1)):NaN;
function factors(id){
 const i=index(id),row=districtCosts[i%6];
 if(!row||!Number.isInteger(i)||i<0||i>=24)return {build:100,rent:100,opens:1};
 const city=floor(i/6),offset=cityOffsets[city];
 return {build:row[0]+offset,rent:row[1]+offset,opens:row[2]+city*3};
}
function market(g,district){
 const f=factors(district),o=g.opts;
 const build=o.regionalCosts?f.build:100,rent=o.regionalCosts?f.rent:100;
 const opens=o.staged?f.opens:1,available=g.month>=opens;
 const note=[
   o.regionalCosts?'Local prices · build '+build+'% and rent '+rent+'% of standard':'',
   o.staged?(available?'Open for construction':'New sites available in month '+opens+'. Existing services continue.'):''
 ].filter(Boolean).join(' · ');
 return {build,rent,opens,available,note};
}
const programs={
  license:{name:'License a platform',cost:30000,time:1,monthly:9500,load:.25},
  build:{name:'Build in-house',cost:145000,time:3,monthly:2250,load:.5}
};
const price=n=>'$'+n.toLocaleString('en-US');
const current=b=>b.private?.platform;
const cost=(b,p={})=>programs[p.platform]?.cost||0;
function pending(b,p={}){
 if(p.platform==='cancel')return null;
 const def=programs[p.platform];
 return def?{kind:p.platform,left:def.time}:current(b);
}
function upkeep(b,p={}){
 const q=pending(b,p);
 return q&&q.left===0?programs[q.kind].monthly:0;
}
function load(b,p={}){
 const q=pending(b,p);
 return q?.left>0?programs[q.kind].load:0;
}
const potential=(b,p={})=>min(40,max(0,20*People.counts(b,p).operations));
const remoteAppeal=reviews=>reviews*.0025;
function files(b,p={}){
 const q=pending(b,p);
 if(!q||q.left!==0)return 0;
 // Fractional staff work is assigned by the shared banker desk. Remote
 // throughput still needs a live Operations team and can never exceed 40.
 return potential(b,p);
}
function validate(g,b,p={}){
 if(p.platform===undefined)return '';
 if(p.platform==='cancel')return current(b)?'':'There is no platform to stop.';
 if(typeof p.platform!=='string'||!Object.hasOwn(programs,p.platform))return 'Choose a digital delivery option.';
 if(current(b))return 'Stop the current platform before replacing it.';
 if(!People.counts(b,p).operations)return 'Assign an Operations banker before starting the platform.';
 if(p.aid||b.controls.restrictions||Econ.capital(b)<8)return 'Restore capital and end board supervision before launching the platform.';
 return '';
}
// 4.8 calls this online account opening. Saved 4.7 news keeps its wording.
const title=b=>b.private?.scale?['online account opening','Online account opening']:['the digital service platform','Digital service platform'];
function summary(g,b,p={}){
 if(!p.platform)return [];
 const def=programs[p.platform];
 if(!def)return ['Stop '+(title(b)[0])+' · no refund'];
 return [def.name+' · '+price(def.cost)+' now · '+price(def.monthly)+'/month after activation'];
}
function stage(b,p,ctx){
 if(!p.platform)return;
 if(p.platform==='cancel')delete b.private.platform;
 else b.private.platform=pending(b,p);
 ctx?.log?.(summary(null,b,p)[0],b.id,'project');
}
function finish(b,ctx){
 const q=current(b);
 if(!q||q.left<=0)return;
 q.left--;
 ctx?.log?.(q.left?title(b)[1]+' · '+q.left+' month(s) left.':
   title(b)[1]+(b.private?.scale?' is ready':' completed')+'. Remote capacity and fees start next month.',b.id,'project');
}
function transfer(a,b){
 // A purchase consolidates overlapping systems, never two active bonuses.
 if(current(a)&&!current(b))b.private.platform={...current(a)};
 if(a.private)delete a.private.platform;
}
root.NetworkOffice={factors,market,programs,cost,load,upkeep,files,current,pending,potential,remoteAppeal,validate,stage,finish,transfer,summary};
})(globalThis);

