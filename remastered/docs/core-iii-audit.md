# Branch Wars Remastered · Core III to Core IIII 4.2

This is a player’s index to the 38 destinations in the supplied **BranchWars-Core-III.html** menu at lines 20471–20478. I traced the controls into the monthly rules, then compared them with the 4.2 screens and results. Line numbers refer to that original file. This covers its playable Remastered interface, including setup, Review and saves. Earlier engine experiments in the file and the separate GitHub edition are outside this comparison.

**Reading the tables** · Restored means a decision or report missing in whole or in part from 4.1 is available again. Retained means the workflow was already present. Adapted means that the rule or underlying model differs materially. The detailed comparisons explain prices, thresholds, restrictions and ways to check the results. [Release checks](verification.md) distinguishes automated tests from manual comparisons.

## City · 7 screens

| Core III screen | Core IIII location | What you can do |
| --- | --- | --- |
| 01 · City map · 19887, 21092 | Markets | Retained. Switch cities, select a district, compare shares and set the monthly focus. Pins now count open and queued offices. |
| 02 · Districts · 20752 | Markets → District economy | Restored. Inspect unserved demand, balances, jobs, household segments, competitors, local events and access to employers. |
| 03 · Build · 20769 | Markets → Build office | Restored. Pick any of seven types. Compare cost, capacity, upkeep, delivery time and cash left. Multiple sites may be ordered without changing your focus. |
| 04 · My offices · 20780 | Operations → Projects & offices | Restored. Inspect a numbered office, see assigned bankers, fees, age and condition, expand, renovate, convert or close it. A single change to an existing office can accompany new construction. |
| 05 · Opportunities · 20514 | Markets → Customer opportunities | Restored. Make one pursuit per month from three invitations. Compare the reward and team requirements. Six original categories and two newer ones rotate. |
| 06 · Businesses · 20761 | Companies or a named employer on the map | Adapted. Inspect two employers per district, payroll, deposits, credit, jobs, project needs, suppliers and rival contracts. A firm can use several banks. |
| 07 · Services · 20919 | Companies → Employer service plan | Restored. After securing deposits, select an extra service and watch coverage, satisfaction, employee reach, fees and the two-month warning. Ordinary contracts remain separate. |

[Detailed markets and research comparison](city-check.md) · [Employer services and fee calculations](products-check.md)

## Operations · 6 screens

| Core III screen | Core IIII location | What you can do |
| --- | --- | --- |
| 08 · Workforce · 21105 | Operations → Bankers | Restored. Allocate regular bankers across four teams, see coverage, work capacity and the morale forecast. Inspect causes and choose a team day or bonus. |
| 09 · Hiring · 20556, 21036 | Bankers → hiring comparison | Restored. Compare departments, payroll, deposits, profit and payback. Hire up to six in a month. Staff begin working immediately. |
| 10 · Development · 20793 | Careers & training | Restored. Recruit a specialist or train a generalist for two months. Compare specialist benefits and the temporary loss of output. |
| 11 · Careers · 20928 | Careers & training | Restored. Browse named staff, review tenure and rank, promote, reassign by department and place staff at individual offices. Regional assignments remain available. |
| 12 · Projects · 20538 | Projects & offices → Construction queue | Restored. Prioritize, pause, resume and cancel funded projects. Offices, advertising and remediation use monthly capacity. See the project rules below. |
| 13 · Risk & capital · 20563 | Compliance and Banking → Financials | Adapted. Review five capital bands, risk, attention, exam results, losses, borrowing and distress. Manage controls, queue remediation, request rescue capital and inspect the runway. |

[Detailed staff comparison](staff-check.md) · [Controls, costs and examples](controls.md)

## Banking · 9 screens

| Core III screen | Core IIII location | What you can do |
| --- | --- | --- |
| 14 · Identity · 20804 | Strategy → Bank identity | Retained. Choose Community, Commercial, Premium or Digital. A change affects costs and relationships. |
| 15 · Loyalty · 20811 | Bank identity → Customer loyalty | Restored. Choose one of five presets or use the retention slider. Check district loyalty, likely departures, turnover and deposit flow. |
| 16 · Policies · 21111 | Banking → Rates | Restored. Use deposit, lending and liquidity presets or move the rate, growth and reserve sliders. Treasury orders remain available. |
| 17 · Products · 21048, 21111 | Banking → Products | Restored. Compare the three retail and three business programs, target customers, identity fit, expenses, fees and expected profit. |
| 18 · Offers · 20873 | Products → Product catalog | Restored. License, build or retire seven offerings. Check development time, staffing, research requirements and support expense. |
| 19 · Pricing · 20886 | Products → Deposit offer | Restored. Set the audience, geography and rate premium. Review six-month CDs by maturity and coupon, then renew or release. |
| 20 · Loans · 20898 | Banking → Loan mix | Restored. Set five shares by preset, sliders or ten-point adjustments. Check card allocation, property and consumer concentration, collections and research locks. |
| 21 · Cards & wealth · 20908 | Banking → Credit cards & wealth | Restored. Compare partner and direct issuance, runoff, advice and funds. Client assets stay separate from deposits. Inspect fee attribution across wealth centers. |
| 22 · Portfolio · 20615 | Banking → Loan portfolio | Restored. Inspect funding, yield, concentration, runoff, collections, principal, delinquency, product balances, company facilities and individual workouts. |

[Detailed product comparison](products-check.md) · [Company and household simulation](economy.md)

## Research · 5 screens

| Core III screen | Core IIII location | What you can do |
| --- | --- | --- |
| 23 · Research tree · 20572 | Strategy → Research | Restored. Inspect 24 tiers on six paths, set a partial or exact budget, see outstanding cost and unlocks. Unspent progress carries forward. |
| 24 · Specialize · 20833 | Selected research path → Specialization | Restored. Choose between two routes before completing tier 2. Tier 3 activates another benefit. |
| 25 · Operating models · 20596 | Selected path → Operating model | Restored. Compare three models per path. The selection locks on completing tier 1. |
| 26 · Combinations · 20603 | Research combinations | Restored. See the prerequisites and effects of Digital Treasury, Branch Integration, Straight-Through Processing, Structured Credit and Stable Funding Base. |
| 27 · Active benefits · 20609 | Research tree → Active benefits across all paths | Restored. Expand the list to distinguish earned tier, model, specialization and combination benefits from uncommitted plans. |

[Detailed research comparison](city-check.md)

## Competition · 4 screens

| Core III screen | Core IIII location | What you can do |
| --- | --- | --- |
| 28 · Standings · 19900 | Standings | Restored. Compare any active rival across seven components worth 1,000 points. Track district shares, earnings, offices and selected victory conditions. |
| 29 · Rival intelligence · 20621 | Standings → Rival intelligence and Competitive action | Restored. Inspect the last settled focus, identity, staffing, households, deposits, loans and profit. Select a rival and a raid or defense when enabled. Upcoming private orders stay hidden. |
| 30 · Objectives · 20628 | Setup → Victory and Standings | Restored. Track six dated milestones and a personal objective. Choose one of eight original themes. The default is Market Dominance. The objective follows your current bank and does not change victory. |
| 31 · Game rules · 20941 | Setup → Victory, Simulation and Ownership | Restored. Select Classic, Financial powerhouse, Domination, Survival, Sandbox or custom goals. Set duration, economic cycle, raids and buyout victory before starting. |

## Executive desk · 7 screens

| Core III screen | Core IIII location | What you can do |
| --- | --- | --- |
| 32 · Trends · 19828, 19892, 20635 | Journal → Compare trends | Restored. Compare lines or bars across 6, 9, 12 or 24 months, by bank or district. Customers count household relationships and companies using at least one base service. Rival cash, capital, morale and risk stay private. |
| 33 · Economy · 20821 | Strategy → Economy | Restored. Inspect ten months of projected rates and economic conditions, district events and their effects. Preview or shuffle eligible cycles before starting. |
| 34 · Capital runway · 21010 | Banking → Financials | Restored. Compare three months of profit, loans, capital and stress under higher credit losses. Slow growth with one action. |
| 35 · Income statement · 20638 | Banking → Financials and Journal | Restored. Compare posted interest, fees, funding, payroll, operations, projects, credit losses and major changes from the prior month. |
| 36 · Balance sheet · 20649 | Financials and Journal | Retained. Compare assets with liabilities plus equity, inspect cash, securities and borrowing, and review historical changes. |
| 37 · Forecast · 20659 | Financials and Review | Restored. Compare the draft against standing instructions, loan limits, headroom, service warnings and the effect of a major withdrawal. The forecast cannot predict competitor decisions. |
| 38 · Results · 20667 | Journal → Monthly report | Restored. Pick a completed month, read the changes, inspect closing figures and follow named businesses to their files. |

## Construction and operations

Core III lines 1152–1156, 1648, 19918–19927, 19988–19999 and 20060–20085 define the main project and site rules. The standard 4.2 project catalog follows those durations and loads. Costs use the current economy before research and other adjustments.

| Office | Months | Capacity | Build | Monthly | Main advantage |
| --- | --- | --- | --- | --- | --- |
| Satellite | 1 | 0.5 | $65,000 | $2,300 | Cheap local presence |
| Full-service branch | 2 | 1 | $180,000 | $6,200 | Everyday customers |
| Commercial hub | 3 | 1.5 | $235,000 | $8,200 | Company bids and four service slots |
| Digital studio | 2 | 1.25 | $95,000 | $3,400 | Reach scales with digital capability |
| Wealth center | 3 | 1.5 | $215,000 | $7,600 | Advisory capacity and managed funds under classic rules |
| Flagship | 3 | 1.75 | $280,000 | $9,900 | Strong local reach and three service slots |
| Regional HQ | 4 | 2 | $355,000 | $13,500 | Five service slots and 0.75 extra project capacity |

- Construction normally allows **three sites per bank per district**, counting open, building and paused locations. Whole-bank purchases retain inherited sites and funded work, even over the limit. Further construction and individual purchases must fit the limit. Selling one site leaves the seller’s other offices and queue in place.
- The starting work allowance is 1.5 plus two units per Operations banker. Morale, team support, leaders, specialists, research and HQs affect the result. Each job that fits uses its full load for one month. Smaller projects can use leftover capacity. Rapid mode shortens office construction to one working month.
- Approving a project commits its cost once. Removing a draft costs nothing. Cancelling funded work gives no refund. Completion is at month-end. The new office first competes in the following month. New sites mature over three months and lose condition with age. Additional offices in the same district give diminishing returns.
- A $60,000 short ad starts immediately for three months. An $85,000 campaign takes two working months and delivers four months of local reach plus two reputation. Local bonuses do not stack. A $70,000 remediation project takes two working months and removes up to 30 risk and 20 attention after any exam that month. Use the immediate Compliance controls for an imminent exam.

## Monthly decisions, competition and continuity

- **Board** · The 26 questions at lines 871–896 and the Review workflow at 21157–21184 are in Review. Each pair shows the consequences before you commit. Optional is the default. Required allows a deferral for three influence and four attention. Off hides the questions. Effects use current accounts, staff capacity, reputation, morale, risk and funding. For example, temporary staffing adds service slots. Some original narrative effects and amounts have changed.
- **Competition** · The actions at lines 732–740 and buyout test at 20165–20182 are optional. Target deposits, a merchant or payroll contract, or a banker. The corresponding defenses are liquidity, relationships and retention. Shareholder defense also protects against takeover attempts. From month 24 a bank with at least 10% capital and a 40% score lead over a rival below 8% capital can win after two consecutive qualifying months against that same rival. This can happen in a multi-bank game. Normal negotiated acquisitions are separate.
- **Score** · Lines 20149–20164 define seven components. The current weights are 250 for recent earnings, 200 for market influence, 150 each for resilience and relationships, 100 each for balance sheet and research, and 50 for workforce. The eight personal objectives and six milestones draw on lines 899–909. Numerical targets reflect the number of named employers and current bank sizes. Acts mark thirds of a timed campaign or 24-month stages in open play. The economy, rivalry and bank failures drive pressure independently.
- **Review** · Check costs, liquidity and orders, reply to the board and jump back to the relevant screens before locking. Reset plan clears the current draft. Individual bids can be withdrawn. Local campaigns can restart with the same seed and settings through the home button after a second confirmation. Export first to keep the old position.
- **Saves** · Core IIII 4.0 and 4.1 JSON saves migrate on opening. Existing office records, staff and balances carry over. A pending branch order can become a funded project at the next settlement. Newly tracked figures start with the upgrade. The older Core III HTML checkpoint remains a separate game.

## Remaining differences

- The supplied Core III opens a two-bank game in month 9. Core IIII starts in month 1, allows 2–16 banks and uses 6, 12 or 24 districts. To play a similar contest, use two banks with a limit of two, Classic victory over 120 months, Classic product access, standard construction, required board questions and a variable economy. Choose the fixed 16-month cycle for predictable timing.
- Hiring takes effect this month. Construction and focus are separate orders. A digital-only bank can stay in play. Survival requires being the last active bank. Holding no physical offices alone does not eliminate a bank.
- The five capital labels are retained. Below 8% capital, office expansion and purchases stop. Below 6%, household acquisition slows and distress can accumulate. This economy uses principal repayments and lending limits in place of Core III’s forced 3% loan sale. It uses a single rescue contribution instead of two tier-dependent requests. [Risk thresholds](controls.md) describe the differences.
- The old engine’s momentum stat has no independent reward track. Customer wins affect reputation, milestones and local business. Board influence supports competitive actions. The seven score categories use Core IIII’s balances and scale. Corporate, staff, product and research amounts are rebalanced. An identical sequence will not reproduce the Core III ledger.
- The audit compares available player decisions and their consequences. It does not establish exact numerical equivalence or test every combination of multiplayer rules. The [test record](verification.md) lists the tested paths and remaining network checks.
