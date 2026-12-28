# Branch Wars Remastered · Core IIII 4.3

Open **BranchWars-Core-IIII.html** in a desktop browser. Solo and Pass & Play run directly from the file. The artwork, rules and interface are embedded. No installation or account is required for local campaigns.

## First game in 4.3

Open **Setup → Simulation**. Leave **Computer rivals** on Standard. For a race to unlock products, set **Product access** to Classic. Watch **Standings** for the first signs of rival investment.

Open **Operations → Delegation**. Try **Suggest only** for People, **Act within limits** for Research and **I decide** for Offices. Open **Review** to see what the managers would do and what each order costs. Your bank’s existing loan, service bid and Treasury settings remain available separately.

Read the [4.3 player guide and restoration notes](docs/4.3.md) for a first-month walkthrough, what changed since the GitHub comparison and tested limits. The [multiplayer guide](docs/network.md) covers the LAN launcher, GitHub, private backups, draft recovery, optional order recall and rematches.

## Retained from 4.2

- **Markets → Build office** lets you put up to three offices in a district. Choose among seven types. The district pins show open and queued sites.
- **Operations → Projects & offices** shows the queue, available work capacity and delivery dates. Move a project earlier, pause it or cancel it. Manage each open site separately. Operations staffing, morale, specialist support, research and regional headquarters affect throughput.
- **Operations → Bankers** shows current and projected morale, reasons for changes, team days and retention bonuses. Compare up to six hires in a month. **Careers & training** controls individual staff and their locations.
- **Setup → Simulation** sets construction speed, product unlocks, economic cycles, monthly board questions, raids and forced buyout victory. **Victory** includes classic rules, custom targets and eight personal objectives.
- **Standings** compares seven score components, rival activity and achievements. **Journal** compares monthly figures and trends. **Review** lets you answer the board and revisit planned decisions.

See the [searchable Core III comparison](docs/core-iii-audit.html) for the full list and differences between editions.

## Where to find the controls

The shortcuts above the map and monthly report go straight to **Bankers**, **Set rates**, **Products**, **Credit cards**, **Loan mix** and **Risk**. Try changes in any order and check the combined result in Review before locking the month. See [Controls and costs](docs/controls.md) for details, a worked example and differences between editions.

## Try the opening deal

1. Keep the default Harbor Bank campaign. Select **Start campaign**.
2. In **Markets**, choose the Industrial Corridor and **Set focus**. This directs the bank’s efforts there for the month. Simply viewing a district leaves your plan unchanged.
3. Open **Companies** and choose Atlas Manufacturing. Its $400,000 equipment request exceeds the manager’s $250,000 limit. Compare the cash impact, then offer the full amount at 8% or stage a smaller draw.
4. In **Operations**, adjust service and lending staff. Open **Delegation** and expand **Monthly delegation budgets** to limit routine commercial credit, retail lending and Treasury sales. Changes to standing policies persist after settlement. Hiring, bids and projects are monthly instructions.
5. Open **Banking** to check headroom, repricing, exposure and the three-month outlook. Use **Review M1** to lock the plan. In **Journal**, follow a company name back to its file. Compare the outcome with a fresh campaign using the same seed and a different offer.

The default mandate is to reach $2 million of cumulative earnings or hold four districts with a five-point lead for six consecutive months. The deadline is month 60. Configure any combination of goals, map size, bank counts and ownership rules before starting. Choose Custom sandbox for open play.

## Campaign controls

- **Markets** shows the selected city's six districts, share of local relationships and active employers. The map selector switches cities. A full-service branch has a base cost of $180,000 plus $6,200 a month. Satellites and digital studios cost less. Commercial hubs help win company contracts. Research can change these costs. A closure keeps digital service available.
- **Operations** controls hiring, allocation, delegation, project spending and focus. Releasing staff costs $6,000 per person and reduces reputation. Check coverage before cutting staff. A third missed service period can end a contract.
- **Companies** separates payroll, merchant processing, deposits and borrowing. Each district has two named businesses. Their supply links and jobs affect household portfolios. Select a supplier or a report entry to investigate an event.
- **Banking** includes Treasury orders, household loan mix, P&L, capital outlook and commercial workouts. Loan payments reduce principal once. The outlook assumes current rates, full funding of manual bids and scheduled payments. It excludes future automated lending, account moves, takeovers and shareholder actions.
- **Compliance** explains risk, examinations, remediation and the board’s emergency capital offer.
- **Strategy** covers bank identity, district loyalty, customer retention and six core research paths and eight advanced research families.
- **Industry** opens asset sales, investments, board decisions and careers. In career mode, open this page after a sale, dismissal or failure to find your next institution.
- **Standings** shows current objectives, share and streaks. Ranked progress follows your closest goal under “any” or average completion under “all”. Institutional results remain with the bank through a change of executive.
- **Journal** preserves completed results, individual decisions and changes in the wider market.

## Saves and multiplayer

The browser keeps one local autosave when storage permits. Use the **download arrow** to export Core IIII JSON before moving the HTML, changing browsers or starting another campaign. Use **Open save** from the menu to restore it. The 4.2 migration still adds missing staff, morale, office, queue and product records to earlier Core IIII saves when loaded. Export a backup before upgrading. Use matching builds for all participants and the room server. Older Core III HTML checkpoints remain playable in their original version. This release does not convert them. Import only trusted saves. Pass & Play uses private handoffs on a shared device and its exported file contains all local plans.

Choose **Online** for a persistent hosted game or LAN room, **GitHub** for Repository Link, or **Direct** for a two-person browser connection. Read the [multiplayer guide](docs/network.md) before hosting or sharing seat invitations. The optional Node service uses a private directory and listens on loopback by default. Each GitHub participant needs their own repository access. The host must be present to process GitHub turns.

## Project files

| File | Purpose |
| --- | --- |
| [Economy guide](docs/economy.md) | Business cases, borrowing, household portfolios and bank risk |
| [Industry guide](docs/industry.md) | Auctions, governance, careers and investor accounting |
| [Earlier release checks](docs/verification.md) | Reproducible examples, test scope and limitations |
| src/economy.js and src/industry.js | Financial simulation, contracts and changes of control |
| src/people.js, src/products.js, src/strategy.js and src/opportunities.js | Staff, product accounting, research and local competitions |
| src/works.js and src/council.js | Site management, projects, board questions, rival actions and personal objectives |
| src/core.js | Monthly orchestration, visibility, saves and victory evaluation |
| src/app.js, src/board.js, src/game.css and src/city.svg | Executive interface and map artwork from the supplied Core III file |
| src/net.js and server.cjs | Browser connections, shared room logic and persistent server |
| build.cjs | Packages source files into the portable HTML |

## Build and test

Use Node.js 24. The build and simulation tests have no package dependencies. Run these commands from this directory.

```powershell
node build.cjs
node --test tests/*.cjs
node tests/long.js
```

The optional browser tests need Playwright with matching browser binaries. Run `python tests/browser.py` for desktop and phone-size Chromium screenshots. Use `python tests/controls.py` for daily banking and `python tests/restored.py` for the retained 4.2 workflows. The two scripts optionally take a local Core IIII 4.0 or 4.1 JSON save respectively to check migration. Run `node tests/portable.js chromium firefox webkit` with a local playwright-core installation or a PLAYWRIGHT_PATH pointing to it. These tests use disposable browser profiles.

The game uses fictional dollar amounts, simplified capital rules, one share class and synthetic company data. Figures settle to whole dollars. Exact outcomes depend on the seed, bids and policies.
