# Staff and morale check for Core IIII 4.2

The comparison uses the playable screens and settlement functions in the supplied **BranchWars-Core-III.html**. The line numbers below identify those original decisions. Related features now share the **Operations → Bankers** and **Operations → Careers & training** screens.

## What changed

| Core III decision and lines | Core IIII 4.2 behavior |
| --- | --- |
| Team allocation and execution capacity, 21105–21109 | All bankers have one department. Move one employee directly or choose a named banker. Retail handles the old household Service role. Business, Lending and Operations & Risk retain separate duties. Compare project capacity in use with planned staffing. |
| Hire regular staff, 1157–1158 and 20557–20561 | Up to six people per month including recruited specialists. No fixed roster cap. The first eight staff cost $9,000 apiece to sign. From the ninth onward each extra hire adds $200 to the next signing price. Base pay is $3,700 a month in this economy. |
| Compare hire impact, 20557–20561 and 21036–21045 | Compare the next hire or your entire hiring group in each department. The estimate shows monthly profit change on today’s accounts, illustrative deposit growth, morale, capacity and payback when profit rises. Choose a destination directly from the comparison. |
| Specialist training and recruitment, 19935 and 20794–20802 | A $36,000 two-month course reserves one existing generalist and temporarily reduces output. One specialist can join a group for an extra $53,000. Specialists earn the $2,200 premium even outside their specialty. |
| Department benefits, 20003–20025 and 20352 | Relationship advisers attract households and add $2.4 million of advisory capacity. Treasury specialists cover more company contracts, improve fees and add $1.1 million of advisory capacity. Credit analysts increase loan slots and reduce losses. Process engineers improve controls, lower overhead and add 0.35 project capacity each. |
| Named careers, tenure and rank, 20198–20225 and 20929–20939 | Browse six employees per page. New hires reach regular banker after three months and senior banker after twelve. Specialists and managers can be promoted after six and twelve months of service respectively. One promotion per month costs $30,000. |
| Individual office assignments, 20367–20375 and 20929–20939 | Choose a specific numbered office or a regional post. Each office counts its first three assigned bankers toward local reach. A closure returns its staff to regional work. A sale prioritizes the banker assigned to that site. During a merger, renamed sites keep their assigned staff. |
| Leadership, specialist pay and supervision, 20367–20368 and 20390–20396 | Managers add 0.2 project capacity, regional directors 0.4. Both help attract customers and extend the supervision allowance. Staff beyond 14 plus four per manager and eight per director cost $900 extra each month before other payroll adjustments. |
| Workload morale and customer bids, 1697–1701, 1781, 1812 and 1987 | Each bank has a private morale score. The preview explains monthly changes. Current morale affects customer acquisition, offers to companies, customer opportunities and project work. The Journal reports changes after settlement. |
| Workforce rating, 20150–20162 | Expand Workforce strength in the morale panel. The 50-point rating gives 55% weight to morale and 45% to the share of trained specialists. Empty teams score zero. |

## How morale works

Morale starts at 68 and stays between 0 and 100. Each staffed month normally restores two points. Retail targets 30% of headcount rounded to the nearest person, with a minimum of two and maximum of five. Operations targets at least two employees and at least one per three sites. Each missing employee costs one point. An operations team can meet the regulatory minimum while still facing workload pressure.

Uncovered business contracts, releases, promotions, completed training and conditions in the focus district also affect the projection. A team day adds four points at $300 per employee and uses 10% of that month’s staff project time. A retention bonus adds six points at $900 per employee. Choose one action or neither. The resulting morale affects next month’s work. Signing, training, promotions and staff support each appear once in planned costs.

## Edition differences

Core IIII keeps immediate hiring for new campaigns and existing saves. Core III had new hires arrive the next month. The current game uses lower base pay and a different signing-cost curve, preserves the specialist and leadership premiums, and allows named employees to move directly between departments. Hire comparisons use a typical month of customer switching and the current portfolio. They cannot predict hidden bids or future account wins.

The board presents the original 26 monthly questions. Its responses and the retention defense feed the morale forecast. Rival talent raids can move a banker between banks when enabled. These actions are handled separately from direct staff support. Earlier Core IIII rosters gain starting morale on import. Prior staff history is preserved where recorded, and no prior morale history is invented.

## Checks

Run `node --test tests/people.cjs`. Checks cover staffing limits, migration, private seats, salary, costs, promotion eligibility, morale changes and boundaries, specialist effects, roster controls, multiple sites in one district, branch transfer and a merger where the two original office IDs collide.

An isolated Chromium run at 1440 and 390 pixels wide exercised the queue, added a satellite in a district with a branch, compared hires, selected a retention bonus, reached six hires, reassigned them as a group, undid five, trained one banker and committed the month. Morale rose from 68 to 75. In month two, the second site appeared separately in that banker’s office selector. The banker moved to that satellite and finished training.

