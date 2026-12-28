# How the local economy works

This is a fictional monthly game. Dollar values settle to the nearest whole dollar. Rates in the interface are annual percentages.

## Play the Atlas decision

Start a community bank in Port Sterling with three banks and seed 4167. Atlas Manufacturing holds its operating deposits and payroll at Harbor. It wants $400,000 in equipment financing.

1. Open Companies and select Atlas. Inspect the project, supplier and exposure if Atlas moves its deposits.
2. Compare a $400,000 offer at 7% with the same amount at 7.5%. Try changing the monthly focus to the Industrial Corridor. The local relationship can change which offer wins.
3. Stage part of the draw to retain cash. The remaining request can attract another bank later. A winning bank records just the amount advanced. A rival winning payroll leaves current credit terms intact.
4. Compare the project report with the supplier’s change in jobs. Watch the effect of a lost Atlas order in month four, including changes in local loan performance as shifts disappear.

### Capacity and authority

A service banker normally covers six business contracts. Underwriting training adds a contract slot at every third training level. A bank protects current clients before it competes for new ones. Check the service miss count. Coverage restored before the third missed period cures the warning. A normal contract review can still attract rival bids.

A credit analyst has two monthly origination slots. A commercial draw uses one. Each remaining slot can fund up to $210,000 in household loans, subject to customer demand and the bank’s limits. Managers bid within their commercial authority and hold back for risky borrowers. Explicit offers reserve their cash before managers consider competing projects. The bank can win only one offer per service for each customer at settlement.

Set three independent monthly dollar ceilings for delegated commercial originations, household originations and automatic securities sales. Each defaults to $5 million. A zero ceiling turns off that use of delegated funds. Personal approval of a commercial loan or a Treasury transaction bypasses its departmental ceiling while still using the same bank cash and staff. Emergency funding remains a separate mechanism.

A manager who has reached the household lending target stops adding exposure. Lowering the growth target lets principal amortize over time. Staff outside retail, business service and credit cover operations and examinations. Staffed banks need at least one Operations banker per three open offices, rounded up, for compliance. The workload target for morale starts at two. An extra Operations banker normally adds two units of construction capacity.

### Regional competition

Each city starts from the six Remastered districts with room for 10,460 household relationships. Opening customers are divided among existing banks. An entrant arrives with capital but has to earn customers. A bank may normally have three open or queued sites per district. Each open office helps acquire and retain households, with diminishing local returns. A newly completed office first competes in the next month. Remote service remains available after that office closes. A staffed bank with a strong digital platform can still win.

The game follows two named businesses per district and groups household accounts by district, bank and product. Firms have employees, working funds, projects, current suppliers and independent banking relationships. Competing firms in the same sector can draw sales from one another across cities. Supplier orders, changes in hours worked, consumer arrears and commercial repayment problems connect the local markets. Input vendors and some external sales are outside the region.

### Loan balances, earnings and cash

For a commercial loan, the lender records a draw when the project is funded. Scheduled principal and interest start next month. Extend a term for relief, request collateral to reduce losses, or seek accelerated collection. A third missed payment or business closure triggers collection against collateral. The remaining uncollectible balance becomes a credit loss.

District lending tracks six groups with weighted coupons and late balances. Mortgages, middle-market loans, consumer loans, small business credit, commercial property loans and credit card balances are tracked separately from individual company contracts. Changing the advertised rate affects newly issued credit. Unemployment pressure and downturns increase arrears and losses. Changing the deposit rate can attract or cost customers and affects the bank’s funding bill.

The monthly forecast assumes the submitted offers win and scheduled principal is paid. The three-month projection uses the scheduled rate cycle, opening deposits and the submitted commitments. It cannot know the outcome of other banks’ bids, future account moves, delegated originations, credit events or later board actions. Principal is counted once. A withdrawal moves funding and cash. An unrecovered loan reduces equity.

A closure or deposit sale moves only the business covered by the transaction. A buyer of a named loan takes its existing payment schedule and the risk of future losses. Selling a branch transfers the listed site and indicated staff. Other locations and unfinished projects remain with the seller. A whole-bank purchase also transfers the queue. Customers are handled under separate contracts unless the whole bank is purchased.

### Crises

Review funding and regulatory warnings before expanding. Securities may be sold for cash. Emergency borrowing protects settlement when cash runs short, with additional funding costs. Large withdrawals become more likely as confidence deteriorates. Every six months an examination evaluates control problems. Extended distress can lead to resolution. Inspect the opening settings for what happens to the player’s role.

For thresholds, rate effects, deposits, office work and staff assignments see the [controls guide](controls.md).

### Reproduction

Run `node --test tests/economy.cjs` from the project directory. Tests cover bids, service recovery, reentry, transfers, loss recovery, funding, concentration of staff commitments, forecast arithmetic and multi-year reconciliation across five starting scenarios.

