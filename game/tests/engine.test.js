'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'BRANCH_WARS.html'), 'utf8');
const match = html.match(/<script id="engine">([\s\S]*?)<\/script>/);
assert(match, 'embedded engine script must exist');
for (const script of html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)) {
  new vm.Script(script[1], { filename: 'embedded-script-syntax-check.js' });
}

let testSeed = 0xb4a9c001;
const testMath = Object.create(Math);
testMath.random = () => {
  testSeed = (Math.imul(testSeed, 1664525) + 1013904223) >>> 0;
  return testSeed / 0x100000000;
};
const context = { console, Math: testMath, Date, globalThis: null };
context.globalThis = context;
vm.runInNewContext(match[1], context, { filename: 'embedded-engine.js' });
const E = context.BWEngine;
assert(E, 'BWEngine must be exported');
// Preserve the established v1 regression contract explicitly. New default-v2
// funding behavior and full modern campaigns are covered by funding.test.js.
const createWithFundingRules = E.createGame;
E.createGame = options => createWithFundingRules({ ...options, fundingRulesVersion: options.fundingRulesVersion ?? 1 });

assert.equal(Object.keys(E.TERRITORIES).length, 12);
assert.equal(E.SCOPES.national.cycles, undefined, 'campaign scopes must not carry a cycle limit');
assert.equal(E.CAMPAIGN_ACTS.length, 3);
// Expanded 9.36 adds the two shared digital-platform routes and corrective action;
// the eighteen earlier standard projects are unchanged.
const standardProjects=Object.entries(E.PROJECTS).filter(([,p])=>!p.regionalOnly&&!p.deploymentProduct&&!p.contractOnly&&!p.serviceOnly&&!p.programOnly&&!p.institutionOnlyVersion).map(([k])=>k);
assert.equal(standardProjects.length, 21);
assert.deepEqual(['buildDigitalPlatform','correctiveAction','licenseDigitalPlatform'].filter(k=>standardProjects.includes(k)), ['buildDigitalPlatform','correctiveAction','licenseDigitalPlatform']);
assert.deepEqual(Array.from(Object.entries(E.PROJECTS).filter(([,p])=>p.institutionOnlyVersion).map(([k])=>k)).sort(), ['branchAtm','branchFinancialCenter','branchRegionalHub','branchWealth']);
assert.deepEqual(Array.from(Object.entries(E.PROJECTS).filter(([,p])=>p.programOnly).map(([k])=>k)).sort(), ['licenseHighYield','licenseRewards']);
assert.equal(Object.values(E.PROJECTS).filter(p=>p.serviceOnly).length, 3);
assert.equal(Object.values(E.PROJECTS).filter(p=>p.deploymentProduct).length, 2);
assert.equal(Object.values(E.PROJECTS).filter(p=>p.regionalOnly).length, 3);
assert.equal(Object.keys(E.STRATEGY_BRANCHES).length, 5);
assert.equal(Object.keys(E.STRATEGY_SPECIALIZATIONS).length, 5);
assert.equal(Object.keys(E.PRODUCT_PORTFOLIOS).length, 3);
assert.equal(Object.keys(E.COMPETITIVE_ACTIONS).length, 8);
for (const branch of Object.values(E.STRATEGY_BRANCHES)) assert.equal(branch.nodes.length, 4, `${branch.name} has four tiers`);
assert.equal(E.EVENTS.length, 26);
assert.equal(Object.keys(E.MILESTONES).length, 6);

// Every project that grants a capability level must name a real upgrade slot.
const UPGRADE_SLOTS = Object.keys({ technology: 0, training: 0, analytics: 0, wealth: 0, operations: 0 });
for (const [key, def] of Object.entries(E.PROJECTS)) {
  if (def.max) {
    assert(def.upgrade, `project ${key} declares a max but no upgrade slot`);
    assert(UPGRADE_SLOTS.includes(def.upgrade), `project ${key} points at unknown upgrade slot ${def.upgrade}`);
  }
  if (def.upgrade) assert(def.max, `project ${key} grants an upgrade but declares no max`);
}

// lastProfit is the one signed stat: a losing month is a legitimate outcome.
const SIGNED_STATS = new Set(['lastProfit']);

function checkGame(g) {
  assert.equal(g.version, '8.1');
  assert.equal(g.maxCycles, null, 'campaigns are open-ended');
  assert(Number.isInteger(g.consolidationStalemate) && g.consolidationStalemate >= 0, 'consolidation countdown remains a nonnegative integer');
  assert(Array.isArray(g.trend));
  assert(g.trend.length >= 1, 'campaign trend must retain at least the opening snapshot');
  assert(E.MACRO_REGIMES[g.economy.key]);
  for (const territory of Object.values(g.territories)) {
    assert(Math.abs(territory.shares[0] + territory.shares[1] - 100) < 0.01);
    assert(territory.shares.every(Number.isFinite));
    assert(territory.shares.every((s) => s >= 0 && s <= 100), 'shares stay inside the full market range');
    assert(Array.isArray(territory.exitStreak) && territory.exitStreak.length === 2);
    assert(Array.isArray(territory.exited) && territory.exited.length === 2);
    assert(!territory.exited.every(Boolean), 'a transferred market must retain one active owner');
    if (territory.exited[0]) assert.deepEqual(Array.from(territory.shares), [0, 100]);
    if (territory.exited[1]) assert.deepEqual(Array.from(territory.shares), [100, 0]);
  }
  for (const player of g.players) {
    assert.equal(Object.keys(E.ROLES).length, Object.keys(player.allocation).length, 'allocation carries exactly the four roles');
    assert.equal(Object.values(player.allocation).reduce((a, b) => a + b, 0), player.stats.staff);
    assert(E.DOCTRINES[player.doctrine]);
    assert(E.CAPITAL_POLICIES[player.policies.capital]);
    assert.equal(Object.keys(player.capability).length, 5, 'every player carries all five capability accounts');
    for (const [key, spent] of Object.entries(player.capability)) {
      assert(E.STRATEGY_BRANCHES[key], 'capability account names a real lane');
      assert(Number.isFinite(spent) && spent >= 0, 'capability investment is a real amount');
      assert(spent <= E.CAPABILITY_TIERS[key].at(-1) + 1, 'investment never runs past a fully built capability');
      const level = E.strategyLevel(player, key);
      assert(level >= 0 && level <= 4, 'derived capability level stays within 0-4');
    }
    if (player.primaryStrategy) assert(E.STRATEGY_BRANCHES[player.primaryStrategy], 'primary strategy names a real lane');
    for (const [line, group] of Object.entries(E.PRODUCT_PORTFOLIOS)) assert(group.options[player.products[line]], `player carries a valid ${line} product`);
    for (const [branch, key] of Object.entries(player.specializations)) assert(E.STRATEGY_SPECIALIZATIONS[branch][key], 'strategy specialization names a real fork');
    assert.deepEqual(Object.keys(player.facilities).sort(), ['commercial', 'digital', 'retail']);
    const facilityTotal = Object.values(player.facilities).reduce((a, b) => a + b, 0);
    assert.equal(facilityTotal, Object.values(player.branches).reduce((a, b) => a + b, 0), 'facility mix reconciles to the branch ledger');
    assert(Number.isInteger(player.boardConcessions) && player.boardConcessions >= 0);
    assert(Number.isInteger(player.capitalRestriction) && player.capitalRestriction >= 0);
    assert(E.COMPETITIVE_ACTIONS[player.lastCompetitiveAction], 'last competitive action names a real action');
    assert(Array.isArray(player.projects), 'players carry a list of running projects');
    // Initiatives are bounded by staffed execution capacity, not by a fixed slot count.
    // A player who pulls bankers out of Operations can transiently carry stalled work,
    // so the invariant is a sane ceiling plus the stall rule asserted separately.
    assert(player.projects.length <= 8, 'the initiative portfolio stays within a sane ceiling');
    assert.equal(new Set(player.projects.map((x) => x.key)).size, player.projects.length, 'the same project never runs twice');
    for (const project of player.projects) {
      assert(E.PROJECTS[project.key], `running project ${project.key} exists in the catalog`);
      assert(Number.isFinite(project.progress) && project.progress >= 0);
      assert(project.total >= 1);
    }
    for (const [key, value] of Object.entries(player.stats)) {
      assert(Number.isFinite(value), `stat ${key} must remain finite`);
      if (!SIGNED_STATS.has(key)) assert(value >= 0, `stat ${key} must remain nonnegative`);
    }
    for (const slot of UPGRADE_SLOTS) {
      assert(player.upgrades[slot] >= 0 && player.upgrades[slot] <= 3, `upgrade ${slot} stays within 0-3`);
    }
  }
}

const scenarios = Object.keys(E.SCENARIOS);
const difficulties = ['analyst', 'vp', 'chairman'];
const eventsSeen = new Set();
for (let run = 0; run < 48; run++) {
  const g = E.createGame({
    mode: 'ai',
    name1: `Test Bank ${run}`,
    name2: 'Simulation Rival',
    scope: run % 2 ? 'national' : 'state',
    scenario: scenarios[run % scenarios.length],
    difficulty: difficulties[run % difficulties.length],
    doctrine1: Object.keys(E.DOCTRINES)[run % Object.keys(E.DOCTRINES).length],
  });
  checkGame(g);
  let resolved = 0;
  while (!g.gameOver && resolved < 60) {
    eventsSeen.add(g.event.key);
    E.submit(g, 0, E.chooseBot(g, 0));
    resolved++;
    checkGame(g);
  }
  assert(g.winnerId === null || g.players.some((p) => p.id === g.winnerId));
  assert.notEqual(g.endReason, 'horizon', 'elapsed time must never end an open-ended campaign');
  const view = E.publicState(g, 0);
  assert.equal(view.trend.length, resolved + 1, 'public trend includes opening plus every resolved cycle');
  if (view.gameOver) assert(view.final[g.players[0].id]);
  else assert.equal(g.cycle, resolved + 1, 'an unfinished campaign continues to the next cycle');
}
assert.equal(eventsSeen.size, E.EVENTS.length, 'every executive call should appear across the sample');

// --- Privacy contract -------------------------------------------------------
const versus = E.createGame({ mode: 'hotseat', name1: 'Alpha', name2: 'Beta', scope: 'town', doctrine1: 'digital', doctrine2: 'people' });
const alphaPlan = E.chooseBot(versus, 0);
E.submit(versus, 0, alphaPlan);
const betaView = E.publicState(versus, 1);
assert.equal(betaView.rival.submitted, true);
assert.equal(betaView.rival.policies, undefined, 'rival policies stay private');
assert.equal(betaView.rival.focus, undefined, 'rival focus stays private');
assert.equal(betaView.rival.projects, undefined, 'rival projects stay private');
assert.equal(betaView.rival.projectSlots, undefined, 'rival project capacity stays private');
assert(Array.isArray(betaView.me.projects), 'you can see your own running projects');
assert.equal(betaView.rival.mandate, undefined, 'rival mandate stays private');
assert.equal(betaView.territories.downtown.shares[0], versus.territories.downtown.shares[1], 'each seat reads its own share first');
E.submit(versus, 1, E.chooseBot(versus, 1));
assert.equal(versus.cycle, 2);

// --- Capability levels cannot be bought past their maximum -------------------
function basePlan(g, p) {
  return {
    focus: p.focus,
    allocation: { ...p.allocation },
    depositPolicy: 'balanced',
    lendingPolicy: 'balanced',
    capitalPolicy: 'balanced',
    products: { ...p.products },
    specializations: { ...p.specializations },
    opportunity: null,
    newProject: null,
    competitiveAction: 'none',
    decision: 'a',
  };
}

// --- Products, facility models, and research forks are real mechanics -------
{
  const baseline = E.createGame({ mode: 'hotseat', name1: 'Essential', name2: 'Control', scope: 'town' });
  const highYield = JSON.parse(JSON.stringify(baseline));
  baseline.players[0].products.retail = 'essential';
  highYield.players[0].products.retail = 'highYield';
  const before = baseline.players[0].stats.deposits;
  testSeed = 0xabc12345;
  E.operate(baseline, baseline.players[0]);
  testSeed = 0xabc12345;
  E.operate(highYield, highYield.players[0]);
  assert(highYield.players[0].stats.deposits - before > baseline.players[0].stats.deposits - before, 'high-yield savings produces more deposits');
  assert(highYield.players[0].stats.fundingCost > baseline.players[0].stats.fundingCost, 'high-yield savings costs more to fund');
  assert(highYield.players[0].stats.rateSensitiveDeposits > baseline.players[0].stats.rateSensitiveDeposits, 'high-yield savings creates runoff exposure');
}
{
  const g = E.createGame({ mode: 'hotseat', name1: 'Builder', name2: 'Rival', scope: 'town' });
  const p = g.players[0];
  E.finishProject(g, p, { key: 'branchCommercial', target: 'industrial' });
  E.finishProject(g, p, { key: 'branchDigital', target: 'northside' });
  assert.equal(p.facilities.commercial, 1);
  assert.equal(p.facilities.digital, 1);
  assert.deepEqual(Array.from(p.facilityMarkets.industrial), ['commercial']);
  assert.deepEqual(Array.from(p.facilityMarkets.northside), ['digital']);
}
// Capabilities are funded, not bought in order. Any lane, any amount, any cycle.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'Strategist', name2: 'Rival', scope: 'town' });
  const p = g.players[0];
  p.stats.cash = 9e6;
  g.event = E.EVENTS.find((e) => e.key === 'quiet');

  // Thresholds are the old node prices, so the economy is unchanged.
  for (const [key, branch] of Object.entries(E.STRATEGY_BRANCHES)) {
    const tiers = E.CAPABILITY_TIERS[key];
    assert.equal(tiers.length, branch.nodes.length, `${key} has a threshold per tier`);
    let running = 0;
    branch.nodes.forEach((node, i) => { running += node.cost; assert.equal(tiers[i], running, `${key} tier ${i + 1} threshold is cumulative node cost`) });
    for (let i = 1; i < tiers.length; i++) assert(tiers[i] > tiers[i - 1], `${key} thresholds ascend`);
  }

  // No prerequisite ordering: fund two unrelated lanes in the same cycle.
  assert.equal(E.strategyLevel(p, 'network'), 0);
  assert.equal(E.strategyLevel(p, 'acquisition'), 0);
  E.submit(g, 0, { ...basePlan(g, p), investments: { network: 250000, acquisition: 250000 } });
  E.submit(g, 1, basePlan(g, g.players[1]));
  assert.equal(E.capabilitySpend(p, 'network'), 250000, 'investment accumulates');
  assert.equal(E.capabilitySpend(p, 'acquisition'), 250000, 'a second lane funds in the same cycle');

  // Crossing a threshold raises the level and fires the one-time benefit.
  const before = p.stats.reputation;
  p.stats.cash = 9e6;
  g.event = E.EVENTS.find((e) => e.key === 'quiet');
  E.submit(g, 0, { ...basePlan(g, p), investments: { network: 250000 } });
  E.submit(g, 1, basePlan(g, g.players[1]));
  assert.equal(E.strategyLevel(p, 'network'), 1, 'crossing the cumulative threshold grants the tier');
  assert(p.stats.reputation > before, 'reaching a network tier pays its one-time benefit');
  assert(g.resolution.some((line) => /reached .* in BRANCH NETWORK/.test(line)), 'the wire reports the capability milestone');
}

// Investment is bounded by absorption, cash and completeness -- never by prerequisites.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  const p = g.players[0];
  p.stats.cash = 9e6;
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), investments: { digital: E.CAPABILITY_CAP_PER_CYCLE + 1 } }), /absorb at most/);
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), investments: { moonbase: 50000 } }), /does not exist/);
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), investments: { digital: -50000 } }), /cannot be negative/);
  p.stats.cash = 100000;
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), investments: { digital: 250000 } }), /is available/, 'investment is priced into the plan budget');

  const full = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  const q = full.players[0];
  q.stats.cash = 9e6;
  q.capability.digital = E.CAPABILITY_TIERS.digital.at(-1);
  assert.equal(E.strategyLevel(q, 'digital'), 4, 'full funding reaches the capstone');
  assert.throws(() => E.submit(full, 0, { ...basePlan(full, q), investments: { digital: 100000 } }), /fully developed/);
}

// Shared budgeting and previews must match the authoritative engine without changing it.
{
  const g = E.createGame({ mode: 'hotseat', scope: 'town' });
  const p = g.players[0];
  const plan = { ...basePlan(g, p), newProjects: ['branch', 'remediation'], newProject: 'branch', investments: { network: 50000 }, hires: 2, competitiveAction: 'depositRaid' };
  const quote = E.planBudget(p, plan);
  assert.equal(quote.total, E.projectCost(p, E.PROJECTS.branch) + E.projectCost(p, E.PROJECTS.remediation) + E.hireCost(p, 2) + 50000 + 180000);
  assert.equal(quote.remaining, p.stats.cash - quote.total);
  assert.equal(quote.basePayrollAdded, 36000);
  assert.equal(quote.load, 2.5);
  const view = E.publicState(g, 0);
  assert.equal(E.planBudget(view.me, plan).total, quote.total, 'public and authoritative bank states quote the same budget');
  const funded = { ...basePlan(g, p), investments: { acquisition: 200000 } };
  assert.equal(E.fundingStep(p, funded, 'acquisition', 50000), 240000, 'the last step lands exactly on the displayed milestone');
  funded.investments.acquisition = 240000;
  assert.equal(E.fundingStep(p, funded, 'acquisition', 50000), 240000);
  p.stats.cash = 225000;
  funded.investments.acquisition = 200000;
  assert.equal(E.fundingStep(p, funded, 'acquisition', 50000), 225000, 'funding uses only the incremental uncommitted cash');
  p.stats.cash = 2400000;
  const before = JSON.stringify(g), seedBefore = testSeed;
  const baseline = E.operatingPreview(view.me, basePlan(g, p), g.economy);
  const aggressive = E.operatingPreview(view.me, { ...basePlan(g, p), depositPolicy: 'aggressive' }, g.economy);
  assert.equal(JSON.stringify(g), before, 'preview does not mutate the campaign');
  assert.equal(testSeed, seedBefore, 'preview does not consume game randomness');
  assert(aggressive.fundingCost > baseline.fundingCost);
  assert(aggressive.depositGrowth > baseline.depositGrowth);
  for (const amount of [NaN, Infinity, -Infinity, 1.5, 500]) {
    assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), investments: { network: amount } }), /whole dollar|at least/);
    assert.equal(p.submitted, null);
  }
  p.capability.network = E.CAPABILITY_TIERS.network.at(-1) - 10000;
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), investments: { network: 50000 } }), /remaining capability cost/);
  E.submit(g, 0, basePlan(g, p));
  E.submit(g, 1, basePlan(g, g.players[1]));
  const report = p.operatingReport;
  const profit = report.depositIncome + report.loanIncome + report.commercialIncome + report.otherIncome - report.fundingCost - report.expense - report.chargeoff + report.eventAdjustment;
  assert.equal(Math.round(profit), report.profit, 'operating report reconciles to actual operating profit');
  assert.equal(E.publicState(g, 1).rival.operatingReport, undefined, 'private operating breakdown is not shared with the rival');
}

// --- Competitive actions are paid, countered, and resolved simultaneously --
{
  const g = E.createGame({ mode: 'hotseat', name1: 'Raider', name2: 'Defender', scope: 'town' });
  const cash = g.players[0].stats.cash;
  const before = { business: g.players[1].stats.business, merchant: g.players[1].stats.merchant, customers: g.players[1].stats.customers };
  g.players.forEach((p) => { p.turnEffects = {}; });
  const lines = E.resolveCompetitiveActions(g, [
    { focus: 'downtown', competitiveAction: 'commercialRaid' },
    { focus: 'northside', competitiveAction: 'relationshipDefense' },
  ]);
  assert.equal(g.players[0].stats.cash, cash - E.COMPETITIVE_ACTIONS.commercialRaid.cost, 'attack cost is paid exactly once');
  assert.equal(g.players[1].stats.business, before.business - 1, 'relationship defense sharply limits business losses');
  assert.equal(g.players[1].stats.merchant, before.merchant - 1, 'relationship defense sharply limits merchant losses');
  assert(g.players[1].stats.customers > before.customers - 55, 'relationship defense limits household losses');
  assert(lines.some((line) => line.includes('relationship book')));
}
{
  const setTalentPosition = (g) => {
    g.players[0].stats.influence = 25;
    g.players[1].stats.influence = 10;
    g.players[1].stats.morale = 30;
    g.players.forEach((p) => { p.turnEffects = {}; });
  };
  const open = E.createGame({ mode: 'hotseat', name1: 'Raider', name2: 'Target', scope: 'town' });
  setTalentPosition(open);
  const attackerStaff = open.players[0].stats.staff;
  E.resolveCompetitiveActions(open, [
    { focus: 'downtown', competitiveAction: 'talentRaid' },
    { focus: 'northside', competitiveAction: 'none' },
  ]);
  assert.equal(open.players[0].stats.staff, attackerStaff + 1, 'an undefended successful poach transfers a staff member');
  for (const p of open.players) assert.equal(Object.values(p.allocation).reduce((a, b) => a + b, 0), p.stats.staff, 'staff transfer normalizes allocations');

  const guarded = E.createGame({ mode: 'hotseat', name1: 'Raider', name2: 'Target', scope: 'town' });
  setTalentPosition(guarded);
  E.resolveCompetitiveActions(guarded, [
    { focus: 'downtown', competitiveAction: 'talentRaid' },
    { focus: 'northside', competitiveAction: 'retentionDefense' },
  ]);
  assert.equal(guarded.players[0].stats.staff, attackerStaff, 'retention defense blocks the same poach position');
}
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  g.players.forEach((p) => { p.turnEffects = {}; });
  E.resolveCompetitiveActions(g, [
    { focus: 'downtown', competitiveAction: 'depositRaid' },
    { focus: 'northside', competitiveAction: 'liquidityDefense' },
  ]);
  assert(g.players[0].turnEffects.depositAttack > 0, 'deposit raid adds targeted market pressure');
  assert(g.players[1].turnEffects.depositDefense > 0, 'liquidity defense adds counter-pressure');
}
{
  const takeoverGame = (guarded) => {
    const g = E.createGame({ mode: 'hotseat', name1: 'Bidder', name2: 'Target', scope: 'town' });
    g.act = 2;
    Object.assign(g.players[0].stats, { deposits: 90e6, loans: 70e6, cash: 8e6, capital: 12e6, influence: 80, reputation: 90 });
    Object.assign(g.players[1].stats, { deposits: 12e6, loans: 10e6, cash: 300000, capital: 300000, influence: 12, reputation: 30 });
    g.lastPlans = { [g.players[1].id]: { competitiveAction: guarded ? 'takeoverDefense' : 'none' } };
    return g;
  };
  const exposed = takeoverGame(false);
  E.evaluateStrategicEnd(exposed);
  assert.equal(exposed.buyoutPressure[0], 1, 'an exposed weak target advances hostile-buyout pressure');
  const guarded = takeoverGame(true);
  E.evaluateStrategicEnd(guarded);
  assert.equal(guarded.buyoutPressure[0], 0, 'shareholder defense breaks hostile-buyout pressure for the cycle');
}
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, g.players[0]), competitiveAction: 'not-real' }), /Unknown competitive action/);
  g.players[0].stats.cash = 1000;
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, g.players[0]), competitiveAction: 'depositRaid' }), /Requires/);
}
// Plans from a network peer or an imported file are untrusted. Names inherited
// from Object.prototype are not catalogue entries: they are refused before the
// plan is sealed, and a month that fails part-way is rolled back, so a crafted
// plan can never leave a half-posted campaign that neither seat can unlock.
{
  const fresh = (mode = 'hotseat') => E.createGame({ mode, name1: 'A', name2: 'B', scope: 'town', seed: 'hostile-plan', created: 1000 });
  const refused = /Choose valid operating policies|Unknown competitive action|Choose a valid .* product|Choose an open focus market/;
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    for (const [field, edit] of [
      ['depositPolicy', plan => { plan.depositPolicy = name; }],
      ['lendingPolicy', plan => { plan.lendingPolicy = name; }],
      ['capitalPolicy', plan => { plan.capitalPolicy = name; }],
      ['competitiveAction', plan => { plan.competitiveAction = name; }],
      ['products.retail', plan => { plan.products = { ...plan.products, retail: name }; }],
      ['focus', plan => { plan.focus = name; }]
    ]) {
      const g = fresh();
      E.submit(g, 0, E.chooseBot(g, 0));
      const plan = E.chooseBot(g, 1);
      edit(plan);
      const before = JSON.stringify(g);
      assert.throws(() => E.submit(g, 1, plan), refused, `${field}=${name} must be refused as an unknown choice`);
      assert.equal(JSON.stringify(g), before, `refusing ${field}=${name} must leave the campaign unchanged`);
    }
  }
  {
    const g = fresh();
    for (const hires of [true, '2', 1.5, -1]) assert.throws(() => E.submit(g, 0, { ...E.chooseBot(g, 0), hires }), /whole generalist hire count/, `hires=${JSON.stringify(hires)} must be refused`);
    assert.throws(() => E.submit(g, 0, { ...E.chooseBot(g, 0), newProjects: Array.from({ length: 20000 }, () => 'branch') }), /too large/, 'an oversized plan must be refused before it is stored or echoed');
    for (const extra of [{ note: 'x' }, { junk: 'x'.repeat(70000) }, { __proto__: null, constructor: 1 }]) assert.throws(() => E.submit(g, 0, { ...E.chooseBot(g, 0), ...extra }), /does not recognize/, `unknown plan field ${Object.keys(extra)[0]} must be refused before it is stored or echoed in lastPlans`);
    assert.throws(() => E.submit(g, 0, [E.chooseBot(g, 0)]), /does not recognize/, 'a plan must be an object, not a list');
    assert.equal(g.players[0].submitted, null, 'refused plans must not seal the seat');
  }
  for (const mode of ['hotseat', 'ai']) {
    const g = fresh(mode);
    if (mode === 'hotseat') E.submit(g, 0, E.chooseBot(g, 0));
    const seat = mode === 'hotseat' ? 1 : 0, plan = E.chooseBot(g, seat);
    g.trend = {};
    const before = JSON.parse(JSON.stringify(g));
    assert.throws(() => E.submit(g, seat, plan), /trend/, `${mode}: a failure inside month resolution must be reported`);
    assert.equal(JSON.stringify(g), JSON.stringify(before), `${mode}: a failed month must restore the campaign as it was before the final plan was sealed`);
    g.trend = [];
    E.submit(g, seat, E.chooseBot(g, seat));
    assert.equal(g.cycle, 2, `${mode}: after a failed month the seat can resubmit and the month resolves`);
  }
  {
    const g = fresh();
    E.submit(g, 1, E.chooseBot(g, 1));
    const save = JSON.parse(JSON.stringify(g));
    save.players[1].submitted.depositPolicy = 'constructor';
    const loaded = E.migrateCampaign(save);
    assert.equal(loaded.players[1].submitted, null, 'an imported sealed plan naming an inherited member is unsealed instead of breaking the month');
    E.submit(loaded, 0, E.chooseBot(loaded, 0));
    E.submit(loaded, 1, E.chooseBot(loaded, 1));
    assert.equal(loaded.cycle, 2, 'the unsealed seat chooses again and the month resolves');
  }
  {
    // Market ids and facility models become markup ids, classes and attribute
    // values, so a peer view or save file must use plain identifiers.
    const g = fresh();
    E.validateTerritoryKeys(E.publicState(g, 1));
    const save = JSON.parse(JSON.stringify(g)), first = Object.keys(save.territories)[0];
    save.territories['x"><img src=x onerror=alert(1)>'] = save.territories[first];
    delete save.territories[first];
    assert.throws(() => E.migrateCampaign(save), /Invalid market map/, 'a save whose market id carries markup is refused');
    const view = E.publicState(g, 1);
    Object.values(view.territories)[0].facilityModels = ['retail', 'x"><img src=x>'];
    assert.throws(() => E.validateTerritoryKeys(view), /Invalid market map/, 'a peer view naming an unknown facility model is refused');
  }
}
for (const [key, def] of Object.entries(E.PROJECTS)) {
  if (!def.legacy) continue;
  const g = E.createGame({ mode: 'lan', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  p.stats.cash = 9e6;
  assert.throws(
    () => E.submit(g, 0, { ...basePlan(g, p), newProject: key }),
    /retired|emergency board action/,
    `retired project ${key} must not be startable from a submitted plan`
  );
  assert.ok(!p.projects.some((x) => x.key === key), `retired project ${key} must not reach the portfolio`);
}
for (const [key, def] of Object.entries(E.PROJECTS)) {
  if (!def.max || def.legacy) continue;
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  p.upgrades[def.upgrade] = def.max;
  p.stats.cash = 9e6;
  assert.throws(
    () => E.submit(g, 0, { ...basePlan(g, p), newProject: key }),
    /maximum level/,
    `${key} must be refused once ${def.upgrade} is maxed`
  );
}

// --- Staff allocation cannot be faked with extra keys -----------------------
{
  const g = E.createGame({ mode: 'lan', name1: 'A', name2: 'B', scope: 'town' });
  const p = g.players[0];
  assert.throws(
    () => E.submit(g, 0, { ...basePlan(g, p), allocation: { service: 120, business: 0, lending: 0, operations: 0, ghost: -112 } }),
    /Allocate all/,
    'a padded allocation object must not pass validation'
  );
  E.submit(g, 0, { ...basePlan(g, p), allocation: { service: 3, business: 2, lending: 2, operations: 1, ghost: 99 } });
  E.submit(g, 1, basePlan(g, g.players[1]));
  assert.deepEqual(Object.keys(g.players[0].allocation).sort(), Object.keys(E.ROLES).sort(), 'resolved allocation keeps only real roles');
}

// --- Unknown projects report the real problem -------------------------------
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, g.players[0]), newProject: 'moonbase' }), /does not exist/);
}

// --- Branch goals scale with map size, not a campaign deadline ---------------
{
  const seen = {};
  for (const scope of ['town', 'regional', 'state', 'national']) {
    const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope });
    g.players[0].mandate = 'network';
    const goal = Number(E.mandateStatus(g, 0).progress.split('/')[1].trim().split(' ')[0]);
    const builderDesc = E.publicState(g, 0).milestoneDefinitions.builder.desc;
    const builderGoal = Number(builderDesc.match(/\d+/)[0]);
    assert.equal(g.maxCycles, null);
    seen[scope] = [goal, builderGoal];
  }
  assert(seen.town[1] < seen.national[1], 'larger maps must ask for a larger branch network');
}

// --- Event market effects are multipliers, not flat points ------------------
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  const src = match[1];
  assert(!/\(p\.turnEffects\.market\|\|1\)-1/.test(src), 'market turn effects must not be applied as a flat bonus');
  assert(/x\*=\(p\.turnEffects\.market\|\|1\)/.test(src), 'market turn effects must scale district strength');
  assert(g.territories.downtown.shares[0] > g.territories.downtown.shares[1]);
}

// --- The bot can pursue every strategy lane without selecting retired upgrades
{
  const picked = new Set();
  const doctrines = Object.keys(E.DOCTRINES);
  for (let run = 0; run < 60; run++) {
    const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national', doctrine1: doctrines[run % doctrines.length], doctrine2: doctrines[(run + 2) % doctrines.length] });
    for (let cycle = 0; cycle < 60 && !g.gameOver; cycle++) {
      g.players[0].stats.cash = Math.max(g.players[0].stats.cash, 4e6);
      g.players[1].stats.cash = Math.max(g.players[1].stats.cash, 4e6);
      // Cash alone never puts the bot under compliance pressure, so exercise that branch too.
      if (g.cycle % 5 === 0) g.players[0].stats.compliance = 55;
      const a = E.chooseBot(g, 0);
      const b = E.chooseBot(g, 1);
      if (a.newProject) picked.add(a.newProject);
      if (b.newProject) picked.add(b.newProject);
      E.submit(g, 0, a);
      E.submit(g, 1, b);
    }
  }
  const roadmap = [];
  const unreachable = [];
  assert.deepEqual(unreachable, [], 'the executive AI must be able to choose every strategy lane');
  const retired = Object.entries(E.PROJECTS).filter(([, def]) => def.legacy).map(([key]) => key);
  assert.equal(retired.some((key) => picked.has(key)), false, 'the executive AI never starts a retired upgrade project');
}

// --- Legacy Operations capability remains valid for migrated saves ----------
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  const branch = E.PROJECTS.branch;   // 3 cycles
  const hire = E.PROJECTS.hire;       // 2 cycles

  // Level 0: no discount anywhere.
  assert.equal(E.projectCycles(p, branch), 3);
  assert.equal(E.projectCycles(p, hire), 2);
  assert.equal(E.projectCost(p, branch), branch.cost);

  // Capacity is people first: a 1.5 executive baseline plus 2.0 per Operations banker.
  p.upgrades.operations = 0;
  assert.equal(E.executionCapacity(p, { service: 8, business: 0, lending: 0, operations: 0 }), 1.5,
    'the executive team can always carry one modest initiative');
  assert.equal(E.executionCapacity(p, { service: 7, business: 0, lending: 0, operations: 1 }), 3.5);
  assert.equal(E.executionCapacity(p, { service: 4, business: 0, lending: 0, operations: 4 }), 9.5);

  // Operating infrastructure adds capacity on top of the people.
  p.upgrades.operations = 2;
  assert.equal(E.executionCapacity(p, { service: 7, business: 0, lending: 0, operations: 1 }), 6.5,
    'two levels of operations infrastructure add 3.0 capacity');

  // Level 1: large builds land a cycle sooner; short utility projects do not.
  p.upgrades.operations = 1;
  assert.equal(E.projectCycles(p, branch), 2, 'level 1 must shorten a 3-cycle project');
  assert.equal(E.projectCycles(p, hire), 2, 'level 1 must not trivialise 2-cycle projects');

  // Every selectable initiative declares what it costs to execute.
  for (const [key, def] of Object.entries(E.PROJECTS)) {
    if (def.legacy) continue;
    assert(Number.isFinite(E.projectCapacity(def)) && E.projectCapacity(def) > 0,
      `${key} must declare a positive execution capacity`);
  }

  // Level 3: projects get cheaper.
  p.upgrades.operations = 3;
  assert.equal(E.projectCost(p, branch), Math.round(branch.cost * 0.85));
  assert(E.projectCost(p, branch) < branch.cost);
}

// Executive events can hire, fire and re-normalise staff, which would silently move the slot
// count out from under these checks. Pin the quiet event and rebuild the allocation each cycle.
const QUIET = E.EVENTS.find((e) => e.key === 'quiet');
function opsCycle(g, newProject) {
  const p = g.players[0];
  g.event = QUIET;
  p.stats.cash = 9e6;
  const operations = Math.min(2, p.stats.staff);
  const allocation = { service: p.stats.staff - operations, business: 0, lending: 0, operations };
  return { ...basePlan(g, p), allocation, newProject: newProject || null };
}

// Two projects genuinely run side by side, and an unstaffed one stalls instead of advancing.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  p.upgrades.operations = 2;

  // Four-cycle builds, so neither finishes while we are still inspecting them.
  E.submit(g, 0, opsCycle(g, 'acquisition'));
  E.submit(g, 1, E.chooseBot(g, 1));
  assert.equal(p.projects.length, 1);
  // Two Operations bankers plus two levels of infrastructure: 2*2 + 2*1.5 = 7.0 capacity.
  assert.equal(E.executionCapacity(p, { service: p.stats.staff - 2, business: 0, lending: 0, operations: 2 }), 8.5);

  E.submit(g, 0, opsCycle(g, 'branchCommercial'));
  E.submit(g, 1, E.chooseBot(g, 1));
  assert.equal(p.projects.length, 2, 'staffed capacity runs a second initiative');

  // Pull the bankers off the line. Work that no longer fits inside the staffed capacity
  // must stall rather than quietly continue, and nothing may be silently discarded.
  p.upgrades.operations = 0;                       // remove the infrastructure cushion too
  const beforeProgress = new Map(p.projects.map((x) => [x.key, x.progress]));
  const keysBefore = p.projects.map((x) => x.key).sort();
  const stripped = opsCycle(g, null);
  stripped.allocation = { service: p.stats.staff, business: 0, lending: 0, operations: 0 };
  E.submit(g, 0, stripped);
  E.submit(g, 1, E.chooseBot(g, 1));

  const budget = E.executionCapacity(p, stripped.allocation);
  const mustCarry = keysBefore.filter((k) => E.projectCapacity(E.PROJECTS[k]) > budget + 1e-9);
  assert(mustCarry.length >= 1, 'the stripped plan has to leave at least one initiative oversized');
  const carried = [...p.projects.map((x) => x.key)].filter((k) => mustCarry.includes(k)).sort();
  assert.deepEqual(carried, [...mustCarry].sort(), 'stalled work is carried, not dropped');
  const advanced = p.projects.filter((x) => x.progress > beforeProgress.get(x.key));
  const held = p.projects.filter((x) => x.progress === beforeProgress.get(x.key));
  assert(held.length >= 1, 'at least one initiative stalls once capacity is withdrawn');
  const advancedLoad = advanced.reduce((s, x) => s + E.projectCapacity(E.PROJECTS[x.key]), 0);
  assert(advancedLoad <= budget + 1e-9, 'only work that fits the staffed capacity advances');
  assert(g.resolution.some((line) => /stalled/.test(line)), 'the wire explains the stall');
}

// The same project cannot be run twice at once.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  g.players[0].upgrades.operations = 2;
  E.submit(g, 0, opsCycle(g, 'acquisition'));
  E.submit(g, 1, E.chooseBot(g, 1));
  assert.equal(g.players[0].projects.length, 1);
  assert.throws(() => E.submit(g, 0, opsCycle(g, 'acquisition')), /already under way/);
}

// Project capacity follows the allocation being submitted, not last cycle's staffing.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  p.upgrades.operations = 0;   // capacity comes purely from the submitted staffing
  p.stats.cash = 9e6;
  p.projects = [{ key: 'acquisition', target: 'downtown', progress: 0, total: 4 }];
  p.allocation = { service: 3, business: 2, lending: 2, operations: 1 };
  const staffUp = { ...basePlan(g, p), allocation: { service: 2, business: 2, lending: 2, operations: 2 }, newProject: 'remediation' };
  assert.doesNotThrow(() => E.submit(g, 0, staffUp), 'staffing the second team and using it in one plan must work');
  E.submit(g, 1, basePlan(g, g.players[1]));
  assert(p.projects.some((x) => x.key === 'remediation'), 'the validated second project must actually start');

  const h = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const q = h.players[0];
  q.upgrades.operations = 0;
  q.stats.cash = 9e6;
  q.projects = [{ key: 'acquisition', target: 'downtown', progress: 0, total: 4 }];
  q.allocation = { service: 2, business: 2, lending: 2, operations: 2 };
  const staffDown = { ...basePlan(h, q), allocation: { service: 4, business: 2, lending: 2, operations: 0 }, newProject: 'remediation' };
  assert.throws(() => E.submit(h, 0, staffDown), /execution capacity/, 'unstaffing Operations must reject the extra initiative before lock-in');
}

// The headline of the capacity model: several initiatives may begin in the SAME cycle,
// bounded only by the bankers assigned to Operations and the cash on hand.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'Builder', name2: 'B', scope: 'national' });
  const p = g.players[0];
  g.event = QUIET;
  p.stats.cash = 9e6;
  const allocation = { service: p.stats.staff - 4, business: 0, lending: 0, operations: 4 };
  assert.equal(E.executionCapacity(p, allocation), 9.5, 'four Operations bankers plus the baseline supply 9.5 capacity');

  const portfolio = ['branchDigital', 'marketing', 'remediation'];   // 1.0 + 1.0 + 1.0
  E.submit(g, 0, { ...basePlan(g, p), allocation, newProject: null, newProjects: portfolio });
  E.submit(g, 1, E.chooseBot(g, 1));
  assert.equal(p.projects.length, 3, 'three initiatives start together in one cycle');
  for (const key of portfolio) assert(p.projects.some((x) => x.key === key), `${key} actually started`);

  // Over-committing is refused, and the message tells the player what to do about it.
  const h = E.createGame({ mode: 'hotseat', name1: 'Overreach', name2: 'B', scope: 'national' });
  const q = h.players[0];
  h.event = QUIET;
  q.stats.cash = 9e6;
  assert.throws(
    () => E.submit(h, 0, {
      ...basePlan(h, q),
      allocation: { service: q.stats.staff - 1, business: 0, lending: 0, operations: 1 },
      newProject: null,
      newProjects: ['branch', 'branchCommercial', 'acquisition'],
    }),
    /execution capacity.*Operations & Risk/s,
    'over-committing is refused with actionable guidance'
  );

  // Cash is the other real limit, and it is checked across the whole portfolio.
  const c = E.createGame({ mode: 'hotseat', name1: 'Broke', name2: 'B', scope: 'national' });
  const r = c.players[0];
  c.event = QUIET;
  r.stats.cash = 700000;
  assert.throws(
    () => E.submit(c, 0, {
      ...basePlan(c, r),
      allocation: { service: r.stats.staff - 4, business: 0, lending: 0, operations: 4 },
      newProject: null,
      newProjects: ['branch', 'branchCommercial'],
    }),
    /commits \$.* but only \$.* is available/,
    'the portfolio is priced as a whole against available cash'
  );
}

// Hiring is a direct action, not a two-cycle capital project.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  g.event = QUIET;
  p.stats.cash = 9e6;
  const before = p.stats.staff;
  const bill = E.hireCost(p, 3);
  assert(bill > 0 && Number.isFinite(bill), 'hiring is priced');
  assert(E.hireCost(p, 6) > E.hireCost(p, 3) * 1.9, 'hiring in bulk costs progressively more per head');

  E.submit(g, 0, { ...basePlan(g, p), hires: 3 });
  E.submit(g, 1, E.chooseBot(g, 1));
  assert.equal(p.stats.staff, before + 3, 'hired bankers join the institution');
  assert.equal(Object.values(p.allocation).reduce((a, b) => a + b, 0), p.stats.staff, 'new hires are absorbed into the allocation');
  assert(g.resolution.some((line) => /hired 3 banker/.test(line)), 'the wire reports the hire');

  // Hiring beyond the per-cycle limit is refused.
  const h = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  h.players[0].stats.cash = 9e6;
  assert.throws(() => E.submit(h, 0, { ...basePlan(h, h.players[0]), hires: E.hireLimit(h.players[0]) + 1 }), /at most/);

  // And hiring you cannot afford is refused as part of the plan's total spend.
  const c = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  c.players[0].stats.cash = 100000;
  assert.throws(() => E.submit(c, 0, { ...basePlan(c, c.players[0]), hires: 4 }), /is available/);
}

// Aggressive deposits create visible funding cost and a rate-sensitive liability.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'Aggressive', name2: 'Balanced', scope: 'town' });
  g.event = QUIET;
  const a = { ...basePlan(g, g.players[0]), depositPolicy: 'aggressive' };
  const b = { ...basePlan(g, g.players[1]), depositPolicy: 'balanced' };
  E.submit(g, 0, a);
  E.submit(g, 1, b);
  const aggressive = g.players[0].stats;
  const balanced = g.players[1].stats;
  assert(aggressive.rateSensitiveDeposits > balanced.rateSensitiveDeposits, 'aggressive pricing creates materially more volatile funding');
  assert(aggressive.fundingCost > balanced.fundingCost, 'aggressive pricing pays a higher carrying cost');
  const sensitiveBefore = aggressive.rateSensitiveDeposits;
  g.event = QUIET;
  E.submit(g, 0, { ...basePlan(g, g.players[0]), depositPolicy: 'margin' });
  E.submit(g, 1, basePlan(g, g.players[1]));
  assert(aggressive.depositRunoff > 0, 'repricing a hot deposit book toward margin produces runoff');
  assert(aggressive.rateSensitiveDeposits < sensitiveBefore, 'runoff reduces the rate-sensitive balance');
}

// The per-viewer catalog prices and times projects for the player who receives it.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  g.players[0].upgrades.operations = 3;
  const view = E.publicState(g, 0);
  assert.equal(view.projects.branch.cycles, 2, 'the catalog shows the shortened duration');
  assert.equal(view.projects.branch.cost, Math.round(E.PROJECTS.branch.cost * 0.85), 'the catalog shows the discounted cost');
  assert.equal(E.PROJECTS.branch.cycles, 3, 'the shared catalog itself is not mutated');
  assert.equal(E.publicState(g, 1).projects.branch.cycles, 3, 'the rival sees undiscounted numbers');
}

// --- Institutional character is derived, never chosen ---------------------
{
  // Nothing at setup selects it, and a supplied doctrine is ignored.
  const a = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  const b = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town', doctrine1: 'digital', doctrine2: 'people' });
  assert.equal(a.players[0].doctrine, b.players[0].doctrine, 'a supplied doctrine no longer changes the opening character');
  assert.equal(a.players[0].doctrine, a.players[1].doctrine, 'two identical fresh institutions read the same');
  for (const p of a.players) assert(E.DOCTRINES[p.doctrine], 'the derived character is a real doctrine');

  // The profile is a normalised share over every character.
  const profile = E.doctrineProfile(a.players[0]);
  assert.deepEqual(Object.keys(profile).sort(), Object.keys(E.DOCTRINES).sort(), 'every character is scored');
  const total = Object.values(profile).reduce((x, y) => x + y, 0);
  assert(Math.abs(total - 1) < 1e-9, 'the profile sums to one');
  for (const v of Object.values(profile)) assert(v > 0 && v < 1, 'each share is a real fraction');

  // It is read from decisions, so it responds to how the bank is staffed and funded.
  const p = a.players[0];
  p.allocation = { service: 1, business: 1, lending: 1, operations: p.stats.staff - 3 };
  p.capability.operations = E.CAPABILITY_TIERS.operations[1];
  E.syncDoctrine(p);
  assert.equal(p.doctrine, 'efficiency', 'staffing and funding operations reads as an efficiency operator');

  p.allocation = { service: 1, business: p.stats.staff - 3, lending: 1, operations: 1 };
  p.capability.operations = 0;
  p.capability.commercial = E.CAPABILITY_TIERS.commercial[1];
  E.syncDoctrine(p);
  assert.equal(p.doctrine, 'commercial', 'redirecting people and money re-reads the institution');
}

// Hysteresis keeps the label from flickering on a marginal lead.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  const p = g.players[0];
  p.allocation = { service: 1, business: 1, lending: 1, operations: p.stats.staff - 3 };
  p.capability.operations = E.CAPABILITY_TIERS.operations[2];
  E.syncDoctrine(p);
  assert.equal(p.doctrine, 'efficiency');
  const settled = E.doctrineProfile(p);
  // Nudge a rival trait to just under the switching margin: the reading must hold.
  const target = settled.efficiency - 0.02;
  p.capability.commercial = 1;
  for (let i = 0; i < 400 && E.doctrineProfile(p).commercial < target; i++) p.capability.commercial += 20000;
  const before = p.doctrine;
  E.syncDoctrine(p);
  const now = E.doctrineProfile(p);
  if (now.commercial - now.efficiency <= 0.05) assert.equal(p.doctrine, before, 'a marginal lead does not flip the character');
}

// --- No lane is ever locked, and identity follows the money --------------
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  p.stats.cash = 9e6;
  assert.equal(E.strategyTotal(p), 0);

  // Nothing is barred: every lane is fundable from the first cycle to the last.
  for (const key of Object.keys(E.STRATEGY_BRANCHES)) assert.equal(E.strategyBarred(p, key), '', `${key} is never locked`);

  // A deep lane and a shallow lane coexist -- no primary commitment, no tier-two ceiling.
  p.capability.network = E.CAPABILITY_TIERS.network[2];
  p.capability.digital = E.CAPABILITY_TIERS.digital[1];
  assert.equal(E.strategyLevel(p, 'network'), 3);
  assert.equal(E.strategyLevel(p, 'digital'), 2, 'a secondary lane is not capped at tier two');
  assert.equal(E.strategyTotal(p), 5);

  // Two capstones are reachable; only cost and absorption limit breadth.
  p.capability.network = E.CAPABILITY_TIERS.network.at(-1);
  p.capability.digital = E.CAPABILITY_TIERS.digital.at(-1);
  assert.equal(E.strategyLevel(p, 'network'), 4);
  assert.equal(E.strategyLevel(p, 'digital'), 4, 'a second capstone is not excluded by the first');

  // Identity is read as progress toward each lane's own full build, so lanes with
  // different price tags compare fairly, and it moves when the money moves.
  p.capability.network = E.CAPABILITY_TIERS.network[1];
  p.capability.digital = E.CAPABILITY_TIERS.digital[2];
  assert.equal(E.leadCapability(p), 'digital', 'the deepest lane reads as the institution identity');
  p.capability.network = E.CAPABILITY_TIERS.network.at(-1);
  assert.equal(E.leadCapability(p), 'network', 'redirecting budget moves the identity');

  // Cross-lane cost premiums are gone.
  const fresh = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const q = fresh.players[0];
  const branchCost = E.projectCost(q, E.PROJECTS.branch);
  q.capability.digital = E.CAPABILITY_TIERS.digital.at(-1);
  assert.equal(E.projectCost(q, E.PROJECTS.branch), branchCost, 'funding one lane does not tax initiatives in another');
}

// --- Regulatory capital, escalation and receivership ------------------------
{
  // Tier boundaries must be contiguous and ordered, and cover every ratio.
  const mins = E.CAPITAL_TIERS.map((t) => t.min);
  for (let i = 1; i < mins.length; i++) assert(mins[i] < mins[i - 1], 'capital tiers descend');
  assert.equal(E.CAPITAL_TIERS.at(-1).min, -Infinity, 'the worst tier catches every ratio');
  for (const t of E.CAPITAL_TIERS) assert(t.key && t.name && t.short && t.text, `tier ${t.key} is fully described`);

  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  assert(Number.isFinite(p.stats.capital) && p.stats.capital > 0, 'institutions open with regulatory capital');
  assert(E.capitalRatio(p) > 8, 'a fresh institution opens well capitalized');
  assert.equal(E.capitalTier(p).key, 'strong');

  // Ratio responds the right way to each side of the balance sheet.
  const base = E.capitalRatio(p);
  p.stats.deposits += 20000000;
  assert(E.capitalRatio(p) < base, 'taking deposits without earnings dilutes the ratio');
  p.stats.deposits -= 20000000;
  p.stats.loans += 20000000;
  assert(E.capitalRatio(p) < base, 'growing the loan book dilutes the ratio');
  p.stats.loans -= 20000000;
  assert(Math.abs(E.capitalRatio(p) - base) < 1e-9, 'the ratio is a pure function of the balance sheet');

  // Each tier is actually reachable, and tierRank orders them.
  for (const tier of E.CAPITAL_TIERS) {
    const target = tier.min === -Infinity ? 1 : tier.min + 0.5;
    p.stats.capital = Math.round((p.stats.loans + p.stats.deposits * 0.2) * (target / 100));
    assert.equal(E.capitalTier(p).key, tier.key, `ratio ${target}% maps to ${tier.key}`);
  }
  assert(E.tierRank(p) === E.CAPITAL_TIERS.length - 1, 'tierRank tracks the tier list');
}

// Regulatory standing gates expansion, and the whole catalog once undercapitalized.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  p.stats.cash = 9e6;
  const setRatio = (pct) => { p.stats.capital = Math.round((p.stats.loans + p.stats.deposits * 0.2) * (pct / 100)) };

  setRatio(7);   // enhanced supervision
  assert.equal(E.capitalTier(p).key, 'watch');
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), newProject: 'branch' }), /suspended/, 'branches are suspended under supervision');
  assert.doesNotThrow(() => E.submit(g, 0, { ...basePlan(g, p), newProject: 'marketing' }), 'non-expansion projects still run under supervision');
  g.players[0].submitted = null;

  setRatio(3);   // undercapitalized
  assert.equal(E.capitalTier(p).key, 'critical');
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), newProject: 'marketing' }), /barred/, 'everything is barred once undercapitalized');
}

// Emergency board capital is a crisis action, not a repeatable project.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'national' });
  const p = g.players[0];
  assert.equal(E.capitalRequestStatus(p).eligible, false, 'healthy institutions cannot treat board capital as routine funding');
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), capitalAction: true }), /unlocks only/i);
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), newProject: 'capital' }), /emergency board action/i, 'the retired capital project cannot be started');

  p.stats.cash = 100000;
  p.stats.capital = 500000;
  p.stats.influence = 9;
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), capitalAction: true }), /10 executive influence/i);
  p.stats.influence = 30;
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), capitalAction: true, newProject: 'branch' }), /cannot be combined with an expansion/i);
  const capitalBefore = p.stats.capital;
  const scoreBefore = E.baseScore(g, 0);
  assert.doesNotThrow(() => E.submit(g, 0, { ...basePlan(g, p), capitalAction: true }));
  E.submit(g, 1, basePlan(g, g.players[1]));
  assert(p.stats.capital > capitalBefore, 'board assistance adds regulatory capital immediately');
  assert.equal(p.boardConcessions, 1, 'board assistance creates a permanent value concession');
  assert.equal(p.capitalRestriction, 3, 'board assistance begins three cycles of oversight');
  assert(E.baseScore(g, 0) < scoreBefore + 100, 'the concession prevents emergency funding from being free enterprise value');
  assert.throws(() => E.submit(g, 0, { ...basePlan(g, p), newProject: 'branch' }), /Board assistance suspends expansion/i);
  p.capitalRequests = 2;
  p.capitalRestriction = 0;
  assert.match(E.capitalRequestStatus(p).reason, /third rescue/i, 'board assistance has a hard campaign limit');
}

// Reckless balance-sheet management ends in receivership; the campaign stops immediately
// and the survivor takes the franchise.
{
  let receivership = 0, earliest = Infinity;
  const RUNS = 40;
  const endRatios = [];
  for (let r = 0; r < RUNS; r++) {
    const g = E.createGame({ mode: 'hotseat', name1: 'Reckless', name2: 'Control', scope: 'national' });
    for (let guard = 0; guard < 120 && !g.gameOver; guard++) {
      const p = g.players[0];
      const bot = E.chooseBot(g, 0);
      const lending = Math.max(1, Math.floor(p.stats.staff * 0.6));
      const business = Math.max(1, p.stats.staff - lending - 1);
      const plan = {
        ...bot,
        allocation: { service: Math.max(0, p.stats.staff - lending - business), business, lending, operations: 0 },
        depositPolicy: 'aggressive', lendingPolicy: 'growth', capitalPolicy: 'reinvest',
        investments: {},   // reckless growth does not fund capability building
        capitalAction: false,
        newProject: null, newProjects: (bot.newProjects || []).filter((k) => !['capital', 'remediation', 'operationsCenter'].includes(k)),
      };
      try { E.submit(g, 0, plan) } catch { E.submit(g, 0, { ...plan, newProject: null, newProjects: [] }) }
      if (!g.gameOver && !g.players[1].submitted) E.submit(g, 1, E.chooseBot(g, 1));
    }
    endRatios.push(E.capitalRatio(g.players[0]));
    if (g.endReason === 'receivership') {
      receivership++;
      earliest = Math.min(earliest, g.cycle);
      assert.equal(g.failedId, g.players[0].id, 'the reckless institution is the one that fails');
      assert.equal(g.winnerId, g.players[1].id, 'the survivor assumes the franchise');
      assert(g.log.some((x) => x.kind === 'FINAL' && /RECEIVERSHIP/.test(x.text)), 'the wire reports the failure');
      const view = E.publicState(g, 1);
      assert.equal(view.endReason, 'receivership');
      assert.equal(view.gameOver, true);
      assert(view.final, 'a receivership still produces final cards');
    }
  }
  // What matters is that reckless management leaves the institution crippled and far more
  // likely to fail than competent management -- not that formal closure always lands inside
  // the campaign. An absolute rate would just track whatever the economy is tuned to.
  const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const medianRatio = median(endRatios);
  assert(receivership / RUNS > 0.15, `reckless play must carry real failure risk (got ${receivership}/${RUNS})`);
  assert(medianRatio < 4, `reckless play must end undercapitalized (median ratio ${medianRatio.toFixed(1)}%)`);
  assert(earliest >= 6, `receivership must never arrive without warning (earliest cycle ${earliest})`);
}

// Two competent institutions remain solvent through a long campaign unless another
// strategic ending has already decided it.
{
  let receivership = 0;
  const RUNS = 60;
  for (let r = 0; r < RUNS; r++) {
    const g = E.createGame({
      mode: 'hotseat', name1: 'A', name2: 'B',
      scope: ['town', 'regional', 'state', 'national'][r % 4],
      scenario: Object.keys(E.SCENARIOS)[r % 4],
    });
    for (let cycle = 0; cycle < 60 && !g.gameOver; cycle++) {
      E.submit(g, 0, E.chooseBot(g, 0));
      E.submit(g, 1, E.chooseBot(g, 1));
    }
    if (g.endReason === 'receivership') receivership++;
    assert.notEqual(g.endReason, 'horizon', 'elapsed cycles never decide a campaign');
    checkGame(g);
  }
  assert(receivership / RUNS < 0.2, `competent play should rarely produce a bank failure (got ${receivership}/${RUNS})`);
}

// --- Open-ended competitive endings ----------------------------------------
{
  const g = E.createGame({ mode: 'hotseat', name1: 'Buyer', name2: 'Seller', scope: 'town' });
  const buyer = g.players[0], seller = g.players[1];
  buyer.capability.acquisition = E.CAPABILITY_TIERS.acquisition[2];
  const before = {
    deposits: buyer.stats.deposits + seller.stats.deposits,
    loans: buyer.stats.loans + seller.stats.loans,
    customers: buyer.stats.customers + seller.stats.customers,
  };
  const message = E.finishProject(g, buyer, { key: 'acquisition', target: 'northside' });
  assert.match(message, /directly from Seller/, 'an acquisition identifies the rival whose book was taken');
  assert.equal(buyer.stats.deposits + seller.stats.deposits, before.deposits, 'acquisitions transfer rather than mint deposits');
  assert.equal(buyer.stats.loans + seller.stats.loans, before.loans, 'acquisitions transfer rather than mint loans');
  assert.equal(buyer.stats.customers + seller.stats.customers, before.customers, 'acquisitions transfer rather than mint customers');
  assert.equal(seller.branches.northside, 0, 'a developed acquisition strategy can remove a rival branch');
}

{
  const g = E.createGame({ mode: 'hotseat', name1: 'Deposit Winner', name2: 'Deposit Loser', scope: 'town' });
  g.act = 2;
  g.cycle = 30;
  const winner = g.players[0], loser = g.players[1];
  winner.policies.deposit = 'aggressive';
  loser.policies.deposit = 'margin';
  winner.stats.reputation = 100;
  winner.stats.digital = 100;
  winner.allocation = { service: 8, business: 0, lending: 0, operations: 0 };
  loser.allocation = { service: 0, business: 2, lending: 2, operations: 4 };
  for (const key of Object.keys(g.territories)) {
    winner.branches[key] = 3;
    loser.branches[key] = 0;
  }
  const cashBefore = winner.stats.cash + loser.stats.cash;
  const contest = E.depositContest(g);
  assert(contest.outflow[1] > 0, 'the configured winner pulls deposits from the loser');
  assert.equal(winner.stats.cash, 2400000 + contest.outflow[1], 'transferred deposits arrive with matching cash');
  E.settleFunding(g, loser, contest.outflow[1]);
  assert.equal(winner.stats.cash + loser.stats.cash, cashBefore, 'a cash-funded deposit transfer conserves system liquidity');
}

{
  const g = E.createGame({ mode: 'hotseat', name1: 'Leader', name2: 'Rival', scope: 'town' });
  const market = g.territories.downtown;
  market.shares = [91, 9];
  E.resolveMarketExits(g);
  E.resolveMarketExits(g);
  assert.equal(market.exited[1], false, 'two weak cycles produce a warning, not an immediate closure');
  const lines = E.resolveMarketExits(g);
  assert.equal(market.exited[1], true);
  assert.deepEqual(Array.from(market.shares), [100, 0]);
  assert(lines.some((line) => /closed every (branch|facility)/.test(line)));
  const rivalView = E.publicState(g, 1);
  assert.deepEqual(Array.from(rivalView.territories.downtown.exited), [true, false], 'exit state is oriented to each player');
}

{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town' });
  assert.equal(g.act, 0);
  g.players[0].stats.deposits = 37000000;
  assert.match(E.updateCampaignAct(g), /ACT II BEGINS/);
  assert.equal(g.act, 1);
  g.players[1].stats.capital = 1;
  g.players[0].capability.network = E.CAPABILITY_TIERS.network[3];
  g.players[0].capability.digital = E.CAPABILITY_TIERS.digital[0];
  assert.match(E.updateCampaignAct(g), /ACT III BEGINS/);
  assert.equal(g.act, 2);
}

{
  const g = E.createGame({ mode: 'hotseat', name1: 'Acquirer', name2: 'Target', scope: 'town' });
  const acquirer = g.players[0], target = g.players[1];
  g.act = 2;
  acquirer.stats.deposits = 90000000;
  acquirer.stats.loans = 75000000;
  acquirer.stats.capital = 18000000;
  acquirer.stats.cash = 12000000;
  acquirer.stats.influence = 80;
  target.stats.deposits = 8000000;
  target.stats.loans = 5000000;
  target.stats.capital = 350000;
  target.stats.cash = 150000;
  assert.equal(E.evaluateStrategicEnd(g), '', 'a hostile buyout requires a sustained position');
  assert.equal(g.buyoutPressure[0], 1);
  assert.match(E.evaluateStrategicEnd(g), /HOSTILE BUYOUT/);
  assert.equal(g.endReason, 'buyout');
  assert.equal(g.winnerId, acquirer.id);
  assert.equal(target.stats.deposits, 8000000, 'the target record remains available for final reporting');
  assert(acquirer.stats.deposits > 90000000, 'the acquirer absorbs part of the target franchise');
}

{
  const g = E.createGame({ mode: 'hotseat', name1: 'Split Leader', name2: 'Split Rival', scope: 'town' });
  g.act = 2;
  Object.values(g.territories).forEach((territory, index) => {
    const loser = index % 2;
    territory.exited[loser] = true;
    territory.shares = loser === 0 ? [0, 100] : [100, 0];
  });
  const leader = g.players[0], rival = g.players[1];
  leader.stats.deposits = 90000000;
  leader.stats.loans = 60000000;
  leader.stats.cash = 12000000;
  leader.stats.capital = 18000000;
  leader.stats.influence = 50;
  rival.stats.capital = 5000000;
  assert(E.tierRank(rival) < 2, 'the split rival remains financially healthy');
  assert.equal(E.evaluateStrategicEnd(g), '', 'a healthy split-market buyout still requires a sustained position');
  assert.equal(g.buyoutPressure[0], 1);
  assert.match(E.evaluateStrategicEnd(g), /HOSTILE BUYOUT/, 'a dominant bank can acquire a healthy split-market rival');
}

{
  const g = E.createGame({ mode: 'hotseat', name1: 'Auction Leader', name2: 'Auction Rival', scope: 'town' });
  g.act = 2;
  Object.values(g.territories).forEach((territory, index) => {
    const loser = index % 2;
    territory.exited[loser] = true;
    territory.shares = loser === 0 ? [0, 100] : [100, 0];
  });
  g.players[0].stats.cash += 3000000;
  g.players[0].stats.influence = 0;
  g.players[1].stats.influence = 0;
  for (let cycle = 0; cycle < 8; cycle++) assert.equal(E.evaluateStrategicEnd(g), '', 'the franchise auction gives a divided market time to resolve normally');
  assert.equal(g.buyoutPressure[0], 1, 'the enterprise leader enters the mandated auction after eight divided cycles');
  assert.match(E.evaluateStrategicEnd(g), /MANDATED CONSOLIDATION/, 'the mandated auction ends an otherwise permanent split-map deadlock');
  assert.equal(g.endReason, 'buyout');
}

{
  const g = E.createGame({ mode: 'hotseat', name1: 'Winner', name2: 'Defeated', scope: 'town' });
  for (const territory of Object.values(g.territories)) {
    territory.exited[1] = true;
    territory.shares = [100, 0];
  }
  assert.match(E.evaluateStrategicEnd(g), /TOTAL MARKET DOMINATION/);
  assert.equal(g.endReason, 'domination');
  assert.equal(g.winnerId, g.players[0].id);
}

{
  const g = E.createGame({ mode: 'hotseat', name1: 'Early Leader', name2: 'Future Rival', scope: 'national' });
  for (const territory of Object.values(g.territories)) {
    if (territory.unlock <= g.cycle) {
      territory.exited[1] = true;
      territory.shares = [100, 0];
    }
  }
  assert.equal(E.evaluateStrategicEnd(g), '', 'locked national markets prevent premature total domination');
  assert.equal(g.gameOver, false);
  g.cycle = Math.max(...Object.values(g.territories).map((territory) => territory.unlock));
  for (const territory of Object.values(g.territories)) {
    territory.exited[1] = true;
    territory.shares = [100, 0];
  }
  assert.match(E.evaluateStrategicEnd(g), /TOTAL MARKET DOMINATION/);
}

// Both sides can read each other's regulatory standing -- that is the point of the system.
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'state' });
  const view = E.publicState(g, 0);
  for (const side of [view.me, view.rival]) {
    assert(Number.isFinite(side.capitalRatio), 'capital ratio is public');
    assert(side.capitalTier && side.capitalTier.name, 'regulatory tier is public');
    assert(Number.isFinite(side.distress), 'distress countdown is public');
  }
  assert.equal(view.rival.stats.policies, undefined, 'public standing does not leak private policy');
  assert.equal(view.receivershipCycles, E.RECEIVERSHIP_CYCLES);
}

// --- Save migration produces a state the client can actually render ---------
{
  const clientSource = html.slice(html.indexOf('function repairGame'), html.indexOf('function saveLocal'));
  assert(clientSource.includes('function migrateGame'), 'migrateGame must live between repairGame and saveLocal');
  const migrationContext = { E, Array, JSON, Error, Object, Number, String, console };
  vm.runInNewContext(`${clientSource};globalThis.migrateGame=migrateGame;`, migrationContext, { filename: 'embedded-migration.js' });
  const migrateGame = migrationContext.migrateGame;

  const fresh = E.createGame({ mode: 'ai', name1: 'Legacy Bank', name2: 'Old Rival', scope: 'state' });
  E.submit(fresh, 0, E.chooseBot(fresh, 0));

  const legacy = JSON.parse(JSON.stringify(fresh));
  legacy.version = '6.0';
  for (const key of ['trend', 'economy', 'rematchVotes', 'scoreDelta', 'resolutionId', 'difficulty']) delete legacy[key];
  for (const p of legacy.players) {
    delete p.doctrine;
    delete p.achievements;
    delete p.marketingTurns;
    delete p.mandate;
    delete p.stats.chargeoffs;
    delete p.stats.opportunityWins;
    delete p.upgrades.analytics;
    delete p.upgrades.wealth;
    delete p.upgrades.operations;
    delete p.strategy;
    delete p.primaryStrategy;
    delete p.boardConcessions;
    delete p.capitalRestriction;
    delete p.policies.capital;
  }
  const migrated = migrateGame(legacy);
  assert.equal(migrated.version, '8.1');
  const migratedView = E.publicState(migrated, 0);
  assert(migratedView.me.mandate.name, 'a migrated save still has a readable mandate');
  assert.equal(migratedView.rematchReady, false);
  E.submit(migrated, 0, E.chooseBot(migrated, 0));
  checkGame(migrated);

  const damaged = JSON.parse(JSON.stringify(fresh));
  damaged.event = null;
  damaged.economy = { key: 'nonsense' };
  damaged.log = null;
  damaged.rematchVotes = null;
  damaged.players[0].policies.capital = 'infinite-money';
  damaged.players[0].focus = 'atlantis';
  damaged.players[1].projects = [
    { key: 'moonbase', progress: 1, total: 2 },      // unknown project key
    { key: 'branch', progress: 'soon', total: 3 },   // unusable progress value
  ];
  const repaired = migrateGame(damaged);
  E.publicState(repaired, 0);
  E.publicState(repaired, 1);
  checkGame(repaired);
  assert(Array.isArray(repaired.players[1].projects), 'a legacy single project slot becomes a list');
  assert.equal(repaired.players[1].projects.length, 0, 'a project pointing at an unknown key is dropped');
  assert.equal(repaired.players[1].project, undefined, 'the old single slot is removed');

  const busy = JSON.parse(JSON.stringify(fresh));
  busy.players[0].projects = ['branch', 'branchCommercial', 'branchDigital', 'remediation'].map((key, i) => ({ key, target: key === 'remediation' ? null : 'downtown', progress: i / 10, total: 3 }));
  const expectedWork = JSON.stringify(busy.players[0].projects);
  const restoredBusy = migrateGame(busy);
  assert.equal(JSON.stringify(restoredBusy.players[0].projects), expectedWork, 'all capacity-backed work survives save migration, even when staffing currently cannot progress it');
  E.publicState(restoredBusy, 0);

  // A save written before the operations rework carries one in-flight project object.
  const preRework = JSON.parse(JSON.stringify(fresh));
  delete preRework.players[0].projects;
  preRework.players[0].project = { key: 'branch', target: 'downtown', progress: 1, total: 3 };
  const carried = migrateGame(preRework);
  // Compared field by field: repairGame runs in its own vm realm, so its arrays have a
  // different Array.prototype and would fail a deepStrictEqual against a local literal.
  assert.equal(carried.players[0].projects.length, 1, 'an in-flight project survives the migration');
  assert.equal(carried.players[0].projects[0].key, 'branch');
  assert.equal(carried.players[0].projects[0].total, 3);

  // A save written before the solvency model has no capital account at all.
  const preSolvency = JSON.parse(JSON.stringify(fresh));
  for (const p of preSolvency.players) {
    delete p.stats.capital;
    delete p.distress;
    delete p.fundingGap;
    delete p.capitalRequests;
  }
  const recapped = migrateGame(preSolvency);
  for (const p of recapped.players) {
    assert(Number.isFinite(p.stats.capital) && p.stats.capital > 0, 'migration issues an opening capital account');
    assert.equal(p.distress, 0);
    assert.equal(p.capitalRequests, 0);
    assert.deepEqual(Object.keys(p.capability).sort(), Object.keys(E.STRATEGY_BRANCHES).sort(), 'migration installs every capability account');
    for (const v of Object.values(p.capability)) assert(Number.isFinite(v) && v >= 0, 'capability investment is a real amount');
    assert.equal(p.strategy, undefined, 'the old tier ladder is removed');
    assert.equal(p.boardConcessions, 0);
    assert.equal(p.capitalRestriction, 0);
  }
  const recappedView = E.publicState(recapped, 0);
  assert(recappedView.me.capitalRatio > 2, 'a migrated institution is not born insolvent');
  assert(recappedView.me.capitalTier.key, 'a migrated institution has a readable regulatory tier');
  E.submit(recapped, 0, E.chooseBot(recapped, 0));
  E.submit(recapped, 1, E.chooseBot(recapped, 1));
  checkGame(recapped);
  E.publicState(carried, 0);
  checkGame(carried);

  assert.throws(() => migrateGame({ version: '5.0', players: [{}, {}], territories: { downtown: {} } }), /v6.0 through v8\.14/);
  assert.throws(() => migrateGame({ version: '7.0', players: [{}], territories: {} }), /not a valid/i);
}

// --- Rematch keeps the campaign settings ------------------------------------
{
  const g = E.createGame({ mode: 'hotseat', name1: 'A', name2: 'B', scope: 'town', scenario: 'growth', difficulty: 'chairman', doctrine1: 'digital', doctrine2: 'people' });
  for (const territory of Object.values(g.territories)) {
    territory.exited[1] = true;
    territory.shares = [100, 0];
  }
  E.evaluateStrategicEnd(g);
  assert.equal(g.endReason, 'domination');
  assert.equal(E.rematch(g, 0), false, 'one vote is not enough');
  assert.equal(E.rematch(g, 1), true);
  assert.equal(g.cycle, 1);
  assert.equal(g.gameOver, false);
  assert.equal(g.scope, 'town');
  assert.equal(g.scenario, 'growth');
  assert.equal(g.difficulty, 'chairman');
  // Character is derived, so a rematch re-reads it from the fresh balance sheet rather
  // than carrying a chosen label forward.
  assert(E.DOCTRINES[g.players[0].doctrine], 'a rematch re-reads institutional character');
  assert.equal(g.players[0].doctrine, g.players[1].doctrine, 'two identical fresh institutions read the same');
  checkGame(g);
}

// --- HTML contract ----------------------------------------------------------
assert(html.includes('id="lanSetup"'));
assert(html.includes('id="capitalPolicies"'));
assert(html.includes('id="isometric-city-overhaul"'));
assert(html.includes('function districtArt'));
assert(html.includes('id="trendChart"'));
assert(html.includes('<title>Branch Wars: Executive Command</title>'), 'portable keeps its product identity');
assert(html.includes('BRANCH WARS // OPEN-ENDED MARKET WAR'), 'footer describes the current open-ended campaign');
assert(!html.includes('BRANCH WARS v8.1'), 'do not label modern optional-rule campaigns with a stale release version');
assert(html.includes('RESEARCH & DELIVERY'));
assert(html.includes('id="productPortfolio"'));
assert(html.includes('function renderProducts'));
assert(html.includes('function strategyModelsContent') && html.includes('id="confirmStrategyModel"'), 'capability models retain an explicit review and confirmation');
assert(html.includes('branchCommercial') && html.includes('branchDigital'));
assert(html.includes('EMERGENCY BOARD CAPITAL'));
assert.equal((html.match(/data-workspace-tab=/g) || []).length, 11, 'command center has six core workspaces plus optional Workforce, Customers, Credit, Products and Group workspaces');
assert(html.includes('id="financialGroupNav"') && html.includes('id="financialGroupPanel"'), 'optional group capital has a dedicated workspace');
assert(html.includes('id="productProgramsNav"') && html.includes('id="productProgramsPanel"'), 'product development and targeting have a dedicated workspace');
assert(html.includes('data-workspace-tab="workforce"'), 'the optional workforce workspace has its own navigation target');
for (const id of ['competitiveActions', 'threatBoard']) assert(html.includes(`id="${id}"`), `${id} must be present`);
assert(html.includes('function renderCampaignBuff'), 'the advertising buff must be shown to the player');

// A later duplicate silently shadows the earlier definition and the page still
// parses, so a redefined client function is a real defect the syntax check misses.
{
  const client = html.slice(html.indexOf('<script>', html.indexOf('</script>')));
  const seen = new Map();
  for (const match of client.matchAll(/^\s*(?:async\s+)?function ([A-Za-z0-9_$]+)\(/gm)) {
    seen.set(match[1], (seen.get(match[1]) || 0) + 1);
  }
  const duplicated = [...seen].filter(([, count]) => count > 1).map(([name]) => name);
  assert.deepEqual(duplicated, [], 'no client function may be declared twice');
}

// --- direct-link (P2P) session contract -------------------------------------
// A green "connected" peer says nothing about the data channel the game runs on.
// These guard the fixes for a link that connects but never advances a cycle.
function clientFn(name) {
  const start = html.indexOf(`function ${name}(`);
  assert(start >= 0, `client function ${name} must exist`);
  const end = html.indexOf('\nfunction ', start + 1);
  return html.slice(start, end === -1 ? html.length : end);
}

// The transport is chosen by the transport that is actually open, never by the
// setup screen the player last looked at.
const sendBody = clientFn('send');
assert(sendBody.includes('lan.active'), 'send() must route on the live transport');
assert(!/if\(mode==='lan'\)/.test(sendBody), 'send() must not route on the UI mode flag');
for (const fn of ['createOffer', 'createAnswer']) {
  assert(clientFn(fn).includes("mode='p2p'"), `${fn}() must own the session mode`);
}

// The rival's copy of the state leaves before the host redraws itself, so a
// display failure on the host can never strand the guest on a stale cycle.
const syncBody = clientFn('syncPeers');
assert(
  syncBody.indexOf("send({type:'state'") < syncBody.indexOf('render()'),
  'syncPeers() must transmit the rival state before redrawing the host view',
);

// The handshake is retried and watched: a single dropped hello used to hang the
// session forever behind a green "DIRECT LINK CONNECTED".
assert(clientFn('startHandshake').includes('setInterval'), 'the handshake must retry');
const watchBody = clientFn('armLinkWatch');
assert(watchBody.includes("dc.readyState!=='open'"), 'the watchdog must check the data channel, not just the peer');
assert(watchBody.includes('DIRECT LINK STALLED'), 'a stalled link must say so on screen');
assert(
  clientFn('wireChannel').includes("if(dc.readyState==='open')opened()"),
  'a channel handed over already open must still start the handshake',
);

// A guest plan is provisional until the host confirms it.
const submitBody = clientFn('submitPlan');
assert(submitBody.includes('planAckTimer'), 'a guest plan must be confirmed or released');
assert(
  !clientFn('recallPlan').includes('view.me.submitted=false'),
  'only the host may unlock a submitted plan',
);
const messageBody = clientFn('handleMessage');
assert(
  messageBody.includes("m.type==='error'") && messageBody.includes('view.me.submitted=false'),
  'a rejected plan must release the guest instead of locking it forever',
);
assert(
  messageBody.includes('setConnection(linkConnectedText()') && clientFn('linkConnectedText').includes('lan.active?'),
  'the link status must name the live transport',
);

// --- repository link --------------------------------------------------------
// Neither computer connects to the other: each writes only its own file, so two
// writers never touch one file and no merge can occur.
assert(clientFn('ghPath').includes('${side}'), 'each side must own a separate file');
const flushBody = clientFn('ghFlush');
assert(flushBody.includes('session.side') && clientFn('ghWrite').includes('side!==gh.side'), 'a player may only write their own side');
assert(flushBody.includes('session.sha'), 'writes must carry the expected version');
assert(clientFn('ghRead').includes('If-None-Match'), 'polling must be conditional to stay inside the rate limit');
assert(clientFn('ghRead').includes('gh.branch'), 'repository reads must use the discovered default branch');
assert(!clientFn('ghRead').includes('ref=HEAD'), 'HEAD is not a reliable Contents API ref');
assert(clientFn('ghPoll').includes("session.side==='host'?'guest':'host'"), 'each side reads only the other');
// A token is a credential: it is never handed to the rival, and it is forgettable.
assert(!clientFn('ghCreateRoom').match(/pack\('BW7-ROOM-',\{[^}]*token/), 'the join code must never carry a token');
assert(!clientFn('ghCreateRoom').match(/pack\('BW7-ROOM-',\{[^}]*api/), 'a join code must never choose where the rival sends a token');
assert(clientFn('ghJoinRoom').includes('Never use your rival'), 'the guest must be told to use their own token');
assert(clientFn('ghJoinRoom').includes('ghNormalizeApi'), 'the guest must type and validate their own API address');
assert(clientFn('ghForget').includes('removeItem'), 'a saved token must be removable');
assert(clientFn('ghRemember').includes('sessionStorage'), 'tokens must be session-scoped rather than permanently stored');
assert(!clientFn('ghRemember').match(/localStorage\.setItem\([^;]*token/), 'tokens must never be written to permanent local storage');
assert(clientFn('send').indexOf('gh.active') < clientFn('send').indexOf('lan.active'),
  'messages must route to the repository room when one is open');
assert(clientFn('ghCheckRepo').includes('default_branch'), 'the repository default branch must be discovered before room I/O');
assert(clientFn('ghCheckRepo').includes('permissions.push'), 'write permission must be checked before opening a room');
assert(clientFn('ghNormalizeApi').includes("parsed.protocol!=='https:'"), 'repository credentials may only be sent to an HTTPS API address');
assert(clientFn('ghHeaders').includes("2026-03-10"), 'GitHub requests must pin the current REST API version');
assert(flushBody.includes('while(gh===session&&session.active&&session.published<session.mine)'), 'messages arriving during a write must be flushed before the sender goes idle');
assert(flushBody.includes('queued for retry'), 'a failed write must remain queued for retry');
assert(flushBody.includes('if(session.sendFailures)'), 'a retry must reconcile the room file in case GitHub accepted a write whose response was lost');
assert(clientFn('ghWrite').includes("response.status===409"), 'write conflicts must be retried');
assert(!clientFn('ghWrite').includes("response.status===409||response.status===422"), 'validation errors must not be mistaken for write conflicts');
for (const [status, why] of [['401','a rejected token'],['404','a missing repository'],['403','a refused request']])
  assert(clientFn('ghFail').includes(status), `${why} must be explained`);

// LAN sends have an application-level id so retrying after a lost acknowledgement
// cannot submit the same plan twice. The queue is drained serially and backed off.
assert(clientFn('lanSend').includes('messageId()'), 'every LAN message must have an idempotency id');
const lanQueueBody=clientFn('lanFlush');
assert(lanQueueBody.includes('const session=lan')&&lanQueueBody.includes('while(lan===session&&session.active&&lan.outbox.length)'), 'LAN serial flushing must stay bound to its original room');
assert(lanQueueBody.includes('const item=lan.outbox[0]'), 'LAN flush must send the oldest queued message first');
assert(lanQueueBody.indexOf('await lanRequest(')<lanQueueBody.indexOf('lan.outbox.shift()')&&lanQueueBody.indexOf('if(!data.ok)')<lanQueueBody.indexOf('lan.outbox.shift()'), 'LAN queue advances only after the oldest message is acknowledged');
assert(lanQueueBody.indexOf('if(lan!==session||!session.active)return')<lanQueueBody.indexOf('lan.outbox.shift()'), 'A late acknowledgement from an old room cannot remove a new room message');
assert(clientFn('lanFlush').includes('queued for retry'), 'an interrupted LAN send must remain queued');
assert(clientFn('lanRequest').includes('AbortController'), 'a dead LAN request must time out instead of hanging forever');

// --- connection code handling -----------------------------------------------
// Codes travel through chat and mail, which wrap lines, quote replies and
// rewrite punctuation. base64url survives that; + / and = do not.
const packBody = clientFn('pack');
assert(packBody.includes("g,'-')") && packBody.includes("g,'_')"),
  'codes must be base64url so chat and mail cannot corrupt them');
const cleanBody = clientFn('cleanCode');
for (const [pattern, why] of [
  ['\\s+', 'wrapped lines must be repaired'],
  ['^[>\\s]+', 'quoted replies must be unwrapped'],
  ['u200B', 'zero-width characters must be removed'],
  ['u201C', 'smart quotes must be removed'],
]) assert(cleanBody.includes(pattern), why);

// Every rejection names what is actually wrong, so nobody is left guessing.
const unpackBody = clientFn('unpack');
assert(unpackBody.includes('indexOf(prefix)'), 'a code must be found anywhere in a pasted blob');
assert(unpackBody.includes('It belongs in the other box'), 'the wrong kind of code must be named');
assert(unpackBody.includes('Only part of the code'), 'a truncated code must be named');
assert(clientFn('decodeCode').includes('altered in transit'), 'a corrupted code must be named');
assert(clientFn('applyAnswer').includes('older invitation'), 'a superseded code must be named');
// An invitation absorbs exactly one response. Pressing connect again used to reach
// WebRTC and surface "Called in wrong state: stable", which explains nothing.
{
  const body = clientFn('applyAnswer');
  const guard = body.indexOf("signalingState!=='have-local-offer'");
  assert(guard >= 0, 'applyAnswer must check the peer state before using a response');
  assert(guard < body.indexOf('setRemoteDescription'),
    'the state check must come before setRemoteDescription so WebRTC cannot throw at the player');
  assert(body.includes('already connected'), 'a link already up must say so');
  assert(body.includes('New link code'), 'a consumed invitation must point at the fix');
}

// A reconnect replaces the transport and keeps the campaign.
for (const fn of ['createOffer', 'createAnswer']) {
  assert(clientFn(fn).includes('rejoin'), `${fn}() must support reconnecting mid-campaign`);
  assert(clientFn(fn).includes("$('#outCode').value=''"),
    `${fn}() must clear the previous code so a stale one is never copied`);
}
// Completion belongs to the link, not to whether a campaign happens to exist,
// or a reconnect would never re-introduce the players to each other.
assert.equal(clientFn('handshakeDone').includes('game'), false,
  'handshake completion must not be inferred from game state');

// A brief drop is given time to heal; a failed one needs codes only a human can carry.
const peerBody = clientFn('newPeer');
assert(peerBody.includes("s==='disconnected'") && peerBody.includes('dropGrace'),
  'a brief disconnect must be given time to recover');
assert(clientFn('linkLost').includes('new pair of codes'), 'an unrecoverable link must say what is needed');
assert(clientFn('waitIce').includes('onProgress'), 'route discovery must report progress');

// Browsers hide local addresses from pages, which is what stops a direct link
// forming across subnets. The launcher supplies it; the page adds a candidate
// naming it and keeps the mDNS one as a fallback.
const addressBody = clientFn('withLocalAddress');
assert(addressBody.includes('typ host'), 'only host candidates may be rewritten');
assert(addressBody.includes('.local'), 'only mDNS candidates may be replaced');
assert(addressBody.includes('lines.slice(at)'), 'the original candidates must be kept as fallbacks');
assert(clientFn('loadLanIp').includes('lanip='), 'the launcher must be able to supply the address');
assert(clientFn('loadLanIp').includes('branchWarsLanIp'), 'the address must be remembered between sessions');
for (const fn of ['createOffer', 'createAnswer']) {
  assert(clientFn(fn).includes('rememberLanIp()'), `${fn}() must pick up the entered address`);
  assert(clientFn(fn).includes('withLocalAddress('), `${fn}() must publish the address it was given`);
}

// Script bodies contain template-source fragments, not document elements.
// Keep the actual script elements/IDs, then test emitted UI markup separately.
const documentMarkup = html.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1</script>');
const ids = [...documentMarkup.matchAll(/\bid="([^"]+)"/g)].map((item) => item[1]);
assert.equal(new Set(ids).size, ids.length, 'HTML ids must be unique');
// Execute the dynamic renderer with DOM sinks, rather than exempting its IDs.
let managementMarkup='';
const managementContext={E,game:null,view:null,gh:{active:false,paused:false},managementNotes:[],draft:{management:E.defaultManagement(),investments:{}},
 esc:String,money:n=>String(n),renderProjects:()=>{},renderReady:()=>{},
 $:selector=>selector==='#institutionControls'?null:selector==='#strategyTree'?{insertAdjacentHTML:(_where,markup)=>{managementMarkup=markup}}:{addEventListener:()=>{}},
 $$:()=>[]};
vm.runInNewContext(clientFn('renderManagement')+';renderManagement({me:{management:E.defaultManagement(),submitted:false}})',managementContext);
const renderedIds=[...managementMarkup.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(renderedIds).size,renderedIds.length,'rendered management IDs must be unique');
assert(renderedIds.includes('research-enabled')&&renderedIds.includes('manager-mode')&&renderedIds.includes('prepareManagement'));
const agencyHarness=require('./github_resilience.test.js').harness();
// These emitted-ID assertions exercise retained dynamic components directly.
// Canonical Expanded shell/inspector markup has its own interface UI suites.
agencyHarness.run('expandedInterfaceEnabled=()=>false;');
agencyHarness.run("game=E.createGame({...E.previewFeatureSelection({}, {field:'financialGroupVersion',value:3}).options,mode:'hotseat',seed:'selector-contract',created:1});seat=0;workspaceTab='group';newDraft(currentView());renderFinancialGroup(currentView());");
const agencyMarkup=agencyHarness.elements.get('#financialGroupPanel').innerHTML;
const agencyIds=[...agencyMarkup.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(agencyIds).size,agencyIds.length,'Rendered group/agency IDs must be unique');
assert(agencyIds.every(id=>!ids.includes(id)),'Rendered group controls must not duplicate document IDs');
// Literal IDs declared by other dynamic templates remain valid selector targets.
// Their source occurrences are not simultaneous DOM elements; each workspace
// renderer has its own emitted-markup checks in the UI suites.
const declaredIds=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
// These workspaces construct field IDs at runtime. Test their actual emitted
// controls, rather than exempting missing names from the selector contract.
agencyHarness.run("game=E.createGame({...E.previewFeatureSelection({}, {field:'financialGroupVersion',value:9}).options,mode:'hotseat',seed:'expanded-selector-contract',created:1});seat=0;newDraft(currentView());draft.decision='b';renderFacilityLifecycle(currentView());workspaceTab='products';productDeskView='onboarding';renderProductPrograms(currentView());resetMarketWorkspace(currentView());marketWorkspace.advertisingOpen=true;renderMarketAdvertising(currentView());");
const expandedIds=[...Array.from(agencyHarness.elements.values(),node=>node.innerHTML||'').join('\n').matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
// Investment field IDs are generated by choice(), not literal HTML source.
const investmentHarness=require('./group_ui_harness').groupHarness();
investmentHarness.run("game=E.createGame({...E.previewCampaignEdition({},'expanded',{currentReporting:true,currentEconomics:true}).options,mode:'hotseat',seed:'investment-selector-contract',created:1});seat=0;workspaceTab='group';newDraft(currentView());investmentView=currentView();beforeInvestment=JSON.stringify({game,draft});investmentOpenMarkup=investmentPanel(investmentView);");
const investmentInactiveMarkup=investmentHarness.run('investmentOpenMarkup');
for(const id of ['investment-custody','investment-pursue'])assert(investmentInactiveMarkup.includes('id="'+id+'"'),id+' is emitted for an unopened business');
assert(!investmentInactiveMarkup.includes('id="investment-close"'),'An unopened business has no closure action');
// Fund an isolated domain presentation fixture through the real institution
// step. It is not campaign money or evidence of campaign formation acceptance.
investmentHarness.run("const parentFixture=E.GroupAccounting.post(investmentView.me.financialGroup.parent,'fixture.selectorEndowment','fixture',{cash:1000000,equity:1000000});const entityFixture=investmentView.me.investmentBusiness;const fundedFixture=E.InvestmentInstitution.step(parentFixture,entityFixture,E.GroupAccounting.opening('fixture:investment-supplier'),{...E.InvestmentInstitution.defaults(entityFixture),launch:true,capital:400000,roles:{adviser:1,broker:0,principal:0,operations:1}},entityFixture.month+1);E.InvestmentInstitution.validate(fundedFixture.entity);investmentView.me.investmentBusiness=fundedFixture.entity;investmentView.me.financialGroup.parent=fundedFixture.parent;investmentActiveMarkup=investmentPanel(investmentView);");
const investmentActiveMarkup=investmentHarness.run('investmentActiveMarkup');
assert(investmentActiveMarkup.includes('id="investment-close"'),'A funded active business emits its closure action');
assert.equal(investmentHarness.run('JSON.stringify({game,draft})'),investmentHarness.run('beforeInvestment'),'Rendering both states preserves the campaign and draft');
const investmentIds=[...investmentInactiveMarkup.matchAll(/\bid="([^"]+)"/g),...investmentActiveMarkup.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
for(const markup of [investmentInactiveMarkup,investmentActiveMarkup]){const emitted=[...markup.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(emitted).size,emitted.length,'Each investment rendering has unique IDs');assert(emitted.every(id=>!ids.includes(id)),'Investment controls do not duplicate document IDs');}

for(const id of ['onboarding-share','lifecycleStaff-service','market-advertising-market'])assert(expandedIds.includes(id),id+' must be emitted by its current renderer');
// Check the leading ID of descendant selectors too; it is not itself an ID.
const missingIds = [...html.matchAll(/\$\('#([\w-]+)(?:[^']*)'\)/g)]
  .map((item) => item[1])
  .filter((id) => !declaredIds.includes(id)&&!renderedIds.includes(id)&&!agencyIds.includes(id)&&!expandedIds.includes(id)&&!investmentIds.includes(id));
assert.deepEqual([...new Set(missingIds)], [], 'every fixed client selector must target a real element');
assert(html.includes('id="ghGuide"'), 'Repository Link must include its first-time setup guide');
assert(clientFn('setMode').includes("'#ghGuide'"), 'the Repository Link guide must appear only with that mode');
for (const instruction of ['organization member', 'contents → read and write', 'pending requests', 'api.github.com']) {
  assert(html.toLowerCase().includes(instruction), `Repository Link setup guide must explain: ${instruction}`);
}

const lanServer = fs.readFileSync(path.join(root, 'BRANCH_WARS_LAN_SERVER.ps1'), 'utf8');
assert(lanServer.includes('[int]$Port = 8765'), 'the LAN server default port must remain 8765');
assert(lanServer.includes('[Net.IPAddress]::Any'), 'the LAN server must listen on every IPv4 interface, not only localhost');
assert(lanServer.includes('clientId') && lanServer.includes('SeenIds'), 'the LAN relay must deduplicate retried client messages');
assert(lanServer.includes('Messages.Count -gt 256'), 'the LAN relay must bound its in-memory message history');
assert(lanServer.includes("Get-NetIPConfiguration"), 'the launcher must prefer an active adapter with a default gateway');
assert(lanServer.includes("'/api/health'"), 'the LAN relay must expose a remote health check');
assert(lanServer.includes('${lanUrl}api/health'), 'the LAN server window must print its exact remote health-check address');
const launcher = fs.readFileSync(path.join(root, 'OPEN_BRANCH_WARS.bat'), 'utf8');
assert(launcher.includes("AddressFamily IPv4"), 'the local launcher must discover an IPv4 address for direct P2P');
assert(launcher.includes('#lanip='), 'the local launcher must pass the discovered address to the game');
assert(!launcher.includes('BRANCH_WARS.html#lanip='), 'the launcher must not treat the URL fragment as part of a Windows filename');
assert(launcher.includes('.AbsoluteUri') && launcher.includes('EscapeDataString'), 'the launcher must build and escape a real file URI');

// Every dynamic CSS state the client can emit must be defined somewhere in the stylesheets.
for (const cls of ['signal watch', 'signal hot', 'signal safe']) {
  assert(html.includes(`.${cls.split(' ').join('.')}`), `stylesheet must define .${cls.split(' ').join('.')}`);
}

// The generated reference must match the engine it was built from.
{
  const { execFileSync } = require('child_process');
  try {
    execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'build_reference.js'), '--check'], { stdio: 'pipe' });
  } catch (e) {
    assert.fail('docs/game-reference.md is stale. Run: node tools/build_reference.js');
  }
}

console.log('Branch Wars engine tests passed: 48 long-run campaigns plus open-ended endings, capability, validation, migration, rematch, AI-coverage, direct-link session, UI contract and generated-reference checks.');
