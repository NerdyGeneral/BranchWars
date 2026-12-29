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
function files(b,p={}){
 const q=pending(b,p);
 if(!q||q.left!==0)return 0;
 // Fractional staff work is assigned by the shared banker desk. Remote
 // throughput still needs a live Operations team and can never exceed 40.
 const ops=People.counts(b,p).operations;
 return min(40,max(0,20*ops));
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
function summary(g,b,p={}){
 if(!p.platform)return [];
 const def=programs[p.platform];
 if(!def)return ['Stop the digital service platform · no refund'];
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
 ctx?.log?.(q.left?'Digital service platform · '+q.left+' month(s) left.':
   'Digital service platform completed. Remote capacity and fees start next month.',b.id,'project');
}
function transfer(a,b){
 // A purchase consolidates overlapping systems, never two active bonuses.
 if(current(a)&&!current(b))b.private.platform={...current(a)};
 if(a.private)delete a.private.platform;
}
function panel(b,p={}){
 const now=current(b),next=pending(b,p);
 const options=[['',now?'Keep current arrangement':'No new platform']];
 if(now)options.push(['cancel','Stop this month · no refund']);
 else for(const [key,d] of Object.entries(programs)){
   options.push([key,d.name+' · '+price(d.cost)+' now · '+d.time+' mo · '+price(d.monthly)+'/mo']);
 }
 const status=!next?'No dedicated platform':next.left?programs[next.kind].name+' · '+next.left+' mo remaining · '+load(b,p)+' project capacity':
   (next.kind==='license'?'Licensed':'In-house')+' · '+files(b,p)+' extra file reviews · '+price(upkeep(b,p))+'/mo';
 return '<section class="panel stack"><h3>Digital service platform</h3><p>'+status+'</p>'+
   '<label>Remote account service<select data-key="o.platform">'+
    options.map(([k,name])=>'<option value="'+k+'"'+((p.platform||'')===k?' selected':'')+'>'+name+'</option>').join('')+
   '</select></label><small>Optional. The normal digital upgrade stays available. Each Operations banker supports 20 extra application reviews per month, up to 40, and helps win remote customers. With no Operations staff, fees continue but extra service stops.</small>'+
   '<section class="art45"><h4>Compare costs and timing</h4><p>Licensing costs $30,000 plus $9,500 a month. It needs 0.25 project capacity for one month. Building costs $145,000 plus $2,250 a month. It needs 0.5 capacity for three months. Fees and service begin the following month. Monthly fees are before bank discounts. From month 17 after ordering, building costs less in total if both projects progress on schedule. Licensing opens two months earlier.</p></section></section>';
}
root.NetworkOffice={factors,market,programs,cost,load,upkeep,files,validate,stage,finish,transfer,panel,summary};
})(globalThis);

