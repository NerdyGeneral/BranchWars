/* Core IIII · Advanced research supplements the existing operating models.
   A project is funded from normal project cash. No pending instructions
   are needed to reconstruct either benefits or prerequisites from a save. */
(function(root){
  'use strict';
  const {min,max,floor,ceil}=Math;
  const families={
    network:['Network & markets','Local service','Office network'],
    digital:['Digital systems','Customer channels','Automation & analytics'],
    commercial:['Commercial banking','Treasury & payments','Commercial credit'],
    operations:['Operations & delivery','Delivery capacity','Controls & projects'],
    acquisition:['Acquisitions & integration','Deal terms','Integration'],
    risk:['Risk & capital','Credit risk','Supervision & capital'],
    marketing:['Marketing & analytics','New customers','Retention'],
    wealth:['Wealth management','Financial planning','Private banking']
  };
  const prices=[100000,140000,180000,140000,180000,260000],monthly=100000;
  const nodes={},trees={};
  // Foundation, two independent routes of two projects, then a shared final project.
  function family(key,items){
    trees[key]=items.map(([id,name,effect,note],i)=>{
      nodes[id]={key,id,name,effect,note,index:i,price:prices[i]};
      return id;
    });
  }
  family('network',[
    ['marketPlanning','Market Planning',{review:5},'Review five extra applications a month.'],
    ['localServiceDesign','Local Service Design',{deposit:1.06}],
    ['relationshipRetention','Relationship Retention',{churn:.90}],
    ['hubNetworkPlanning','Hub Network Planning',{service:2}],
    ['standardOfficeRollout','Standard Office Rollout',{branchCost:.90}],
    ['integratedNetwork','Integrated Network',{overhead:.94}]
  ]);
  family('digital',[
    ['digitalArchitecture','Digital Architecture',{review:8},'Review eight extra applications a month.'],
    ['selfServiceOnboarding','Self-Service Onboarding',{review:12},'Review twelve extra applications a month.'],
    ['omnichannelServicing','Omnichannel Servicing',{overhead:.95}],
    ['workflowAutomation','Workflow Automation',{service:2}],
    ['creditAnalytics','Validated Credit Analytics',{loss:.92}],
    ['integratedDigitalBank','Integrated Digital Bank',{overhead:.96,retail:.03}]
  ]);
  family('commercial',[
    ['relationshipPlanning','Relationship Planning',{commercial:1}],
    ['cashManagementDesign','Cash-Management Design',{serviceBid:3}],
    ['paymentsIntegration','Payments Integration',{service:3}],
    ['sectorUnderwriting','Sector Underwriting',{loss:.94}],
    ['relationshipPricing','Relationship Pricing',{fees:1.06}],
    ['corporateServiceDelivery','Corporate Service Delivery',{commercial:2,fees:1.04}]
  ]);
  family('operations',[
    ['processMapping','Process Mapping',{overhead:.98}],
    ['serviceQueueDesign','Service Queue Design',{service:2}],
    ['standardizedDelivery','Standardized Delivery',{execution:1}],
    ['operationalControls','Operational Controls',{risk:1}],
    ['programmeManagement','Programme Management',{branchCost:.94,conversion:.94}],
    ['scalableOperations','Scalable Operations',{overhead:.95}]
  ]);
  family('acquisition',[
    ['dealDiligence','Deal Diligence',{conversion:.95}],
    ['acquisitionValuation','Acquisition Valuation',{conversion:.93}],
    ['negotiationPreparation','Negotiation Preparation',{integration:5}],
    ['customerTransition','Customer Transition',{integration:4}],
    ['operatingIntegration','Operating Integration',{execution:.75}],
    ['repeatableAcquisition','Repeatable Acquisition Programme',{integration:4,conversion:.90}]
  ]);
  family('risk',[
    ['underwritingStandards','Underwriting Standards',{loss:.94}],
    ['creditMonitoring','Credit Monitoring',{cure:.08},'Eight percentage points more borrowers cure missed payments.'],
    ['workoutMethods','Workout Methods',{loss:.85}],
    ['complianceProgramme','Compliance Programme',{risk:1}],
    ['capitalPlanning','Capital Planning',{lending:1}],
    ['integratedRiskControls','Integrated Risk Controls',{loss:.92}]
  ]);
  family('marketing',[
    ['segmentation','Customer Segmentation',{deposit:1.025}],
    ['attribution','Campaign Attribution',{commercial:1},'Track applications and funded accounts in advertised markets.'],
    ['referrals','Referral Networks',{commercial:2,retail:.04}],
    ['exitSignals','Exit Signals',{churn:.91},'Identify the district with the most households expected to leave.'],
    ['loyaltyOffers','Loyalty Offers',{churn:.93,loyalty:.4}],
    ['lifecycleMarketing','Lifecycle Marketing',{commercial:1,deposit:1.03}]
  ]);
  family('wealth',[
    ['advisoryDesk','Advisory Desk',{wealth:1.10}],
    ['personalPlans','Personal Financial Plans',{wealth:1.15,churn:.96}],
    ['estatePlanning','Estate Planning',{wealth:1.20}],
    ['privateBankers','Private Bankers',{advisers:900000},'Add $900,000 of advice capacity with a retail banker.'],
    ['familyOffices','Family Offices',{advisers:1650000},'Add $1,650,000 of advice capacity with a retail banker.'],
    ['wealthNetwork','Integrated Advisory Network',{wealth:1.12,churn:.90}]
  ]);
  const known=id=>typeof id==='string'&&Object.hasOwn(nodes,id);
  const paid=(b,id)=>b.strategy?.studies?.[id]||0;
  const complete=(b,id,p={})=>known(id)&&paid(b,id)+(p.strategy?.study?.id===id?p.strategy.study.fund:0)>=nodes[id].price;
  function frontier(b,id){
    const node=nodes[id],tree=trees[node.key],i=node.index;
    return !i?[]:i===5?[tree[2],tree[4]]:i===2||i===4?[tree[i-1]]:[tree[0]];
  }
  function available(b,id){
    if(!known(id)||complete(b,id))return false;
    const needs=frontier(b,id);
    return !needs.length||needs.some(k=>complete(b,k));
  }
  function limit(b,id){
    return available(b,id)?min(monthly,nodes[id].price-paid(b,id)):0;
  }
  function route(b,id,pace=monthly){
    if(!known(id))return null;
    const budget=max(1000,min(monthly,floor(pace)||monthly));
    if(complete(b,id))return {ids:[],cost:0,months:0};
    const best=frontier(b,id).map(k=>route(b,k,budget)).sort((u,v)=>u.cost-v.cost||u.months-v.months)[0];
    const left=nodes[id].price-paid(b,id);
    return {ids:[...best?.ids||[],id],cost:(best?.cost||0)+left,months:(best?.months||0)+ceil(left/budget)};
  }
  function validate(b,s){
    if(s.studyGoal!==undefined&&s.studyGoal!==''&&(!known(s.studyGoal)||complete(b,s.studyGoal)))return 'Choose an unfinished research goal.';
    const o=s.study;
    if(o===undefined)return '';
    if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==2||!available(b,o.id))return 'Choose an available project and complete the required earlier work first.';
    const cap=limit(b,o.id);
    if(!Number.isSafeInteger(o.fund)||o.fund<min(cap,1000)||o.fund>cap)return 'Fund up to $'+cap.toLocaleString('en-US')+' of this project. The minimum is $1,000 or the remaining cost.';
    return '';
  }
  function apply(b,p,add){
    const book=b.strategy?.studies;
    if(book)for(const id of Object.keys(book))if(complete(b,id))add(nodes[id].effect);
    const id=p.strategy?.study?.id;
    if(id&&!complete(b,id)&&complete(b,id,p))add(nodes[id].effect);
  }
  function prepare(b,s){
    if(s.studyGoal!==undefined)b.strategy.studyGoal=s.studyGoal;
    const o=s.study;
    if(o){
      const book=b.strategy.studies??={};
      book[o.id]=paid(b,o.id)+o.fund;
    }
    if(complete(b,b.strategy.studyGoal)||!b.strategy.studyGoal)delete b.strategy.studyGoal;
  }
  function target(b,p={}){
    const id=p.strategy?.studyGoal??b.strategy?.studyGoal;
    return known(id)&&!complete(b,id)?id:null;
  }
  function suggest(g,b,p={},availableCash=0){
    if(p.strategy?.study||!Number.isSafeInteger(availableCash)||availableCash<=0)return null;
    let goal=target(b,p);
    if(!goal){
      const priority={Community:['marketing','network'],Commercial:['commercial','operations'],Digital:['digital','marketing'],Premium:['wealth','marketing']}[b.style]||[];
      const order=[...(b.compliance>45?['risk']:[]),...priority,...Object.keys(families)];
      goal=order.map(k=>trees[k][5]).find(id=>!complete(b,id))||Object.keys(nodes).find(id=>!complete(b,id));
    }
    if(!goal)return null;
    const id=route(b,goal,availableCash).ids[0],cap=limit(b,id),fund=min(cap,availableCash);
    return fund>=min(cap,1000)?{id,fund}:null;
  }
  root.Studies={families,trees,nodes,monthly,paid,complete,frontier,available,limit,route,validate,apply,prepare,target,suggest};
})(globalThis);
