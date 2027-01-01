# Branch Wars Remastered release checks

## Core IIII 4.9 · Connected economy

The [4.9 validation report](4.9-validation.md) covers long campaigns, scripted opponents, rate and crisis tests, old saves, player decisions and local multiplayer. See the [4.9 guide](4.9.md) for the opening workflow.

## Core IIII 4.7 · UI customizer

The [editor walkthrough](visual-guide/Branch-Wars-UI-Guide.html) uses screenshots from the portable game. The [example](Branch-Wars-UI-Example.json) is a layout exported from the desktop test, with the demonstration comment removed.

| Check | Coverage |
| --- | --- |
| Layout format | Five new tests cover destination and panel IDs, round trips, damaged imports, availability under older campaign rules, and storage failure. |
| Real editing | Drag in the inspector and in the preview, link a shortcut to a workspace, pin a tab, rename groups, change the phone bar and move the financial strip. |
| Feedback | Save, edit and delete a pin. Include a comment by exporting straight from the text field. Reopen the file, find the original pin, undo the import and discard the draft. |
| Screen sweep | 84 sample targets at 1366 × 768 and 390 × 844. Reverse the 46 supported panel groups and verify their live element order. Browsing the sample leaves storage empty. |
| Privacy | The local campaign, including a pending rate change, stayed byte-for-byte identical through preview, export and Apply. Personal layouts use a separate browser key. |
| Compatibility | Load the example in a classic campaign, check unavailable shortcuts and literal custom text, resize from 1400 to 320 pixels wide, then settle a month. |
| Phone | Chromium touch simulation at 390 × 844 and 320 × 640 covers selection, tabs, expanded preview, pinned notes, download, live controls and reset. |
| Walkthrough | All six sections fit 11 tested window sizes from 320 to 1560 pixels wide. Keyboard navigation and full-size screenshots work. The example download matches the source JSON. |

Run `python3 tests/customizer47.py` for all editor journeys. The optional arguments `desktop`, `390`, `320`, `screens` and `profiles` select individual checks. When the browser blocks local file navigation, `BW_TEST_HTTP=1` delivers the identical portable HTML on a local test origin.

## Core IIII 4.7 · National banking

[Player guide](4.7.md) · [Illustrated field guide](visual-guide/Branch-Wars-4.7-Field-Guide.html) · [Proposed changes to All tasks](4.7.md#what-to-combine-next)

| Check | Result |
| --- | --- |
| Simulation and networking | 390 Node tests passed. Coverage includes the U.S. geography, towns, regional management, card funding, brands, insurance and wealth, ballot timing, delegated spending limits, processing capacity, break-even estimates, transfers and private hosted saves. |
| Financial reconciliation | 240 months with three banks, 120 with eight and 120 with sixteen. Each close checked assets, liabilities, loan balances, distant card debt, processing slots, operating costs, insurance reserves and client assets. All three compressed final autosaves decoded exactly. The largest took about 2.72 MiB of UTF-16 storage. |
| Previous campaigns | All 120 settlements across ten scenarios matched the prior 4.6 source. The comparison normalizes the session identifier, selected interface wording and private forecasts. The 4.6 month-eight sample retained its assets, policies, products, staffing and specialist firms, then advanced and reloaded on desktop and phone. |
| National play | Hometown selection, both map scales, camera controls, a managed office, a regional HQ, bids, card reach, editing, undo, save and reload, deposit products, research and both specialist firms at 1366 × 768, 1024 × 768, 390 × 844 and 320 × 640. |
| Card and merchant income | A second journey at 1366 × 768 and 390 × 844 reached every state without a distant branch. It checked the lag to first purchases, staffed a Payments Center, gave a brand priority over local business and reconciled the first checkout statement. |
| Small-town banking and government | Started in Astoria, checked local and remote discounts, selected Alaska and Hawaii, distinguished the two Portlands, checked all four cost tiers, filed and reversed orders, saved, reopened and resolved 51 votes. |
| Cash & checks | Exercised all three services, multiple regions, downsizing, undo, editing and receipts. The four-market examples tested vendor overflow and verified that the quoted $1,242 imaging and $1,736 pickup savings posted at close. |
| Navigation | 42 All tasks destinations and 44 topic switches at each of 1366, 390 and 320 pixels wide. A geometry check used the rendered center of each of 50 state and 250 market labels at widths of 1366, 1024, 910, 390 and 320 pixels. |
| Multiplayer | A hosted backup with national orders restored to the same result as the original game. Rival rights and aggregate lobbying became public after settlement. Private budgets, personal books and pending offers stayed private. |
| Field guide | 18 sections, 34 embedded screenshots and two solo saves. Checked the guide layout at 18 sizes, plus links, keyboard navigation, enlargement, phone screenshots and the 18-page landscape print layout. Both sample downloads opened, settled and reloaded on desktop and phone. |

The eight- and sixteen-bank stress runs continued with interim executives after board dismissals in month seven. The [seven-month comparison](4.7.md#how-quickly-should-you-expand) isolates local cards, nationwide cards and a broader expansion in the same market. That comparison leaves cash processing with vendors and government spending off. The stress runs also test an imaging center and lobbying. These checks measure accounting and save integrity. Profit depends on the campaign and the orders.

### Repeat the checks

Use Node 24 in the `remastered` directory. The last Node command needs a separate 4.6 source directory.

```sh
node build.cjs
node --test --test-concurrency=2 tests/*.cjs
node tests/long.js --nation
node tests/compare47.js
node tests/replay45.js /path/to/4.6/remastered/src --projects --divisions
python3 tests/customizer47.py
python3 tests/national47.py
python3 tests/usa47.py
python3 tests/usa47.py --markets
python3 tests/navigation45.py
python3 tests/decisions45.py
python3 tests/workspaces45.py
python3 tests/save43.py /path/to/4.6/remastered/BranchWars-Core-IIII.html
```

The Python checks use Playwright and Chromium. Set `CHROMIUM_PATH` to select a system installation. Use `BW_SCREENSHOTS` to capture the national journeys to a directory. The release checks used `BW_TEST_HTTP=1` to supply the portable HTML from memory on a local origin. Phone checks used touch-sized browser viewports. Physical phones and a live two-device network were outside this test.

## Core IIII 4.6 · Financial services

The 4.6 interface and previous campaign options share one bundle. Only a campaign created with the new rules uses the 4.6 simulation. The [field guide](visual-guide/Branch-Wars-4.6-Field-Guide.html) uses captures from this game.

| Check | Coverage |
| --- | --- |
| Simulation | 351 automated tests, including 13 for merchant services and affiliate cards, 12 for insurance, investments and bank advice, and an additional multiplayer restore test. |
| Contracts and capacity | Shared processing slots for companies and pooled shops, city packages, screening and device availability, reuse of idle equipment, marginal center and pack quotes, six-month affiliate terms, issuer clearing, chargebacks and automatic signing limits. |
| Financial groups | Funding transfers, commissions, reserve constraints, commissions on overflow, odd-dollar reinsurance recoveries, employer fees, rollovers, constrained redemptions, segregated client assets and acquisitions. |
| Previous rules | 108 monthly settlements across nine scenarios matched the previous source at `df7f783`. The replay normalizes session IDs, private forecasts and a few earlier interface labels. |
| Long games | 120 months with three banks, 60 with eight and 60 with sixteen. Each close checks bank balances, deposits, loans, processing proceeds, matched interchange, insurance reserves and the client asset breakdown. |
| Interface | Five new journeys at each of 1366 × 768, 390 × 844 and 320 × 640. The map tests also covered 1440 × 900 and 568 × 320. The navigation suite checked 41 tasks and 43 topic switches per viewport. |
| Multiplayer | A locked host backup restored to the same settlement as an uninterrupted game. Other seats could see signed relationships while their competitors’ budgets, bids, rates and claims stayed private. Hosted rooms used a local server. The Direct browser tests used a simulated channel and shared folder. |
| Illustrated guide | Nine sections, 27 embedded images and 28 screenshot views. Checked navigation, enlargement, keyboard dismissal, direct links and page width at 1366, 1024, 390 and 320 pixels. |

The full balance exercise included 14 policies over 20 seeds for 24 months each and ten policies over eight seeds for 60 months each. The [strategy comparison](4.6.md#what-the-trade-off-looked-like-in-play) reports paired outcomes for four wealth strategies. The results are examples from those runs.

### Reproduce the main checks

Run from `remastered` using Node 24. The replay also needs the prior revision’s source tree.

```sh
node build.cjs
node --test --test-concurrency=2 tests/*.cjs
node tests/long.js --divisions
node tests/replay45.js /path/to/df7f783/remastered/src --projects
```

With Python Playwright installed, run `python tests/divisions46.py`, `python tests/workspaces45.py` and `python tests/multiplayer45.py`. Set `BW_SCREENSHOTS` to a folder to capture the new journeys. The test browser used Chromium with desktop and touch-sized viewports. It blocked direct `file:` navigation, so `BW_TEST_HTTP=1` provided the same bundled bytes on a local origin. This covers the rendered game and input flows. Physical phones and a real two-device Direct connection were outside this check.

### Specific decisions to reproduce

- In a fresh Harbor Bank campaign, stage both parent launches. **Review** shows $104,000 committed and $16,000 remaining, including $24,000 of setup costs. An additional $25,000 transfer shows a $9,000 shortfall. Undo just the agency and confirm the $62,000 firm order survives.
- Raise the cash reserve to 50%, return to the map and scroll. A fixed alert still identifies the $1,099,777 emergency funding forecast and links directly to Funding.
- Use the large map. Open **Merchant deals**, quote the 48th company and a second firm, then edit the earlier price from Review. Back should restore the selected firm, filter and list position.
- Open **Bank advice**. At the default $1.65m base capacity the two options show +$222 and −$320 monthly after support. Both amounts should be readable in the product choices on a 320-pixel screen.

## Core IIII 4.5 · Navigation and project comparisons

The standalone game and illustrated field guide were checked with Chromium at desktop and touch-sized viewports. The managed browser received the exact standalone HTML bytes on a local origin. No server is required for the downloaded solo game.

| Check | Result |
| --- | --- |
| Automated tests | All 318 tests passed with `node --test --test-concurrency=2 tests/*.cjs`. The eight project tests cover the digital cap, overhead, rewards, local and remote reach, application capacity, training, advertising, audit, research and order review. |
| Navigation | `python tests/workspaces45.py` exercised all 37 distinct tasks and 44 task views at 1366 × 768, 390 × 844 and 320 × 640. A policy preset retained the current task, keyboard focus and scroll position. |
| Project orders | `python tests/projects45.py` passed at 1440 × 900, 1366 × 768, 390 × 844 and 320 × 640. It checks all four projects and clearing, guide text, profit, budget changes, choice position, scrolling, search, keyboard control, undo, saving, funding, monthly close and service cancellation. |
| Financial parity | `node tests/replay45.js /path/to/previous/src --projects` compared 108 monthly settlements against 4.5 source at `95995e2`. The comparison allows session IDs, private forecasts and explicitly renamed labels to differ. The targeted runs cover a studio, software, advanced systems, all four immediate projects and both remote platforms. |
| Longer runs | `node tests/long.js` and `node tests/long.js --expanded` reconciled six campaigns spanning 720 months, including 24 districts and 16 banks. |
| Existing campaigns | Imported portable 4.3, 4.4 and prior 4.5 saves, checked balances, staffing, policies, projects and drafts, then settled and reloaded. |
| Guide | Checked all six [field guide sections](visual-guide/Branch-Wars-4.5-Field-Guide.html) and 13 screenshots at 1440, 1024, 390 and 320 pixels wide, including enlargement and Escape. |

## Core IIII 4.5 · Direct multiplayer update

The updated suite passed 310 Node tests, including 18 dedicated to Direct codes, shared folders, tab drafts and checkpoints. Use `node build.cjs` before testing the standalone game.

| Check | Result |
| --- | --- |
| Invite size | With the same Chromium descriptions and one test route, the two examples fell from 844 and 888 characters to 175 and 185. Length depends on network and browser. Full session descriptions round-trip, including extension fields. |
| Browser pairing | `python tests/direct.py` ran two isolated Chromium profiles at 1366 × 768 and 390 × 844. The test replaces the data channel and directory picker, then plays the packaged game. It covers no-route retry, stale and wrapped codes, chat, live locks, draft recovery, replacement while connected, host restart, prompt settlement, folder code retirement and automatic reconnection. |
| Native data channel | `node tests/direct-native.js` uses the optional `@roamhq/wrtc` package (tested with 0.10.0) on the Node module path. Two real WebRTC peers on one computer transferred a 461.5 kB payload, rejected an outdated reply, switched channels during play and detected a disconnect. No package is needed for the game. |
| Hosted rooms | `python tests/multiplayer45.py` passed at 1366 × 768 and 320 × 640, including two seats, private invitations, confirmation, order submission, backup and the rehost form. |

Native Chromium on the test computer offered no usable route. It displayed retry and hosted-room options without issuing a code. No physical two-device LAN, third-party folder sync service or operating-system permission prompt was tested.

## Core IIII 4.5 · Planning, workspaces and results

The 4.5 interface runs on both original and expanded campaigns. Forecasts simulate one bank using information available to its seat. Accuracy depends on customer choices, competing orders and economic events.

| Check | Result |
| --- | --- |
| Automated tests | 292 Node tests passed. The 14 planning tests include cash reconciliation, private history, stressed losses, pricing, manager costs, bid shares, credit limits and compressed saves. |
| Settlement comparison | Six campaigns, 12 months each, matched the prior 4.4 source at `286cb2f`. The comparison ignores the session ID, private forecast fields, forecast wording and the renamed banker destination. It compares new events, financial results, orders and the rest of the saved state after each month. |
| Long campaigns | Three original simulations ran for 120, 120 and 240 months. Three expanded runs covered 120, 60 and 60 months. All 720 months reconciled assets with liabilities and equity, deposits with customer balances and loans with principal. The largest configuration had 24 districts and 16 banks. |
| Browser navigation | At 1366 × 768 and 390 × 844, the expanded campaign exposed 37 tasks and 38 task views. The monthly path also passed at 320 × 640. Tests cover editing and undoing rates, map zoom, approvals, Review, the map recap, saved estimates, sortable bank comparisons and private metrics. |
| Multiplayer | Two isolated browser profiles used the local room server to confirm settings, submit different orders, download a private backup, settle and verify the forecast for each seat. Pass & Play also covered a two-city handoff and campaign finish. |
| Upgrades | The portable 4.3 and 4.4 exports retained policies, balances, offices, work queues, staff, products and the unsent draft through import. Settlement and reload passed. |
| Field guide | Checked all five steps, alternate images and enlargement at desktop and phone widths. The [walkthrough](4.5.md) uses the actual seed 4167 result. |

The browser checks used Chromium with desktop and touch-sized viewports. The standalone checks served the bundled bytes in memory. The hosted multiplayer test ran the bundled server on loopback in a disposable directory. The tests did not require an external room, repository credentials or a public server.

### Repeat the checks

Use Node 24 in the `remastered` directory. Run `node build.cjs`, `node --test tests/*.cjs`, `node tests/long.js` and `node tests/long.js --expanded`. The optional `node tests/replay45.js /path/to/old/remastered/src` command takes a separate copy of the prior source.

With Python Playwright, run `python tests/workspaces45.py` and `python tests/multiplayer45.py`. Pass each prior HTML file to `python tests/save43.py` separately. Set `CHROMIUM_PATH` for a system browser and `BW_TEST_HTTP=1` if the browser restricts local files. With Playwright Core, `node tests/portable.js chromium` covers Pass & Play. The [complete test folder](../tests/) includes the map, staff, loan processing, campaign setup and expansion workflows.

## Core IIII 4.4 combined release checks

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
