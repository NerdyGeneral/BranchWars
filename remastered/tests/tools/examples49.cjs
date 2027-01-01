// Rebuild the two playable examples in the field guide from public orders.
'use strict';
const {make,play,assert}=require('./world.cjs');
const {inspect}=require('./audit49.cjs');
const start={duration:60,goals:['earnings','territory'],events:'normal'};
function save(game){
 inspect(game);
 // Use a stable example identifier in place of the wall-clock session ID.
 game.id='BW4-guide49-'+game.opts.seed;
 return {type:'BW4',game,pid:'p0',plan:{},locks:{},district:'d0',company:'c3',tab:'city',pane:'',city:0,handoff:false};
}
function branch(){
 const g=make({...start,name:'Beacon Bank',scenario:'regional',seed:4167});
 const b=g.banks[0],regional=Object.fromEntries(b.footprint.map(site=>[Regions49.region(site),{team:2}]));
 const p={world:{regional,channels:{checkout:true},international:{0:'partner'}},
   scale:{acquiring:{sellers:2},wealth:{advisers:1},business:{bankers:2},insurance:{producers:1},community:{compliance:1}}};
 const sponsor=Bids49.offers(g,b,p,'app')[0];
 const h=play(g,6,Bids49.put(p,sponsor,Bids49.defaults(sponsor)));
 assert.equal(h.banks[0].private.world.sponsored[0].i,0);
 assert.equal(h.banks[0].private.world.routes[0].age,6);
 assert.ok(Bids49.offers(h,h.banks[0],{},'project').some(z=>z.name.includes('Market hall')&&z.cost===120000));
 return save(h);
}
function crisis(){
 const g=play(make({...start,seed:22,established:false}),8);
 assert.equal(g.world.event.id,'housing');
 assert.equal(g.world.event.phase,'impact');
 return save(g);
}
if(require.main===module)process.stdout.write(JSON.stringify({branch:branch(),crisis:crisis()}));
module.exports={branch,crisis};
