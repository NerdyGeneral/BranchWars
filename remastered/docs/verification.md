# Core IIII 4.4 combined release checks

## Boomtowns, Bankcards & Main Street

The combined build passed 278 Node tests. Coverage includes direct and delegated lending, cash cushions, borrower limits, processing capacity, merchant pricing, district balances and the transition from a small shop to a named company.

- Five 60-month simulations covered the community, regional, network and founder openings on one, two and four cities with up to 16 banks. Each month reconciled bank equity, loans, deposits and district jobs.
- Six earlier saves covered 4.3 and 4.4 across all three map sizes. Each 24-month replay produced the same saved state as the corresponding earlier engine.
- Chromium checks used the bundled game and local requests fulfilled in memory. At 1440, 768, 390 and 320 pixels wide, the Main Street flows covered prioritising a district, reviewing bids, reading processing income, changing cities and resuming. The map checks also exercised 568 × 320 landscape mode.
- Browser imports of previous 4.3 and 4.4 exports preserved portfolios, bank policies, employees, the project queue and pending changes through settlement and reload.

Run `npm run build` and `npm test` with Node 24. With Python Playwright and Chromium, run `python tests/main-street.py` and `python tests/growth44.py`. Use `CHROMIUM_PATH` for a system browser and `BW_SCREENSHOTS` for an existing screenshot directory.

## Earlier Core IIII 4.2 release checks

Tested locally on Windows with Node 24.18.1 and disposable browser profiles. Source and portable HTML are bundled together. The earlier Core III file remains separate.

## Automated results

All **120 Node tests** passed for 4.2 with `node --test tests/*.cjs`. The tests cover the economy, employee careers and morale, branches and projects, products and licensing, customers, strategy, board questions, competition, industry, careers and multiplayer. The longer simulations also reconcile all six district loan groups against principal.

| Restored feature | Evidence |
| --- | --- |
| Loan processing and distress | `tests/processing.cjs` checks capacity, underwriting, funding, privacy and warning thresholds. `tests/processing.py` covers the portable build, staffing, monthly settlement and reload. |
| Queues and office identity | `tests/works.cjs` checks the eight office types, payment, priority, pausing, capacity, renovation, wear, marketing, remediation after an exam, ownership changes, site limits, queue migration and a merger with overlapping districts. |
| Staff and morale | `tests/people.cjs` checks positions, salary, promotions, morale limits, coverage and specialist effects. `tests/council.cjs` checks the preview against the posted morale and Journal when retention, board decisions and staff support overlap. |
| Board and race | `tests/council.cjs` exercises both answers to all 26 questions, a missing seat, replay, the three raid types and defenses, all eight personal objectives, score components, victory rules, milestones and visibility. |
| Products, strategy and opportunities | `tests/products.cjs`, `tests/strategy.cjs` and `tests/opportunities.cjs` cover unlocks, trial budgets, licensing, fee allocation, arrears, calendar effects, research benefits, customer awards and coverage warnings. |

| Original defect | Core IIII check |
| --- | --- |
| Losing an office made a district unreachable | Close, serve a customer remotely and reopen. Run all four territorial scoring rules and test a streak with no offices. |
| Repayments distorted the loan mix and capital forecast | Reconcile principal across household products and individual facilities. Compare first-period loan balance, capital and profit with the new three-month projection. |
| Restoring service too late despite the warning | Compare restoration on the final opportunity against an actual third missed service period. |
| Earnings victory disagreed with the leader shown | Give the net earnings winner a lower enterprise score. Check the selected objective drives the ranking and the winning institution. |
| Inspecting another district changed the forecast on reload | Save and restore different inspected, standing and planned districts. Compare the forecast and settled campaign. |

## One real game decision

Default community campaign, seed 4167, three banks, $400,000 Atlas loan. Two replays used the same opening position, customer relationships and decision order. The third changed monthly focus.

| Harbor | Opening | 7% at Northside | 7.5% at Northside | 8% at Industrial Corridor |
| --- | --- | --- | --- | --- |
| Equipment lender | Pending | Harbor | Summit | Harbor |
| Atlas payroll and deposit provider | Harbor | Harbor | Harbor | Harbor |
| Cash | $5,183,467 | $4,984,916 | $5,384,916 | $4,983,894 |
| Loan principal | $13,269,280 | $13,757,635 | $13,357,635 | $13,760,472 |
| Deposits | $19,583,639 | $19,831,537 | $19,831,537 | $19,833,352 |
| Equity | $1,900,000 | $1,941,906 | $1,941,906 | $1,941,906 |

At the same focus, the winning loan reduced cash by precisely the additional $400,000 of principal. Repayment begins in a later month. The rival’s win left the other service contracts in place.

## Long-run sample

The optional `tests/long.js` checks deposits, assets, liabilities, equity and loan balances for every active bank after every month. The measurements below are from one local run. Timings cover the simulation only and vary with the machine and workload.

| Districts | Starting banks | Months played | 95th percentile per turn | Approximate final JSON length |
| --- | --- | --- | --- | --- |
| 6 | 3 | 120 | 4 ms | 286 KiB |
| 12 | 8 | 120 | 9 ms | 760 KiB |
| 24 | 16 | 240 | 27 ms | 2,764 KiB |

These are ledger and stability checks. Human playtesting is still needed to tune the difficulty and the frequency of exceptional decisions. Long histories can grow beyond a browser’s autosave allowance. Export regularly.

## Browser and network evidence

- Chromium, Firefox and WebKit ran two local seats, private handoff, two cities, all nine main screens, all six Banking sections, keyboard rate changes, save recovery and a short campaign ending. Chromium also ran the Atlas flow at 1440 × 900 and 390 × 844 through month six.
- Chromium ran `tests/restored.py` at 1440, 390 and 320 pixels wide. It selected Classic victory, Employer of Choice, Classic research, variable cycles, required questions and raids. It queued a commercial hub and satellite beside a branch, checked the fourth site was blocked, paused and reordered work, combined morale support with retention, answered a board question and resumed the saved queue. Three distinct offices opened. It also checked a two-bank trend chart, slower growth, same-seed restart and a 4.1 save with a pending commercial office. The upgrade preserved opening cash and advanced the order to one month of work.
- Chromium also exercised banking controls in 1440 × 870 and 390 × 870 viewports. A single plan combined a regular hire, satellite, local opportunity, rate slider drags and arrow keys, rewards, licensed CDs, business lending, partner cards, advice, research and a compliance review. The test reloaded the draft before settlement and checked the posted balances, product settings and staff. A second month tested office expansion. An older Core IIII month-two JSON save opened with matching cash, deposits, loans, equity, earnings and headcount, then advanced one month.

The remaining browser-specific network and governance results below were recorded with the earlier Core IIII release. Version 4.2 reran the automated Node network suite.

- Hosted loopback rooms were tested with independent player contexts in Chromium, Firefox and WebKit. A submitting host closed the browser and rejoined with the plan still locked. The guest submitted and both advanced. The server suite also covers a restart and deadline settlement with absent clients.
- Chromium tests exercised a direct peer connection and a simulated GitHub Repository Link through browser restarts. The Node tests use a mock repository, including 16 human seats on 24 districts. No real repository was written.
- A governance rehearsal bought ten more shares, voted on an issue, raised $414,000 and retained 2,010 shares after dilution. A separate test covered an executive changing institutions following a failure.

## Limits

No live GitHub multi-account test, multi-device LAN test or internet deployment was performed. The downloaded game supports local play immediately. Use the network guide to run a private room service. The designated host is trusted. Public hosting permissions for other groups remain deferred.

The economy models two named businesses per district and household groups by bank, district and product. The share market and regulatory rules are simulations. The city artwork is reused across the regional maps. Figures use whole dollars. Earlier HTML saves require their original game version.
