/* EduVerse — formula sheets for the business and commerce subjects (Business, Accounting, Economics, Commerce, Travel and Tourism).
   window.EV_FORMULAS[<subject ref>] = [ { h: "Group heading", r: [ ["What it is", "formula (html)"], … ] }, … ]
   Original EduVerse sheets built from the EduVerse notes. In the exam, use the official formula list or data booklet you are given. */
(function () {
  var N = window.EVN, f = N.f, F = window.EV_FORMULAS = window.EV_FORMULAS || {};
  var ABOUT = { h: 'About this sheet', r: [['Source', 'EduVerse-written revision sheet built from the EduVerse notes. In the exam, use the official formula list or data booklet you are given.']] };

  /* ================= A Level Business 9609 (Cambridge) ================= */
  F['alevel/bus9609'] = [
    ABOUT,
    { h: 'Percentages and basic business arithmetic', r: [
      ['Percentage change', f('new value − old value', 'old value') + ' × 100'],
      ['Revenue and profit', 'revenue = quantity sold × selling price;&nbsp; profit = total revenue − total cost'],
      ['Added value', 'added value = selling price − cost of bought-in materials.&nbsp; It is not the same as profit'],
      ['Cost-plus price (mark-up)', 'price = cost + mark-up;&nbsp; with a % mark-up: price = cost × (1 + ' + f('mark-up %', '100') + ').&nbsp; The mark-up is a % of cost, not of price']
    ] },
    { h: 'Markets and company size', r: [
      ['Market share (%)', f('company sales', 'total market sales') + ' × 100'],
      ['Market growth (%)', f('change in total market sales', 'initial market sales') + ' × 100'],
      ['Market capitalisation', 'current share price × total number of shares issued']
    ] },
    { h: 'Elasticity of demand (price, income and promotion)', r: [
      ['Price elasticity of demand (PED)', f('% change in quantity demanded', '% change in price') + '.&nbsp; Usually negative: read the size ignoring the sign.&nbsp; PED &gt; 1: elastic;&nbsp; PED &lt; 1: inelastic;&nbsp; PED = 1: unitary'],
      ['PED and revenue', 'Elastic: a price fall raises revenue.&nbsp; Inelastic: a price rise raises revenue.&nbsp; Revenue = price × quantity, so work out both before and after'],
      ['Income elasticity of demand (YED)', f('% change in quantity demanded', '% change in income') + '.&nbsp; Positive = normal good (above 1 = luxury);&nbsp; negative = inferior good'],
      ['Promotional elasticity (PrED, also called AED)', f('% change in quantity demanded', '% change in promotion spending') + '.&nbsp; A low value means advertising is not very effective']
    ] },
    { h: 'People: workforce measures', r: [
      ['Labour turnover (%)', f('number of employees leaving in the year', 'average number employed') + ' × 100'],
      ['Labour productivity', 'output ÷ number of workers.&nbsp; Always say the time period (per week, per year)'],
      ['Absenteeism rate (%)', f('days lost to absence', 'total working days available') + ' × 100.&nbsp; Working days available = staff × working days per person'],
      ['Wastage (reject) rate (%)', f('output wasted or rejected', 'total output') + ' × 100'],
      ['Expectancy theory (Vroom)', 'motivational force = expectancy × instrumentality × valence.&nbsp; If any one is zero, the force is zero']
    ] },
    { h: 'Operations', r: [
      ['Capacity utilisation (%)', f('current output', 'maximum possible output') + ' × 100'],
      ['Capital productivity', 'output ÷ capital employed'],
      ['Average (unit) cost', 'average cost = total cost ÷ total output'],
      ['Re-order level (inventory control)', 're-order level = buffer inventory + (usage per day × lead time).&nbsp; Use the same time unit for usage and lead time'],
    ] },
    { h: 'Costs, contribution and break-even', r: [
      ['Total cost', 'total cost = fixed costs + variable costs'],
      ['Contribution per unit', 'selling price per unit − variable cost per unit.&nbsp; Total contribution = contribution per unit × output.&nbsp; A special order is worth accepting if its price is above variable cost per unit and there is spare capacity'],
      ['Break-even output', f('fixed costs', 'contribution per unit') + '.&nbsp; Divide by contribution, never by price'],
      ['Break-even revenue', 'break-even output × selling price'],
      ['Margin of safety (units)', 'actual (or planned) output − break-even output'],
      ['Margin of safety (%)', f('actual output − break-even output', 'actual output') + ' × 100'],
      ['Profit at a given output', 'profit = (actual output − break-even output) × contribution per unit = (output × contribution per unit) − fixed costs'],
      ['Output needed for a target profit', f('fixed costs + target profit', 'contribution per unit')],
    ] },
    { h: 'Cash flow, budgets and depreciation', r: [
      ['Net cash flow', 'cash inflows (receipts) − cash outflows (payments)'],
      ['Closing balance', 'closing balance = opening balance + net cash flow.&nbsp; It becomes next month\'s opening balance'],
      ['Variance', 'variance = actual − budget.&nbsp; Favourable (F) if it raises profit, adverse (A) if it lowers profit'],
      ['Straight-line depreciation (per year)', f('cost of asset − residual value', 'expected useful life in years') + '.&nbsp; A non-cash expense;&nbsp; net book value = cost − accumulated depreciation'],
      ['Inventory valuation', 'value at the lower of cost and net realisable value (NRV);&nbsp; NRV = expected selling price − costs of selling']
    ] },
    { h: 'Financial statements', r: [
      ['Gross profit', 'revenue − cost of sales'],
      ['Operating profit (profit from operations)', 'gross profit − operating expenses'],
      ['Profit before tax', 'operating profit − finance costs (interest)'],
      ['Profit for the year', 'profit before tax − tax'],
      ['Retained profit', 'profit for the year − dividends'],
      ['Working capital', 'current assets − current liabilities'],
      ['Capital employed', 'non-current liabilities + total equity (share capital + reserves)'],
    ] },
    { h: 'Profitability, liquidity and efficiency ratios', r: [
      ['Gross profit margin (%)', f('gross profit', 'revenue') + ' × 100'],
      ['Operating profit margin (%)', f('operating profit', 'revenue') + ' × 100'],
      ['Profit for the year margin (%)', f('profit for the year', 'revenue') + ' × 100'],
      ['Return on capital employed, ROCE (%)', f('operating profit', 'capital employed') + ' × 100.&nbsp; Uses profit before interest and tax'],
      ['Current ratio', f('current assets', 'current liabilities') + '.&nbsp; Write as x : 1 (rule of thumb about 1.5 to 2 : 1)'],
      ['Acid test (quick) ratio', f('current assets − inventory', 'current liabilities') + '.&nbsp; Write as x : 1 (rule of thumb about 1 : 1)'],
      ['Inventory turnover (times a year)', f('cost of sales', 'average inventory') + ';&nbsp; average inventory = ' + f('opening + closing inventory', '2') + '.&nbsp; Days to sell inventory = 365 ÷ turnover'],
      ['Trade receivables days', f('trade receivables', 'credit sales (revenue)') + ' × 365.&nbsp; Lower is better'],
      ['Trade payables days', f('trade payables', 'credit purchases (or cost of sales if not given)') + ' × 365.&nbsp; Higher keeps cash longer but may upset suppliers']
    ] },
    { h: 'Gearing and investor ratios', r: [
      ['Gearing (%)', f('non-current liabilities', 'capital employed') + ' × 100'],
      ['Earnings per share (EPS)', f('profit for the year', 'number of shares issued')],
      ['Price / earnings (P/E) ratio', f('current share price', 'earnings per share') + '.&nbsp; Shows how many years of profit investors pay for'],
      ['Dividend yield (%)', f('dividend per share', 'current share price') + ' × 100;&nbsp; dividend per share = ' + f('total dividends', 'number of shares') ],
      ['Dividend cover (times)', f('profit for the year', 'total dividends')]
    ] },
    { h: 'Investment appraisal', r: [
      ['Payback period', 'whole years before payback + ' + f('amount still to recover', 'cash inflow in the payback year') + '.&nbsp; Use cumulative cash flows; × 12 for months.&nbsp; Discounted payback does the same with the PVs'],
      ['Average annual profit', f('total net cash inflows − initial cost', 'number of years')],
      ['Average rate of return, ARR (Cambridge)', f('average annual profit', 'average investment') + ' × 100;&nbsp; average investment = ' + f('initial cost + residual value', '2') + '.&nbsp; Some questions divide by the initial investment instead: use the version the question or mark scheme implies, and state it'],
      ['Discount factor and present value', 'discount factor = ' + f('1', '(1 + r)<sup>n</sup>') + ' (r = discount rate as a decimal, n = year);&nbsp; present value (PV) = net cash flow × discount factor'],
      ['Net present value (NPV)', 'NPV = sum of all PVs − initial investment.&nbsp; Year 0 is not discounted. NPV &gt; 0: the project earns more than the required rate'],
    ] },
    { h: 'Decision trees', r: [
      ['Expected monetary value (EMV)', 'EMV = Σ (probability × payoff).&nbsp; The probabilities at one chance node add up to 1'],
      ['Net EMV of an option', 'net EMV = EMV − cost of the option.&nbsp; Choose the highest net EMV, then comment on risk']
    ] },
    { h: 'Critical path analysis (network diagrams)', r: [
      ['Earliest start time (EST) of a node', 'forward pass: the largest of (EST of start node + duration) over all arrows entering the node'],
      ['Latest finish time (LFT) of a node', 'backward pass: the smallest of (LFT of end node − duration) over all arrows leaving the node'],
      ['Total float', 'LFT of end node − EST of start node − duration'],
      ['Free float', 'EST of end node − EST of start node − duration'],
      ['Critical path', 'the activities with zero total float.&nbsp; Minimum project time = EST of the final node']
    ] },
    { h: 'Sales forecasting', r: [
      ['Centred moving average (trend)', 'four-quarter moving average = ' + f('sum of four consecutive quarters', '4') + ' (it sits between two quarters);&nbsp; trend = average of two adjacent moving averages, so it lines up with a quarter'],
      ['Seasonal variation', 'seasonal variation = actual sales − trend (centred moving average)'],
      ['Forecast for a quarter', 'extended trend + average seasonal variation for that quarter'],
      ['Weighted moving average', f('Σ (sales × weight)', 'Σ weights')]
    ] }
  ];

  /* ================= O Level Accounting 7707 ================= */
  F['olevel/acc7707'] = [
    ABOUT,
    { h: 'Accounting equation and capital', r: [
      ['Accounting equation', 'assets = liabilities + owner\'s equity (capital).&nbsp; It stays true after every transaction. Equity is not the bank balance'],
      ['Closing capital', 'closing capital = opening capital + profit − drawings + capital introduced'],
      ['Profit from the change in capital (incomplete records)', 'profit = closing capital − opening capital + drawings − capital introduced.&nbsp; Capital = assets − liabilities.&nbsp; Drawings are added back; new capital is deducted']
    ] },
    { h: 'Revenue, cost of sales and profit', r: [
      ['Net revenue', 'revenue − sales returns (returns inwards)'],
      ['Cost of sales', 'opening inventory + purchases + carriage inwards − purchases returns − closing inventory.&nbsp; Deduct goods taken by the owner from purchases'],
      ['Gross profit', 'revenue − cost of sales'],
      ['Profit for the year', 'gross profit + other income − expenses.&nbsp; Carriage outwards is an expense, not part of cost of sales'],
      ['Inventory valuation', 'value inventory at the lower of cost and net realisable value (NRV), item by item;&nbsp; NRV = selling price − costs to complete and sell']
    ] },
    { h: 'Depreciation and disposal of non-current assets', r: [
      ['Straight-line depreciation (per year)', f('cost − residual value', 'useful life in years') + '.&nbsp; Deduct the residual value first'],
      ['Reducing balance depreciation (per year)', 'rate % × net book value at the start of the year.&nbsp; Use net book value, not cost, after year 1'],
      ['Net book value (NBV)', 'cost − accumulated depreciation'],
      ['Revaluation method (loose tools, small items)', 'depreciation = opening value + additions − closing value'],
      ['Profit or loss on disposal', 'proceeds − net book value.&nbsp; A negative answer is a loss. In a part-exchange, the trade-in allowance is the proceeds']
    ] },
    { h: 'Accruals, prepayments and income', r: [
      ['Expense for the year', 'cash paid − opening accrual + closing accrual + opening prepayment − closing prepayment.&nbsp; Not every balance appears in every question'],
      ['Income for the year', 'cash received − opening amount owing + closing amount owing + opening income in advance − closing income in advance'],
      ['Time apportionment', 'amount for the year × ' + f('months in the period', '12') + '.&nbsp; Use it to find the part of a payment that is prepaid or accrued']
    ] },
    { h: 'Receivables, bank and petty cash', r: [
      ['Allowance for irrecoverable debts', 'new allowance = % × (trade receivables − irrecoverable debts written off).&nbsp; Only the change (new − old) goes to the statement of profit or loss'],
      ['Net trade receivables', 'trade receivables − allowance for irrecoverable debts'],
      ['Sales ledger control account (closing balance)', 'opening balance + credit sales − sales returns − cash and cheques received − discount allowed − irrecoverable debts'],
      ['Bank reconciliation', 'balance on the bank statement + deposits not yet credited − unpresented cheques = updated cash book balance.&nbsp; Update the cash book first'],
      ['Petty cash (imprest system)', 'amount reimbursed = total spent;&nbsp; cash left = float − total spent'],
      ['Trial balance difference', 'a difference is put in the suspense account, on the side that is short.&nbsp; It must end at nil after the errors are corrected']
    ] },
    { h: 'Partnerships and companies', r: [
      ['Interest on capital and on drawings', 'interest on capital = capital × rate;&nbsp; interest on drawings = drawings × rate × ' + f('months', '12')],
      ['Residual profit shared by the partners', 'profit for the year + interest on drawings − partners\' salaries − interest on capital.&nbsp; Loan interest is an expense, deducted before this'],
      ['Share of residual profit', 'residual profit × partner\'s share of the profit-sharing ratio'],
      ['Closing retained earnings', 'opening retained earnings + profit for the year − dividends − transfer to general reserve.&nbsp; Dividends are never in the statement of profit or loss'],
      ['Dividends', 'ordinary dividend = number of shares × dividend per share;&nbsp; preference dividend = % × preference share capital']
    ] },
    { h: 'Clubs and societies', r: [
      ['Accumulated fund', 'assets − liabilities.&nbsp; Closing fund = opening fund + surplus − deficit'],
      ['Surplus or deficit', 'income − expenditure (a negative answer is a deficit)'],
      ['Subscriptions for the year', 'cash received − arrears at the start + arrears at the end + subscriptions in advance at the start − subscriptions in advance at the end']
    ] },
    { h: 'Manufacturing accounts', r: [
      ['Raw materials used', 'opening inventory + purchases + carriage inwards − returns − closing inventory (raw materials only)'],
      ['Prime cost', 'raw materials used + direct labour + direct expenses'],
      ['Factory cost of production', 'prime cost + factory overheads + opening work in progress − closing work in progress.&nbsp; Office and selling costs are not included'],
      ['Cost per unit made', 'factory cost of production ÷ number of units made']
    ] },
    { h: 'Ratios', r: [
      ['Gross profit margin (%)', f('gross profit', 'revenue') + ' × 100.&nbsp; Revenue is underneath'],
      ['Mark-up (%)', f('gross profit', 'cost of sales') + ' × 100.&nbsp; Cost of sales is underneath'],
      ['Margin and mark-up conversion', 'margin % = ' + f('mark-up', '100 + mark-up') + ' × 100;&nbsp; mark-up % = ' + f('margin', '100 − margin') + ' × 100.&nbsp; Example: mark-up 25% = margin 20%'],
      ['Profit margin (%)', f('profit for the year', 'revenue') + ' × 100'],
      ['Capital employed', 'issued shares + reserves + non-current liabilities'],
      ['Return on capital employed, ROCE (%)', f('profit for the year before interest', 'capital employed') + ' × 100'],
      ['Working capital', 'current assets − current liabilities'],
      ['Current ratio', f('current assets', 'current liabilities') + '.&nbsp; Answer as a ratio such as 1.8 : 1'],
      ['Acid test ratio', f('current assets − inventory', 'current liabilities') + '.&nbsp; Take out all inventory'],
      ['Rate of inventory turnover (times)', f('cost of sales', 'average inventory') + ';&nbsp; average inventory = ' + f('opening + closing', '2')],
      ['Inventory turnover (days)', f('average inventory', 'cost of sales') + ' × 365'],
      ['Trade receivables days', f('trade receivables', 'credit sales') + ' × 365.&nbsp; Credit sales only'],
      ['Trade payables days', f('trade payables', 'credit purchases') + ' × 365.&nbsp; Credit purchases only']
    ] }
  ];

  /* ================= A Level Accounting 9706 (Cambridge) ================= */
  F['alevel/acc9706'] = [
    ABOUT,
    { h: 'Capital, profit and adjustments', r: [
      ['Accounting equation', 'assets = capital + liabilities.&nbsp; Capital already includes profit and is reduced by drawings'],
      ['Closing capital and profit from the change in capital', 'closing capital = opening capital + profit − drawings + capital introduced.&nbsp; So, with incomplete records: profit = closing capital − opening capital + drawings − capital introduced.&nbsp; Drawings are never an expense'],
      ['Expense and income for the year', 'expense = paid − opening accrual + closing accrual (reverse the signs for prepayments);&nbsp; income = received − opening amount owing + closing amount owing + opening advance − closing advance'],
      ['Charge for irrecoverable debts', 'debts written off + change in the allowance.&nbsp; Work out the allowance after the write-off']
    ] },
    { h: 'Depreciation, disposals and non-current assets', r: [
      ['Straight-line depreciation', f('cost − residual value', 'useful life') + '.&nbsp; Cost includes delivery and installation.&nbsp; Net book value (carrying amount) = cost − accumulated depreciation'],
      ['Reducing balance depreciation', '% × net book value at the start of the year (not cost, after year 1)'],
      ['Profit or loss on disposal', 'proceeds − net book value.&nbsp; A credit balancing figure on the disposal account is a loss'],
      ['Change of estimate (remaining life)', 'new annual charge = ' + f('carrying amount − residual value', 'remaining useful life') + '.&nbsp; Earlier years are not changed'],
      ['Additions to non-current assets', 'closing carrying amount − opening carrying amount + depreciation + carrying amount of disposals']
    ] },
    { h: 'Inventory and cost of sales', r: [
      ['Cost of sales', 'opening inventory + purchases + carriage inwards − purchases returns − closing inventory'],
      ['Net realisable value (NRV)', 'selling price − selling costs.&nbsp; Value inventory at the lower of cost and NRV, item by item'],
      ['Weighted average cost (AVCO)', f('total value of inventory', 'total units in inventory') + ', recalculated after every receipt;&nbsp; issues use the current average'],
      ['Missing inventory', 'expected closing inventory (opening + purchases − cost of sales found from the margin or mark-up) − actual closing inventory']
    ] },
    { h: 'Control accounts, bank and errors', r: [
      ['Closing trade receivables', 'opening + credit sales + dishonoured cheques + interest charged − receipts − discount allowed − returns − irrecoverable debts − contra.&nbsp; Cash sales are not included'],
      ['Credit sales (rebuilt)', 'receipts from customers + discount allowed + irrecoverable debts + closing trade receivables − opening trade receivables;&nbsp; credit purchases = payments to suppliers + discount received + closing trade payables − opening trade payables'],
      ['Bank reconciliation', 'statement balance + lodgements not credited − unpresented cheques = updated cash book balance.&nbsp; Bank-only items go in the cash book first'],
      ['Suspense account', 'it takes the short side of the trial balance and must end at nil after the corrections'],
      ['Reversal error', 'correct it with twice the amount: one side undoes the error and the other makes the correct entry']
    ] },
    { h: 'Incomplete records and margins', r: [
      ['Mark-up (%)', f('gross profit', 'cost of sales') + ' × 100'],
      ['Gross margin (%)', f('gross profit', 'revenue') + ' × 100'],
      ['Margin and mark-up conversion', 'a mark-up of 25% means cost 100 + profit 25 = sales 125, so margin = 25 ÷ 125 × 100 = 20%.&nbsp; Write "cost + profit = sales" as percentages first'],
      ['Cost of sales from sales', 'with margin m%: cost of sales = sales × (100 − m) ÷ 100.&nbsp; With mark-up k%: cost of sales = sales × 100 ÷ (100 + k)']
    ] },
    { h: 'Clubs and societies', r: [
      ['Accumulated fund', 'assets − liabilities.&nbsp; Closing accumulated fund = opening fund + surplus − deficit'],
      ['Subscriptions income', 'cash − arrears b/d + arrears c/d + advance b/d − advance c/d.&nbsp; Use a T-account']
    ] },
    { h: 'Partnerships', r: [
      ['Residual profit', 'profit for the year + interest on drawings − salaries − interest on capital.&nbsp; Loan interest is deducted before, as an expense'],
      ['Goodwill effect of a change in ratio', '(new share − old share) × goodwill.&nbsp; Gainers are debited; those giving up share are credited.&nbsp; When a partner joins or the ratio changes mid-year, time-apportion: annual amount × months ÷ 12'],
      ['Goodwill: average profit method', 'goodwill = average annual profit × number of years\' purchase'],
      ['Goodwill: super-profit method', 'super-profit = average profit − (net assets × normal rate of return);&nbsp; goodwill = super-profit × years\' purchase'],
      ['Amount due to a retiring partner', 'capital + current account ± share of revaluation + share of goodwill.&nbsp; Subtract cash paid; the rest becomes a loan'],
      ['Dissolution (realisation account)', 'debit: book values + expenses;&nbsp; credit: proceeds, assets taken over, discounts.&nbsp; Share the profit or loss in the profit-sharing ratio']
    ] },
    { h: 'Manufacturing accounts', r: [
      ['Prime cost', 'direct materials + direct wages + direct expenses'],
      ['Production cost', 'prime cost + factory overheads + opening work in progress − closing work in progress'],
      ['Provision for unrealised profit', 'closing finished goods at transfer price × ' + f('m', '100 + m') + ' (factory mark-up m% on cost);&nbsp; if the profit is a margin of m% on transfer price, use m ÷ 100.&nbsp; Charge only the increase for the year']
    ] },
    { h: 'Company accounts and cash flow', r: [
      ['Share premium', '(issue price − nominal value) × number of shares.&nbsp; Only the nominal value goes to share capital'],
      ['Closing retained earnings', 'opening + profit for the year − dividends paid − transfers to reserves'],
      ['Impairment loss', 'carrying amount − the higher of (fair value less costs of disposal) and (value in use).&nbsp; An asset is never written up by impairment'],
      ['Goodwill on acquisition', 'consideration paid − fair value of the net identifiable assets acquired'],
      ['Tax paid (cash flow)', 'opening tax liability + charge for the year − closing tax liability.&nbsp; Not the charge for the year'],
      ['Cash generated from operations', 'profit from operations + depreciation ± loss or profit on disposal ± changes in working capital.&nbsp; Assets up = cash down']
    ] },
    { h: 'Profitability and liquidity ratios', r: [
      ['Return on capital employed, ROCE (%)', f('profit from operations', 'capital employed') + ' × 100;&nbsp; capital employed = issued shares + reserves + non-current liabilities'],
      ['Current ratio', f('current assets', 'current liabilities') + ', written as x : 1'],
      ['Acid test ratio', f('current assets − inventory', 'current liabilities') + ', written as x : 1']
    ] },
    { h: 'Efficiency, gearing and investor ratios', r: [
      ['Trade receivables days', f('trade receivables', 'credit sales') + ' × 365.&nbsp; Use credit figures, not total sales'],
      ['Trade payables days', f('trade payables', 'credit purchases') + ' × 365'],
      ['Inventory days', f('average inventory', 'cost of sales') + ' × 365;&nbsp; average inventory = ' + f('opening + closing', '2') + '.&nbsp; Rate of inventory turnover = ' + f('cost of sales', 'average inventory') + ' times'],
      ['Working capital cycle (days)', 'receivables days + inventory days − payables days'],
      ['Gearing (%)', f('non-current liabilities', 'shares + reserves + non-current liabilities') + ' × 100.&nbsp; Not total liabilities'],
      ['Interest cover and income gearing', 'interest cover = ' + f('profit from operations', 'interest') + ' times;&nbsp; income gearing = ' + f('interest', 'profit from operations') + ' × 100'],
      ['Earnings per share (EPS) and P/E ratio', 'EPS = ' + f('profit for the year', 'number of issued ordinary shares') + ';&nbsp; P/E = ' + f('market price per share', 'EPS')],
      ['Dividend yield (%)', f('DPS', 'market price per share') + ' × 100;&nbsp; DPS = ' + f('interim + final dividends', 'number of shares') + '.&nbsp; The printed syllabus formula has no × 100; give a percentage when one is asked'],
      ['Dividend cover (times)', f('profit for the year', 'total ordinary dividends')]
    ] },
    { h: 'Costing, break-even and decisions', r: [
      ['Overhead absorption rate (OAR)', f('budgeted overhead of the cost centre', 'budgeted activity (hours or units)') + '.&nbsp; Absorbed overhead = OAR × actual activity;&nbsp; absorbed less than actual = under-absorbed'],
      ['Contribution', 'selling price − variable cost per unit.&nbsp; Contribution to sales (C/S) ratio = ' + f('contribution', 'sales') + ' × 100'],
      ['Break-even and target units', 'break-even units = ' + f('fixed costs', 'contribution per unit') + ';&nbsp; target units = ' + f('fixed costs + target profit', 'contribution per unit') + ';&nbsp; break-even revenue = ' + f('fixed costs', 'C/S ratio') + ' = break-even units × selling price'],
      ['Margin of safety', 'actual sales − break-even sales.&nbsp; Also as a % of actual sales'],
      ['High-low method', 'variable cost per unit = ' + f('change in total cost', 'change in units') + ';&nbsp; fixed cost = total cost − (variable cost per unit × units)'],
      ['Limiting factor', 'rank products by contribution per unit of the scarce resource (e.g. contribution per labour hour), then make the best first'],
      ['Absorption v marginal costing profit', 'profit difference = change in inventory units × fixed overhead per unit.&nbsp; Inventory up: absorption profit is higher'],
      ['Activity based costing', 'cost driver rate = ' + f('cost pool total', 'total cost driver units') + ';&nbsp; overhead per unit = charge ÷ units made']
    ] },
    { h: 'Standard costing and budgets', r: [
      ['Material variances', 'price = (standard price − actual price) × actual quantity;&nbsp; usage = (standard quantity for actual output − actual quantity) × standard price.&nbsp; Positive = favourable (F), negative = adverse (A)'],
      ['Labour variances', 'rate = (standard rate − actual rate) × actual hours;&nbsp; efficiency = (standard hours for actual output − actual hours) × standard rate'],
      ['Fixed overhead variances', 'expenditure = budgeted fixed overhead − actual fixed overhead;&nbsp; volume = (standard hours for actual output − budgeted hours) × overhead rate per hour = efficiency + capacity;&nbsp; capacity = (actual hours − budgeted hours) × rate;&nbsp; efficiency = (standard hours − actual hours) × rate'],
      ['Sales variances', 'price = (actual price − standard price) × actual units sold;&nbsp; volume = (actual units − budgeted units) × standard profit per unit (standard profit, not price)'],
      ['Production and purchases budgets', 'production = sales + closing inventory − opening inventory;&nbsp; purchases = usage + closing inventory − opening inventory'],
      ['Flexed budget', 'flexed cost = variable cost per unit × actual units + fixed cost.&nbsp; Fixed costs do not flex']
    ] },
    { h: 'Investment appraisal', r: [
      ['Payback', 'whole years + ' + f('amount still to recover', 'cash flow of the next year') + '.&nbsp; × 12 for months, or × 365 for days'],
      ['Accounting rate of return (ARR)', f('average annual profit', 'average investment') + ' × 100;&nbsp; average investment = ' + f('initial cost + residual value', '2') + ';&nbsp; average annual profit = ' + f('total net cash inflows − total depreciation', 'life in years')],
      ['Discount factor', f('1', '(1 + r)<sup>n</sup>') + '.&nbsp; Year 0 is not discounted'],
      ['Net present value (NPV)', 'sum of (cash flow × discount factor) − initial outlay.&nbsp; Do not include depreciation'],
      ['Internal rate of return (IRR)', 'IRR = L + ' + f('NPV<sub>L</sub>', 'NPV<sub>L</sub> − NPV<sub>H</sub>') + ' × (H − L), where L and H are two discount rates giving a positive and a negative NPV']
    ] }
  ];

  /* ================= A Level Accounting (Edexcel IAL) ================= */
  F['alevel_edx/edx_acct_yac11'] = [
    ABOUT,
    { h: 'Capital and adjustments', r: [
      ['Accounting equation', 'assets = capital + liabilities'],
      ['Profit from the change in capital', 'profit = closing capital − opening capital + drawings − new capital introduced.&nbsp; Include goods taken by the owner'],
      ['Expense for the year', 'paid + closing accrual − opening accrual (or prepayment).&nbsp; Opening balances reverse'],
      ['Charge for the irrecoverable debts allowance', 'new allowance − old allowance.&nbsp; The percentage is applied after write-offs'],
      ['Credit sales (rebuilt)', 'receipts + discount allowed + irrecoverable debts + closing receivables − opening receivables'],
      ['Credit purchases (rebuilt)', 'payments + discount received + closing payables − opening payables']
    ] },
    { h: 'Depreciation, inventory and cost of sales', r: [
      ['Straight-line depreciation', f('cost − residual value', 'useful life') + '.&nbsp; Use the policy for part-years'],
      ['Reducing balance depreciation', '% × carrying value at the start of the year, not % of cost after year 1'],
      ['Revaluation method', 'opening value + additions − closing value = charge (loose tools, small items)'],
      ['Result of a disposal', 'proceeds − carrying value.&nbsp; Include this year\'s part-year depreciation'],
      ['Carrying amount', 'opening + additions + revaluation − depreciation − carrying amount of disposals = closing'],
      ['Cost of sales', 'opening inventory + purchases + carriage inwards − purchases returns − closing inventory.&nbsp; Returns inwards come off revenue'],
      ['Weighted average cost (AVCO)', f('total value of inventory', 'total units') + ' after every receipt.&nbsp; FIFO issues the oldest cost first'],
      ['Selling price from cost', 'with a margin m% on price: price = cost ÷ (1 − m ÷ 100);&nbsp; with a mark-up k% on cost: price = cost × (1 + k ÷ 100)']
    ] },
    { h: 'Clubs, partnerships and manufacturing', r: [
      ['Subscriptions income', 'cash + closing arrears + opening advance − opening arrears − closing advance.&nbsp; Use a T-account'],
      ['Accumulated fund', 'assets − liabilities'],
      ['Prime cost', 'direct materials + direct labour + direct expenses.&nbsp; Overheads come after'],
      ['Unrealised profit in inventory', 'inventory at transfer price × ' + f('m', '100 + m') + ' (mark-up m% on cost).&nbsp; Charge only the increase'],
      ['Goodwill when the profit-sharing ratio changes', '(new share − old share) × goodwill.&nbsp; Gainers are debited; those giving up share are credited']
    ] },
    { h: 'Company accounts and cash flow', r: [
      ['Tax paid', 'opening tax payable + charge for the year − closing tax payable.&nbsp; Not the charge'],
      ['Dividends paid', 'preference dividend = % × preference share capital;&nbsp; ordinary dividend = number of shares × dividend per share'],
      ['Additions to non-current assets', 'closing carrying amount − opening + depreciation + carrying amount of disposals']
    ] },
    { h: 'Ratios', r: [
      ['Gross profit margin (%) and mark-up (%)', 'margin = ' + f('gross profit', 'revenue') + ' × 100;&nbsp; mark-up = ' + f('gross profit', 'cost of sales') + ' × 100.&nbsp; Do not swap the divisors'],
      ['Profit margin (%)', f('profit', 'revenue') + ' × 100'],
      ['Return on capital employed, ROCE (%)', f('profit before interest (and tax)', 'capital employed') + ' × 100;&nbsp; capital employed = ordinary share capital + reserves + preference shares + non-current liabilities'],
      ['Current ratio', f('current assets', 'current liabilities') + ', stated as x : 1'],
      ['Liquid (acid test) ratio', f('current assets − inventory', 'current liabilities') + ', stated as x : 1'],
      ['Inventory turnover', f('cost of sales', 'average inventory') + '.&nbsp; Use cost of sales, not revenue'],
      ['Receivables period (days)', f('receivables', 'credit sales') + ' × 365.&nbsp; Credit sales only'],
      ['Payables period (days)', f('payables', 'credit purchases') + ' × 365'],
      ['Gearing (%)', f('debt', 'debt + equity') + ' × 100.&nbsp; Preference shares count as debt'],
      ['Interest cover', f('profit before interest and tax', 'interest') + ' times'],
      ['Earnings per share (EPS)', f('profit after tax − preference dividend', 'number of ordinary shares')],
      ['Price / earnings (P/E) ratio', f('market price per share', 'EPS')],
      ['Dividend yield', f('dividend per share', 'market price per share') + ' (a decimal; × 100 for a percentage)'],
      ['Dividend cover', f('profit after tax − preference dividend', 'ordinary dividend')]
    ] },
    { h: 'Costing and break-even', r: [
      ['Overhead absorption rate (OAR)', f('budgeted overhead', 'budgeted hours') + ';&nbsp; absorbed = OAR × actual hours.&nbsp; Over-absorbed raises profit'],
      ['Contribution and break-even', 'contribution per unit = selling price − variable cost per unit;&nbsp; break-even units = ' + f('fixed costs', 'contribution per unit')],
      ['Margin of safety', 'budgeted (or actual) sales − break-even sales'],
      ['Break-even revenue', 'break-even units × selling price = ' + f('fixed costs', 'C/S ratio') + ', where C/S ratio = contribution ÷ sales'],
      ['Marginal v absorption profit', 'profit difference = change in inventory units × fixed overhead per unit.&nbsp; Inventory up: absorption profit is higher'],
      ['Limiting factor', 'rank products by contribution per unit of the scarce resource, then make the highest rank first until the resource runs out']
    ] },
    { h: 'Budgets and standard costing', r: [
      ['Production budget', 'production = sales + closing inventory − opening inventory (the same pattern gives materials purchases)'],
      ['Cost variance', 'variance = standard − actual for costs;&nbsp; a positive answer is favourable (F), a negative one adverse (A).&nbsp; Use the standard quantity for actual output'],
      ['Material price and usage variances', 'price = (standard price − actual price) × actual quantity;&nbsp; usage = (standard quantity − actual quantity) × standard price'],
      ['Labour rate and efficiency variances', 'rate = (standard rate − actual rate) × actual hours;&nbsp; efficiency = (standard hours − actual hours) × standard rate'],
      ['Flexed budget', 'flexed cost = variable cost per unit × actual units + fixed cost']
    ] },
    { h: 'Investment appraisal', r: [
      ['Payback', 'whole years + ' + f('amount still to recover', 'cash flow of the next year') + ' (cash assumed to arrive evenly)'],
      ['Accounting rate of return (ARR)', f('average annual profit', 'average investment') + ' × 100;&nbsp; average investment = ' + f('initial cost + residual value', '2') + ';&nbsp; average annual profit = ' + f('total net cash inflows − total depreciation', 'life in years')],
      ['Net present value (NPV)', 'NPV = Σ cash × ' + f('1', '(1 + r)<sup>n</sup>') + ' − outlay.&nbsp; The year 0 factor is 1'],
      ['Internal rate of return (IRR)', 'IRR = L + ' + f('NPV<sub>L</sub>', 'NPV<sub>L</sub> − NPV<sub>H</sub>') + ' × (H − L)']
    ] }
  ];

  /* ================= O Level Business Studies 7115 ================= */
  F['olevel/bus7115'] = [
    ABOUT,
    { h: 'Percentages and prices', r: [
      ['Percentage change', f('new − old', 'old') + ' × 100.&nbsp; Divide by the old figure, not the new one.&nbsp; Positive = increase, negative = decrease'],
      ['Cost-plus price', 'price = unit cost + mark-up % of unit cost.&nbsp; Example: cost $20, mark-up 40% gives $28'],
      ['Added value', 'selling price − cost of bought-in materials and services.&nbsp; Wages and rent are paid out of the added value'],
      ['Market share (%)', f('firm\'s sales', 'total market sales') + ' × 100.&nbsp; Both figures for the same period, measured the same way (revenue or units)'],
      ['Price elasticity of demand (the idea)', f('% change in quantity demanded', '% change in price') + '.&nbsp; Cambridge 7115 does not ask you to calculate it; know that a big response to a price change means demand is elastic']
    ] },
    { h: 'People and production', r: [
      ['Labour productivity', f('output in the period', 'number of employees') + ' (or per hour worked).&nbsp; Answer in units per employee, not in dollars'],
      ['Machine productivity', 'output ÷ machine hours'],
      ['Labour turnover (%)', f('leavers in the period', 'average number of staff') + ' × 100']
    ] },
    { h: 'Costs, revenue and profit', r: [
      ['Revenue', 'price × quantity sold'],
      ['Total cost', 'fixed costs + variable costs;&nbsp; variable costs = variable cost per unit × output.&nbsp; Add fixed costs once only'],
      ['Average cost per unit', 'total cost ÷ output.&nbsp; Divide the total cost, not the variable cost'],
      ['Profit', 'revenue − total costs.&nbsp; A negative answer is a loss: show it in brackets or say "loss"']
    ] },
    { h: 'Break-even', r: [
      ['Contribution per unit', 'selling price − variable cost per unit.&nbsp; Never use the selling price alone, or fixed costs, as contribution'],
      ['Break-even output', f('fixed costs', 'selling price − variable cost per unit') + '.&nbsp; The answer is in units'],
      ['Margin of safety (units)', 'actual (or budgeted) output − break-even output.&nbsp; Also as a % of actual output'],
      ['Output for a target profit', f('fixed costs + target profit', 'contribution per unit') + '.&nbsp; Add the profit to the fixed costs before dividing']
    ] },
    { h: 'Cash flow and finance', r: [
      ['Net cash flow', 'receipts − payments'],
      ['Closing balance', 'opening balance + net cash flow.&nbsp; This month\'s closing balance is next month\'s opening balance. Brackets mean negative'],
      ['Working capital', 'current assets − current liabilities (net current assets).&nbsp; Use current items only'],
      ['Capital employed', 'equity + non-current liabilities, or total assets − current liabilities']
    ] },
    { h: 'Profit and liquidity ratios', r: [
      ['Gross profit', 'revenue − cost of sales'],
      ['Gross profit margin (%)', f('gross profit', 'revenue') + ' × 100.&nbsp; Use gross profit, not profit'],
      ['Profit margin (%)', f('profit', 'revenue') + ' × 100.&nbsp; Use the profit defined in the question (profit after expenses)'],
      ['Return on capital employed, ROCE (%)', f('operating profit', 'capital employed') + ' × 100.&nbsp; Compare with last year or with interest on a bank deposit'],
      ['Current ratio', f('current assets', 'current liabilities') + '.&nbsp; Write as x : 1, for example 1.5 : 1'],
      ['Acid test ratio', f('current assets − inventory', 'current liabilities') + '.&nbsp; Write as x : 1; a guide is at least 1 : 1, but it depends on the industry']
    ] }
  ];

  /* ================= A Level Business (Edexcel IAL) ================= */
  F['alevel_edx/edx_biz_ybs11'] = [
    ABOUT,
    { h: 'Percentages and prices', r: [
      ['Percentage change', f('new − old', 'old') + ' × 100.&nbsp; Always divide by the original figure'],
      ['Added value', 'selling price − cost of bought-in materials and services.&nbsp; It is not profit'],
      ['Cost-plus price', 'price = unit cost × (1 + ' + f('mark-up %', '100') + ').&nbsp; Mark-up is a % of cost, not of price'],
      ['Revenue', 'selling price × quantity sold'],
      ['Market share (%)', f('firm\'s sales', 'total market sales') + ' × 100'],
      ['Market growth (%)', f('change in market size', 'old market size') + ' × 100']
    ] },
    { h: 'Elasticity (Unit 1)', r: [
      ['Price elasticity of demand (PED)', f('% change in quantity demanded', '% change in price') + '.&nbsp; Keep the minus sign; ignoring it, above 1 = elastic, below 1 = inelastic'],
      ['Income elasticity of demand (YED)', f('% change in quantity demanded', '% change in income') + '.&nbsp; Above 0 = normal good (above 1 = luxury); below 0 = inferior good'],
      ['Forecasting with elasticity', '% change in quantity = elasticity × % change in the cause;&nbsp; new quantity = old quantity × (1 + % change ÷ 100)'],
      ['Elasticity and revenue', 'revenue = price × quantity.&nbsp; Inelastic: a price rise raises revenue.&nbsp; Elastic: a price cut raises revenue.&nbsp; Revenue is not profit: check the costs of the extra units']
    ] },
    { h: 'People and resources', r: [
      ['Labour productivity', f('output in a period', 'number of employees')],
      ['Labour turnover (%)', f('number of staff leaving in a period', 'average number of staff') + ' × 100'],
      ['Labour retention (%)', f('number of staff who stayed for the whole period', 'average number of staff') + ' × 100'],
      ['Absenteeism (%)', f('days lost through absence', 'total possible working days') + ' × 100.&nbsp; Possible days = staff × working days each'],
      ['Labour cost per unit', f('total labour cost', 'units produced') + '.&nbsp; A measure of competitiveness'],
      ['Capacity utilisation (%)', f('current output', 'maximum output') + ' × 100.&nbsp; Fixed cost per unit = fixed costs ÷ output'],
      ['Re-order level', 'buffer inventory + (usage per day × lead time)']
    ] },
    { h: 'Costs, break-even and budgets (Unit 2)', r: [
      ['Total cost and profit', 'total cost = fixed costs + total variable costs;&nbsp; profit = total revenue − total cost'],
      ['Average (unit) cost', 'total cost ÷ output'],
      ['Contribution per unit', 'price − variable cost per unit;&nbsp; total contribution = contribution per unit × quantity'],
      ['Break-even output', f('fixed costs', 'contribution per unit') + '.&nbsp; Round break-even units up'],
      ['Margin of safety', 'actual (or budgeted) sales − break-even sales'],
      ['Profit and target output', 'profit = (units sold − break-even units) × contribution per unit;&nbsp; target output = ' + f('fixed costs + target profit', 'contribution per unit')],
      ['Net cash flow and closing balance', 'net cash flow = inflows − outflows;&nbsp; closing balance = opening balance + net cash flow, carried forward as next opening balance'],
      ['Budget variance', 'variance = actual − budget, labelled favourable (F) if profit is higher or adverse (A) if profit is lower']
    ] },
    { h: 'Profitability, liquidity and gearing', r: [
      ['Gross profit margin (%)', f('gross profit', 'revenue') + ' × 100'],
      ['Operating profit margin (%)', f('operating profit', 'revenue') + ' × 100'],
      ['Net profit (profit for the year) margin (%)', f('net profit', 'revenue') + ' × 100'],
      ['Return on capital employed, ROCE (%)', f('operating profit', 'capital employed') + ' × 100;&nbsp; capital employed = non-current liabilities + total equity'],
      ['Current ratio', f('current assets', 'current liabilities') + ', written x : 1'],
      ['Acid test ratio', f('current assets − inventories', 'current liabilities') + ', written x : 1'],
      ['Gearing (%)', f('non-current liabilities', 'capital employed') + ' × 100.&nbsp; A new loan raises the top and the bottom of the fraction']
    ] },
    { h: 'Investment appraisal (Unit 3)', r: [
      ['Payback', 'whole years + ' + f('amount still to recover', 'cash inflow in the payback year') + '.&nbsp; Use cumulative cash flows; give years and months'],
      ['Average rate of return (ARR)', f('average annual profit', 'initial investment') + ' × 100;&nbsp; average annual profit = ' + f('total net returns − cost', 'years') + '.&nbsp; Cambridge divides by average investment instead: state your method'],
      ['Net present value (NPV)', 'NPV = Σ (cash flow × discount factor) − initial cost;&nbsp; discount factor = ' + f('1', '(1 + r)<sup>n</sup>') + '.&nbsp; Year 0 is not discounted']
    ] },
    { h: 'Decision trees and critical path (Unit 3)', r: [
      ['Expected value (EV)', 'EV = Σ (probability × outcome).&nbsp; Net EV = EV − cost of the choice.&nbsp; Probabilities at a node add up to 1'],
      ['Earliest start time (EST)', 'forward pass: the largest of (EST of start node + duration) over all arrows entering a node'],
      ['Latest finish time (LFT)', 'backward pass: the smallest of (LFT of end node − duration) over all arrows leaving a node'],
      ['Total float', 'LFT of end node − EST of start node − duration.&nbsp; Critical activities have zero total float'],
      ['Three-period moving average', f('sum of three consecutive periods', '3') + ' (already centred)'],
      ['Seasonal variation and forecast', 'seasonal variation = actual − trend;&nbsp; forecast = trend + average seasonal variation']
    ] },
    { h: 'Global business (Unit 4)', r: [
      ['Exchange rate conversion', 'price abroad = home price × exchange rate;&nbsp; amount in home currency = foreign amount ÷ rate.&nbsp; Check the answer looks sensible'],
      ['GDP per capita', f('gross domestic product', 'population') + '.&nbsp; An average that hides inequality'],
      ['Growth in GDP per capita', f('1 + GDP growth', '1 + population growth') + ' − 1, about GDP growth − population growth'],
      ['Tax on profit', 'profit × tax rate;&nbsp; profit after tax = profit − tax']
    ] }
  ];

  /* ================= O Level Economics 2281 ================= */
  F['olevel/eco2281'] = [
    ABOUT,
    { h: 'Basic calculations', r: [
      ['Percentage change', f('change', 'original') + ' × 100.&nbsp; Divide by the original figure, not the new one'],
      ['Opportunity cost of 1 unit', f('amount given up', 'amount gained') + '.&nbsp; Name the good that is given up'],
      ['Shortage or surplus', 'quantity demanded − quantity supplied at a given price.&nbsp; Qd above Qs = shortage; Qs above Qd = surplus']
    ] },
    { h: 'Demand, supply and elasticity', r: [
      ['Price elasticity of demand (PED)', f('% change in quantity demanded', '% change in price') + '.&nbsp; Compare with 1, ignoring the minus sign: above 1 elastic, below 1 inelastic'],
      ['Price elasticity of supply (PES)', f('% change in quantity supplied', '% change in price') + '.&nbsp; Positive; above 1 elastic'],
      ['Total revenue (consumer spending)', 'price × quantity.&nbsp; Revenue is not profit'],
      ['Who pays a tax', 'consumers pay the rise in price;&nbsp; producers bear the rest = tax − rise in price'],
      ['Tariff revenue', 'tariff per unit × quantity imported (after the tariff)']
    ] },
    { h: 'Costs, revenue and profit', r: [
      ['Total cost (TC)', 'fixed cost + variable cost.&nbsp; Fixed cost is the same at every output, even zero'],
      ['Average costs', 'ATC = TC ÷ Q;&nbsp; AFC = FC ÷ Q;&nbsp; AVC = VC ÷ Q;&nbsp; ATC = AFC + AVC'],
      ['Average revenue (AR)', 'TR ÷ Q.&nbsp; AR is the price'],
      ['Profit', 'TR − TC.&nbsp; A negative answer is a loss; break-even is where TR = TC'],
      ['Productivity', 'output ÷ number of workers (or hours).&nbsp; Output per worker, not total output']
    ] },
    { h: 'Government and the economy', r: [
      ['Budget balance', 'government revenue − government spending.&nbsp; Negative = deficit; positive = surplus'],
      ['Average rate of tax (%)', f('tax paid', 'income') + ' × 100.&nbsp; Compare percentages, not dollars, to decide progressive, proportional or regressive'],
      ['Savings ratio (%)', f('saving', 'disposable income') + ' × 100;&nbsp; saving = disposable income − consumption'],
      ['Real GDP', f('nominal GDP', 'price index') + ' × 100.&nbsp; The base year index is 100'],
      ['Economic growth rate (%)', f('change in real GDP', 'original real GDP') + ' × 100.&nbsp; Use real GDP, not nominal'],
      ['Real GDP per head', 'real GDP ÷ population'],
      ['Unemployment rate (%)', f('unemployed', 'labour force') + ' × 100;&nbsp; labour force = employed + unemployed (not the whole population)'],
      ['Inflation rate (%)', f('new CPI − old CPI', 'old CPI') + ' × 100.&nbsp; A lower rate still means prices are rising'],
      ['Weighted price index', f('Σ (weight × price index)', 'Σ weights') + '.&nbsp; If the weights add up to 100 divide by 100'],
      ['Change in real income', 'about % change in income − inflation rate.&nbsp; Wages +3%, prices +5%: real income falls by about 2%'],
      ['Real interest rate', 'nominal interest rate − inflation rate (approximation)']
    ] },
    { h: 'Population and international trade', r: [
      ['Natural increase', 'birth rate − death rate (per 1,000).&nbsp; Per 1,000 ÷ 10 = %'],
      ['Net migration and population growth', 'net migration = immigration − emigration;&nbsp; population growth = natural increase + net migration'],
      ['Current account balance', 'goods + services + primary income + secondary income (the sum of the balances).&nbsp; Balance of goods or services = exports − imports; keep every minus sign'],
      ['Price in a foreign currency', 'home price × exchange rate.&nbsp; Check how the rate is quoted, for example £1 = $1.25']
    ] }
  ];

  /* ================= A Level Economics 9708 (Cambridge) ================= */
  F['alevel/eco9708'] = [
    ABOUT,
    { h: 'Percentages and elasticity', r: [
      ['Percentage change', f('new − old', 'old') + ' × 100.&nbsp; A percentage point change is a different thing'],
      ['Price elasticity of demand (PED)', f('% change in quantity demanded', '% change in price') + ';&nbsp; at a point on a demand curve = ' + f('ΔQ', 'ΔP') + ' × ' + f('P', 'Q') + '.&nbsp; Ignoring the sign: &gt;1 elastic, &lt;1 inelastic, 0 perfectly inelastic, ∞ perfectly elastic'],
      ['Income elasticity of demand (YED)', f('% change in quantity demanded', '% change in income') + '.&nbsp; Negative = inferior good; above 1 = luxury'],
      ['Cross elasticity of demand (XED)', f('% change in quantity of A', '% change in price of B') + '.&nbsp; Positive = substitutes; negative = complements'],
      ['Price elasticity of supply (PES)', f('% change in quantity supplied', '% change in price') + '.&nbsp; Always positive. A straight supply curve through the origin has PES = 1'],
      ['Using an elasticity', '% change in quantity = elasticity × % change in the cause.&nbsp; Example: PED −1.5 and a 6% price rise gives −9% quantity'],
      ['Total revenue and elasticity', 'TR = P × Q.&nbsp; Elastic: price up, TR down.&nbsp; Inelastic: price up, TR up']
    ] },
    { h: 'Markets and welfare', r: [
      ['Market equilibrium', 'set Qd = Qs and solve for P, then substitute back.&nbsp; Check in both equations'],
      ['Surplus or shortage at a price', 'at a price above the equilibrium, surplus = Qs − Qd;&nbsp; below it, shortage = Qd − Qs.&nbsp; Cost of buying a surplus = surplus × price'],
      ['Consumer or producer surplus', '½ × base × height of the triangle.&nbsp; The height is the gap between the curve and the price'],
      ['Tax incidence', 'consumers\' share = price rise ÷ tax;&nbsp; producers\' share = (tax − price rise) ÷ tax'],
      ['Subsidy cost', 'subsidy per unit × quantity bought and sold after the subsidy'],
      ['Consumer equilibrium (equi-marginal principle)', f('MU<sub>A</sub>', 'P<sub>A</sub>') + ' = ' + f('MU<sub>B</sub>', 'P<sub>B</sub>') + ' with all income spent;&nbsp; with indifference curves: MRS = ' + f('P<sub>X</sub>', 'P<sub>Y</sub>')]
    ] },
    { h: 'Costs, revenue and profit', r: [
      ['Total, average and marginal cost', 'TC = FC + VC;&nbsp; ATC = ' + f('TC', 'Q') + ' = AFC + AVC;&nbsp; MC = ' + f('ΔTC', 'ΔQ') + '.&nbsp; MC cuts AVC and ATC at their minimum'],
      ['Revenue', 'TR = P × Q;&nbsp; AR = TR ÷ Q = price;&nbsp; MR = ' + f('ΔTR', 'ΔQ') + '.&nbsp; For a straight demand curve P = a − bQ: TR = aQ − bQ² and MR = a − 2bQ'],
      ['Profit', 'profit = TR − TC = (AR − ATC) × Q.&nbsp; Profit is maximised where MC = MR, not at minimum ATC'],
      ['Shut-down rule (short run)', 'keep producing if revenue covers variable cost (AR ≥ AVC); shut down if revenue is below variable cost'],
      ['Concentration ratio', 'CR<sub>n</sub> = ' + f('sales of the largest n firms', 'total market sales') + ' × 100.&nbsp; Use total market sales, not the sum of the listed firms'],
      ['Efficiency conditions', 'allocative efficiency: P = MC;&nbsp; productive efficiency: output at minimum ATC']
    ] },
    { h: 'Labour markets and equity', r: [
      ['Marginal revenue product (MRP)', 'MRP = MPP × MR (= MPP × price in a perfectly competitive product market).&nbsp; Hire while MRP is at least the wage'],
      ['Monopsony', 'hire where MCL = MRP, then pay the wage read from the supply curve at that quantity'],
      ['Economic rent and transfer earnings', 'earnings = wage × quantity;&nbsp; transfer earnings = the minimum needed to keep the worker in the job;&nbsp; economic rent = total earnings − transfer earnings'],
      ['Gini coefficient', f('area A', 'area A + area B') + ' = 1 − 2 × (area under the Lorenz curve).&nbsp; 0 = perfect equality; 1 = one person has everything'],
      ['Average and marginal tax rate', 'average = tax ÷ income;&nbsp; marginal = the rate on the next dollar.&nbsp; Apply each rate only to its own band']
    ] },
    { h: 'National income and growth', r: [
      ['GNI and NNI', 'GNI = GDP + net primary income from abroad;&nbsp; NNI = GNI − depreciation (capital consumption)'],
      ['Real value', 'real = nominal ÷ price index × 100.&nbsp; Real growth = ' + f('1 + nominal growth', '1 + inflation') + ' − 1.&nbsp; Never subtract inflation from nominal growth when exact figures are needed'],
      ['GDP deflator', f('nominal GDP', 'real GDP') + ' × 100'],
      ['Economic growth rate (%)', f('change in real GDP', 'original real GDP') + ' × 100;&nbsp; growth in real GDP per head ≈ growth in GDP − growth in population'],
      ['Output gap (%)', f('actual output − potential output', 'potential output') + ' × 100.&nbsp; Negative = spare capacity'],
      ['Participation and unemployment rates', 'unemployment rate = ' + f('unemployed', 'labour force') + ' × 100;&nbsp; labour force = employed + unemployed;&nbsp; participation rate = ' + f('labour force', 'working-age population') + ' × 100'],
      ['Weighted price index', 'inflation = Σ (weight × price change of each group);&nbsp; weights add up to 1 (or 100)']
    ] },
    { h: 'Aggregate demand, the multiplier and money', r: [
      ['Consumption and saving', 'MPC = ' + f('ΔC', 'ΔY') + ';&nbsp; MPS = ' + f('ΔS', 'ΔY') + ';&nbsp; MPC + MPS = 1;&nbsp; APC = C ÷ Y'],
      ['Marginal propensity to withdraw', 'MPW = MPS + MPT + MPM (saving, tax, imports)'],
      ['Multiplier (k)', 'k = ' + f('ΔY', 'ΔJ') + ' = ' + f('1', 'MPW') + '.&nbsp; Closed, no government: ' + f('1', '1 − MPC') + ' = ' + f('1', 'MPS') + '.&nbsp; With government: ' + f('1', 'MPS + MPT') + '.&nbsp; Open: ' + f('1', 'MPS + MPT + MPM')],
      ['Effect of an injection and the gap', 'ΔY = k × ΔJ;&nbsp; the injection needed to close a gap = ' + f('shortfall in income', 'k') + '.&nbsp; Needs spare capacity'],
      ['Equation of exchange', 'MV = PT.&nbsp; Bank credit multiplier = ' + f('1', 'reserve ratio') + ' gives total deposits, not new loans'],
      ['Real interest rate', 'nominal interest rate − inflation rate (approximation)'],
      ['Government budget balance', 'government revenue − government spending.&nbsp; Negative = deficit']
    ] },
    { h: 'International economics and development', r: [
      ['Terms of trade', f('index of export prices', 'index of import prices') + ' × 100.&nbsp; Above the base = improvement'],
      ['Current account', 'balance of goods + services + primary income + secondary income.&nbsp; Work in order and keep every sign'],
      ['Exchange rate change', '% change = ' + f('new rate − old rate', 'old rate') + ' × 100;&nbsp; a trade-weighted index is the sum of (weight × % change in each currency)'],
      ['Marshall–Lerner condition', 'a depreciation improves the trade balance if PED of exports + PED of imports (ignoring signs) &gt; 1'],
      ['Natural increase and population growth', 'natural increase = birth rate − death rate (per 1,000; ÷ 10 for %);&nbsp; growth = natural increase + net migration rate'],
      ['Dependency ratio', f('dependants (young + old)', 'population of working age') + ' × 100'],
      ['Harrod–Domar growth rate', 'g = ' + f('s', 'v') + ' (saving ratio ÷ capital-output ratio)'],
      ['Opportunity cost on a PPC', f('amount given up', 'amount gained') + ' for each move along the curve']
    ] }
  ];

  /* ================= A Level Economics (Edexcel IAL) ================= */
  F['alevel_edx/edx_econ_yec11'] = [
    ABOUT,
    { h: 'Percentages and elasticity (Unit 1)', r: [
      ['Percentage change', f('new − old', 'old') + ' × 100.&nbsp; A percentage point change is a different thing'],
      ['Price elasticity of demand (PED)', f('% change in quantity demanded', '% change in price') + '.&nbsp; Keep the minus sign; compare the size with 1'],
      ['Income elasticity of demand (YED)', f('% change in quantity demanded', '% change in income') + '.&nbsp; Negative = inferior; above 1 = luxury'],
      ['Cross elasticity of demand (XED)', f('% change in quantity of A', '% change in price of B') + '.&nbsp; Positive = substitutes; negative = complements'],
      ['Price elasticity of supply (PES)', f('% change in quantity supplied', '% change in price') + '.&nbsp; Always positive'],
      ['Using an elasticity', '% change in quantity = elasticity × % change in the cause'],
      ['Total revenue', 'TR = P × Q.&nbsp; Elastic: price up, TR down.&nbsp; Inelastic: price up, TR up']
    ] },
    { h: 'Markets and government intervention (Unit 1)', r: [
      ['Equilibrium', 'set Qd = Qs and solve; check by substituting into both'],
      ['Surplus or shortage', 'quantity supplied − quantity demanded at the price (a negative answer is a shortage)'],
      ['Consumer or producer surplus', '½ × base × height of the triangle'],
      ['Tax incidence', 'consumers\' share = price rise ÷ tax;&nbsp; producers\' share = tax − price rise'],
      ['Opportunity cost on a PPC', f('amount given up', 'amount gained')],
      ['Tax calculation', 'tax = rate × income in each band;&nbsp; average tax rate = tax ÷ income × 100']
    ] },
    { h: 'National income and growth (Unit 2)', r: [
      ['Real value', 'real = nominal ÷ price index × 100.&nbsp; Real growth = ' + f('1 + nominal growth', '1 + inflation') + ' − 1'],
      ['Economic growth (%)', f('change in real GDP', 'original real GDP') + ' × 100'],
      ['GNI and NNI', 'GNI = GDP + net primary income;&nbsp; NNI = GNI − depreciation'],
      ['Output gap (%)', f('actual − potential output', 'potential output') + ' × 100.&nbsp; Negative = spare capacity'],
      ['Inflation (weighted)', 'inflation = Σ (weight × price change);&nbsp; inflation rate = ' + f('new CPI − old CPI', 'old CPI') + ' × 100'],
      ['Unemployment rate (%)', f('unemployed', 'labour force') + ' × 100;&nbsp; labour force = employed + unemployed'],
      ['Real interest rate', 'nominal interest rate − inflation rate (approximation)']
    ] },
    { h: 'Aggregate demand and the multiplier (Unit 2)', r: [
      ['Consumption and saving', 'MPC = ' + f('ΔC', 'ΔY') + ';&nbsp; MPS = ' + f('ΔS', 'ΔY') + ';&nbsp; MPC + MPS = 1'],
      ['Marginal propensity to withdraw', 'MPW = MPS + MPT + MPM'],
      ['Multiplier (k)', 'k = ' + f('1', '1 − MPC') + ' = ' + f('1', 'MPW') + ';&nbsp; ΔY = k × ΔJ.&nbsp; Needs spare capacity'],
      ['Size of the gap', 'injection needed = ' + f('shortfall in income', 'k')],
      ['Government budget balance', 'revenue − spending.&nbsp; Negative = deficit']
    ] },
    { h: 'Costs, revenue and market structure (Unit 3)', r: [
      ['Total, average and marginal cost', 'TC = FC + VC;&nbsp; ATC = TC ÷ Q = AFC + AVC;&nbsp; MC = ΔTC ÷ ΔQ.&nbsp; MC cuts AVC and ATC at their minimum'],
      ['Revenue', 'TR = P × Q;&nbsp; AR = TR ÷ Q = price;&nbsp; MR = ΔTR ÷ ΔQ'],
      ['Profit', 'profit = TR − TC = (AR − ATC) × Q.&nbsp; Profit is maximised where MC = MR'],
      ['Concentration ratio', 'CR<sub>n</sub> = ' + f('sales of the largest n firms', 'total market sales') + ' × 100'],
      ['Marginal revenue product', 'MRP = MPP × MR.&nbsp; Hire while MRP is at least the wage'],
      ['Efficiency', 'allocative efficiency: P = MC;&nbsp; productive efficiency: minimum ATC']
    ] },
    { h: 'International trade and development (Unit 4)', r: [
      ['Terms of trade', f('index of export prices', 'index of import prices') + ' × 100'],
      ['Current account', 'goods + services + primary income + secondary income.&nbsp; Keep every sign'],
      ['Exchange rate change', 'price abroad = home price × rate;&nbsp; % change in a rate = ' + f('new − old', 'old') + ' × 100'],
      ['Gini coefficient', f('area A', 'area A + area B') + ' = 1 − 2 × (area under the Lorenz curve).&nbsp; 0 = equality; 1 = one person has everything'],
      ['Natural increase and population growth', 'natural increase = birth rate − death rate (per 1,000; ÷ 10 for %);&nbsp; growth = natural increase + net migration'],
      ['Dependency ratio', f('dependants (young + old)', 'population of working age') + ' × 100'],
      ['Harrod–Domar growth rate', 'g = ' + f('s', 'v') + ' (saving ratio ÷ capital-output ratio)'],
      ['GDP per capita', f('GDP', 'population')]
    ] }
  ];

  /* ================= O Level Commerce 7100 ================= */
  F['olevel/com7100'] = [
    ABOUT,
    { h: 'Revenue, profit and margins (the six syllabus formulae)', r: [
      ['Revenue (sales or turnover)', 'selling price per unit × number of units sold.&nbsp; Use units sold, not units made or bought'],
      ['Cost of sales', 'unit cost × units sold.&nbsp; Not the same as expenses such as rent and wages'],
      ['Gross profit', 'revenue − cost of sales.&nbsp; Do not take off expenses yet'],
      ['Gross profit margin (%)', f('gross profit', 'revenue') + ' × 100.&nbsp; Divide by revenue, not by cost'],
      ['Net profit (or loss) for the year', 'gross profit − expenses.&nbsp; A negative answer is a net loss'],
      ['Working capital', 'current assets − current liabilities.&nbsp; Sort the items into assets and liabilities first; it can be negative'],
      ['Mark-up (%)', f('selling price − unit cost', 'unit cost') + ' × 100.&nbsp; Divide by cost; the mark-up is always bigger than the margin'],
      ['Selling price from a mark-up', 'cost × (1 + ' + f('mark-up', '100') + ').&nbsp; Cost $80 and 25% gives $100, not $105'],
      ['Cost per unit', 'total cost ÷ units.&nbsp; Add every cost before dividing']
    ] },
    { h: 'Invoices, discounts and commission', r: [
      ['Invoice total', 'list price total − trade discount (+ sales tax on the net goods, + carriage if charged).&nbsp; Trade discount comes first'],
      ['Sales tax', 'rate × value of the net goods (after trade discount)'],
      ['Credit note value', 'returned items × list price, less the same trade discount as on the invoice'],
      ['Amount paid', 'invoice total − credit note, then − cash discount on what remains.&nbsp; Cash discount only if paid in time; never add two discount rates'],
      ['Commission', 'sales value × rate ÷ 100.&nbsp; The rate applies to sales, not to profit']
    ] },
    { h: 'Loans, hire purchase and insurance', r: [
      ['Simple interest', 'amount × rate × years ÷ 100.&nbsp; Total repaid = amount + interest'],
      ['Hire purchase cost', 'extra cost (interest) = deposit + all instalments − cash price;&nbsp; instalment = ' + f('hire purchase price − deposit', 'number of instalments')],
      ['Insurance premium', 'value insured × rate.&nbsp; $4 per $1,000 is 0.4%, not 4%'],
      ['Pooled premium', f('expected claims + loading for costs and profit', 'number insured')],
      ['Premium after a no-claims discount', 'premium × ' + f('100 − discount', '100') + '.&nbsp; Take the % off the premium, not off the value insured']
    ] },
    { h: 'Foreign trade and money', r: [
      ['Customs duty', 'value of goods × rate ÷ 100 (unless told otherwise)'],
      ['Total import (landed) cost', 'goods + duty + transport (+ insurance if given).&nbsp; List every item in a column and add'],
      ['Balance of trade', 'visible exports − visible imports.&nbsp; Negative = deficit'],
      ['Current account', 'balance of trade + balance of invisibles (+ other items in the table).&nbsp; Say surplus or deficit'],
      ['Currency conversion', 'local currency cost = foreign amount × exchange rate (rate = local units per $1);&nbsp; foreign amount = local cost ÷ rate'],
      ['Containers or loads needed', 'total ÷ capacity of one, rounded up to a whole number']
    ] },
    { h: 'Percentages', r: [
      ['Percentage change', f('new − old', 'old') + ' × 100'],
      ['Percentage of an amount', 'amount × ' + f('percentage', '100') + '.&nbsp; Example: 15% of 800 = 120']
    ] }
  ];

  /* ================= O Level Travel and Tourism 7096 ================= */
  F['olevel/tt7096'] = [
    ABOUT,
    { h: 'Tourism measures (the syllabus names occupancy, trends and KPIs)', r: [
      ['Percentage change', f('new − old', 'old') + ' × 100.&nbsp; Divide by the old value.&nbsp; Example: 450,000 to 513,000 arrivals = +14%'],
      ['Percentage of a total', f('part', 'whole') + ' × 100'],
      ['Percentage points or percent', 'up from 20% to 25% is +5 percentage points, but +25% in size'],
      ['Occupancy rate (%)', f('rooms (or beds) occupied', 'rooms (or beds) available') + ' × 100.&nbsp; Rooms available over a period = rooms × nights'],
      ['Market share (%)', f('destination\'s arrivals', 'total arrivals in the market') + ' × 100.&nbsp; Use the whole market as the base'],
      ['Average spend per visitor', f('total visitor spend', 'number of visitors')],
      ['Average length of stay', f('total visitor nights', 'number of visitors') + ' nights'],
      ['Capacity used (%)', f('actual visitors', 'carrying capacity') + ' × 100.&nbsp; Over 100% means the place is over capacity']
    ] },
    { h: 'Leakage, income and seasonality', r: [
      ['Leakage (%)', f('money leaving the local economy', 'total tourist spend') + ' × 100.&nbsp; Retained locally = 100% − leakage'],
      ['Multiplier effect (idea)', 'if locals re-spend a share s of each round, the total ≈ initial spending ÷ (1 − s);&nbsp; use the idea in words in the exam: money circulates, creating more income and jobs'],
      ['Share of the year in one month', f('arrivals in the month', 'arrivals in the year') + ' × 100.&nbsp; Compare the peak with the lowest month (peak ÷ lowest)'],
      ['Mean per month', f('annual total', '12')]
    ] },
    { h: 'Marketing and business money', r: [
      ['Conversion rate (%)', f('bookings', 'website visits') + ' × 100'],
      ['Cost per booking', 'marketing cost ÷ number of bookings'],
      ['Package cost to the operator', 'flight + (nights × hotel cost per night) + transfers (per person)'],
      ['Selling price with a mark-up', 'cost × (1 + ' + f('mark-up %', '100') + ').&nbsp; Mark-up is a % of cost'],
      ['Agent commission', 'selling price × commission rate.&nbsp; Commission is a % of the selling price'],
      ['Currency conversion', 'foreign amount ÷ rate = home amount (rate stated as 1 home unit = X foreign units);&nbsp; home amount × rate = foreign amount']
    ] },
    { h: 'Event break-even (coursework)', r: [
      ['Contribution per guest', 'ticket price − variable cost per guest'],
      ['Break-even number of guests', f('fixed costs', 'contribution per guest')],
      ['Profit at a number of guests', 'guests × contribution per guest − fixed costs'],
      ['Event income', 'ticket price × expected numbers + sponsorship + donations;&nbsp; profit = income − costs']
    ] }
  ];

  /* ================= A Level Travel and Tourism 9395 ================= */
  F['alevel/tt9395'] = [
    ABOUT,
    { h: 'Data and trends', r: [
      ['Percentage change', f('change', 'old') + ' × 100.&nbsp; Example: (540,000 − 480,000) ÷ 480,000 × 100 = +12.5%'],
      ['Share or percentage of a total', f('part', 'total') + ' × 100'],
      ['Average annual growth (simple)', f('% change', 'number of years') + '.&nbsp; A simple average, not compound'],
      ['Percentage points or percent', 'up from 20% to 25% is +5 percentage points, but +25%.&nbsp; Market share change is given in percentage points'],
      ['Market share (%)', f('organisation\'s sales (or arrivals)', 'total market sales (or arrivals)') + ' × 100']
    ] },
    { h: 'Key performance indicators (KPIs)', r: [
      ['Occupancy rate (%)', f('rooms (or beds) sold', 'rooms (or beds) available') + ' × 100.&nbsp; Available = rooms × nights in the period'],
      ['Average visitor spend', f('total spend', 'number of visitors')],
      ['Average length of stay', f('total nights', 'number of visitors')],
      ['Total visitor nights', 'visitors × average length of stay'],
      ['Visitor capacity used (%)', f('actual visitors', 'carrying capacity') + ' × 100'],
      ['Conversion rate and cost per booking', 'conversion rate = ' + f('bookings', 'website visits') + ' × 100;&nbsp; cost per booking = marketing cost ÷ bookings'],
      ['Survey response rate (%)', f('responses', 'surveys sent') + ' × 100'],
      ['Net promoter score (NPS)', '% promoters − % detractors (each as a % of the responses).&nbsp; Range −100 to +100'],
      ['Benchmark gap', 'your result − the benchmark (rival, industry average or target)']
    ] },
    { h: 'Economic impact: leakage and the multiplier', r: [
      ['Leakage', 'money that leaves the destination economy (imports, foreign profits, foreign-owned firms);&nbsp; leakage (%) = ' + f('leakage', 'total tourist spend') + ' × 100'],
      ['Money retained locally', 'tourist spend − leakage;&nbsp; retained % = 100% − leakage %'],
      ['Multiplier from data', 'multiplier = ' + f('total income created', 'initial spending')],
      ['Multiplier from the re-spend rate', 'multiplier = ' + f('1', '1 − share re-spent locally') + ' = ' + f('1', 'leakage rate') + '.&nbsp; Example: 70% re-spent gives 1 ÷ 0.30 = 3.3'],
      ['Seasonality', 'peak month as a % of the year = ' + f('peak month arrivals', 'annual arrivals') + ' × 100;&nbsp; peak ÷ lowest month shows how uneven the year is']
    ] },
    { h: 'Costs, pricing and event planning', r: [
      ['Package cost and price', 'cost per person = flights + (nights × hotel cost per night) + transfers;&nbsp; price = cost × (1 + ' + f('mark-up %', '100') + ')'],
      ['Agent commission', 'selling price × commission rate'],
      ['Currency conversion', 'foreign amount ÷ rate = home amount;&nbsp; home amount × rate = foreign amount (read how the rate is quoted)'],
      ['Contribution per person', 'price − variable cost per person'],
      ['Break-even number of customers', f('fixed costs', 'contribution per person')],
      ['Profit of an event', 'income − total cost;&nbsp; income = price × number of guests (+ sponsorship, donations);&nbsp; total cost = fixed costs + variable cost per person × guests'],
      ['Percentage of a budget or fee', 'amount = percentage ÷ 100 × total.&nbsp; Example: 35% of 900,000 = 315,000']
    ] }
  ];
})();
