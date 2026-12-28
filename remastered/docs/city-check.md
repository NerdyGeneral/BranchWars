# Core III comparison · Markets, economy and research

Source references use the supplied `BranchWars-Core-III.html`. The last section of that file contains the playable Remastered screens. Earlier definitions in the same file supply the schedules, product gates and settlement rules used by those screens. The audit follows those active controls. It does not count unused legacy catalogs as playable features.

## Markets and economic conditions

| Core III feature and source lines | Core IIII 4.2 location | How to verify |
| --- | --- | --- |
| Map, local market inspection and monthly focus, 19870–19891 and 20752–20760 | Markets → district report | Inspect a district. The monthly focus stays put until you choose **Set focus**. Selecting **Focus here** on an event or invitation changes the same instruction. |
| Households, local business, balances and open capacity, 20752–20760 | Markets → District economy | Compare all active banks, unbanked households, available service contracts and unplaced company cash. Open a company for its specific contracts. |
| Audience mix, 20756 and 20871–20896 | District economy → Local demand | The four colored percentages use the same district profile as product matching. Follow **Match products** to set a program and audience. |
| Event notices and two-month district shocks, 19951–19954, 20009–20014 and 20328–20332 | District news, Strategy → Economy and Journal | Month 1 opens with factory expansion. Month 2 is the final month of that event. Later local events can help or hurt. They change household arrivals and loan demand by 42%, loyalty by 1.5 points, and can affect staff morale and service scores. |
| Ten-month schedule and multipliers, 743 and 20821–20830 | Strategy → Economy | Compare the chart with the base rate on each subsequent planning screen. Loan demand, loss pressure and household arrivals use the selected schedule. |
| Variable, long downturn and fixed calendars, 20318–20332 and 20941–20953 | Campaign settings → economic cycle | Core III’s 16-month schedule, seeded variable cycles and long downturns are available. The 18-month Core IIII schedule stays available for existing campaigns. The preview consumes no gameplay randomness. |
| One pursuit each month, immediate terms and competitive scoring, 1985–2029 and 20514–20526 | Markets → Customer opportunities | Choose one of three invitations. Review the displayed benefit, staff count, offices, morale, bid strength and local focus. Switch or withdraw before locking the plan. Wins count toward the bank’s running total and add three reputation before the monthly reputation adjustment. |
| Large deposit household and payroll conversion, 863–870 and 2017–2028 | Customer opportunities | A savings or payroll win brings matching cash and deposits. Enrollment is limited by available households. |
| Operating company and public bids, 863–870 and 2007–2029 | Customer opportunities | The operating account brings a 2.5% fee and deposits. Municipal deposits add two attention points before routine monthly adjustments. |
| Private banking household, 863–870 and 2017–2028 | Customer opportunities | The wealth prospect brings deposits. An active advice or managed-funds program gains a referral before normal client exits and capacity limits. |
| Competitive lending, 863–870 and 2007–2029 | Customer opportunities | A win reserves one free lending slot, cash and capital, earns a 1.8% fee and adds four risk points. It enters the district small-business book after existing loans make payments. Company contracts settle first. Without remaining capacity the opportunity lapses. Classic product rules require Commercial tier 1. |
| Competitive win or rejection, 1985–2004 | Journal → Your bank | A single offer can fail. A contested invitation has one winner. Each rival can enter only one contest. Other human seats do not automatically compete or receive another seat’s private result. |

## Strategy and customer retention

| Core III feature and source lines | Core IIII 4.2 location | How to verify |
| --- | --- | --- |
| Community, Commercial, Digital and Premium identities, 19929–19934 and 20804–20810 | Strategy → Bank identity | Compare fee, cost, household and loyalty effects. The first identity change is free. A subsequent change costs $85,000, with six months between switches. |
| Acquire, Grow, Balance, Retain and Protect, 20811–20819 | Bank identity → Customer loyalty | The five presets also accept intermediate values on the retention slider. Compare loyalty, turnover, estimated departures and net household inflows while dragging. |
| Local reach, specialist staffing, service and loyalty, 20001–20030 and 20811–20819 | Bank identity → District loyalty | Compare current and projected loyalty and open the affected district. Each site counts toward local coverage. Retail specialists, deposit pricing, staffing, service gaps, job losses and district events feed the estimate. Below 45, employer service plans are at risk. |
| Six paths and 24 milestones, 766–818 and 20569–20585 | Strategy → Research → Research tree | Inspect each tier without investing. The panel shows cumulative price, partial funding, effects, relevant products and combinations. Paid and planned milestones are distinguished. |
| Funding adjustments and exact amount, 20579–20591 | Selected path → One-time research budget | Use the slider, $50,000 adjustments, full tier button or a custom dollar amount. Clear the draft before locking. Partial investment carries forward. The minimum payment is $1,000 unless less remains. |
| Three models per path, 798–838 and 20596–20602 | Selected path → Operating model | Choose one of three trade-offs. It becomes permanent upon tier 1 completion. |
| Two specializations per path, 19940–19947 and 20833–20840 | Selected path → Specialization | Preview both routes. Choose before completing tier 2. Tier 3 activates the second benefit. Lean offices, automation and throughput increase construction capacity. Integration reduces conversion costs. Resilience halves adverse local shock exposure. |
| Product unlocks, 18622–18629 and 20575–20584 | Milestone detail and Banking | Classic rules show the necessary tier for gated products. In-house product development needs Digital tier 1. |
| Five combinations, 18598–18617 and 20603–20608 | Research combinations | Digital Treasury saves a treasury service slot. Branch Integration lowers conversion costs. Straight-Through Processing adds service and lending slots. Structured Credit improves new district loan yields while reducing losses. Stable Funding Base lowers flexible deposit costs and customer exits. |
| Earned benefits, 20609–20614 | Research tree → Active benefits across all paths | Expand the list to see funded tiers, permanent models, route benefits and earned combinations separately from pending orders. |

## Differences that affect comparisons

- Core III’s public seat started at month 9. The same opening local event starts at month 1 here. The calendar runs across every city and district. Classic, variable and long-downturn modes use the Core III phase rates. The 18-month option keeps 4.1’s rates and adds local events.
- Company service contracts can belong to different banks. The ledger shows actual contracts and balances. Deposits belonging to future households are not known until they enter. Household inflow estimates assume current market share, 2.9% turnover at rivals and $6,800 per incoming household. They exclude unexpected withdrawals and private rival orders.
- Three invitations rotate through the six Core III types and the two 4.1 fee and loyalty types. Values and household counts fit the smaller district pools. A relationship award represents a separate grouped account. It does not reassign a named employer’s contracts. Separate company bids remain possible alongside one customer pursuit.
- Reputation, wins and local loyalty capture customer progress. Board choices affect corporate influence. Momentum is no longer a separate award. Research uses Core IIII dollar amounts, staff slots, new loan balances and acquisition mechanics. Each path can complete one tier per month. The numerical returns of individual operating models differ from the original.
- A client’s enhanced service plan can lapse after repeated problems. Company loans, payroll, merchant processing and deposit account changes are resolved by their own contracts.

## Reproducible checks

Run `node --test tests/strategy.cjs tests/opportunities.cjs`. These checks cover public seed stability, private seats, award accounting, cash limits, lending priority, old saves, calendar accuracy, local events, active bonuses, control labels and replay. The source files are `src/strategy.js`, `src/strategy-ui.js`, `src/strategy.css` and `src/opportunities.js`. Settlement also calls the shared economics, products, banker and construction modules.
