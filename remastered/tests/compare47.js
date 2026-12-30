// Reproduce the seven-month strategy comparison in docs/4.7.md.
// This intentionally spends nothing on new cash sites or lobbying.
'use strict';
const assert = require('node:assert/strict');
for (const name of ['economy','industry','core']) require('../src/'+name+'.js');

const options = {
  seed:4167, boomtowns:true, mainStreet:true, groups:true, divisions:true, nation:true,
  goals:[], duration:0, cities:4, banks:16, maxBanks:16, governance:'full', hostile:true
};
function orders(strategy, month) {
  if (strategy==='local') return {};
  if (strategy==='cards') return month===1 ? {nation:{reach:'nation'}} : {};
  if (month===1) return {
    industry:[{type:'agency'}, {type:'brokerage'}],
    affiliates:{mode:'auto'}, commerce:{priority:'shops'},
    nation:{reach:'nation',advert:'region'},
    network:[{type:'hq',site:0}],
    regions:{0:{mode:'either',minimum:5000,budget:90000}},
    rights:[{brand:0,side:'card',tier:'priority'}]
  };
  if (month===2) return {industry:[
    {type:'outreach',kind:'Property',mode:'underwrite',policy:{producers:1,treaty:'half',adjusters:1}},
    {type:'rebalance',kind:'Growth',buffer:25,custody:'independent',fee:'Standard',retirement:true,
      strategy:{team:1,focus:'workplace'}}
  ]};
  return {};
}
function run(strategy) {
  let game=BW.create(options);
  assert.equal(game.banks[0].equity,1900000);
  const rows=[];
  for (let month=1; month<=7; month++) {
    const plan=orders(strategy,month);
    assert.equal(BW.validate(game,'p0',plan),'');
    game=BW.settle(game,{p0:plan});
    const bank=game.banks[0];
    assert.equal(bank.cash+bank.securities+bank.loans,bank.equity+bank.deposits+bank.debt);
    rows.push({
      strategy, month, profit:bank.profit, equity:bank.equity,
      confidence:game.issuers.b0.confidence, seat:game.players[0].bank||game.players[0].career.at(-1)?.reason
    });
  }
  console.table(rows);
  return rows;
}
const local=run('local'), cards=run('cards'), combined=run('combined');
assert.equal(cards[0].profit-local[0].profit,-2600);
assert.equal(cards.findIndex((row,index)=>row.equity>local[index].equity),5);
assert.equal(cards.at(-1).equity-local.at(-1).equity,894);
assert.ok([...local,...cards].every(row=>row.profit>0&&row.seat==='b0'));
assert.ok(combined.every(row=>row.profit<0));
assert.equal(combined.at(-1).seat,'Board dismissal');
const guide=require('node:fs').readFileSync(require('node:path').join(__dirname,'../docs/4.7.md'),'utf8');
const money=value=>(value<0?'−':'')+'$'+Math.abs(value).toLocaleString('en-US');
for (const rows of [local,cards,combined]) {
  assert.ok(guide.includes('| '+money(rows[0].profit)+' | '+money(rows.at(-1).equity)+' |'),
    'Update the results for '+rows[0].strategy+' in docs/4.7.md');
}
console.log('PASS first-month profit, M7 equity and board outcome for all three strategies');
